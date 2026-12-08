<?php

declare(strict_types=1);

namespace WPEssential\Modules\Taxonomies;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use Throwable;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeAdminController;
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
use WPEssential\Platform\Auth\ExecutionChannel;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\WordPress\Abilities\WordPressExecutionContextFactory;
use WPEssential\Platform\WordPress\Ajax\AjaxDispatcher;
use WPEssential\Platform\WordPress\Registrations\TaxonomyRuntimeProviderRegistry;

final class TaxonomyAdminController {

	public const PAGE_SLUG   = 'wpessential-taxonomy';
	public const LIST_SLUG   = 'wpessential-taxonomies';
	private const CAPABILITY = 'manage_options';

	/** @var list<string> */
	private array $hookSuffixes = [];

	public function __construct(
		private readonly AbilityRegistry $abilities,
		private readonly WordPressExecutionContextFactory $contexts,
		private readonly AjaxDispatcher $ajax,
		private readonly AdminAssetManifest $assets,
		private readonly TaxonomyObjectTypeCatalog $objectTypes,
		private readonly TaxonomyRuntimeProviderRegistry $runtimeProviders,
		private readonly string $ajaxAction,
		private readonly ?ExistingTaxonomyOverrides $existing = null,
	) {
		if ( trim( $this->ajaxAction ) === '' ) {
			throw new InvalidArgumentException( 'Taxonomy admin AJAX action cannot be blank.' );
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
		$hooks              = [
			add_submenu_page(
				PlatformAdminController::PAGE_SLUG,
				__( 'Taxonomies', 'wpessential' ),
				__( 'Taxonomies', 'wpessential' ),
				self::CAPABILITY,
				self::LIST_SLUG,
				[ $this, 'renderList' ],
			),
			add_submenu_page(
				'options.php',
				__( 'Edit taxonomy', 'wpessential' ),
				__( 'Edit taxonomy', 'wpessential' ),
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
		$entry = $this->assets->entry( 'taxonomy', 'taxonomy-admin' );
		if ( $entry === null ) {
			return;
		}
		$version = $entry['version'] ?? ( defined( 'WPE_VERSION' ) ? (string) WPE_VERSION : null );
		foreach ( $entry['styles'] as $index => $style ) {
			wp_enqueue_style( 'wpessential-taxonomy-admin-' . $index, $style, [], $version );
		}
		wp_enqueue_script(
			'wpessential-taxonomy-admin',
			$entry['script'],
			$entry['dependencies'],
			$version,
			true,
		);
		if ( function_exists( 'wp_script_add_data' ) ) {
			wp_script_add_data( 'wpessential-taxonomy-admin', 'strategy', 'defer' );
		}
	}

	public function renderList(): void {
		$this->render( 'list' );
	}

	public function render( string $view = 'editor' ): void {
		if ( ! function_exists( 'current_user_can' ) || ! current_user_can( self::CAPABILITY ) ) {
			if ( function_exists( 'wp_die' ) ) {
				wp_die(
					esc_html__( 'You are not allowed to manage WPEssential taxonomies.', 'wpessential' ),
					esc_html__( 'WPEssential', 'wpessential' ),
					[ 'response' => 403 ],
				);
			}
			return;
		}

		[$definitions, $readError] = $this->readDefinitions();
		$objectTypes               = $this->objectTypes->entries();
		$bootstrap                 = [
			'surface'     => 'taxonomies',
			'argumentSchemas' => $this->runtimeProviders->argumentSchemaCatalog(),
			'ajaxUrl'     => function_exists( 'admin_url' ) ? admin_url( 'admin-ajax.php' ) : '',
			'ajaxAction'  => $this->ajaxAction,
			'routes'      => [
				'exportPhp' => [
					'type'  => 'taxonomy.export_php',
					'nonce' => $this->ajax->createNonce( 'taxonomy.export_php' ),
				],
				'emailPhp' => [
					'type'  => 'taxonomy.email_php',
					'nonce' => $this->ajax->createNonce( 'taxonomy.email_php' ),
				],
				'revisionInfo' => [
					'type'  => 'taxonomy.revision_info',
					'nonce' => $this->ajax->createNonce( 'taxonomy.revision_info' ),
				],
				'restoreRevision' => [
					'type'  => 'taxonomy.restore_revision',
					'nonce' => $this->ajax->createNonce( 'taxonomy.restore_revision' ),
				],
				'list'     => [
					'type'  => 'taxonomy.list',
					'nonce' => $this->ajax->createNonce( 'taxonomy.list' ),
				],
				'validate' => [
					'type'  => 'taxonomy.validate',
					'nonce' => $this->ajax->createNonce( 'taxonomy.validate' ),
				],
				'save'     => [
					'type'  => 'taxonomy.save',
					'nonce' => $this->ajax->createNonce( 'taxonomy.save' ),
				],
				'status'   => [
					'type'  => 'taxonomy.status',
					'nonce' => $this->ajax->createNonce( 'taxonomy.status' ),
				],
				'delete'   => [
					'type'  => 'taxonomy.delete',
					'nonce' => $this->ajax->createNonce( 'taxonomy.delete' ),
				],
				'trash'    => [
					'type'  => 'taxonomy.trash',
					'nonce' => $this->ajax->createNonce( 'taxonomy.trash' ),
				],
				'restore'  => [
					'type'  => 'taxonomy.restore',
					'nonce' => $this->ajax->createNonce( 'taxonomy.restore' ),
				],
				'lock'     => [
					'type'  => 'taxonomy.lock',
					'nonce' => $this->ajax->createNonce( 'taxonomy.lock' ),
				],
			],
			'definitions' => $definitions,
			'view'        => $view,
			'listUrl'     => AdminUrl::page( self::LIST_SLUG ),
			'editorUrl'   => AdminUrl::page( self::PAGE_SLUG ),
			'objectTypes' => $objectTypes,
		];
		$json                      = function_exists( 'wp_json_encode' )
			? wp_json_encode( $bootstrap, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT )
			: json_encode( $bootstrap, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
		$json                      = is_string( $json ) ? $json : '{}';

		echo '<div class="wrap wpe-ui wpessential-admin-wrap">';
		echo Shell::topbar( self::PAGE_SLUG ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit component escapes its own output.
		echo '<section id="wpessential-taxonomy-root" class="wpe-ui-builder" data-wpessential-surface="taxonomies" aria-labelledby="wpessential-taxonomy-title">';
		echo '<div class="wpe-ui-page-header"><div><p class="wpe-ui-eyebrow">' . esc_html__( 'Content modeling', 'wpessential' ) . '</p>';
		echo '<div class="wpe-ui-page-title-row"><h1 id="wpessential-taxonomy-title">' . esc_html__( 'Taxonomies', 'wpessential' ) . '</h1>';
		if ( $view === 'list' ) {
			echo Check::render( __( 'All', 'wpessential' ), [ 'id' => 'wpessential-taxonomy-show-default' ], true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit component escapes output.
			$addNewUrl = add_query_arg( 'wpe-new-taxonomy', '1', AdminUrl::page( self::PAGE_SLUG ) );
			$controls  = '<div class="wpe-ui-list-heading__actions wpe-ui-page-header__actions">';
			$controls .= '<a class="wpe-ui-button wpe-ui-button--primary" href="' . esc_url( $addNewUrl ) . '" title="' . esc_attr__( 'Add New', 'wpessential' ) . '">' . Icon::render( 'plus', 16 ) . esc_html__( 'Add New', 'wpessential' ) . '</a>';
			$controls .= '<span class="wpe-ui-icon-tooltip">' . Button::button(
				'',
				'ghost',
				[
					'id'         => 'wpessential-taxonomy-refresh',
					'class'      => 'wpe-ui-button--icon',
					'aria-label' => __( 'Refresh', 'wpessential' ),
					'aria-describedby' => 'wpessential-taxonomy-refresh-tip',
				],
				false,
				'refresh',
			) . '<span id="wpessential-taxonomy-refresh-tip" role="tooltip">' . esc_html__( 'Refresh', 'wpessential' ) . '</span></span>';
			$importUrl = add_query_arg( 'wpe-taxonomy-import', '1', AdminUrl::page( self::PAGE_SLUG ) );
			$controls .= '<span class="wpe-ui-icon-tooltip"><a class="wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon" href="' . esc_url( $importUrl ) . '" aria-label="' . esc_attr__( 'Import CPT UI taxonomy JSON', 'wpessential' ) . '" aria-describedby="wpessential-taxonomy-import-tip">' . Icon::render( 'upload', 18 ) . '</a><span id="wpessential-taxonomy-import-tip" role="tooltip">' . esc_html__( 'Import taxonomy JSON', 'wpessential' ) . '</span></span>';
			$controls .= '<span class="wpe-ui-icon-tooltip"><button type="button" class="wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon" id="wpessential-taxonomy-table-settings" aria-label="' . esc_attr__( 'Table settings', 'wpessential' ) . '" aria-describedby="wpessential-taxonomy-settings-tip" aria-expanded="false">' . Icon::render( 'cog', 18 ) . '</button><span id="wpessential-taxonomy-settings-tip" role="tooltip">' . esc_html__( 'Settings', 'wpessential' ) . '</span></span>';
			$controls .= '<aside id="wpessential-taxonomy-table-settings-panel" hidden></aside></div>';
			echo $controls; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Icon and Button components escape their text and attributes.
		}
		$action = $view === 'list'
			? ''
			: '<a class="wpe-ui-button wpe-ui-button--ghost wpe-ui-builder-back" href="' . esc_url( AdminUrl::page( self::LIST_SLUG ) ) . '">' . Icon::render( 'back', 20 ) . esc_html__( 'All taxonomies', 'wpessential' ) . '</a>';
		echo $action . '</div><p class="wpe-ui-page-header__desc">' . esc_html__( 'Create and manage WPEssential taxonomies. Object-type links are saved only through the taxonomy definition, so there is one source of truth.', 'wpessential' ) . '</p></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		if ( $readError !== null ) {
			echo '<div class="notice notice-error inline" role="alert"><p>' . esc_html( $readError ) . '</p></div>';
		}
		echo '<div id="wpessential-taxonomy-notice" class="notice inline wpessential-cpt-notice" role="status" aria-live="polite" hidden><p></p></div>';
		echo '<div class="wpe-ui-builder__layout wpe-ui-builder__layout--' . esc_attr( $view ) . '">';
		if ( $view === 'list' ) {
			$this->existing?->renderPage();
			$this->renderDefinitions( $definitions );
		} else {
			$this->renderEditor( $objectTypes );
		}
		echo '</div>';
		echo '<noscript><p class="notice notice-warning inline">' . esc_html__( 'JavaScript is required to create or change Taxonomy definitions. Existing definitions remain readable in the table.', 'wpessential' ) . '</p></noscript>';
		echo '</section>';
		echo '<script id="wpessential-taxonomy-bootstrap" type="application/json">' . $json . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON encoded with JSON_HEX_* flags.
		echo '</div>';
	}

	/** @param list<array{key:string,label:string,source:string,status:string,runtime_registered:bool}> $objectTypes */
	private function renderEditor( array $objectTypes ): void {
		$isNew = isset( $_GET['wpe-new-taxonomy'] ) && sanitize_key( wp_unslash( (string) $_GET['wpe-new-taxonomy'] ) ) === '1'; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only selects the initial editor status; no write is performed.
		echo '<section class="wpessential-cpt-panel wpe-ui-panel wpe-ui-builder__editor" aria-labelledby="wpessential-taxonomy-editor-title">';
		echo '<form id="wpessential-taxonomy-form">';
		echo '<div class="wpe-ui-panel__head"><span class="wpe-ui-icon">' . Icon::render( 'tag', 20 ) . '</span><h2 id="wpessential-taxonomy-editor-title">' . esc_html__( 'Add taxonomy', 'wpessential' ) . '</h2></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo '<input type="hidden" id="wpessential-taxonomy-id" value="">';
		echo '<input type="hidden" id="wpessential-taxonomy-revision" value="">';

		$this->renderTierNavigation();

		echo '<h3 class="wpe-ui-builder__section">' . esc_html__( 'Basics', 'wpessential' ) . '</h3>';
		echo '<div class="wpessential-cpt-grid wpe-ui-field-grid">';
		$this->renderTextField( 'wpessential-taxonomy-name', __( 'Plural name', 'wpessential' ), 'name', 'Genres', true );
		$this->renderTextField( 'wpessential-taxonomy-singular', __( 'Singular name', 'wpessential' ), 'singular_name', 'Genre', true );
		$this->renderTextField( 'wpessential-taxonomy-key', __( 'Taxonomy key', 'wpessential' ), 'taxonomy_key', 'book_genre', true, __( 'Filled in from the singular name. Lowercase, up to 32 characters; it cannot change after saving.', 'wpessential' ) );
		$this->renderObjectTypeSelector( $objectTypes );
		$this->renderTextareaField( 'wpessential-taxonomy-description', __( 'Description', 'wpessential' ), 'description' );
		echo '</div>';

		echo '<fieldset class="wpessential-cpt-options wpessential-cpt-options--taxonomy-visibility wpe-ui-checks"><legend class="wpe-ui-builder__section">' . esc_html__( 'Essential behavior', 'wpessential' ) . '</legend>';
		$this->renderCheckbox( 'wpessential-taxonomy-public', __( 'Public', 'wpessential' ), true );
		$this->renderCheckbox( 'wpessential-taxonomy-rest', __( 'Show in REST API', 'wpessential' ), true );
		$this->renderCheckbox( 'wpessential-taxonomy-hierarchical', __( 'Hierarchical', 'wpessential' ), false );
		$this->renderCheckbox( 'wpessential-taxonomy-admin-column', __( 'Show admin column', 'wpessential' ), false );
		$this->renderOptionalBooleanSelect(
			'wpessential-taxonomy-show-ui',
			__( 'Show Admin UI', 'wpessential' ),
			'show_ui',
		);
		echo '</fieldset>';

		echo '<fieldset class="wpessential-cpt-options wpe-ui-checks"><legend class="screen-reader-text">' . esc_html__( 'Protection', 'wpessential' ) . '</legend>';
		$protection = Field::select(
			'wpessential-taxonomy-locked',
			__( 'Protection', 'wpessential' ),
			[
				''       => __( 'Unlocked', 'wpessential' ),
				'locked' => __( 'Locked', 'wpessential' ),
			],
			'',
			[],
			__( 'Locked entries cannot be deleted or moved to the Trash until they are unlocked.', 'wpessential' )
		);
		echo $protection; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Field component escapes its labels, options, and attributes.
		echo '</fieldset>';

		$this->renderLabelEditor();
		$this->renderAdvancedVisibility();
		$this->renderExpertBoundary();
		echo '<section id="wpessential-taxonomy-argument-schemas" data-wpessential-taxonomy-tier-min="expert" hidden aria-label="' . esc_attr__( 'Plugin registered taxonomy arguments', 'wpessential' ) . '"></section>';

		echo '<p class="wpe-ui-field"><label for="wpessential-taxonomy-status">' . esc_html__( 'Status', 'wpessential' ) . '</label>';
		echo '<select id="wpessential-taxonomy-status">';
		foreach ( [
			'draft'     => __( 'Draft', 'wpessential' ),
			'published' => __( 'Active', 'wpessential' ),
			'disabled'  => __( 'Inactive', 'wpessential' ),
			'archived'  => __( 'Archived', 'wpessential' ),
		] as $value => $label ) {
				echo '<option value="' . esc_attr( $value ) . '"' . selected( $isNew ? $value === 'draft' : $value === 'published', true, false ) . '>' . esc_html( $label ) . '</option>';
		}
		echo '</select></p>';

		echo '<div id="wpessential-taxonomy-validation" class="wpessential-cpt-validation" role="status" aria-live="polite" aria-labelledby="wpessential-taxonomy-validation-title" hidden>';
		echo '<h3 id="wpessential-taxonomy-validation-title">' . esc_html__( 'Validation report', 'wpessential' ) . '</h3>';
		echo '<p data-wpessential-taxonomy-validation-summary></p>';
		echo '<ul data-wpessential-taxonomy-validation-issues></ul>';
		echo '</div>';

		echo '<div class="wpe-ui-builder__actions">';
		$html = Button::button(
			__( 'Cancel edit', 'wpessential' ),
			'ghost',
			[
				'id'     => 'wpessential-taxonomy-cancel',
				'hidden' => true,
			]
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo Button::button( __( 'Validate', 'wpessential' ), 'secondary', [ 'id' => 'wpessential-taxonomy-validate' ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		$html = Button::button(
			__( 'Save taxonomy', 'wpessential' ),
			'primary',
			[
				'type' => 'submit',
				'id'   => 'wpessential-taxonomy-save',
			]
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
		echo '</div></form></section>';
	}

	private function renderTierNavigation(): void {
		echo Levels::render( 'taxonomy', __( 'Essential controls are shown: the settings most sites need. Advanced and Expert values you saved stay as they are.', 'wpessential' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
	}

	private function renderAdvancedVisibility(): void {
		echo '<section id="wpessential-taxonomy-tier-advanced" data-wpessential-taxonomy-tier-min="advanced" aria-labelledby="wpessential-taxonomy-advanced-title" hidden>';
		echo '<h3 id="wpessential-taxonomy-advanced-title">' . esc_html__( 'Advanced visibility & admin policy', 'wpessential' ) . '</h3>';
		echo '<fieldset class="wpessential-cpt-options wpessential-cpt-options--taxonomy-visibility"><legend class="screen-reader-text">' . esc_html__( 'Advanced visibility controls', 'wpessential' ) . '</legend>';
		$this->renderOptionalBooleanSelect( 'wpessential-taxonomy-publicly-queryable', __( 'Publicly queryable', 'wpessential' ), 'publicly_queryable' );
		$this->renderOptionalBooleanSelect( 'wpessential-taxonomy-show-in-menu', __( 'Show in menu', 'wpessential' ), 'show_in_menu' );
		$this->renderOptionalBooleanSelect( 'wpessential-taxonomy-show-in-nav-menus', __( 'Show in navigation menus', 'wpessential' ), 'show_in_nav_menus' );
		$this->renderOptionalBooleanSelect( 'wpessential-taxonomy-show-tagcloud', __( 'Show tag cloud', 'wpessential' ), 'show_tagcloud' );
		$this->renderOptionalBooleanSelect( 'wpessential-taxonomy-show-in-quick-edit', __( 'Show in quick edit', 'wpessential' ), 'show_in_quick_edit' );
		echo '</fieldset>';
		echo '</section>';
	}

	private function renderExpertBoundary(): void {
		echo '<section id="wpessential-taxonomy-tier-expert" data-wpessential-taxonomy-tier-min="expert" aria-labelledby="wpessential-taxonomy-expert-title" hidden>';
		echo '<h3 id="wpessential-taxonomy-expert-title">' . esc_html__( 'Expert controls', 'wpessential' ) . '</h3>';
		$this->renderRuntimeProviderSelectors();
		echo '</section>';
	}

	private function renderRuntimeProviderSelectors(): void {
		$catalog = $this->runtimeProviders->catalog();
		$slots   = [
			'rest_controller'   => __( 'REST controller provider', 'wpessential' ),
			'meta_box'          => __( 'Meta-box provider', 'wpessential' ),
			'meta_box_sanitize' => __( 'Meta-box sanitizer provider', 'wpessential' ),
			'term_count'        => __( 'Term-count provider', 'wpessential' ),
		];

		echo '<section id="wpessential-taxonomy-runtime-providers" aria-labelledby="wpessential-taxonomy-runtime-providers-title">';
		echo '<h4 id="wpessential-taxonomy-runtime-providers-title">' . esc_html__( 'Controlled runtime providers', 'wpessential' ) . '</h4>';

		foreach ( $slots as $slot => $label ) {
			$id      = 'wpessential-taxonomy-provider-' . str_replace( '_', '-', $slot );
			$stateId = $id . '-state';
			$entries = is_array( $catalog[ $slot ] ?? null ) ? $catalog[ $slot ] : [];
			echo '<p><label for="' . esc_attr( $id ) . '"><strong>' . esc_html( $label ) . '</strong></label><br>';
			echo '<select id="' . esc_attr( $id ) . '" data-wpessential-taxonomy-runtime-provider="' . esc_attr( $slot ) . '" aria-describedby="' . esc_attr( $stateId ) . '">';
			echo '<option value="">' . esc_html__( 'WordPress default', 'wpessential' ) . '</option>';
			foreach ( $entries as $entry ) {
				$providerId = is_string( $entry['id'] ?? null ) ? $entry['id'] : '';
				if ( $providerId === '' ) {
					continue;
				}
				$available = ( $entry['available'] ?? false ) === true;
				$health    = $available ? __( 'available', 'wpessential' ) : __( 'unavailable', 'wpessential' );
				echo '<option value="' . esc_attr( $providerId ) . '" data-wpessential-taxonomy-provider-available="' . ( $available ? 'true' : 'false' ) . '"' . ( $available ? '' : ' disabled' ) . '>';
				echo esc_html( $providerId . ' — ' . $health );
				echo '</option>';
			}
			echo '</select><br>';
			echo '<span id="' . esc_attr( $stateId ) . '" class="description" data-wpessential-taxonomy-provider-state="' . esc_attr( $slot ) . '" role="status" aria-live="polite">' . esc_html__( 'WordPress default', 'wpessential' ) . '</span></p>';
		}
		echo '</section>';
	}

	private function renderOptionalBooleanSelect(
		string $id,
		string $label,
		string $field,
	): void {
		$stateId = $id . '-state';
		echo '<p><label for="' . esc_attr( $id ) . '"><strong>' . esc_html( $label ) . '</strong></label><br>';
		echo '<select id="' . esc_attr( $id ) . '" data-wpessential-taxonomy-optional-bool="' . esc_attr( $field ) . '" aria-describedby="' . esc_attr( $stateId ) . '">';
		echo '<option value="inherit">' . esc_html__( 'Default / inherit', 'wpessential' ) . '</option>';
		echo '<option value="true">' . esc_html__( 'Enabled', 'wpessential' ) . '</option>';
		echo '<option value="false">' . esc_html__( 'Disabled', 'wpessential' ) . '</option>';
		echo '</select> ';
		echo '<span id="' . esc_attr( $stateId ) . '" class="description" data-wpessential-taxonomy-inheritance-state="' . esc_attr( $field ) . '">' . esc_html__( 'Default / inherited', 'wpessential' ) . '</span></p>';
	}

	private function renderLabelEditor(): void {
		echo '<details id="wpessential-taxonomy-labels">';
		echo '<summary><strong>' . esc_html__( 'Customize labels', 'wpessential' ) . '</strong></summary>';
		echo '<fieldset class="wpessential-cpt-options"><legend class="screen-reader-text">' . esc_html__( 'Adaptive label generation', 'wpessential' ) . '</legend>';
		$this->renderCheckbox( 'wpessential-taxonomy-automatic-labels', __( 'Generate adaptive labels automatically', 'wpessential' ), true );
		echo ' <span class="description" data-wpessential-taxonomy-label-generation-state aria-live="polite"></span>';
		echo '</fieldset>';
		echo '<div class="wpessential-cpt-grid" data-wpessential-taxonomy-label-fields>';
		foreach ( $this->labelFields() as $key => $label ) {
			$id             = 'wpessential-taxonomy-label-' . str_replace( '_', '-', $key );
			$stateId        = $id . '-state';
			$generationMode = TaxonomyLabelPolicy::generationMode( $key );
			/* translators: %s: label name. */
			$resetLabel = sprintf( __( 'Reset %s', 'wpessential' ), $label );
			echo '<p data-wpessential-taxonomy-label-row="' . esc_attr( $key ) . '">';
			echo '<label for="' . esc_attr( $id ) . '"><strong>' . esc_html( $label ) . '</strong> <code>' . esc_html( $key ) . '</code></label><br>';
			echo '<input class="regular-text" type="text" id="' . esc_attr( $id ) . '" data-wpessential-taxonomy-label-field="' . esc_attr( $key ) . '" data-wpessential-taxonomy-label-generation="' . esc_attr( $generationMode ) . '" aria-describedby="' . esc_attr( $stateId ) . '"> ';
			echo '<button type="button" class="button-link" data-wpessential-taxonomy-label-reset="' . esc_attr( $key ) . '" aria-controls="' . esc_attr( $id ) . '" aria-label="' . esc_attr( $resetLabel ) . '">' . esc_html__( 'Reset', 'wpessential' ) . '</button><br>';
			echo '<span id="' . esc_attr( $stateId ) . '" class="description" data-wpessential-taxonomy-label-state="' . esc_attr( $key ) . '"></span>';
			echo '</p>';
		}
		echo '</div>';
		echo '<p><button type="button" class="button" id="wpessential-taxonomy-label-reset-all">' . esc_html__( 'Reset all label overrides', 'wpessential' ) . '</button></p>';
		echo '</details>';
	}

	/** @return array<string,string> */
	private function labelFields(): array {
		$labels = [
			'name'                       => __( 'Plural name', 'wpessential' ),
			'singular_name'              => __( 'Singular name', 'wpessential' ),
			'menu_name'                  => __( 'Menu name', 'wpessential' ),
			'search_items'               => __( 'Search items', 'wpessential' ),
			'popular_items'              => __( 'Popular items', 'wpessential' ),
			'all_items'                  => __( 'All items', 'wpessential' ),
			'parent_item'                => __( 'Parent item', 'wpessential' ),
			'parent_item_colon'          => __( 'Parent item with colon', 'wpessential' ),
			'name_field_description'     => __( 'Name field description', 'wpessential' ),
			'slug_field_description'     => __( 'Slug field description', 'wpessential' ),
			'parent_field_description'   => __( 'Parent field description', 'wpessential' ),
			'desc_field_description'     => __( 'Description field description', 'wpessential' ),
			'edit_item'                  => __( 'Edit item', 'wpessential' ),
			'view_item'                  => __( 'View item', 'wpessential' ),
			'update_item'                => __( 'Update item', 'wpessential' ),
			'add_new_item'               => __( 'Add new item', 'wpessential' ),
			'new_item_name'              => __( 'New item name', 'wpessential' ),
			'template_name'              => __( 'Template name', 'wpessential' ),
			'separate_items_with_commas' => __( 'Separate items with commas', 'wpessential' ),
			'add_or_remove_items'        => __( 'Add or remove items', 'wpessential' ),
			'choose_from_most_used'      => __( 'Choose from most used', 'wpessential' ),
			'not_found'                  => __( 'Not found', 'wpessential' ),
			'no_terms'                   => __( 'No terms', 'wpessential' ),
			'filter_by_item'             => __( 'Filter by item', 'wpessential' ),
			'items_list_navigation'      => __( 'Items list navigation', 'wpessential' ),
			'items_list'                 => __( 'Items list', 'wpessential' ),
			'most_used'                  => __( 'Most used', 'wpessential' ),
			'back_to_items'              => __( 'Back to items', 'wpessential' ),
			'item_link'                  => __( 'Item link', 'wpessential' ),
			'item_link_description'      => __( 'Item link description', 'wpessential' ),
		];

		$ordered = [];
		foreach ( TaxonomyLabelPolicy::overrideKeys() as $key ) {
			$ordered[ $key ] = $labels[ $key ] ?? ucwords( str_replace( '_', ' ', $key ) );
		}
		return $ordered;
	}

	/** @param list<array{key:string,label:string,source:string,status:string,runtime_registered:bool}> $objectTypes */
	private function renderObjectTypeSelector( array $objectTypes ): void {
		$options = [];
		foreach ( $objectTypes as $objectType ) {
			$key    = $objectType['key'];
			$source = $objectType['source'] === 'wpessential' ? __( 'WPEssential', 'wpessential' ) : __( 'WordPress/runtime', 'wpessential' );
			$status = $objectType['runtime_registered']
				? __( 'registered', 'wpessential' )
				/* translators: %s: definition status. */
				: sprintf( __( 'definition status: %s', 'wpessential' ), $objectType['status'] );
			$options[ $key ] = $objectType['label'] . ' (' . $key . '; ' . $source . '; ' . $status . ')';
		}
		$select = '<select id="wpessential-taxonomy-object-types" multiple data-wpe-multiselect data-wpe-search data-wpessential-taxonomy-object-types>';
		foreach ( $options as $key => $label ) {
			$select .= '<option value="' . esc_attr( $key ) . '"' . selected( $key, 'post', false ) . '>' . esc_html( $label ) . '</option>';
		}
		$select .= '</select>';
		echo Field::wrap( 'wpessential-taxonomy-object-types', __( 'Linked post types', 'wpessential' ), $select, __( 'Search and select one or more post types for this taxonomy.', 'wpessential' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Field wrapper receives escaped control markup.
		$extraField = Field::input(
			'wpessential-taxonomy-object-types-extra',
			__( 'Additional/external post type keys', 'wpessential' ),
			[
				'class'       => 'regular-text',
				'placeholder' => 'external_book, legacy_item',
			],
			__( 'Comma-separated keys for post types not listed above.', 'wpessential' )
		);
		echo $extraField; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Field component escapes all generated markup and attributes.
	}

	/** @param list<array<string,mixed>> $definitions */
	private function renderDefinitions( array $definitions ): void {
		echo '<section class="wpessential-cpt-panel wpe-ui-panel wpe-ui-panel--flush wpe-ui-builder__list" aria-labelledby="wpessential-taxonomy-list-title">';
		echo '<span id="wpessential-taxonomy-list-title" class="screen-reader-text">' . esc_html__( 'Taxonomy definitions', 'wpessential' ) . '</span>';
		echo '<table class="widefat striped" id="wpessential-taxonomy-table" data-wpessential-post-type-labels="' . esc_attr( (string) wp_json_encode( self::postTypeLabels() ) ) . '" data-wpessential-post-type-links="' . esc_attr( (string) wp_json_encode( self::postTypeLinks() ) ) . '" data-wpessential-taxonomy-counts="' . esc_attr( (string) wp_json_encode( self::termCounts( $definitions ) ) ) . '">';
		echo '<thead><tr><th data-wpe-column="name" scope="col">Name</th><th data-wpe-column="description" scope="col">Description</th><th data-wpe-column="key" scope="col">Key</th><th data-wpe-column="types" scope="col">Post Types</th><th data-wpe-column="fields" scope="col">Field Group</th><th data-wpe-column="terms" scope="col">Terms</th><th data-wpe-column="revision" scope="col">Revision</th><th data-wpe-column="by" scope="col">By</th><th data-wpe-column="status" scope="col">Status</th><th data-wpe-column="date" scope="col">Date</th><th data-wpe-column="created" scope="col">Created At</th></tr></thead>';
		echo '<tbody id="wpessential-taxonomy-rows">';
		foreach ( $definitions as $definition ) {
			$this->renderDefinitionRow( $definition );
		}
		// WordPress, theme and plugin ones sit in the same table, locked against deletion.
		$this->existing?->renderRows( array_values( array_filter( array_map( static fn ( array $definition ): mixed => $definition['payload']['taxonomy_key'] ?? null, $definitions ), 'is_string' ) ) );
		echo '</tbody></table></section>';
	}

	/** @return array<string,string> Post type key => label. */
	private static function postTypeLabels(): array {
		static $labels = null;
		if ( $labels === null ) {
			$labels = [];
			foreach ( function_exists( 'get_post_types' ) ? get_post_types( [], 'objects' ) : [] as $key => $type ) {
				$labels[ (string) $key ] = $type->label;
			}
		}

		return $labels;
	}

	/** @return array<string,array{label:string,url:string,count:int}> */
	private static function postTypeLinks(): array {
		$links = [];
		foreach ( function_exists( 'get_post_types' ) ? get_post_types( [], 'objects' ) : [] as $key => $type ) {
			$counts = function_exists( 'wp_count_posts' )
				? wp_count_posts( (string) $key )
				: null;
			$links[ (string) $key ] = [
				'label' => (string) $type->label,
				'url'   => add_query_arg( 'post_type', (string) $key, admin_url( 'edit.php' ) ),
				'count' => is_object( $counts ) ? array_sum( array_map( 'intval', get_object_vars( $counts ) ) ) : 0,
			];
		}
		return $links;
	}

	/** @param list<array<string,mixed>> $definitions @return array<string,int> */
	private static function termCounts( array $definitions ): array {
		$counts = [];
		foreach ( $definitions as $definition ) {
			$key = is_string( $definition['payload']['taxonomy_key'] ?? null ) ? $definition['payload']['taxonomy_key'] : '';
			if ( $key === '' || ! function_exists( 'get_terms' ) ) {
				continue;
			}
			$count = get_terms(
				[
					'taxonomy'   => $key,
					'hide_empty' => false,
					'fields'     => 'count',
				]
			);
			$counts[ $key ] = is_numeric( $count ) ? (int) $count : 0;
		}
		return $counts;
	}

	/** @param array<string,mixed> $definition */
	private function renderDefinitionRow( array $definition ): void {
		$payload         = is_array( $definition['payload'] ?? null ) ? $definition['payload'] : [];
		$id              = is_string( $definition['id'] ?? null ) ? $definition['id'] : '';
		$name            = is_string( $payload['name'] ?? null ) ? $payload['name'] : '';
		$key             = is_string( $payload['taxonomy_key'] ?? null ) ? $payload['taxonomy_key'] : '';
		$objectTypes     = is_array( $payload['object_types'] ?? null )
			? implode( ', ', array_map( static fn ( string $type ): string => self::postTypeLabels()[ $type ] ?? $type, array_filter( $payload['object_types'], 'is_string' ) ) )
			: '';
		$status          = is_string( $definition['status'] ?? null ) ? $definition['status'] : '';
		$revision        = is_int( $definition['revision'] ?? null ) ? $definition['revision'] : 0;
		echo '<tr data-wpessential-taxonomy-row="' . esc_attr( $id ) . '">';
		echo '<td data-wpe-column="name"><strong>' . esc_html( $name ) . '</strong>' . ( $status === 'disabled' ? ' <span class="wpe-ui-inactive-badge">' . Icon::render( 'eye-off', 16 ) . esc_html__( 'Inactive', 'wpessential' ) . '</span>' : '' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Icon::render() returns trusted SVG markup.
		echo '<div class="wpe-ui-row-actions"><button type="button" data-wpessential-taxonomy-edit="' . esc_attr( $id ) . '">' . esc_html__( 'Edit', 'wpessential' ) . '</button> <span aria-hidden="true">|</span> ';
		if ( $status === 'published' ) {
			echo '<button type="button" data-wpessential-taxonomy-status="disabled" data-wpessential-taxonomy-id="' . esc_attr( $id ) . '">' . esc_html__( 'Deactivate', 'wpessential' ) . '</button> <span aria-hidden="true">|</span> ';
		} else {
			echo '<button type="button" data-wpessential-taxonomy-status="published" data-wpessential-taxonomy-id="' . esc_attr( $id ) . '">' . esc_html__( 'Activate', 'wpessential' ) . '</button> <span aria-hidden="true">|</span> ';
		}
		if ( $status !== 'archived' ) {
			echo '<button type="button" data-wpessential-taxonomy-status="archived" data-wpessential-taxonomy-id="' . esc_attr( $id ) . '">' . esc_html__( 'Archive', 'wpessential' ) . '</button>';
		}
		echo '</div></td><td data-wpe-column="description">' . esc_html( is_string( $payload['description'] ?? null ) ? $payload['description'] : '' ) . '</td>';
		echo '<td data-wpe-column="key"><code>' . esc_html( $key ) . '</code></td><td data-wpe-column="types">' . esc_html( $objectTypes ) . '</td><td data-wpe-column="fields">—</td>';
		$termCount = function_exists( 'get_terms' ) ? get_terms(
			[
				'taxonomy'   => $key,
				'hide_empty' => false,
				'fields'     => 'count',
			]
		) : 0;
		echo '<td data-wpe-column="terms">' . esc_html( is_numeric( $termCount ) ? (string) (int) $termCount : '0' ) . '</td><td data-wpe-column="revision">' . esc_html( (string) $revision ) . '</td>';
		echo '<td data-wpe-column="by">' . esc_html( is_string( $definition['created_by'] ?? null ) ? $definition['created_by'] : '—' ) . '</td><td data-wpe-column="status">' . CustomPostTypeAdminController::statusPill( $status ) . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StatusPill escapes its label.
		echo '<td data-wpe-column="date">' . esc_html( is_string( $definition['updated_at'] ?? null ) ? $definition['updated_at'] : '—' ) . '</td><td data-wpe-column="created">' . esc_html( is_string( $definition['created_at'] ?? null ) ? $definition['created_at'] : '—' ) . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StatusPill escapes.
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
				'class'                           => 'regular-text',
				'data-wpessential-taxonomy-field' => $field,
				'placeholder'                     => $placeholder,
				'required'                        => $required,
			],
			$help
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
	}

	private function renderTextareaField( string $id, string $label, string $field ): void {
		$control = '<textarea id="' . esc_attr( $id ) . '" class="regular-text" rows="3" data-wpessential-taxonomy-field="' . esc_attr( $field ) . '"></textarea>';
		echo Field::wrap( $id, $label, $control ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped control and Field wrapper.
	}

	private function renderCheckbox( string $id, string $label, bool $checkedByDefault ): void {
		echo Check::render( $label, [ 'id' => $id ], $checkedByDefault ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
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
			$result  = $this->abilities->execute( 'wpessential/taxonomy/list', [], $context );
			if ( ! is_array( $result ) || ! is_array( $result['definitions'] ?? null ) ) {
				return [ [], __( 'The Taxonomy list returned an invalid response.', 'wpessential' ) ];
			}
			$definitions = [];
			foreach ( $result['definitions'] as $definition ) {
				if ( ! is_array( $definition ) ) {
					return [ [], __( 'The Taxonomy list returned an invalid response.', 'wpessential' ) ];
				}
				$definitions[] = $definition;
			}
			return [ $definitions, null ];
		} catch ( Throwable ) {
			return [ [], __( 'Taxonomy definitions could not be loaded.', 'wpessential' ) ];
		}
	}
}
