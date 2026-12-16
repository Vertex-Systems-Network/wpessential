<?php

declare(strict_types=1);

namespace WPEssential\Modules\SiteKit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Modules\CustomCode\CustomCodeEditorConfig;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportAjaxHandler;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportBatchService;
use WPEssential\Platform\Admin\Core\CoreAjaxRoutes;
use WPEssential\Platform\Admin\PlatformAdminController;
use WPEssential\Platform\Admin\Ui\AdminUrl;
use WPEssential\Platform\Admin\Ui\Button;
use WPEssential\Platform\Admin\Ui\BuilderEditorScreen;
use WPEssential\Platform\Admin\Ui\Check;
use WPEssential\Platform\Admin\Ui\Icon;
use WPEssential\Platform\Admin\Ui\Notice;
use WPEssential\Platform\Admin\Ui\PageHeader;
use WPEssential\Platform\Admin\Ui\Screen;

/**
 * Site Kit admin screen: one tab per group, saved in place over AJAX (admin-post fallback).
 */
final class SiteKitAdmin {

	public const PAGE_SLUG       = 'wpessential-site-kit';
	public const CODE_PAGE_SLUG  = 'wpessential-custom-code';
	public const SAVE_ACTION     = 'wpessential_site_kit_save';
	public const SNIPPETS_ACTION = 'wpessential_site_kit_snippets';
	public const AJAX_SAVE       = 'site-kit.save';
	public const AJAX_RESET      = 'site-kit.reset';
	public const AJAX_SNIPPETS   = 'site-kit.snippets';
	public const STATUS_ACTION   = 'wpessential_site_kit_status';
	public const LEGACY_ACTION   = 'wpessential_site_kit_palette_handoff';

	public function __construct(
		private readonly SiteKitStore $store,
		private readonly SiteKitSnippets $snippets,
		private readonly ?CustomCodeLegacyImportBatchService $legacyImporter = null,
	) {}

	public function register(): void {
		add_action( 'admin_menu', [ $this, 'menu' ], 20 );
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue' ] );
		add_action( 'admin_post_' . self::SAVE_ACTION, [ $this, 'handleSave' ] );
		add_action( 'admin_post_' . self::LEGACY_ACTION, [ $this, 'handleLegacyPalette' ] );
		add_action( 'admin_post_' . self::STATUS_ACTION, [ $this, 'status' ] );
		CoreAjaxRoutes::expose( self::AJAX_SAVE );
		CoreAjaxRoutes::expose( self::AJAX_RESET );
	}

	/** Register the independent Custom Code module's admin surface. */
	public function registerCustomCode(): void {
		add_action( 'admin_menu', [ $this, 'customCodeMenu' ], 20 );
		add_action( 'admin_post_' . self::SNIPPETS_ACTION, [ $this, 'handleSnippets' ] );
		CoreAjaxRoutes::expose( self::AJAX_SNIPPETS );
	}

	public function customCodeMenu(): void {
		$hook = add_submenu_page( PlatformAdminController::PAGE_SLUG, __( 'Custom Code', 'wpessential' ), __( 'Custom Code', 'wpessential' ), SiteKitAbilities::CAPABILITY, self::CODE_PAGE_SLUG, [ $this, 'renderCustomCode' ] );
		if ( $hook ) {
			add_action( 'load-' . $hook, [ $this, 'enqueueSnippetEditor' ] );
		}
	}

	/** Native editor assets are loaded only for the independent Custom Code screen. */
	public function enqueueSnippetEditor(): void {
		$types = [
			'css'  => 'text/css',
			'scss' => 'text/x-scss',
		];
		if ( current_user_can( 'unfiltered_html' ) ) {
			$types += [
				'js'   => 'text/javascript',
				'html' => 'text/html',
			];
		}
		$settings = [];
		foreach ( $types as $key => $mime ) {
			$config = wp_enqueue_code_editor(
				[
					'type'       => $mime,
					'codemirror' => [ 'lineNumbers' => true ],
				]
			);
			if ( is_array( $config ) ) {
				$settings[ $key ] = $config;
			}
		}
		if ( $settings !== [] ) {
			wp_add_inline_script( 'code-editor', 'window.wpeSnippetEditorSettings = ' . wp_json_encode( $settings, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';', 'after' );
		}
	}

	public function renderCustomCode(): void {
		if ( ! current_user_can( SiteKitAbilities::CAPABILITY ) ) {
			wp_die( esc_html__( 'You are not allowed to manage custom code.', 'wpessential' ), 'WPEssential', [ 'response' => 403 ] );
		}
		$html = PageHeader::render( __( 'Custom Code', 'wpessential' ), __( 'Manage code snippets', 'wpessential' ), __( 'Browse managed snippets in the shared list table. The legacy editor remains available below.', 'wpessential' ) );
		$html .= $this->customCodeListTable();
		if ( current_user_can( 'unfiltered_html' ) && $this->legacyImporter !== null ) {
			$html .= '<div data-wpe-managed-editor hidden>' . BuilderEditorScreen::render( CustomCodeEditorConfig::make() ) . '<p data-wpe-managed-editor-feedback role="status" aria-live="polite"></p></div>';
		}
		$html .= '<details class="wpe-ui-panel wpe-custom-code-legacy"><summary>' . esc_html__( 'Legacy Site Tools snippets and editor', 'wpessential' ) . '</summary>';
		$html .= '<p class="wpe-ui-muted">' . esc_html__( 'These snippets still use the existing legacy storage and runtime. They are kept separate until a reviewed, verified cutover is available.', 'wpessential' ) . '</p>';
		$html .= $this->legacyImportPanel();
		$html .= '<div class="wpe-ui-sitekit wpe-ui-sitekit--standalone"><div class="wpe-ui-sitekit__panels">' . $this->snippetsPanel( true, true ) . '</div></div>';
		$html .= self::controlsConfig();
		$html .= '</details>';
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only saved notice.
		$saved = isset( $_GET['wpe-notice'] ) && sanitize_key( wp_unslash( (string) $_GET['wpe-notice'] ) ) === 'saved';
		Screen::render( self::CODE_PAGE_SLUG, $html, $saved ? Notice::render( 'success', __( 'Snippets saved.', 'wpessential' ) ) : '', 'site-kit' );
	}

	/** Render the database-backed Custom Code rows through the shared admin table toolkit. */
	private function customCodeListTable(): string {
		$columns = [
			'name'             => __( 'Name', 'wpessential' ),
			'description'      => __( 'Description', 'wpessential' ),
			'language'         => __( 'Language', 'wpessential' ),
			'priority'         => __( 'Priority', 'wpessential' ),
			'devices'          => __( 'Devices', 'wpessential' ),
			'hook_location'    => __( 'Hook Location', 'wpessential' ),
			'display_on'       => __( 'Display On', 'wpessential' ),
			'shortcode_key'    => __( 'Shortcode', 'wpessential' ),
			'tags'             => __( 'Tags', 'wpessential' ),
			'by'               => __( 'By', 'wpessential' ),
			'revision_no'      => __( 'Revisions', 'wpessential' ),
			'status'           => __( 'Status', 'wpessential' ),
			'date'             => __( 'Date', 'wpessential' ),
			'created_at'       => __( 'Created At', 'wpessential' ),
		];

		$html  = '<section class="wpe-ui-panel wpe-custom-code-list" data-wpe-custom-code-list-panel aria-labelledby="wpe-custom-code-list-title">';
		$html .= '<div class="wpe-ui-panel__head"><div><h2 id="wpe-custom-code-list-title">' . esc_html__( 'Managed snippets', 'wpessential' ) . '</h2>';
		$html .= '<p class="wpe-ui-muted">' . esc_html__( 'This table reads managed Custom Code records. It does not expose snippet source or change execution state.', 'wpessential' ) . '</p></div>';
		if ( current_user_can( 'unfiltered_html' ) && $this->legacyImporter !== null ) {
			$html .= '<button type="button" class="button button-primary" data-wpe-managed-add>' . esc_html__( 'Add managed draft', 'wpessential' ) . '</button>';
		}
		$html .= '<button type="button" class="button" data-wpe-table-settings-button aria-expanded="false">' . esc_html__( 'Screen options', 'wpessential' ) . '</button></div>';
		$html .= '<div class="wpe-ui-builder__list"><table id="wpe-custom-code-list" class="wpe-ui-table widefat" data-wpe-custom-code-list aria-label="' . esc_attr__( 'Managed Custom Code snippets', 'wpessential' ) . '">';
		$html .= '<thead><tr>';
		foreach ( $columns as $key => $label ) {
			$html .= '<th scope="col" data-wpe-column="' . esc_attr( $key ) . '">' . esc_html( $label ) . '</th>';
		}
		$html .= '</tr></thead><tbody><tr data-wpessential-cpt-empty><td colspan="' . count( $columns ) . '">' . esc_html__( 'Enable JavaScript to load managed snippets.', 'wpessential' ) . '</td></tr></tbody>';
		$html .= '</table></div><div data-wpe-table-settings-panel hidden></div></section>';

		return $html;
	}

	/** Explicit, read-only preview followed by bounded resume controls; never imports automatically. */
	private function legacyImportPanel(): string {
		if ( $this->legacyImporter === null || ! current_user_can( 'unfiltered_html' ) ) {
			return '';
		}

		$html  = '<section class="wpe-ui-panel wpe-custom-code-import" data-wpe-legacy-import data-wpe-legacy-import-route="' . esc_attr( CustomCodeLegacyImportAjaxHandler::TYPE ) . '" aria-labelledby="wpe-legacy-import-title">';
		$html .= '<div class="wpe-ui-panel__head"><div><h2 id="wpe-legacy-import-title">' . esc_html__( 'Legacy snippet import', 'wpessential' ) . '</h2>';
		$html .= '<p class="wpe-ui-muted">' . esc_html__( 'Preview existing Site Tools Kit snippets, then copy them to Custom Code in resumable batches.', 'wpessential' ) . '</p></div></div>';
		$html .= '<p class="wpe-ui-muted">' . esc_html__( 'Preview does not write data. Imported rows remain in the legacy source and continue using the current runtime until a separate migration is reviewed.', 'wpessential' ) . '</p>';
		$html .= '<button type="button" class="button" data-wpe-legacy-import-preview>' . esc_html__( 'Preview legacy snippets', 'wpessential' ) . '</button>';
		$html .= '<p class="wpe-custom-code-import__status" data-wpe-legacy-import-status role="status" aria-live="polite"></p>';
		$html .= '<div class="wpe-custom-code-import__summary" data-wpe-legacy-import-summary hidden>';
		$html .= '<dl><div><dt>' . esc_html__( 'Source rows', 'wpessential' ) . '</dt><dd data-wpe-legacy-import-count></dd></div>';
		$html .= '<div><dt>' . esc_html__( 'Supported rows', 'wpessential' ) . '</dt><dd data-wpe-legacy-import-supported></dd></div>';
		$html .= '<div><dt>' . esc_html__( 'PHP or unsupported rows kept inactive', 'wpessential' ) . '</dt><dd data-wpe-legacy-import-inert></dd></div></dl>';
		$html .= '<progress data-wpe-legacy-import-progress max="1" value="0" aria-label="' . esc_attr__( 'Legacy import progress', 'wpessential' ) . '"></progress>';
		$html .= '<span data-wpe-legacy-import-progress-label></span>';
		$html .= '<div class="wpe-custom-code-import__actions">';
		$html .= '<button type="button" class="button button-primary" data-wpe-legacy-import-start hidden>' . esc_html__( 'Start import', 'wpessential' ) . '</button>';
		$html .= '<button type="button" class="button button-primary" data-wpe-legacy-import-resume hidden>' . esc_html__( 'Resume import', 'wpessential' ) . '</button>';
		$html .= '<button type="button" class="button" data-wpe-legacy-import-restart hidden>' . esc_html__( 'Restart with current source', 'wpessential' ) . '</button>';
		$html .= '<button type="button" class="button" data-wpe-legacy-import-verify hidden>' . esc_html__( 'Verify copied rows', 'wpessential' ) . '</button>';
		$html .= '<button type="button" class="button" data-wpe-legacy-import-pause hidden>' . esc_html__( 'Pause after current batch', 'wpessential' ) . '</button>';
		$html .= '</div></div></section>';

		return $html;
	}

	/** Current canonical revision for an open Kit or Customizer screen. */
	public function status(): void {
		if ( ! current_user_can( SiteKitAbilities::CAPABILITY ) ) {
			wp_send_json_error( [ 'message' => __( 'You are not allowed to view Site Kit settings.', 'wpessential' ) ], 403 );
		}
		check_ajax_referer( self::STATUS_ACTION, 'nonce' );
		wp_send_json_success( [ 'revision' => $this->store->revision() ] );
	}

	public function menu(): void {
		add_submenu_page( PlatformAdminController::PAGE_SLUG, __( 'Site Tools Kit', 'wpessential' ), __( 'Site Tools Kit', 'wpessential' ), SiteKitAbilities::CAPABILITY, self::PAGE_SLUG, [ $this, 'render' ] );
	}

	public function enqueue(): void {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- asset routing only.
		if ( isset( $_GET['page'] ) && $_GET['page'] === self::PAGE_SLUG && function_exists( 'wp_enqueue_media' ) ) {
			wp_enqueue_media();
		}
	}

	public function handleSave(): void {
		if ( ! current_user_can( SiteKitAbilities::CAPABILITY ) ) {
			wp_die( esc_html__( 'You are not allowed to change Site Kit.', 'wpessential' ), 'WPEssential', [ 'response' => 403 ] );
		}
		check_admin_referer( self::SAVE_ACTION );
		$group  = isset( $_POST['group'] ) ? sanitize_key( wp_unslash( (string) $_POST['group'] ) ) : '';
		$values = isset( $_POST['values'] ) && is_array( $_POST['values'] ) ? wp_unslash( $_POST['values'] ) : []; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitized per field type by SiteKitSanitizer.
		if ( isset( $_POST['reset'] ) ) {
			$this->store->resetSection( $group );
		} else {
			$this->store->update( self::groupValues( $group, (array) $values ) );
		}
		wp_safe_redirect(
			AdminUrl::page(
				self::PAGE_SLUG,
				[
					'group'      => $group,
					'wpe-notice' => isset( $_POST['reset'] ) ? 'reset' : 'saved',
				]
			)
		);
		exit;
	}

	/** Explicit palette and reviewed scalar migration; no legacy values are deleted. */
	public function handleLegacyPalette(): void {
		if ( ! current_user_can( SiteKitAbilities::CAPABILITY ) || ! SiteKitLegacyPreview::supported() ) {
			wp_die( esc_html__( 'You are not allowed to migrate these settings.', 'wpessential' ), 'WPEssential', [ 'response' => 403 ] );
		}
		check_admin_referer( self::LEGACY_ACTION );
		$legacy = get_theme_mod( 'wpessential_site', [] );
		if ( is_array( $legacy ) ) {
			$handed = get_theme_mod( SiteKitLegacyPreview::HANDOFF_MOD, [] );
			$handed = is_array( $handed ) ? array_values( array_filter( $handed, 'is_string' ) ) : [];
			$pending = array_diff_key( $legacy, array_fill_keys( $handed, true ) );
			$before  = $this->store->values();
			$review  = SiteKitLegacyPreview::assess( $pending, $before );
			$scalar  = SiteKitLegacyScalarPreview::assess( $pending, $before );
			$fonts   = SiteKitLegacyFontPreview::adoptLocalCache( SiteKitLegacyFontPreview::candidates( $pending, $before ), $before );
			$changes = $review['ready'] + $scalar['ready'] + array_diff_key( $fonts, $before );
			$breakpoint = SiteKitLegacyBreakpointPreview::bridgeSupported() && ! in_array( 'breakpoints', $handed, true ) ? SiteKitLegacyBreakpointPreview::candidate( $legacy, $before ) : [];
			if ( $breakpoint !== [] && ! array_key_exists( 'breakpoints', $before ) ) {
				$changes['breakpoints'] = $breakpoint['values'];
			}
			$this->store->update( $changes );
			$eligible = array_merge( SiteKitLegacyPreview::handoffKeys( $pending ), SiteKitLegacyScalarPreview::handoffKeys( $pending ), array_keys( $fonts ) );
			$keys     = SiteKitLegacyPreview::confirmedReadback( $eligible, $before + $changes, $this->store->values() );
			if ( $breakpoint !== [] && SiteKitLegacyPreview::confirmedReadback( [ 'breakpoints' ], $before + $changes, $this->store->values() ) !== [] ) {
				set_theme_mod( SiteKitLegacyBreakpointPreview::MAP_MOD, $breakpoint['mobile_key'] );
				if ( get_theme_mod( SiteKitLegacyBreakpointPreview::MAP_MOD, '' ) === $breakpoint['mobile_key'] ) {
					$keys[] = 'breakpoints';
				}
			}
			$next     = array_values( array_unique( array_merge( $handed, $keys ) ) );
			if ( $next !== $handed ) {
				set_theme_mod( SiteKitLegacyPreview::HANDOFF_MOD, $next );
			}
			// Only transfer dependent fields after the breakpoint bridge is active.
			$stored = $this->store->values();
			$responsive = SiteKitLegacyBreakpointPreview::activeResponsiveCandidates( $pending, $stored );
			if ( $responsive !== [] && get_theme_mod( SiteKitLegacyPreview::HANDOFF_MOD, [] ) === $next ) {
				$this->store->update( array_diff_key( $responsive, $stored ) );
				$confirmed = SiteKitLegacyPreview::confirmedReadback( array_keys( $responsive ), $responsive, $this->store->values() );
				$next = array_values( array_unique( array_merge( $next, $confirmed ) ) );
				set_theme_mod( SiteKitLegacyPreview::HANDOFF_MOD, $next );
			}
			if ( $next !== $handed ) {
				// Rebuild after the theme stops compiling the newly delegated fields.
				$this->store->normalizeCustomizerSave();
			}
		}
		wp_safe_redirect( AdminUrl::page( self::PAGE_SLUG, [ 'group' => 'colors' ] ) );
		exit;
	}

	public function handleSnippets(): void {
		if ( ! current_user_can( SiteKitAbilities::CAPABILITY ) ) {
			wp_die( esc_html__( 'You are not allowed to change Site Kit.', 'wpessential' ), 'WPEssential', [ 'response' => 403 ] );
		}
		check_admin_referer( self::SNIPPETS_ACTION );
		$rows = isset( $_POST['snippets'] ) && is_array( $_POST['snippets'] ) ? wp_unslash( $_POST['snippets'] ) : []; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitized by SiteKitSnippets::clean().
		try {
			$this->snippets->save( array_values( array_filter( (array) $rows, 'is_array' ) ), current_user_can( 'unfiltered_html' ) );
		} catch ( \InvalidArgumentException ) {
			wp_die(
				esc_html__( 'A snippet is invalid. Check its code, language, placement and page IDs. No snippets were saved.', 'wpessential' ),
				'WPEssential',
				[
					'response'  => 422,
					'back_link' => true,
				]
			);
		}
		wp_safe_redirect( AdminUrl::page( self::CODE_PAGE_SLUG, [ 'wpe-notice' => 'saved' ] ) );
		exit;
	}

	/**
	 * Every field of the group, so cleared inputs (unchecked toggles, emptied colours) reset.
	 *
	 * @param array<string,mixed> $posted
	 * @return array<string,mixed>
	 */
	public static function groupValues( string $group, array $posted ): array {
		$section = SiteKitSchema::sections()[ $group ] ?? null;
		if ( $section === null ) {
			return [];
		}
		$out = [];
		foreach ( $section['fields'] as $key => $field ) {
			if ( $field['type'] !== 'heading' ) {
				$out[ $key ] = $posted[ $key ] ?? '';
			}
		}

		return $out;
	}

	public function render(): void {
		if ( ! current_user_can( SiteKitAbilities::CAPABILITY ) ) {
			wp_die( esc_html__( 'You are not allowed to change Site Kit.', 'wpessential' ), 'WPEssential', [ 'response' => 403 ] );
		}
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- read-only tab and notice routing.
		$current = isset( $_GET['group'] ) ? sanitize_key( wp_unslash( (string) $_GET['group'] ) ) : 'colors';
		if ( $current === 'snippets' && ( new \WPEssential\Platform\Admin\Core\ModuleToggleStore() )->isEnabled( 'custom-code' ) ) {
			wp_safe_redirect( AdminUrl::page( self::CODE_PAGE_SLUG ) );
			exit;
		}
		$notice  = isset( $_GET['wpe-notice'] ) ? sanitize_key( wp_unslash( (string) $_GET['wpe-notice'] ) ) : '';
		// phpcs:enable
		$sections = SiteKitSchema::sections();
		$current  = isset( $sections[ $current ] ) ? $current : 'colors';
		$values   = $this->store->values();

		$html  = PageHeader::render( __( 'Site Tools Kit', 'wpessential' ), __( 'Site settings', 'wpessential' ), __( 'Colours, fonts, buttons, forms, layout and motion for the whole site, in Gutenberg and Elementor. Empty fields keep your theme\'s value.', 'wpessential' ), Button::link( __( 'View site', 'wpessential' ), home_url( '/' ), 'ghost', true, true ) );
		$html .= $this->legacyMigrationNotice( $values );
		$html .= '<div class="wpe-ui-sitekit" data-wpe-tabs>';
		$html .= '<nav class="wpe-ui-sitekit__nav" role="tablist" aria-label="' . esc_attr__( 'Site Kit groups', 'wpessential' ) . '">';
		foreach ( $sections as $id => $section ) {
			$html .= self::tab( $id, $section['title'], $section['icon'], $current === $id, self::count( $values, $section['fields'] ) );
		}
		$html .= '</nav><div class="wpe-ui-sitekit__panels">';
		foreach ( $sections as $id => $section ) {
			$html .= $this->panel( $id, $section, $values, $current === $id );
		}
		$html .= '</div></div>';
		$html .= self::controlsConfig() . '<noscript>' . Notice::render( 'warning', __( 'Site Kit controls need JavaScript.', 'wpessential' ) ) . '</noscript>';

		$messages = [
			'saved' => [ 'success', __( 'Site Kit saved.', 'wpessential' ) ],
			'reset' => [ 'info', __( 'Group reset to the theme defaults.', 'wpessential' ) ],
		];
		Screen::render( self::PAGE_SLUG, $html, isset( $messages[ $notice ] ) ? Notice::render( ...$messages[ $notice ] ) : '', 'site-kit' );
	}

	/** @param array<string,mixed> $values */
	private function legacyMigrationNotice( array $values ): string {
		if ( ! function_exists( 'get_template' ) || get_template() !== 'hi-wpessential' || ! function_exists( 'get_theme_mod' ) ) {
			return '';
		}
		$legacy = get_theme_mod( 'wpessential_site', [] );
		if ( ! is_array( $legacy ) || $legacy === [] ) {
			return '';
		}
		if ( ! SiteKitLegacyPreview::supported() ) {
			return Notice::render( 'info', __( 'Legacy settings transfer requires a compatible Hi WPEssential theme version. Original theme settings remain active.', 'wpessential' ) );
		}
		$handed = get_theme_mod( SiteKitLegacyPreview::HANDOFF_MOD, [] );
		$handed = is_array( $handed ) ? array_values( array_filter( $handed, 'is_string' ) ) : [];
		$pending = array_diff_key( $legacy, array_fill_keys( $handed, true ) );
		$review  = SiteKitLegacyPreview::assess( $pending, $values );
		$scalar  = SiteKitLegacyScalarPreview::assess( $pending, $values );
		$fonts = SiteKitLegacyFontPreview::candidates( $pending, $values );
		$fontReady = array_diff_key( $fonts, $values );
		$fontConflicts = array_filter( array_intersect_key( $fonts, $values ), static fn ( string $value, string $key ): bool => $values[ $key ] !== $value, ARRAY_FILTER_USE_BOTH );
		$breakpointCandidate = SiteKitLegacyBreakpointPreview::bridgeSupported() && ! in_array( 'breakpoints', $handed, true ) ? SiteKitLegacyBreakpointPreview::candidate( $legacy, $values ) : [];
		$breakpointKeys = $breakpointCandidate === [] ? [] : [ 'breakpoints' ];
		$responsive = SiteKitLegacyBreakpointPreview::activeResponsiveCandidates( $pending, $values );
		if ( $breakpointCandidate !== [] && SiteKitLegacyBreakpointPreview::responsiveSupported() ) {
			$responsive = SiteKitLegacyBreakpointPreview::responsiveCandidates( $pending, $values, $breakpointCandidate['mobile_key'] );
		}
		$deferred = array_diff( array_intersect( $review['deferred'], $scalar['deferred'] ), array_keys( $fonts ), $breakpointKeys, array_keys( $responsive ) );
		$html    = Notice::render(
			'info',
			sprintf(
				/* translators: 1: import-ready settings, 2: conflicts, 3: deferred settings. */
				__( 'Legacy theme settings review: %1$d compatible values, %2$d conflicts and %3$d deferred values. Canonical settings take priority; original theme values are retained.', 'wpessential' ),
				count( $review['ready'] ) + count( $scalar['ready'] ) + count( $fontReady ) + count( $breakpointKeys ) + count( $responsive ),
				count( $review['conflicts'] ) + count( $scalar['conflicts'] ) + count( $fontConflicts ),
				count( $deferred )
			)
		);
		if ( array_key_exists( 'breakpoints', $legacy ) ) {
			$breakpoint = SiteKitLegacyBreakpointPreview::assess( $legacy );
			$message = match ( true ) {
				SiteKitLegacyBreakpointPreview::model() !== [] => __( 'Breakpoints are now controlled by Site Tools Kit. Original theme responsive values remain stored.', 'wpessential' ),
				$breakpointCandidate !== [] => __( 'Compatible breakpoints can transfer. Legacy responsive values retain their original device keys.', 'wpessential' ),
				$breakpoint['status'] === 'unknown_format' => __( 'Legacy breakpoints need review: unsupported format. No values have been changed.', 'wpessential' ),
				default => __( 'Legacy breakpoint transfer needs compatible theme support and non-conflicting canonical breakpoints.', 'wpessential' ),
			};
			$html .= '<p data-wpe-legacy-breakpoint-review="' . esc_attr( $breakpoint['status'] ) . '">' . esc_html( $message ) . '</p>';
		}
		if ( array_diff( array_merge( SiteKitLegacyPreview::handoffKeys( $legacy ), SiteKitLegacyScalarPreview::handoffKeys( $legacy ), array_keys( $fonts ), $breakpointKeys, array_keys( $responsive ) ), $handed ) !== [] ) {
			$html .= '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
			$html .= wp_nonce_field( self::LEGACY_ACTION, '_wpnonce', true, false );
			$html .= '<input type="hidden" name="action" value="' . esc_attr( self::LEGACY_ACTION ) . '">';
			$html .= '<p>' . esc_html__( 'Import compatible palette, scalar, font, breakpoint and responsive menu values while retaining existing Site Tools Kit settings where they conflict. Local Google font values transfer only when existing local files and cache metadata are verified. Delivery settings are not migrated.', 'wpessential' ) . '</p>';
			$html .= Button::button( __( 'Transfer compatible legacy settings', 'wpessential' ), 'secondary', [ 'type' => 'submit' ] ) . '</form>';
		}
		return $html;
	}

	private static function tab( string $id, string $title, string $icon, bool $active, int $count ): string {
		return '<button type="button" role="tab" id="wpe-sk-tab-' . esc_attr( $id ) . '" class="wpe-ui-sitekit__tab' . ( $active ? ' is-active' : '' ) . '" aria-selected="' . ( $active ? 'true' : 'false' ) . '" aria-controls="wpe-sk-' . esc_attr( $id ) . '" data-wpe-tab="' . esc_attr( $id ) . '"' . ( $active ? '' : ' tabindex="-1"' ) . '>'
			. Icon::render( $icon, 16 ) . '<span>' . esc_html( $title ) . '</span>' . ( $count > 0 ? '<span class="wpe-ui-sitekit__count">' . esc_html( (string) $count ) . '</span>' : '' ) . '</button>';
	}

	/**
	 * @param array<string,mixed>                $values
	 * @param array<string,array<string,mixed>>  $fields
	 */
	private static function count( array $values, array $fields ): int {
		return count( array_intersect_key( $values, $fields ) );
	}

	/**
	 * @param array{title:string,description:string,icon:string,fields:array<string,array<string,mixed>>} $section
	 * @param array<string,mixed> $values
	 */
	private function panel( string $id, array $section, array $values, bool $active ): string {
		$html  = '<section id="wpe-sk-' . esc_attr( $id ) . '" class="wpe-ui-panel wpe-ui-sitekit__panel" role="tabpanel" aria-labelledby="wpe-sk-tab-' . esc_attr( $id ) . '" data-wpe-panel' . ( $active ? '' : ' hidden' ) . '>';
		$html .= '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" data-wpe-ajax-form="' . esc_attr( self::AJAX_SAVE ) . '" data-wpe-reset-route="' . esc_attr( self::AJAX_RESET ) . '">';
		$html .= wp_nonce_field( self::SAVE_ACTION, '_wpnonce', true, false );
		$html .= '<input type="hidden" name="action" value="' . esc_attr( self::SAVE_ACTION ) . '"><input type="hidden" name="group" value="' . esc_attr( $id ) . '">';
		$html .= '<div class="wpe-ui-panel__head"><span class="wpe-ui-icon">' . Icon::render( $section['icon'], 20 ) . '</span><div><h2>' . esc_html( $section['title'] ) . '</h2>';
		$html .= $section['description'] !== '' ? '<p class="wpe-ui-muted">' . esc_html( $section['description'] ) . '</p>' : '';
		$html .= '</div></div><div class="wpe-ui-sitekit__fields">';
		foreach ( $section['fields'] as $key => $field ) {
			$html .= self::field( $key, $field, $values[ $key ] ?? '' );
		}
		$html .= '</div><div class="wpe-ui-builder__actions">';
		$html .= Button::button(
			__( 'Reset group', 'wpessential' ),
			'ghost',
			[
				'type'       => 'submit',
				'name'           => 'reset',
				'value'          => '1',
				'data-wpe-reset' => true,
			]
		);
		$html .= Button::button( __( 'Save changes', 'wpessential' ), 'primary', [ 'type' => 'submit' ] );

		return $html . '</div></form></section>';
	}

	/** @param array<string,mixed> $field */
	public static function field( string $key, array $field, mixed $value ): string {
		$type = (string) $field['type'];
		if ( $type === 'heading' ) {
			return '<h3 class="wpe-ui-builder__section wpe-ui-sitekit__wide">' . esc_html( (string) $field['label'] ) . '</h3>';
		}
		// Short selects read better as a button group (Elementor style).
		if ( $type === 'select' && count( (array) $field['choices'] ) <= 3 && max( array_map( 'strlen', array_map( 'strval', (array) $field['choices'] ) ) ) <= 22 ) {
			$type = 'buttons';
		}
		$choices = $field['choices'] ?? null;
		if ( is_array( $choices ) && isset( $choices['uppercase'] ) ) {
			// Text-transform choices show line icons instead of sample glyphs.
			$icons   = [
				''           => 'minus',
				'none'       => 'type',
				'uppercase'  => 'case-upper',
				'lowercase'  => 'case-lower',
				'capitalize' => 'case-sensitive',
			];
			$choices = array_combine( array_map( 'strval', array_keys( $choices ) ), array_map( static fn ( mixed $label, int|string $k ): array|string => isset( $icons[ (string) $k ] ) ? [ (string) $label, $icons[ (string) $k ] ] : (string) $label, $choices, array_keys( $choices ) ) );
		}
		$config     = array_filter(
			[
				'type'       => $type,
				'min'        => $field['min'] ?? null,
				'max'        => $field['max'] ?? null,
				'step'       => $field['step'] ?? null,
				'unit'       => $field['unit'] ?? null,
				'units'      => $field['units'] ?? null,
				'choices'    => $choices,
				'responsive' => ! empty( $field['responsive'] ) ? true : null,
				'tab'        => $field['tab'] ?? null,
				'colourMode' => $field['colourMode'] ?? null,
			],
			static fn ( mixed $x ): bool => $x !== null
		);
			if ( str_starts_with( $key, 'color_' ) || str_starts_with( $key, 'dark_' ) ) {
				$config['defineColour'] = true;
			}
			$wide   = in_array( $type, [ 'typography', 'background', 'gradient', 'shadow', 'dimensions', 'fonts', 'colour_tokens', 'typography_tokens', 'shadow_tokens' ], true );
			$string = is_array( $value ) ? (string) wp_json_encode( $value ) : ( $value === true ? '1' : ( is_scalar( $value ) ? (string) $value : '' ) );

			return '<div class="wpec wpec--' . esc_attr( $type ) . ( $wide ? ' wpe-ui-sitekit__wide' : '' ) . '" data-wpec="' . esc_attr( (string) wp_json_encode( $config ) ) . '"' . ( isset( $field['tab'] ) ? ' data-wpe-kit-tab="' . esc_attr( (string) $field['tab'] ) . '"' : '' ) . '>'
			. '<div class="wpec__head"><span class="wpec__label">' . esc_html( (string) $field['label'] ) . '</span>'
			/* translators: %s: setting name. */
			. '<button type="button" class="wpec__reset" hidden aria-label="' . esc_attr( sprintf( __( 'Reset %s to the theme default', 'wpessential' ), (string) $field['label'] ) ) . '" title="' . esc_attr__( 'Back to the theme default', 'wpessential' ) . '">' . Icon::render( 'refresh', 14 ) . '</button></div>'
			. ( isset( $field['help'] ) ? '<p class="wpec__help">' . esc_html( (string) $field['help'] ) . '</p>' : '' )
			. '<div class="wpec__ui"></div>'
			. '<input type="hidden" class="wpec__value" name="' . esc_attr( 'values[' . $key . ']' ) . '" value="' . esc_attr( $string ) . '"></div>';
	}

	/** @param array<string,string> $choices */
	private static function select( string $id, string $name, array $choices, string $value ): string {
		$html = '<select id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '">';
		foreach ( $choices as $key => $label ) {
			$html .= '<option value="' . esc_attr( (string) $key ) . '"' . ( (string) $key === $value ? ' selected' : '' ) . '>' . esc_html( (string) $label ) . '</option>';
		}

		return $html . '</select>';
	}

	/** Palette, theme fonts and the Google Fonts list for the controls. */
	public static function controlsConfig(): string {
		$palette  = [];
		$settings = function_exists( 'wp_get_global_settings' ) ? wp_get_global_settings( [ 'color', 'palette' ] ) : [];
		foreach ( array_merge( (array) ( $settings['theme'] ?? [] ), (array) ( $settings['custom'] ?? [] ) ) as $colour ) {
			if ( isset( $colour['slug'], $colour['color'] ) && preg_match( '/^#[0-9a-f]{3,8}$/i', (string) $colour['color'] ) === 1 ) {
				$palette[ (string) $colour['slug'] ] = [ (string) ( $colour['name'] ?? $colour['slug'] ), (string) $colour['color'] ];
			}
		}
		$fonts    = [];
		$families = function_exists( 'wp_get_global_settings' ) ? wp_get_global_settings( [ 'typography', 'fontFamilies' ] ) : [];
		foreach ( array_merge( (array) ( $families['theme'] ?? [] ), SiteKitFonts::bundledPresets() ) as $family ) {
			if ( isset( $family['slug'], $family['fontFamily'] ) ) {
				$fonts[ (string) $family['slug'] ] = [
					'value' => 'theme:' . $family['slug'],
					'name'  => (string) ( $family['name'] ?? $family['slug'] ),
					'stack' => (string) $family['fontFamily'],
				];
			}
		}
		$stored  = ( new SiteKitStore() )->values();

		$typography = [];
		foreach ( SiteKitTokens::typography( $stored['custom_typography'] ?? [] ) as $token ) {
			$typography[ $token['slug'] ] = $token['name'];
		}
		$enabled = SiteKitBreakpoints::enabled( (array) ( $stored['breakpoints'] ?? [] ) );
		$all     = [];
		foreach ( SiteKitBreakpoints::all( (array) ( $stored['breakpoints'] ?? [] ) ) as $key => $breakpoint ) {
			$all[ $key ] = [
				'label'  => $breakpoint['label'],
				'width'  => $breakpoint['width'],
				'on'     => $breakpoint['on'],
				'dir'    => $breakpoint['dir'],
				'custom' => $breakpoint['custom'],
				'icon'   => $breakpoint['icon'],
			];
		}
		$config = [
			'sync'           => [
				'url'      => admin_url( 'admin-post.php' ),
				'action'   => self::STATUS_ACTION,
				'nonce'    => wp_create_nonce( self::STATUS_ACTION ),
				'revision' => ( new SiteKitStore() )->revision(),
			],
			'palette'        => (object) $palette,
			'themeFonts'     => array_values( $fonts ),
			'googleList'     => plugins_url( 'data/google-fonts.json', __FILE__ ),
			'breakpoints'    => array_map(
				static fn ( string $key, array $b ): array => [
					'key'   => $key,
					'label' => $b['label'],
					'width' => $b['width'],
					'dir'   => $b['dir'],
					'icon'  => $b['icon'],
				],
				array_keys( $enabled ),
				$enabled
			),
			'allBreakpoints' => $all,
			'units'          => [
				'builtin' => SiteKitUnits::BUILTIN,
				'on'      => SiteKitUnits::enabled( (array) ( $stored['units'] ?? [] ) ),
				'custom'  => array_keys( SiteKitUnits::custom( (array) ( $stored['units'] ?? [] ) ) ),
			],
		];

		$config['typographyTokens'] = (object) $typography;

		return '<script type="application/json" id="wpe-controls-config">' . (string) wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES ) . '</script>';
	}

	private function snippetsPanel( bool $active, bool $standalone = false ): string {
		$canJs  = current_user_can( 'unfiltered_html' );
		$rows   = $this->snippets->all();
		$rows[] = [
			'id'       => '',
			'title'    => '',
			'type'     => 'css',
			'scope'    => 'all',
			'location' => 'footer',
			'enabled'  => false,
			'code'     => '',
		];
		$html   = '<section id="wpe-sk-snippets" class="wpe-ui-panel wpe-ui-sitekit__panel" role="' . ( $standalone ? 'region' : 'tabpanel' ) . '"' . ( $standalone ? ' aria-label="' . esc_attr__( 'Custom code snippets', 'wpessential' ) . '"' : ' aria-labelledby="wpe-sk-tab-snippets" data-wpe-panel' ) . ( $active ? '' : ' hidden' ) . '>';
		$html  .= '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" data-wpe-ajax-form="' . esc_attr( self::AJAX_SNIPPETS ) . '">';
		$html  .= wp_nonce_field( self::SNIPPETS_ACTION, '_wpnonce', true, false ) . '<input type="hidden" name="action" value="' . esc_attr( self::SNIPPETS_ACTION ) . '">';
		$html  .= '<div class="wpe-ui-panel__head"><span class="wpe-ui-icon">' . Icon::render( 'code', 20 ) . '</span><div><h2>' . esc_html__( 'Custom code', 'wpessential' ) . '</h2>';
		$html  .= '<p class="wpe-ui-muted">' . esc_html__( 'Create, find and manage code that survives theme changes.', 'wpessential' ) . '</p></div></div>';
		$html .= '<div class="wpe-custom-code__toolbar"><label>' . esc_html__( 'Search snippets', 'wpessential' ) . '<input type="search" data-wpe-snippet-search autocomplete="off" placeholder="' . esc_attr__( 'Search by title or type', 'wpessential' ) . '"></label>';
		$html .= '<label>' . esc_html__( 'Status', 'wpessential' ) . '<select aria-label="' . esc_attr__( 'Status', 'wpessential' ) . '" data-wpe-snippet-status><option value="all">' . esc_html__( 'All snippets', 'wpessential' ) . '</option><option value="active">' . esc_html__( 'Active', 'wpessential' ) . '</option><option value="inactive">' . esc_html__( 'Inactive', 'wpessential' ) . '</option></select></label>';
		$html .= '<label>' . esc_html__( 'Type', 'wpessential' ) . '<select aria-label="' . esc_attr__( 'Type', 'wpessential' ) . '" data-wpe-snippet-type><option value="all">' . esc_html__( 'All types', 'wpessential' ) . '</option><option value="css">CSS</option><option value="scss">SCSS-lite</option><option value="html">HTML</option><option value="js">JavaScript</option></select></label>';
		$html .= '<label>' . esc_html__( 'Location', 'wpessential' ) . '<select aria-label="' . esc_attr__( 'Location', 'wpessential' ) . '" data-wpe-snippet-location><option value="all">' . esc_html__( 'All locations', 'wpessential' ) . '</option><option value="head">' . esc_html__( 'Head', 'wpessential' ) . '</option><option value="body_open">' . esc_html__( 'Body open', 'wpessential' ) . '</option><option value="before_content">' . esc_html__( 'Before content', 'wpessential' ) . '</option><option value="after_content">' . esc_html__( 'After content', 'wpessential' ) . '</option><option value="footer">' . esc_html__( 'Footer', 'wpessential' ) . '</option><option value="admin">' . esc_html__( 'Admin', 'wpessential' ) . '</option><option value="login">' . esc_html__( 'Login', 'wpessential' ) . '</option></select></label>';
		$html .= '<button type="button" class="button" data-wpe-snippet-filter-reset hidden>' . esc_html__( 'Clear filters', 'wpessential' ) . '</button>';
		$html .= '<span class="wpe-ui-muted" data-wpe-snippet-count aria-live="polite"></span></div>';
		$html .= '<p class="wpe-ui-muted" data-wpe-snippet-empty hidden>' . esc_html__( 'No saved snippets match these filters.', 'wpessential' ) . '</p>';
		$html .= '<p class="wpe-ui-muted" data-wpe-snippet-dirty role="status" hidden>' . esc_html__( 'Unsaved snippet changes. Save to keep your edits.', 'wpessential' ) . '</p>';
		$html .= '<details class="wpe-custom-code__help"><summary>' . esc_html__( 'How snippets work and safe mode', 'wpessential' ) . '</summary><p>' . esc_html__( 'CSS, SCSS-lite, HTML and JavaScript can be placed in supported site locations. SCSS-lite accepts literal variables and flat rules. Admin and login require All pages. Mark Remove on save, then save to delete. Add ?wpe-safe-mode=1 to a page URL to skip snippets.', 'wpessential' ) . ( $canJs ? '' : ' ' . esc_html__( 'Your role can add CSS and SCSS-lite only.', 'wpessential' ) ) . '</p><p>' . esc_html__( 'Stored PHP and unsupported-language snippets are preserved but never run or edited here.', 'wpessential' ) . '</p></details>';
		$template = '';
		foreach ( $rows as $index => $row ) {
			$prefix = 'snippets[' . $index . ']';
			$isNew  = $row['id'] === '';
			if ( ! SiteKitSnippets::isFreeType( $row['type'] ?? null ) || ( ! $canJs && SiteKitSnippets::privileged( $row ) ) ) {
				continue;
			}
			$rowStart = strlen( $html );
			$html  .= '<fieldset class="wpe-ui-sitekit__snippet" data-wpe-snippet-row' . ( $isNew ? ' data-wpe-snippet-new' : '' ) . '><legend>' . esc_html( $isNew ? __( 'New snippet', 'wpessential' ) : (string) $row['title'] ) . '</legend>';
			$html  .= '<input type="hidden" name="' . esc_attr( $prefix . '[id]' ) . '" value="' . esc_attr( (string) $row['id'] ) . '">';
			$html  .= '<div class="wpe-custom-code__editor-actions"><button type="button" class="button" data-wpe-snippet-focus data-edit-label="' . esc_attr__( 'Focus editor', 'wpessential' ) . '" data-back-label="' . esc_attr__( 'Back to snippets', 'wpessential' ) . '" aria-pressed="false" hidden>' . esc_html__( 'Focus editor', 'wpessential' ) . '</button><button type="button" class="button" data-wpe-snippet-syntax data-on-label="' . esc_attr__( 'Enable syntax highlighting', 'wpessential' ) . '" data-off-label="' . esc_attr__( 'Plain text editor', 'wpessential' ) . '" aria-pressed="false" hidden>' . esc_html__( 'Enable syntax highlighting', 'wpessential' ) . '</button><span class="wpe-ui-muted">' . esc_html__( 'Ctrl/Command + S to save', 'wpessential' ) . '</span></div>';
			$html  .= '<div class="wpe-ui-sitekit__row">';
			$html  .= '<span class="wpe-ui-sitekit__mini wpe-ui-sitekit__grow"><span class="wpe-ui-sitekit__unit">' . esc_html__( 'Title', 'wpessential' ) . '</span><input type="text" name="' . esc_attr( $prefix . '[title]' ) . '" value="' . esc_attr( (string) $row['title'] ) . '" aria-label="' . esc_attr__( 'Snippet title', 'wpessential' ) . '"></span>';
			$html  .= '<span class="wpe-ui-sitekit__mini"><span class="wpe-ui-sitekit__unit">' . esc_html__( 'Type', 'wpessential' ) . '</span>' . self::select(
				'wpe-sk-snippet-' . $index . '-type',
				$prefix . '[type]',
				$canJs ? [
					'css'  => 'CSS',
					'scss' => 'SCSS-lite',
					'js'   => 'JavaScript',
					'html' => 'HTML',
				] : [
					'css'  => 'CSS',
					'scss' => 'SCSS-lite',
				],
				(string) $row['type']
			) . '</span>';
			$html  .= '<span class="wpe-ui-sitekit__mini"><span class="wpe-ui-sitekit__unit">' . esc_html__( 'Devices', 'wpessential' ) . '</span>' . self::select(
				'wpe-sk-snippet-' . $index . '-scope',
				$prefix . '[scope]',
				[
					'all'     => __( 'All', 'wpessential' ),
					'desktop' => __( 'Desktop', 'wpessential' ),
					'tablet'  => __( 'Tablet', 'wpessential' ),
					'mobile'  => __( 'Phone', 'wpessential' ),
				],
				(string) $row['scope']
			) . '</span>';
			$html  .= '<span class="wpe-ui-sitekit__mini"><span class="wpe-ui-sitekit__unit">' . esc_html__( 'Location', 'wpessential' ) . '</span>' . self::select(
				'wpe-sk-snippet-' . $index . '-location',
				$prefix . '[location]',
				[
					'footer' => __( 'Footer', 'wpessential' ),
					'head'   => __( 'Head', 'wpessential' ),
					'body_open' => __( 'Body open', 'wpessential' ),
					'before_content' => __( 'Before content', 'wpessential' ),
					'after_content' => __( 'After content', 'wpessential' ),
				] + ( $canJs ? [
					'admin' => __( 'Admin', 'wpessential' ),
					'login' => __( 'Login', 'wpessential' ),
				] : [] ),
				(string) $row['location']
			) . '</span>';
			$html .= '<span class="wpe-ui-sitekit__mini"><span class="wpe-ui-sitekit__unit">' . esc_html__( 'Condition', 'wpessential' ) . '</span>' . self::select(
				'wpe-sk-snippet-' . $index . '-condition',
				$prefix . '[condition]',
				[
					'all'   => __( 'All pages', 'wpessential' ),
					'front' => __( 'Front page', 'wpessential' ),
					'pages' => __( 'Specific page IDs', 'wpessential' ),
				],
				(string) ( $row['condition'] ?? 'all' )
			) . '</span>';
			$html .= '<label class="wpe-ui-sitekit__mini">' . esc_html__( 'Page IDs (comma separated)', 'wpessential' ) . '<input type="text" name="' . esc_attr( $prefix . '[page_ids]' ) . '" value="' . esc_attr( implode( ',', (array) ( $row['page_ids'] ?? [] ) ) ) . '"></label>';
			$html .= '<label class="wpe-ui-sitekit__mini">' . esc_html__( 'Priority', 'wpessential' ) . '<input type="number" min="0" max="1000" name="' . esc_attr( $prefix . '[priority]' ) . '" value="' . esc_attr( (string) ( $row['priority'] ?? 10 ) ) . '"></label>';
			$html  .= '<input type="hidden" name="' . esc_attr( $prefix . '[enabled]' ) . '" value="">' . Check::render(
				__( 'Enabled', 'wpessential' ),
				[
					'name'  => $prefix . '[enabled]',
					'value' => '1',
				],
				(bool) $row['enabled']
			);
			if ( ! $isNew ) {
				$html .= '<label class="wpe-ui-sitekit__mini"><input type="checkbox" name="' . esc_attr( $prefix . '[remove]' ) . '" value="1"> ' . esc_html__( 'Remove on save', 'wpessential' ) . '</label>';
			}
			$html  .= '</div><textarea class="wpe-ui-sitekit__code" name="' . esc_attr( $prefix . '[code]' ) . '" rows="6" spellcheck="false" aria-label="' . esc_attr__( 'Code', 'wpessential' ) . '">' . esc_textarea( (string) $row['code'] ) . '</textarea></fieldset>';
			if ( $isNew ) {
				$template = str_replace(
					[ 'snippets[' . $index . ']', 'wpe-sk-snippet-' . $index . '-' ],
					[ 'snippets[__index__]', 'wpe-sk-snippet-__index__-' ],
					substr( $html, $rowStart )
				);
			}
		}
		$html .= '<template data-wpe-snippet-template data-next-index="' . esc_attr( (string) count( $rows ) ) . '">' . $template . '</template>';
		$html .= '<div class="wpe-ui-builder__actions">' . Button::button(
			__( 'Add snippet', 'wpessential' ),
			'secondary',
			[
				'data-wpe-add-snippet' => true,
				'hidden'               => true,
			]
		) . Button::button( __( 'Save snippets', 'wpessential' ), 'primary', [ 'type' => 'submit' ] ) . '</div></form></section>';

		return $html;
	}
}
