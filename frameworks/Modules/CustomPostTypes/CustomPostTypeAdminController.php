<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomPostTypes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use Throwable;
use WPEssential\Platform\Abilities\AbilityRegistry;
use WPEssential\Platform\Admin\AdminAssetManifest;
use WPEssential\Platform\Admin\PlatformAdminController;
use WPEssential\Platform\Admin\Ui\AdminUrl;
use WPEssential\Platform\Admin\Ui\Button;
use WPEssential\Platform\Admin\Ui\Check;
use WPEssential\Platform\Admin\Ui\Field;
use WPEssential\Platform\Admin\Ui\Icon;
use WPEssential\Platform\Admin\Ui\Levels;
use WPEssential\Platform\Admin\Ui\Shell;
use WPEssential\Platform\Admin\Ui\StatusPill;
use WPEssential\Platform\Auth\ExecutionChannel;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\WordPress\Abilities\WordPressExecutionContextFactory;
use WPEssential\Platform\WordPress\Ajax\AjaxDispatcher;
use WPEssential\Platform\WordPress\Registrations\PostTypeRuntimeProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\PostTypeRestProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\PostTypeCapabilityAssignments;

final class CustomPostTypeAdminController {

	public const PAGE_SLUG   = 'wpessential-cpt';
	public const LIST_SLUG   = 'wpessential-post-types';
	private const CAPABILITY = 'manage_options';

	/** @var list<string> */
	private array $hookSuffixes = [];

	public function __construct(
		private readonly AbilityRegistry $abilities,
		private readonly WordPressExecutionContextFactory $contexts,
		private readonly AjaxDispatcher $ajax,
		private readonly AdminAssetManifest $assets,
		private readonly string $ajaxAction,
		private readonly PostTypeRuntimeProviderRegistry $runtimeProviders,
		private readonly ?ExistingPostTypeOverrides $existing = null,
	) {
		if ( trim( $this->ajaxAction ) === '' ) {
			throw new InvalidArgumentException( 'CPT admin AJAX action cannot be blank.' );
		}
	}

	public function register(): void {
		if ( ! function_exists( 'add_action' ) ) {
			return;
		}

		add_action( 'admin_menu', [ $this, 'registerMenu' ] );
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueueAssets' ] );
	}

	public function registerMenu(): void {
		if ( ! function_exists( 'add_submenu_page' ) ) {
			return;
		}

		// The list is the sidebar entry; Add/Edit is its own page, reached from the list.
		$hooks = [
			add_submenu_page(
				PlatformAdminController::PAGE_SLUG,
				__( 'Post Types', 'wpessential' ),
				__( 'Post Types', 'wpessential' ),
				self::CAPABILITY,
				self::LIST_SLUG,
				[ $this, 'renderList' ],
			),
			add_submenu_page(
				'options.php',
				__( 'Edit custom post type', 'wpessential' ),
				__( 'Edit custom post type', 'wpessential' ),
				self::CAPABILITY,
				self::PAGE_SLUG,
				[ $this, 'render' ],
			),
		];

		$this->hookSuffixes = array_values( array_filter( $hooks, static fn ( mixed $hook ): bool => is_string( $hook ) && $hook !== '' ) );
	}

	public function enqueueAssets( string $hookSuffix ): void {
		if ( ! in_array( $hookSuffix, $this->hookSuffixes, true ) ) {
			return;
		}

		$entry = $this->assets->entry();
		if ( $entry === null ) {
			return;
		}
		if ( function_exists( 'wp_enqueue_media' ) ) {
			wp_enqueue_media();
		}

		$version = $entry['version'] ?? ( defined( 'WPE_VERSION' ) ? (string) WPE_VERSION : null );
		foreach ( $entry['styles'] as $index => $style ) {
			wp_enqueue_style( 'wpessential-cpt-admin-' . $index, $style, [], $version );
		}

		wp_enqueue_script(
			'wpessential-cpt-admin',
			$entry['script'],
			$entry['dependencies'],
			$version,
			true,
		);
		if ( function_exists( 'wp_script_add_data' ) ) {
			wp_script_add_data( 'wpessential-cpt-admin', 'strategy', 'defer' );
		}
	}

	public function renderList(): void {
		$this->render( 'list' );
	}

	public function render( string $view = 'editor' ): void {
		if ( ! function_exists( 'current_user_can' ) || ! current_user_can( self::CAPABILITY ) ) {
			if ( function_exists( 'wp_die' ) ) {
				wp_die(
					esc_html__( 'You are not allowed to manage WPEssential custom post types.', 'wpessential' ),
					esc_html__( 'WPEssential', 'wpessential' ),
					[ 'response' => 403 ],
				);
			}
			return;
		}

		[$definitions, $readError] = $this->readDefinitions();
		$bootstrap                 = [
			'surface'     => 'custom-post-types',
			'supportArgumentSchemas' => $this->runtimeProviders->supportArgumentCatalog(),
			'ajaxUrl'     => function_exists( 'admin_url' ) ? admin_url( 'admin-ajax.php' ) : '',
			'ajaxAction'  => $this->ajaxAction,
			'routes'      => [
				'exportPhp' => [
					'type'  => 'cpt.export_php',
					'nonce' => $this->ajax->createNonce( 'cpt.export_php' ),
				],
				'emailPhp' => [
					'type'  => 'cpt.email_php',
					'nonce' => $this->ajax->createNonce( 'cpt.email_php' ),
				],
				'revisionInfo' => [
					'type'  => 'cpt.revision_info',
					'nonce' => $this->ajax->createNonce( 'cpt.revision_info' ),
				],
				'restoreRevision' => [
					'type'  => 'cpt.restore_revision',
					'nonce' => $this->ajax->createNonce( 'cpt.restore_revision' ),
				],
				'importPreview' => [
					'type'  => 'cpt.cptui_preview',
					'nonce' => $this->ajax->createNonce( 'cpt.cptui_preview' ),
				],
				'importCommit' => [
					'type'  => 'cpt.cptui_commit',
					'nonce' => $this->ajax->createNonce( 'cpt.cptui_commit' ),
				],
				'list'     => [
					'type'  => 'cpt.list',
					'nonce' => $this->ajax->createNonce( 'cpt.list' ),
				],
				'validate' => [
					'type'  => 'cpt.validate',
					'nonce' => $this->ajax->createNonce( 'cpt.validate' ),
				],
				'save'     => [
					'type'  => 'cpt.save',
					'nonce' => $this->ajax->createNonce( 'cpt.save' ),
				],
				'status'   => [
					'type'  => 'cpt.status',
					'nonce' => $this->ajax->createNonce( 'cpt.status' ),
				],
				'delete'   => [
					'type'  => 'cpt.delete',
					'nonce' => $this->ajax->createNonce( 'cpt.delete' ),
				],
				'trash'    => [
					'type'  => 'cpt.trash',
					'nonce' => $this->ajax->createNonce( 'cpt.trash' ),
				],
				'restore'  => [
					'type'  => 'cpt.restore',
					'nonce' => $this->ajax->createNonce( 'cpt.restore' ),
				],
				'lock'     => [
					'type'  => 'cpt.lock',
					'nonce' => $this->ajax->createNonce( 'cpt.lock' ),
				],
			],
			'definitions' => $definitions,
			'registeredPostTypeKeys' => function_exists( 'get_post_types' ) ? array_values( get_post_types( [], 'names' ) ) : [],
			'view'        => $view,
			'listUrl'     => AdminUrl::page( self::LIST_SLUG ),
			'editorUrl'   => AdminUrl::page( self::PAGE_SLUG ),
		];
		$json                      = function_exists( 'wp_json_encode' )
			? wp_json_encode( $bootstrap, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT )
			: json_encode( $bootstrap, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
		$json                      = is_string( $json ) ? $json : '{}';

		echo '<div class="wrap wpe-ui wpessential-admin-wrap">';
		echo Shell::topbar( self::PAGE_SLUG ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo '<section id="wpessential-admin-root" class="wpe-ui-builder" data-wpessential-surface="custom-post-types" aria-labelledby="wpessential-cpt-title">';
		echo '<div class="wpe-ui-page-header"><div><p class="wpe-ui-eyebrow">' . esc_html__( 'Content modeling', 'wpessential' ) . '</p>';
		echo '<div class="wpe-ui-page-title-row"><h1 id="wpessential-cpt-title">' . esc_html__( 'Custom Post Types', 'wpessential' ) . '</h1>';
		if ( $view === 'list' ) {
			echo Check::render( __( 'All', 'wpessential' ), [ 'id' => 'wpessential-cpt-show-default' ], true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit component escapes output.
			$addNewUrl = AdminUrl::page( self::PAGE_SLUG );
			$controls  = '<div class="wpe-ui-list-heading__actions wpe-ui-page-header__actions">';
			$controls .= '<a class="wpe-ui-button wpe-ui-button--primary" href="' . esc_url( $addNewUrl ) . '" title="' . esc_attr__( 'Add New', 'wpessential' ) . '">' . Icon::render( 'plus', 16 ) . esc_html__( 'Add New', 'wpessential' ) . '</a>';
			$controls .= '<span class="wpe-ui-icon-tooltip">' . Button::button(
				'',
				'ghost',
				[
					'id'         => 'wpessential-cpt-refresh',
					'class'      => 'wpe-ui-button--icon',
					'aria-label' => __( 'Refresh', 'wpessential' ),
					'aria-describedby' => 'wpessential-cpt-refresh-tip',
				],
				false,
				'refresh',
			) . '<span id="wpessential-cpt-refresh-tip" role="tooltip">' . esc_html__( 'Refresh', 'wpessential' ) . '</span></span>';
			$controls .= '<span class="wpe-ui-icon-tooltip"><button type="button" class="wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon" data-wpe-cptui-import aria-label="' . esc_attr__( 'Import CPT UI JSON', 'wpessential' ) . '" aria-describedby="wpessential-cpt-import-tip" hidden>' . Icon::render( 'upload', 18 ) . '</button><span id="wpessential-cpt-import-tip" role="tooltip">' . esc_html__( 'Import CPT UI JSON', 'wpessential' ) . '</span></span>';
			$controls .= '<span class="wpe-ui-icon-tooltip"><button type="button" class="wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon" id="wpessential-cpt-table-settings" aria-label="' . esc_attr__( 'Table settings', 'wpessential' ) . '" aria-describedby="wpessential-cpt-settings-tip" aria-expanded="false">' . Icon::render( 'cog', 18 ) . '</button><span id="wpessential-cpt-settings-tip" role="tooltip">' . esc_html__( 'Settings', 'wpessential' ) . '</span></span>';
			$controls .= '<aside id="wpessential-cpt-table-settings-panel" hidden></aside></div>';
			echo $controls; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Icon and Button components escape their text and attributes.
		}
		$action = $view === 'list'
			? ''
			: '<a class="wpe-ui-button wpe-ui-button--ghost wpe-ui-builder-back" href="' . esc_url( AdminUrl::page( self::LIST_SLUG ) ) . '">' . Icon::render( 'back', 20 ) . esc_html__( 'All post types', 'wpessential' ) . '</a>';
		echo $action . '</div><p class="wpe-ui-page-header__desc">' . esc_html__( 'Create and manage WPEssential post types. Every change is revision-safe and runs through the shared policy and ability layer.', 'wpessential' ) . '</p></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.

		if ( $readError !== null ) {
			echo '<div class="notice notice-error inline" role="alert"><p>' . esc_html( $readError ) . '</p></div>';
		}

		echo '<div id="wpessential-cpt-notice" class="notice inline wpessential-cpt-notice" role="status" aria-live="polite" hidden><p></p></div>';
		echo '<div class="wpe-ui-builder__layout wpe-ui-builder__layout--' . esc_attr( $view ) . '">';
		if ( $view === 'list' ) {
			$this->existing?->renderPage();
			$this->renderDefinitions( $definitions );
		} else {
			$this->renderEditor();
		}
		echo '</div>';
		echo '<noscript><p class="notice notice-warning inline">' . esc_html__( 'JavaScript is required to create or change Custom Post Type definitions. Existing definitions remain readable in the table.', 'wpessential' ) . '</p></noscript>';
		echo '</section>';
		echo '<script id="wpessential-admin-bootstrap" type="application/json">' . $json . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON encoded with JSON_HEX_* flags.
		echo '</div>';
	}

	private function renderEditor(): void {
		echo '<section class="wpessential-cpt-panel wpe-ui-panel wpe-ui-builder__editor" aria-labelledby="wpessential-cpt-editor-title">';
		echo '<form id="wpessential-cpt-form">';
		echo '<div class="wpe-ui-panel__head"><span class="wpe-ui-icon">' . Icon::render( 'file', 20 ) . '</span><h2 id="wpessential-cpt-editor-title">' . esc_html__( 'Add custom post type', 'wpessential' ) . '</h2></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo '<input type="hidden" id="wpessential-cpt-id" value="">';
		echo '<input type="hidden" id="wpessential-cpt-revision" value="">';
		echo Levels::render( 'cpt', __( 'Essential controls are shown: the settings most sites need. Advanced and Expert values you saved stay as they are.', 'wpessential' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo '<h3 class="wpe-ui-builder__section">' . esc_html__( 'Basics', 'wpessential' ) . '</h3>';
		echo '<div class="wpessential-cpt-grid wpe-ui-field-grid">';
		$this->renderTextField( 'wpessential-cpt-name', __( 'Plural name', 'wpessential' ), 'name', 'Books', true, __( 'The plural name shown for this post type in the WordPress admin.', 'wpessential' ) );
		$this->renderTextField( 'wpessential-cpt-singular', __( 'Singular name', 'wpessential' ), 'singular_name', 'Book', true, __( 'The singular name used when referring to one item of this post type.', 'wpessential' ) );
		$this->renderTextField( 'wpessential-cpt-key', __( 'Post type key', 'wpessential' ), 'post_type_key', 'book', true, __( 'Generated from the singular name. You can edit the key; changing a saved key requires a content migration.', 'wpessential' ) );
		$this->renderTextareaField( 'wpessential-cpt-description', __( 'Description', 'wpessential' ), 'description', __( 'Optional summary describing what this post type is used for.', 'wpessential' ) );
		echo '</div>';

		echo '<fieldset class="wpessential-cpt-options wpessential-cpt-options--behavior wpe-ui-checks"><legend class="wpe-ui-builder__section">' . esc_html__( 'Behavior', 'wpessential' ) . '</legend>';
		$this->renderCheckbox( 'wpessential-cpt-public', __( 'Public', 'wpessential' ), true );
		$this->renderCheckbox( 'wpessential-cpt-rest', __( 'Show in REST API', 'wpessential' ), true );
		$this->renderCheckbox( 'wpessential-cpt-hierarchical', __( 'Hierarchical', 'wpessential' ), false );
		$this->renderCheckbox( 'wpessential-cpt-archive', __( 'Has archive', 'wpessential' ), false );
		echo '</fieldset>';

		echo '<fieldset class="wpessential-cpt-options wpessential-cpt-options--checkbox-grid wpessential-cpt-options--supports wpe-ui-checks"><legend class="wpe-ui-builder__section">' . esc_html__( 'Editor supports', 'wpessential' ) . '</legend>';
		foreach ( [
			'title'           => __( 'Title', 'wpessential' ),
			'editor'          => __( 'Editor', 'wpessential' ),
			'thumbnail'       => __( 'Featured image', 'wpessential' ),
			'excerpt'         => __( 'Excerpt', 'wpessential' ),
			'custom-fields'   => __( 'Custom fields', 'wpessential' ),
			'comments'        => __( 'Comments', 'wpessential' ),
			'revisions'       => __( 'Revisions', 'wpessential' ),
			'page-attributes' => __( 'Page attributes', 'wpessential' ),
			'author'          => __( 'Author', 'wpessential' ),
			'trackbacks'      => __( 'Trackbacks', 'wpessential' ),
			'post-formats'    => __( 'Post formats', 'wpessential' ),
			'autosave'        => __( 'Autosave', 'wpessential' ),
		] as $support => $label ) {
			$checked = in_array( $support, [ 'title', 'editor' ], true );
			if ( $support === 'custom-fields' ) {
				echo '<span class="wpe-ui-checks__more" data-wpessential-cpt-tier-min="advanced" hidden>';
			}
			echo Check::render( $label, [ 'data-wpessential-cpt-support' => $support ], $checked, false ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
			if ( $support === 'editor' ) {
				echo '<span class="wpessential-cpt-support-child" data-wpessential-cpt-editor-notes-wrap hidden>' . Check::render( __( 'Notes', 'wpessential' ), [ 'data-wpessential-cpt-editor-notes' => '1' ], false, false ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
			}
		}
		echo '</span><div class="wpessential-cpt-custom-support__list" data-wpessential-cpt-custom-support-list></div><div class="wpe-ui-field wpessential-cpt-custom-support"><label for="wpessential-cpt-custom-support-name">' . esc_html__( 'Add custom editor support', 'wpessential' ) . '</label>';
		echo '<p class="wpe-ui-field__help">' . esc_html__( 'Add a theme or plugin feature to the editor. It will appear here as a checked option and be sent to WordPress using its support key.', 'wpessential' ) . '</p>';
		echo '<div class="wpessential-cpt-custom-support__controls"><input type="text" id="wpessential-cpt-custom-support-name" class="wpe-ui-input" placeholder="custom-feature" maxlength="64" data-wpe-counter="off">';
		echo wp_kses(
			Field::input(
				'wpessential-cpt-custom-support-description',
				__( 'Support description (optional)', 'wpessential' ),
				[
					'maxlength'        => '240',
					'data-wpe-counter' => 'off',
				],
				__( 'Explain what this support option does. The description appears under its checkbox.', 'wpessential' )
			),
			self::fieldMarkupAllowedHtml()
		);
		$addSupportButton = Button::button(
			__( 'Add support', 'wpessential' ),
			'secondary',
			[
				'type' => 'button',
				'id'   => 'wpessential-cpt-custom-support-add',
			]
		);
		echo $addSupportButton . '</div></div></fieldset>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Button component escapes its output.
		echo '<div id="wpessential-cpt-support-argument-schemas" class="wpessential-cpt-support-argument-schemas" hidden></div>';

		echo '<fieldset class="wpessential-cpt-options wpe-ui-checks"><legend class="wpe-ui-builder__section">' . esc_html__( 'Protection', 'wpessential' ) . '</legend>';
		echo wp_kses(
			Field::select(
				'wpessential-cpt-locked',
				__( 'Protection', 'wpessential' ),
				[
					''       => __( 'Unlocked', 'wpessential' ),
					'locked' => __( 'Locked', 'wpessential' ),
				],
				'',
				[],
				__( 'Locked entries cannot be deleted or moved to the Trash until they are unlocked.', 'wpessential' )
			),
			self::fieldMarkupAllowedHtml()
		);
		echo '</fieldset>';

		echo $this->renderAdvanced(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.

		echo '<p class="wpe-ui-field"><label for="wpessential-cpt-status">' . esc_html__( 'Status', 'wpessential' ) . '</label>';
		echo '<select id="wpessential-cpt-status">';
		foreach ( [
			'draft'     => __( 'Draft', 'wpessential' ),
			'published' => __( 'Active', 'wpessential' ),
			'disabled'  => __( 'Inactive', 'wpessential' ),
			'archived'  => __( 'Archived', 'wpessential' ),
		] as $value => $label ) {
			echo '<option value="' . esc_attr( $value ) . '">' . esc_html( $label ) . '</option>';
		}
		echo '</select></p>';

		echo '<div id="wpessential-cpt-validation" class="wpessential-cpt-validation" role="status" aria-live="polite" aria-labelledby="wpessential-cpt-validation-title" hidden>';
		echo '<h3 id="wpessential-cpt-validation-title">' . esc_html__( 'Validation report', 'wpessential' ) . '</h3>';
		echo '<p data-wpessential-cpt-validation-summary></p>';
		echo '<ul data-wpessential-cpt-validation-issues></ul>';
		echo '<details data-wpessential-cpt-effective-args-wrap hidden><summary>' . esc_html__( 'Effective register_post_type() arguments', 'wpessential' ) . '</summary><pre data-wpessential-cpt-effective-args></pre></details>';
		echo '</div>';

		echo '<div class="wpe-ui-builder__actions">';
		$html = Button::button(
			__( 'Cancel edit', 'wpessential' ),
			'ghost',
			[
				'id'     => 'wpessential-cpt-cancel',
				'hidden' => true,
			]
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo Button::button( __( 'Validate', 'wpessential' ), 'secondary', [ 'id' => 'wpessential-cpt-validate' ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		$html = Button::button(
			__( 'Save custom post type', 'wpessential' ),
			'primary',
			[
				'type' => 'submit',
				'id'   => 'wpessential-cpt-save',
			]
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo '</div>';
		echo '</form>';
		echo '</section>';
	}

	/** @return list<string> */
	private static function dashicons(): array {
		$cssFile = ABSPATH . 'wp-includes/css/dashicons.css';
		if ( is_readable( $cssFile ) ) {
			$css = file_get_contents( $cssFile ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Read local WordPress core CSS to expose its supported icon set.
			if ( is_string( $css ) && preg_match_all( '/\.dashicons-([a-z0-9-]+):before/i', $css, $matches ) ) {
				$icons = array_values( array_unique( $matches[1] ) );
				sort( $icons );
				return $icons;
			}
		}
		return [ 'admin-post', 'admin-page', 'admin-media', 'admin-links', 'admin-comments', 'admin-users', 'admin-tools', 'admin-generic', 'admin-home', 'admin-site', 'book', 'book-alt', 'portfolio', 'products', 'cart', 'store', 'calendar', 'calendar-alt', 'clock', 'location', 'location-alt', 'building', 'groups', 'businessperson', 'id', 'awards', 'star-filled', 'heart', 'format-gallery', 'format-image', 'format-video', 'format-audio', 'format-quote', 'format-chat', 'media-document', 'clipboard', 'list-view', 'feedback', 'testimonial', 'megaphone', 'tickets-alt', 'welcome-learn-more', 'lightbulb', 'hammer', 'car', 'airplane', 'food', 'pets', 'palmtree', 'tag', 'category', 'archive', 'database', 'shield', 'lock', 'email', 'phone', 'money-alt', 'chart-bar' ];
	}



	/**
	 * Every remaining CustomPostTypeDefinitionProjector option, grouped like the option contract
	 * (cpt.json). Each control is read by admin-ui/src/cpt-options.ts through data-wpessential-cpt-opt
	 * and data-kind; "Default" leaves the key out so the projector default applies.
	 */
	private function renderAdvanced(): string {
		$tri      = static fn ( string $key, string $label, string $help = '' ): string => Field::select(
			'wpessential-cpt-opt-' . $key,
			$label,
			[
				''      => __( 'Default (WordPress)', 'wpessential' ),
				'true'  => __( 'Yes', 'wpessential' ),
				'false' => __( 'No', 'wpessential' ),
			],
			'',
			[
				'data-wpessential-cpt-opt' => $key,
				'data-kind'                => 'tri',
			],
			$help
		);
		$text     = static fn ( string $key, string $label, string $placeholder = '', string $help = '', string $kind = 'text' ): string => Field::input(
			'wpessential-cpt-opt-' . $key,
			$label,
			[
				'type'                     => $kind === 'int' ? 'number' : 'text',
				'min'                      => $kind === 'int' ? '0' : null,
				'max'                      => $kind === 'int' ? '999' : null,
				'placeholder'              => $placeholder,
				'data-wpessential-cpt-opt' => $key,
				'data-kind'                => $kind,
			],
			$help
		);
		$boolText = static fn ( string $key, string $label, string $customLabel, string $placeholder, string $help = '' ): string => Field::select(
			'wpessential-cpt-opt-' . $key,
			$label,
			[
				''       => __( 'Default (WordPress)', 'wpessential' ),
				'true'   => __( 'Yes', 'wpessential' ),
				'false'  => __( 'No', 'wpessential' ),
				'custom' => $customLabel,
			],
			'',
			[
				'data-wpessential-cpt-opt' => $key,
				'data-kind'                => 'bool-text',
			],
			$help
		) . Field::input(
			'wpessential-cpt-opt-' . $key . '-custom',
			$customLabel,
			[
				'placeholder'                     => $placeholder,
				'data-wpessential-cpt-opt-custom' => $key,
			]
		);
		$section  = static fn ( string $tier, string $title, string $desc, string $body ): string => '<section class="wpe-ui-builder__group" data-wpessential-cpt-tier-min="' . esc_attr( $tier ) . '" hidden><h3 class="wpe-ui-builder__section">' . esc_html( $title ) . '</h3>'
			. '<p class="wpe-ui-muted">' . esc_html( $desc ) . '</p><div class="wpe-ui-field-grid">' . $body . '</div></section>';

		$yesNo         = [
			''      => __( 'Default', 'wpessential' ),
			'true'  => __( 'Yes', 'wpessential' ),
			'false' => __( 'No', 'wpessential' ),
		];

		$chooseIconButton = Button::button(
			__( 'Choose from Media Library', 'wpessential' ),
			'secondary',
			[
				'type' => 'button',
				'id'   => 'wpessential-cpt-menu-icon-choose',
			]
		); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Button component escapes its output.
		$dashiconButtons = implode(
			'',
			array_map(
				static function ( string $icon ): string {
					$label = ucwords( str_replace( '-', ' ', $icon ) );
					$class = 'dashicons-' . esc_attr( $icon );
					return '<button type="button" class="wpessential-cpt-dashicon" data-wpessential-dashicon="' . $class . '" aria-label="' . esc_attr( $label ) . '" title="' . esc_attr( $label ) . '">'
						. '<span class="dashicons ' . $class . '" aria-hidden="true"></span></button>';
				},
				self::dashicons(),
			)
		);
		$iconPicker = '<div class="wpessential-cpt-menu-icon-picker">'
			. '<p class="wpe-ui-field__label">' . esc_html__( 'Menu icon', 'wpessential' ) . '</p>'
			. '<p class="wpe-ui-field__help">' . esc_html__( 'Choose a WordPress Dashicon or use an image/SVG from your Media Library for this post type’s admin menu item.', 'wpessential' ) . '</p>'
			. '<fieldset><legend>' . esc_html__( 'Choose icon type', 'wpessential' ) . '</legend>'
			. '<label><input type="radio" name="wpessential-cpt-menu-icon-source" value="dashicon" checked> '
			. esc_html__( 'Dashicon', 'wpessential' ) . '</label>'
			. '<label><input type="radio" name="wpessential-cpt-menu-icon-source" value="media"> '
			. esc_html__( 'Image or SVG', 'wpessential' ) . '</label></fieldset>'
			. '<div class="wpessential-cpt-menu-icon-picker__dashicons">'
			. $dashiconButtons . '</div><div class="wpessential-cpt-menu-icon-picker__media" hidden>';
		$iconPicker .= Field::input(
			'wpessential-cpt-menu-icon-media',
			__( 'Custom menu icon image', 'wpessential' ),
			[
				'type'                             => 'url',
				'data-wpessential-menu-icon-media' => '1',
				'placeholder'                      => __( 'Select an SVG or image', 'wpessential' ),
			],
			__( 'Use a square image or SVG from your Media Library as the dashboard menu icon.', 'wpessential' )
		) . $chooseIconButton . '<div class="wpessential-cpt-menu-icon-picker__media-preview" hidden><img alt="" hidden><span>' . esc_html__( 'No image selected', 'wpessential' ) . '</span></div></div></div>';

		// Advanced: where it appears.
		$html = $section(
			'advanced',
			__( 'Where it appears', 'wpessential' ),
			__( 'The admin menu, navigation menus, the admin bar and site search.', 'wpessential' ),
			$iconPicker
			. '<input type="hidden" id="wpessential-cpt-opt-menu_icon" value="" data-wpessential-cpt-opt="menu_icon" data-kind="text">'
			. $tri( 'show_ui', __( 'Show admin screens', 'wpessential' ), __( 'The list and edit screens in the dashboard.', 'wpessential' ) )
			. Field::select(
				'wpessential-cpt-opt-show_in_menu',
				__( 'Place under menu', 'wpessential' ),
				$this->adminMenuChoices(),
				'',
				[
					'data-wpessential-cpt-opt' => 'show_in_menu',
					'data-kind'                => 'menu-parent',
				],
				__( 'Choose the existing WordPress admin menu where people will find this post type. Choose No menu to keep its screens accessible without a sidebar item.', 'wpessential' )
			)
			. $tri( 'show_in_nav_menus', __( 'Available in navigation menus', 'wpessential' ) )
			. $tri( 'show_in_admin_bar', __( 'Show in the admin bar "New" menu', 'wpessential' ) )
			. $tri( 'exclude_from_search', __( 'Exclude from front-end search', 'wpessential' ) )
			. $tri( 'publicly_queryable', __( 'Publicly queryable', 'wpessential' ), __( 'Off hides single pages and archives from visitors while keeping the admin screens.', 'wpessential' ) )
		);

		$rewriteOptions = '';
		foreach ( [
			'with_front' => __( 'Prefix with the permalink front base', 'wpessential' ),
			'feeds'      => __( 'Feed permalinks', 'wpessential' ),
			'pages'      => __( 'Paged permalinks', 'wpessential' ),
		] as $key => $label ) {
			$rewriteOptions .= Field::select( 'wpessential-cpt-rewrite-' . $key, $label, $yesNo, '', [ 'data-wpessential-cpt-rewrite' => $key ], __( 'Used when Pretty permalinks is Custom.', 'wpessential' ) );
		}

		// Advanced: web address.
		$html .= $section(
			'advanced',
			__( 'Web address', 'wpessential' ),
			__( 'How the archive and single pages are reached, for example /books/ and /books/my-book/.', 'wpessential' ),
			Field::input(
				'wpessential-cpt-archive-slug',
				__( 'Archive slug', 'wpessential' ),
				[ 'placeholder' => 'books' ],
				__( 'Used when "Has archive" is on; empty uses the post type key.', 'wpessential' )
			)
			. Field::select(
				'wpessential-cpt-opt-rewrite',
				__( 'Pretty permalinks', 'wpessential' ),
				[
					''       => __( 'Default (on, key as slug)', 'wpessential' ),
					'false'  => __( 'Off', 'wpessential' ),
					'custom' => __( 'Custom', 'wpessential' ),
				],
				'',
				[
					'data-wpessential-cpt-opt' => 'rewrite',
					'data-kind'                => 'rewrite',
				]
			)
			. Field::input(
				'wpessential-cpt-rewrite-slug',
				__( 'Permalink slug', 'wpessential' ),
				[
					'placeholder'                  => 'library/books',
					'data-wpessential-cpt-rewrite' => 'slug',
				],
				__( 'Used when Pretty permalinks is Custom.', 'wpessential' )
			)
			. Field::select(
				'wpessential-cpt-opt-permalink',
				__( 'URL format', 'wpessential' ),
				[
					''          => __( 'Default: /books/my-book/', 'wpessential' ),
					'hide_base' => __( 'Hide the base: /my-book/', 'wpessential' ),
					'custom'    => __( 'Custom pattern', 'wpessential' ),
				],
				'',
				[
					'data-wpessential-cpt-opt' => 'permalink',
					'data-kind'                => 'permalink',
				],
				__( 'Like Settings → Permalinks. With the base hidden, a page or post with the same name always wins.', 'wpessential' )
			)
			. Field::input(
				'wpessential-cpt-permalink-pattern',
				__( 'URL pattern', 'wpessential' ),
				[ 'placeholder' => 'books/%book_genre%/%postname%' ],
				__( 'End with the post name tag. Tags you can use:', 'wpessential' ) . ' %postname% %year% %monthnum% %day% %author% %your_taxonomy_key%'
			)
			. $rewriteOptions
			. $boolText( 'query_var', __( 'Query variable', 'wpessential' ), __( 'Custom query variable', 'wpessential' ), 'book' )
			. '<div class="wpe-ui-field" aria-live="polite"><strong>' . esc_html__( 'Example URL preview', 'wpessential' ) . '</strong><p class="wpe-ui-muted" data-wpessential-cpt-url-preview></p></div>'
		);

		$taxonomies = '';
		if ( function_exists( 'get_taxonomies' ) ) {
			foreach ( get_taxonomies( [ 'show_ui' => true ], 'objects' ) as $taxonomy ) {
				$taxonomies .= Check::render( (string) $taxonomy->label . ' (' . $taxonomy->name . ')', [ 'data-wpessential-cpt-taxonomy' => $taxonomy->name ], false, false );
			}
		}
		$html .= '<section class="wpe-ui-builder__group" data-wpessential-cpt-tier-min="advanced" hidden><h3 class="wpe-ui-builder__section">' . esc_html__( 'Taxonomies', 'wpessential' ) . '</h3>'
			. '<p class="wpe-ui-muted">' . esc_html__( 'Categories, tags or your own taxonomies to use with this post type.', 'wpessential' ) . '</p>'
			. '<div class="wpe-ui-checks wpessential-cpt-taxonomy-grid">' . ( $taxonomies !== '' ? $taxonomies : '<span class="wpe-ui-muted">' . esc_html__( 'No taxonomies found.', 'wpessential' ) . '</span>' ) . '</div></section>';

		$labels = $tri( 'automatic_labels', __( 'Generate missing labels automatically', 'wpessential' ), __( 'On: fill empty labels from the post type names. Off: let WordPress supply missing labels. Your custom text is retained either way.', 'wpessential' ) );
		foreach ( CustomPostTypeDefinitionProjector::LABEL_KEYS as $key ) {
			$labels .= Field::input(
				'wpessential-cpt-label-' . $key,
				ucfirst( str_replace( '_', ' ', $key ) ),
				[
					'data-wpessential-cpt-label' => $key,
					'data-wpe-counter-target'   => '30',
				]
			);
		}
		$html .= $section(
			'advanced',
			__( 'Labels', 'wpessential' ),
			__( 'The words WordPress shows for this post type. Generated labels follow the names; explicit text overrides generation. Reset returns to the selected default.', 'wpessential' ),
			$labels
		);

		$html .= $section(
			'advanced',
			__( 'Permissions, export & REST', 'wpessential' ),
			__( 'Who can edit, what happens on export or when a user is deleted, and the REST address.', 'wpessential' ),
			Field::select(
				'wpessential-cpt-opt-capability_type',
				__( 'Capability type (singular)', 'wpessential' ),
				[
					''           => __( 'Default: Post', 'wpessential' ),
					'post'       => __( 'Post', 'wpessential' ),
					'page'       => __( 'Page', 'wpessential' ),
					'attachment' => __( 'Attachment', 'wpessential' ),
					'custom'     => __( 'Custom capability type', 'wpessential' ),
				],
				'post',
				[
					'data-wpessential-cpt-opt' => 'capability_type',
					'data-kind'                => 'capability-type',
				],
				__( 'Empty uses the same permissions as Posts.', 'wpessential' )
			)
			. Field::input(
				'wpessential-cpt-capability-custom',
				__( 'Custom singular capability', 'wpessential' ),
				[ 'placeholder' => 'book' ],
				__( 'Only used when Custom capability type is selected.', 'wpessential' )
			)
			. Field::input(
				'wpessential-cpt-capability-plural',
				__( 'Capability type (plural)', 'wpessential' ),
				[ 'placeholder' => 'books' ],
				__( 'Optional. Empty adds an "s".', 'wpessential' )
			)
			. $tri( 'can_export', __( 'Include in Tools → Export', 'wpessential' ) )
			. $tri( 'delete_with_user', __( 'Delete posts with their author', 'wpessential' ) )
		);

		// Offer WordPress controllers and controllers registered by installed integrations.
		$restProviders = '';
		foreach ( [
			'rest_controller'           => [ __( 'REST controller', 'wpessential' ), 'wordpress.posts', __( 'WordPress posts controller', 'wpessential' ) ],
			'rest_autosave_controller'  => [ __( 'REST autosave controller', 'wpessential' ), 'wordpress.autosaves', __( 'WordPress autosaves controller', 'wpessential' ) ],
			'rest_revisions_controller' => [ __( 'REST revisions controller', 'wpessential' ), 'wordpress.revisions', __( 'WordPress revisions controller', 'wpessential' ) ],
		] as $slot => [$label, $id, $providerLabel] ) {
			$restProviders .= Field::select(
				'wpessential-cpt-opt-' . $slot,
				$label,
				[
					''  => __( 'Default (WordPress)', 'wpessential' ),
					$id => $providerLabel,
				] + PostTypeRestProviderRegistry::customControllers( $slot ) + [ '_custom' => __( 'Custom', 'wpessential' ) ],
				'',
				[
					'data-wpessential-cpt-opt' => $slot,
					'data-kind'                => 'rest-provider',
				],
				__( 'Select a WordPress controller or a custom controller registered by an installed plugin.', 'wpessential' )
			) . Field::input(
				'wpessential-cpt-opt-' . $slot . '-custom',
				__( 'Custom PHP class', 'wpessential' ),
				[ 'data-wpessential-cpt-opt-custom' => $slot ],
				__( 'Enter the fully qualified name of a controller registered for this slot.', 'wpessential' )
			);
		}
		$callbacks = [ '' => __( 'WordPress routes only', 'wpessential' ) ];
		foreach ( PostTypeRestProviderRegistry::routeCallbacks() as $id => $callback ) {
			$callbacks[ $id ] = is_string( $callback ) ? $id . ' (' . $callback . ')' : $id;
		}
		$restProviders .= Field::select(
			'wpessential-cpt-opt-rest_route_callback',
			__( 'Custom REST route callback', 'wpessential' ),
			$callbacks + [ '_custom' => __( 'Custom', 'wpessential' ) ],
			'',
			[
				'data-wpessential-cpt-opt' => 'rest_route_callback',
				'data-kind'                => 'rest-provider',
			],
			__( 'Select a PHP function registered by an installed plugin to add routes for this post type.', 'wpessential' )
		) . Field::input(
			'wpessential-cpt-opt-rest_route_callback-custom',
			__( 'Custom PHP function', 'wpessential' ),
			[ 'data-wpessential-cpt-opt-custom' => 'rest_route_callback' ],
			__( 'Enter a function registered as a REST route callback by an installed plugin.', 'wpessential' )
		);
		$restProviders .= $text( 'rest_namespace', __( 'REST namespace', 'wpessential' ), 'wp/v2' );
		$restProviders .= $text( 'rest_base', __( 'REST base', 'wpessential' ), 'books', __( 'URL path for this collection in the REST API; for example /wp/v2/books/.', 'wpessential' ) );
		$restProviders .= $tri( 'late_route_registration', __( 'Late REST route registration', 'wpessential' ), __( 'Register this post type after the main WordPress REST routes. Use this only when another integration requires that order.', 'wpessential' ) );
		$html .= $section( 'advanced', __( 'REST controllers', 'wpessential' ), __( 'Choose controller providers and route registration order. Turning REST off preserves your selections.', 'wpessential' ), $restProviders );

		$metaBoxProviders = [
			'' => __( 'Default (WordPress)', 'wpessential' ),
		];
		foreach ( $this->runtimeProviders->catalog() as $provider ) {
			if ( ! $provider['available'] ) {
				continue;
			}
			$metaBoxProviders[ $provider['id'] ] = $provider['label'] . ' (' . $provider['id'] . ')';
		}
		$html .= $section(
			'expert',
			__( 'Meta-box provider', 'wpessential' ),
			__( 'Choose a callback supplied by an installed trusted integration. Default leaves WordPress behavior unchanged.', 'wpessential' ),
			Field::select(
				'wpessential-cpt-opt-meta_box_provider',
				__( 'Editor meta boxes', 'wpessential' ),
				$metaBoxProviders,
				'',
				[
					'data-wpessential-cpt-opt' => 'meta_box_provider',
					'data-kind'                => 'text',
				],
				__( 'Only providers registered by trusted PHP integrations appear here. Missing providers remain visible when editing and block runtime registration until restored.', 'wpessential' )
			)
		);

		// Expert: developer settings.
		$developer = Field::input(
			'wpessential-cpt-opt-template',
			__( 'Block template', 'wpessential' ),
			[
				'placeholder'              => 'core/heading, core/paragraph',
				'data-wpessential-cpt-opt' => 'template',
				'data-kind'                => 'list',
			],
			__( 'Blocks every new post starts with, separated by commas. Needed before you lock the template.', 'wpessential' )
		);
		$developer .= Field::select(
			'wpessential-cpt-opt-template_lock',
			__( 'Block template lock', 'wpessential' ),
			[
				''            => __( 'Default (not locked)', 'wpessential' ),
				'all'         => __( 'All: blocks cannot be moved, added or removed', 'wpessential' ),
				'insert'      => __( 'Insert: blocks can be moved but not added or removed', 'wpessential' ),
				'contentOnly' => __( 'Content only: only the text and media can change', 'wpessential' ),
			],
			'',
			[
				'data-wpessential-cpt-opt' => 'template_lock',
				'data-kind'                => 'text',
			],
			__( 'How much editors can change the block layout of new posts.', 'wpessential' )
		);

		$html .= $section(
			'expert',
			__( 'Templates', 'wpessential' ),
			__( 'Configure the starting block template and its editing restrictions.', 'wpessential' ),
			$developer
		);

		$caps = $tri( 'map_meta_cap', __( 'Map meta capabilities', 'wpessential' ), __( 'Lets WordPress check per-post permissions (editing others\' posts and so on).', 'wpessential' ) );
		$capabilityOptions = [];
		foreach ( PostTypeCapabilityAssignments::KEYS as $cap ) {
			$label = match ( $cap ) {
				'edit_post' => __( 'Edit a post', 'wpessential' ),
				'read_post' => __( 'Read a post', 'wpessential' ),
				'delete_post' => __( 'Delete a post', 'wpessential' ),
				'edit_posts' => __( 'Edit posts', 'wpessential' ),
				'edit_others_posts' => __( 'Edit others’ posts', 'wpessential' ),
				'publish_posts' => __( 'Publish posts', 'wpessential' ),
				'delete_posts' => __( 'Delete posts', 'wpessential' ),
				'read_private_posts' => __( 'Read private posts', 'wpessential' ),
				'create_posts' => __( 'Create posts', 'wpessential' ),
				'delete_private_posts' => __( 'Delete private posts', 'wpessential' ),
				'delete_published_posts' => __( 'Delete published posts', 'wpessential' ),
				'delete_others_posts' => __( 'Delete others’ posts', 'wpessential' ),
				'edit_private_posts' => __( 'Edit private posts', 'wpessential' ),
				'edit_published_posts' => __( 'Edit published posts', 'wpessential' ),
			};
			$capabilityOptions[ $cap ] = $label;
			$caps .= Field::input(
				'wpessential-cpt-cap-' . $cap,
				$label,
				[
					'data-wpessential-cpt-cap' => $cap,
					'maxlength'                => 64,
				]
			);
		}
		if ( current_user_can( 'list_users' ) ) {
			$users = [];
			foreach ( get_users(
				[
					'fields'  => [
						'ID',
						'display_name',
					],
					'orderby' => 'display_name',
				]
			) as $user ) {
				$users[ (string) $user->ID ] = $user->display_name . ' (#' . $user->ID . ')';
			}
			$caps .= self::assignmentGroup( 'roles', __( 'Role-based capabilities', 'wpessential' ), __( 'Role', 'wpessential' ), array_map( 'translate_user_role', wp_roles()->get_names() ), $capabilityOptions );
			$caps .= self::assignmentGroup( 'users', __( 'User-based capabilities', 'wpessential' ), __( 'User', 'wpessential' ), $users, $capabilityOptions );
		}
		$html .= $section(
			'expert',
			__( 'Capability map', 'wpessential' ),
			__( 'Enter a custom capability name or leave the field empty to use the WordPress mapping.', 'wpessential' ),
			$caps
		);

		return $html;
	}

	/**
	 * @param array<string|int,string> $subjects
	 * @param array<string,string> $capabilities
	 */
	private static function assignmentGroup( string $key, string $title, string $label, array $subjects, array $capabilities ): string {
		$options = static function ( array $values ): string {
			$html = '';
			foreach ( $values as $value => $name ) {
				$html .= '<option value="' . esc_attr( (string) $value ) . '">' . esc_html( $name ) . '</option>';
			}
			return $html;
		};
		return '<fieldset class="wpe-cpt-assignment-group" data-wpe-cpt-assignments="' . esc_attr( $key ) . '"><legend>' . esc_html( $title ) . '</legend>'
			. '<div data-wpe-cpt-assignment-list></div><template><div class="wpe-cpt-assignment-row">'
			. '<div><span>' . esc_html( $label ) . '</span><select data-wpe-cpt-assignment-subject aria-label="' . esc_attr( $label ) . '">' . $options(
				[
					'' => __( 'Choose…', 'wpessential' ),
				] + $subjects
			) . '</select></div>'
			. '<div><span>' . esc_html__( 'Mapped capabilities', 'wpessential' ) . '</span><select data-wpe-cpt-assignment-capabilities data-wpe-multiselect aria-label="' . esc_attr__( 'Mapped capabilities', 'wpessential' ) . '" multiple>' . $options(
				$capabilities
			) . '</select></div>'
			. Button::button(
				__( 'Remove', 'wpessential' ),
				'danger',
				[
					'type'                            => 'button',
					'data-wpe-cpt-assignment-remove' => '1',
				]
			)
			. '</div></template>' . Button::button(
				$key === 'roles' ? __( 'Add role', 'wpessential' ) : __( 'Add user', 'wpessential' ),
				'secondary',
				[
					'type'                         => 'button',
					'data-wpe-cpt-assignment-add' => '1',
				]
			)
			. '</fieldset>';
	}

	/** @return array<string,true|array<string,true>> */
	private static function fieldMarkupAllowedHtml(): array {
		return [
			'p'      => [ 'class' => true ],
			'label'  => [ 'for' => true ],
			'input'  => [
				'type'             => true,
				'id'               => true,
				'maxlength'        => true,
				'data-wpe-counter' => true,
			],
			'select' => [ 'id' => true ],
			'option' => [
				'value'    => true,
				'selected' => true,
			],
			'span'   => [ 'class' => true ],
		];
	}

	/** @param list<array<string,mixed>> $definitions */
	private function renderDefinitions( array $definitions ): void {
		echo '<section class="wpessential-cpt-panel wpe-ui-panel wpe-ui-panel--flush wpe-ui-builder__list" aria-labelledby="wpessential-cpt-list-title">';
		echo '<span id="wpessential-cpt-list-title" class="screen-reader-text">' . esc_html__( 'Custom post type definitions', 'wpessential' ) . '</span>';
		echo '<table class="widefat striped" id="wpessential-cpt-table" data-wpessential-cpt-taxonomies="' . esc_attr( (string) wp_json_encode( self::taxonomyLabels( $definitions ) ) ) . '" data-wpessential-cpt-taxonomy-links="' . esc_attr( (string) wp_json_encode( self::taxonomyLinks( $definitions ) ) ) . '" data-wpessential-cpt-counts="' . esc_attr( (string) wp_json_encode( self::postCounts( $definitions ) ) ) . '">';
		echo '<thead><tr><th data-wpe-column="name" scope="col">Name</th><th data-wpe-column="description" scope="col">Description</th><th data-wpe-column="key" scope="col">Key</th><th data-wpe-column="taxonomies" scope="col">Taxonomies</th><th data-wpe-column="fields" scope="col">Field Group</th><th data-wpe-column="posts" scope="col">Posts</th><th data-wpe-column="revision" scope="col">Revision</th><th data-wpe-column="by" scope="col">By</th><th data-wpe-column="status" scope="col">Status</th><th data-wpe-column="date" scope="col">Date</th><th data-wpe-column="created" scope="col">Created At</th></tr></thead>';
		echo '<tbody id="wpessential-cpt-rows">';
		foreach ( $definitions as $definition ) {
			$this->renderDefinitionRow( $definition );
		}
		// WordPress, theme and plugin ones sit in the same table, locked against deletion.
		$this->existing?->renderRows( array_values( array_filter( array_map( static fn ( array $definition ): mixed => $definition['payload']['post_type_key'] ?? null, $definitions ), 'is_string' ) ) );
		echo '</tbody></table>';
		echo '</section>';
	}

	/**
	 * Post type key => comma-separated labels of the taxonomies attached to it at runtime.
	 *
	 * @param list<array<string,mixed>> $definitions
	 * @return array<string,string>
	 */
	public static function taxonomyLabels( array $definitions ): array {
		$out = [];
		foreach ( $definitions as $definition ) {
			$payload = is_array( $definition['payload'] ?? null ) ? $definition['payload'] : [];
			$key     = is_string( $payload['post_type_key'] ?? null ) ? $payload['post_type_key'] : '';
			if ( $key === '' ) {
				continue;
			}
			$labels = [];
			if ( function_exists( 'get_object_taxonomies' ) ) {
				foreach ( get_object_taxonomies( $key, 'objects' ) as $taxonomy ) {
					$labels[] = $taxonomy->label;
				}
			} else {
				$labels = is_array( $payload['taxonomies'] ?? null ) ? array_filter( $payload['taxonomies'], 'is_string' ) : [];
			}
			$out[ $key ] = implode( ', ', array_filter( $labels ) );
		}

		return $out;
	}

	/** @param list<array<string,mixed>> $definitions @return array<string,list<array{label:string,url:string,count:int}>> */
	public static function taxonomyLinks( array $definitions ): array {
		$out = [];
		foreach ( $definitions as $definition ) {
			$payload = is_array( $definition['payload'] ?? null ) ? $definition['payload'] : [];
			$key = is_string( $payload['post_type_key'] ?? null ) ? $payload['post_type_key'] : '';
			if ( $key === '' ) {
				continue;
			}
			$items = [];
			foreach ( function_exists( 'get_object_taxonomies' ) ? get_object_taxonomies( $key, 'objects' ) : [] as $taxonomy ) {
				$count = function_exists( 'get_terms' )
					? get_terms(
						[
							'taxonomy'   => $taxonomy->name,
							'hide_empty' => false,
							'fields'     => 'count',
						]
					)
					: 0;
				$url   = add_query_arg(
					[
						'taxonomy' => $taxonomy->name,
						'post_type' => $key,
					],
					admin_url( 'edit-tags.php' )
				);
				$items[] = [
					'label' => (string) $taxonomy->label,
					'url'   => $url,
					'count' => is_numeric( $count ) ? (int) $count : 0,
				];
			}
			$out[ $key ] = $items;
		}
		return $out;
	}

	/** @param list<array<string,mixed>> $definitions @return array<string,int> */
	private static function postCounts( array $definitions ): array {
		$counts = [];
		foreach ( $definitions as $definition ) {
			$key = is_string( $definition['payload']['post_type_key'] ?? null ) ? $definition['payload']['post_type_key'] : '';
			if ( $key === '' || ! function_exists( 'wp_count_posts' ) ) {
				continue;
			}
			$statuses = wp_count_posts( $key );
			$counts[ $key ] = is_object( $statuses ) ? array_sum( array_map( 'intval', get_object_vars( $statuses ) ) ) : 0;
		}
		return $counts;
	}

	public static function statusPill( string $status ): string {
		$tones = [
			'published' => 'running',
			'draft'     => 'waiting',
			'disabled'  => 'off',
			'archived'  => 'locked',
		];

		$label = match ( $status ) {
			'published' => __( 'Active', 'wpessential' ),
			'disabled'  => __( 'Inactive', 'wpessential' ),
			default     => ucfirst( $status ),
		};
		return StatusPill::render( $tones[ $status ] ?? 'off', $label );
	}

	/** @param array<string,mixed> $definition */
	private function renderDefinitionRow( array $definition ): void {
		$payload  = is_array( $definition['payload'] ?? null ) ? $definition['payload'] : [];
		$id       = is_string( $definition['id'] ?? null ) ? $definition['id'] : '';
		$name     = is_string( $payload['name'] ?? null ) ? $payload['name'] : '';
		$key      = is_string( $payload['post_type_key'] ?? null ) ? $payload['post_type_key'] : '';
		$status   = is_string( $definition['status'] ?? null ) ? $definition['status'] : '';
		$revision = is_int( $definition['revision'] ?? null ) ? $definition['revision'] : 0;
		echo '<tr data-wpessential-cpt-row="' . esc_attr( $id ) . '">';
		echo '<td data-wpe-column="name"><strong>' . esc_html( $name ) . '</strong>' . ( $status === 'disabled' ? ' <span class="wpe-ui-inactive-badge">' . Icon::render( 'eye-off', 16 ) . esc_html__( 'Inactive', 'wpessential' ) . '</span>' : '' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Icon::render() returns trusted SVG markup.
		echo '<div class="wpe-ui-row-actions"><button type="button" data-wpessential-cpt-edit="' . esc_attr( $id ) . '">' . esc_html__( 'Edit', 'wpessential' ) . '</button> <span aria-hidden="true">|</span> ';
		if ( $status === 'published' ) {
			echo '<button type="button" data-wpessential-cpt-status="disabled" data-wpessential-cpt-id="' . esc_attr( $id ) . '">' . esc_html__( 'Deactivate', 'wpessential' ) . '</button> <span aria-hidden="true">|</span> ';
		} else {
			echo '<button type="button" data-wpessential-cpt-status="published" data-wpessential-cpt-id="' . esc_attr( $id ) . '">' . esc_html__( 'Activate', 'wpessential' ) . '</button> <span aria-hidden="true">|</span> ';
		}
		if ( $status !== 'archived' ) {
			echo '<button type="button" data-wpessential-cpt-status="archived" data-wpessential-cpt-id="' . esc_attr( $id ) . '">' . esc_html__( 'Archive', 'wpessential' ) . '</button>';
		}
		echo '</div></td>';
		echo '<td data-wpe-column="description">' . esc_html( is_string( $payload['description'] ?? null ) ? $payload['description'] : '' ) . '</td><td data-wpe-column="key"><code>' . esc_html( $key ) . '</code></td>';
		echo '<td data-wpe-column="taxonomies">' . esc_html( self::taxonomyLabels( [ $definition ] )[ $key ] ?? '' ) . '</td><td data-wpe-column="fields">—</td>';
		$count = function_exists( 'wp_count_posts' ) ? wp_count_posts( $key ) : null;
		echo '<td data-wpe-column="posts">' . esc_html( (string) ( is_object( $count ) ? array_sum( array_map( 'intval', get_object_vars( $count ) ) ) : 0 ) ) . '</td><td data-wpe-column="revision">' . esc_html( (string) $revision ) . '</td>';
		echo '<td data-wpe-column="by">' . esc_html( is_string( $definition['created_by'] ?? null ) ? $definition['created_by'] : '—' ) . '</td><td data-wpe-column="status">' . self::statusPill( $status ) . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StatusPill escapes its label.
		echo '<td data-wpe-column="date">' . esc_html( is_string( $definition['updated_at'] ?? null ) ? $definition['updated_at'] : '—' ) . '</td><td data-wpe-column="created">' . esc_html( is_string( $definition['created_at'] ?? null ) ? $definition['created_at'] : '—' ) . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StatusPill escapes.
		echo '</tr>';
	}

	private function renderTextField(
		string $id,
		string $label,
		string $field,
		string $placeholder,
		bool $required,
		string $help = '',
	): void {
		$html = Field::input(
			$id,
			$label,
			[
				'class'                      => 'regular-text',
				'data-wpessential-cpt-field' => $field,
				'data-wpe-counter-target'    => in_array( $field, [ 'name', 'singular_name' ], true ) ? '20' : null,
				'placeholder'                => $placeholder,
				'required'                   => $required,
			],
			$help
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
	}

	private function renderTextareaField( string $id, string $label, string $field, string $help = '' ): void {
		$control = '<textarea id="' . esc_attr( $id ) . '" class="regular-text" rows="3" data-wpessential-cpt-field="' . esc_attr( $field ) . '"></textarea>';
		echo Field::wrap( $id, $label, $control, $help ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped control and Field wrapper.
	}

	private function renderCheckbox( string $id, string $label, bool $checkedByDefault, bool $switch = true ): void {
		echo Check::render( $label, [ 'id' => $id ], $checkedByDefault, $switch ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
	}

	/** @return array<string,string> */
	private function adminMenuChoices(): array {
		$choices = [
			''      => __( 'Default (as admin screens)', 'wpessential' ),
			'false' => __( 'No menu', 'wpessential' ),
		];
		global $menu;
		if ( is_array( $menu ?? null ) ) {
			foreach ( $menu as $item ) {
				if ( ! is_array( $item ) || ! is_string( $item[2] ?? null ) || $item[2] === '' || str_starts_with( $item[2], 'separator' ) ) {
					continue;
				}
				$choices[ $item[2] ] = wp_strip_all_tags( (string) ( $item[0] ?? $item[2] ) );
			}
		}
		return $choices;
	}

	/** @return array{list<array<string,mixed>>,?string} */
	private function readDefinitions(): array {
		try {
			$current = $this->contexts->current();
			$context = new ExecutionContext(
				principal: $current->principal,
				siteId: $current->siteId,
				channel: ExecutionChannel::Ui,
				networkId: $current->networkId,
				correlationId: $current->correlationId,
			);
			$result  = $this->abilities->execute( 'wpessential/cpt/list', [], $context );
			if ( ! is_array( $result ) || ! is_array( $result['definitions'] ?? null ) ) {
				return [ [], __( 'The Custom Post Type list returned an invalid response.', 'wpessential' ) ];
			}

			$definitions = [];
			foreach ( $result['definitions'] as $definition ) {
				if ( ! is_array( $definition ) ) {
					return [ [], __( 'The Custom Post Type list returned an invalid response.', 'wpessential' ) ];
				}
				$definitions[] = $definition;
			}

			return [ $definitions, null ];
		} catch ( Throwable ) {
			return [ [], __( 'Custom Post Type definitions could not be loaded.', 'wpessential' ) ];
		}
	}
}
