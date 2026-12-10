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
use WPEssential\Platform\Admin\Ui\BuilderEditorScreen;
use WPEssential\Platform\Admin\Ui\Icon;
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
		if ( function_exists( 'add_filter' ) ) {
			add_filter( 'parent_file', [ $this, 'filterParentMenu' ] );
			add_filter( 'submenu_file', [ $this, 'filterSubmenuMenu' ] );
		}
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueueAssets' ] );
		add_action( 'admin_menu', [ $this, 'removeEditorSubmenu' ], 99 );
	}

	/** Keep the editor route registered without adding a duplicate sidebar item. */
	public function removeEditorSubmenu(): void {
		if ( function_exists( 'remove_submenu_page' ) ) {
			remove_submenu_page( PlatformAdminController::PAGE_SLUG, self::PAGE_SLUG );
		}
	}

	/** Keep the parent plugin menu highlighted on this hidden editor route. */
	public function filterParentMenu( string $parentFile ): string {
		return $this->isEditorRoute() ? PlatformAdminController::PAGE_SLUG : $parentFile;
	}

	/** Keep the matching builder list selected while editing an item. */
	public function filterSubmenuMenu( ?string $submenuFile ): ?string {
		return $this->isEditorRoute() ? self::LIST_SLUG : $submenuFile;
	}

	private function isEditorRoute(): bool {
		$page = isset( $_GET['page'] ) && is_string( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		return $page === self::PAGE_SLUG;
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
				PlatformAdminController::PAGE_SLUG,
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
			'surface'                => 'custom-post-types',
			'supportArgumentSchemas' => $this->runtimeProviders->supportArgumentCatalog(),
			'ajaxUrl'                => function_exists( 'admin_url' ) ? admin_url( 'admin-ajax.php' ) : '',
			'ajaxAction'             => $this->ajaxAction,
			'routes'                 => [
				'exportPhp'       => [
					'type'  => 'cpt.export_php',
					'nonce' => $this->ajax->createNonce( 'cpt.export_php' ),
				],
				'emailPhp'        => [
					'type'  => 'cpt.email_php',
					'nonce' => $this->ajax->createNonce( 'cpt.email_php' ),
				],
				'revisionInfo'    => [
					'type'  => 'cpt.revision_info',
					'nonce' => $this->ajax->createNonce( 'cpt.revision_info' ),
				],
				'restoreRevision' => [
					'type'  => 'cpt.restore_revision',
					'nonce' => $this->ajax->createNonce( 'cpt.restore_revision' ),
				],
				'importPreview'   => [
					'type'  => 'cpt.cptui_preview',
					'nonce' => $this->ajax->createNonce( 'cpt.cptui_preview' ),
				],
				'importCommit'    => [
					'type'  => 'cpt.cptui_commit',
					'nonce' => $this->ajax->createNonce( 'cpt.cptui_commit' ),
				],
				'list'            => [
					'type'  => 'cpt.list',
					'nonce' => $this->ajax->createNonce( 'cpt.list' ),
				],
				'validate'        => [
					'type'  => 'cpt.validate',
					'nonce' => $this->ajax->createNonce( 'cpt.validate' ),
				],
				'save'            => [
					'type'  => 'cpt.save',
					'nonce' => $this->ajax->createNonce( 'cpt.save' ),
				],
				'status'          => [
					'type'  => 'cpt.status',
					'nonce' => $this->ajax->createNonce( 'cpt.status' ),
				],
				'delete'          => [
					'type'  => 'cpt.delete',
					'nonce' => $this->ajax->createNonce( 'cpt.delete' ),
				],
				'trash'           => [
					'type'  => 'cpt.trash',
					'nonce' => $this->ajax->createNonce( 'cpt.trash' ),
				],
				'restore'         => [
					'type'  => 'cpt.restore',
					'nonce' => $this->ajax->createNonce( 'cpt.restore' ),
				],
				'lock'            => [
					'type'  => 'cpt.lock',
					'nonce' => $this->ajax->createNonce( 'cpt.lock' ),
				],
			],
			'definitions'            => $definitions,
			'registeredPostTypeKeys' => function_exists( 'get_post_types' ) ? array_values( get_post_types( [], 'names' ) ) : [],
			'view'                   => $view,
			'listUrl'                => AdminUrl::page( self::LIST_SLUG ),
			'editorUrl'              => AdminUrl::page( self::PAGE_SLUG ),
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
					'id'               => 'wpessential-cpt-refresh',
					'class'            => 'wpe-ui-button--icon',
					'aria-label'       => __( 'Refresh', 'wpessential' ),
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
		echo '<div class="wpe-ui-builder-loading" role="status"><span class="screen-reader-text">' . esc_html__( 'Loading editor', 'wpessential' ) . '</span><div class="wpe-ui-builder-loading__main">';
		for ( $loadingRow = 0; $loadingRow < ( $view === 'list' ? 8 : 5 ); ++$loadingRow ) {
			echo '<div class="wpe-ui-builder-loading__row"><span></span><span></span></div>';
		}
		echo '</div><div class="wpe-ui-builder-loading__sidebar"><span></span><span></span><span></span></div></div>';
		if ( $view === 'list' ) {
			$this->existing?->renderPage();
			$this->renderDefinitions( $definitions );
		} elseif ( isset( $_GET['existing'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only editor selection.
			$this->existing?->renderPage();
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
		echo BuilderEditorScreen::render( CustomPostTypeEditorConfig::make( $this->adminMenuChoices(), $this->runtimeProviders->catalog(), self::dashicons() ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Shared renderer escapes the configuration.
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
			$key     = is_string( $payload['post_type_key'] ?? null ) ? $payload['post_type_key'] : '';
			if ( $key === '' ) {
				continue;
			}
			$items = [];
			foreach ( function_exists( 'get_object_taxonomies' ) ? get_object_taxonomies( $key, 'objects' ) : [] as $taxonomy ) {
				$count   = function_exists( 'get_terms' )
					? get_terms(
						[
							'taxonomy'   => $taxonomy->name,
							'hide_empty' => false,
							'fields'     => 'count',
						]
					)
					: 0;
				$url     = add_query_arg(
					[
						'taxonomy'  => $taxonomy->name,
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
			$statuses       = wp_count_posts( $key );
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
