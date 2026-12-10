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
use WPEssential\Platform\Admin\Ui\Attributes;
use WPEssential\Platform\Admin\Ui\Button;
use WPEssential\Platform\Admin\Ui\Check;
use WPEssential\Platform\Admin\Ui\Field;
use WPEssential\Platform\Admin\Ui\BuilderEditorScreen;
use WPEssential\Platform\Admin\Ui\Icon;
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
				PlatformAdminController::PAGE_SLUG,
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
		$entry = $this->assets->entry( 'main', 'taxonomy-admin' );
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
			'surface'         => 'taxonomies',
			'argumentSchemas' => $this->runtimeProviders->argumentSchemaCatalog(),
			'ajaxUrl'         => function_exists( 'admin_url' ) ? admin_url( 'admin-ajax.php' ) : '',
			'ajaxAction'      => $this->ajaxAction,
			'routes'          => [
				'exportPhp'       => [
					'type'  => 'taxonomy.export_php',
					'nonce' => $this->ajax->createNonce( 'taxonomy.export_php' ),
				],
				'emailPhp'        => [
					'type'  => 'taxonomy.email_php',
					'nonce' => $this->ajax->createNonce( 'taxonomy.email_php' ),
				],
				'revisionInfo'    => [
					'type'  => 'taxonomy.revision_info',
					'nonce' => $this->ajax->createNonce( 'taxonomy.revision_info' ),
				],
				'restoreRevision' => [
					'type'  => 'taxonomy.restore_revision',
					'nonce' => $this->ajax->createNonce( 'taxonomy.restore_revision' ),
				],
				'list'            => [
					'type'  => 'taxonomy.list',
					'nonce' => $this->ajax->createNonce( 'taxonomy.list' ),
				],
				'validate'        => [
					'type'  => 'taxonomy.validate',
					'nonce' => $this->ajax->createNonce( 'taxonomy.validate' ),
				],
				'save'            => [
					'type'  => 'taxonomy.save',
					'nonce' => $this->ajax->createNonce( 'taxonomy.save' ),
				],
				'status'          => [
					'type'  => 'taxonomy.status',
					'nonce' => $this->ajax->createNonce( 'taxonomy.status' ),
				],
				'delete'          => [
					'type'  => 'taxonomy.delete',
					'nonce' => $this->ajax->createNonce( 'taxonomy.delete' ),
				],
				'trash'           => [
					'type'  => 'taxonomy.trash',
					'nonce' => $this->ajax->createNonce( 'taxonomy.trash' ),
				],
				'restore'         => [
					'type'  => 'taxonomy.restore',
					'nonce' => $this->ajax->createNonce( 'taxonomy.restore' ),
				],
				'lock'            => [
					'type'  => 'taxonomy.lock',
					'nonce' => $this->ajax->createNonce( 'taxonomy.lock' ),
				],
			],
			'definitions'     => $definitions,
			'view'            => $view,
			'listUrl'         => AdminUrl::page( self::LIST_SLUG ),
			'editorUrl'       => AdminUrl::page( self::PAGE_SLUG ),
			'objectTypes'     => $objectTypes,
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
					'id'               => 'wpessential-taxonomy-refresh',
					'class'            => 'wpe-ui-button--icon',
					'aria-label'       => __( 'Refresh', 'wpessential' ),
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
		$isNew = isset( $_GET['wpe-new-taxonomy'] ) && sanitize_key( wp_unslash( (string) $_GET['wpe-new-taxonomy'] ) ) === '1'; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Selects initial UI state only.
		echo BuilderEditorScreen::render( TaxonomyEditorConfig::make( $objectTypes, $this->runtimeProviders->catalog(), $isNew ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Shared renderer escapes the configuration.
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
			$counts                 = function_exists( 'wp_count_posts' )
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
			$count          = get_terms(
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
		$payload     = is_array( $definition['payload'] ?? null ) ? $definition['payload'] : [];
		$id          = is_string( $definition['id'] ?? null ) ? $definition['id'] : '';
		$name        = is_string( $payload['name'] ?? null ) ? $payload['name'] : '';
		$key         = is_string( $payload['taxonomy_key'] ?? null ) ? $payload['taxonomy_key'] : '';
		$objectTypes = is_array( $payload['object_types'] ?? null )
			? implode( ', ', array_map( static fn ( string $type ): string => self::postTypeLabels()[ $type ] ?? $type, array_filter( $payload['object_types'], 'is_string' ) ) )
			: '';
		$status      = is_string( $definition['status'] ?? null ) ? $definition['status'] : '';
		$revision    = is_int( $definition['revision'] ?? null ) ? $definition['revision'] : 0;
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
