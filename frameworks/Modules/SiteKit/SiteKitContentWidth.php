<?php

declare(strict_types=1);

namespace WPEssential\Modules\SiteKit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Per-page and per-post content width override for the block editor and frontend. */
final class SiteKitContentWidth {

	public const META_KEY = '_wpessential_content_width';

	private const STYLE_HANDLE  = 'wpessential-post-content-width';
	private const SCRIPT_HANDLE = 'wpessential-post-content-width-editor';

	public function __construct( private readonly SiteKitStore $store ) {}

	public function register(): void {
		add_action( 'init', [ $this, 'registerMeta' ], 30 );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueueEditorScript' ], 20 );
		add_action( 'enqueue_block_assets', [ $this, 'enqueueEditorStyle' ], 30 );
		add_action( 'wp_head', [ $this, 'printFrontendStyle' ], 100 );
	}

	public function registerMeta(): void {
		$units     = $this->allowedUnits();
		$schema    = [
			'type'                 => 'object',
			'additionalProperties' => false,
			'properties'           => [
				'mode'  => [
					'type' => 'string',
					'enum' => [ 'default', 'custom' ],
				],
				'value' => [
					'type'    => 'number',
					'minimum' => 1,
					'maximum' => 10000,
				],
				'unit'  => [
					'type' => 'string',
					'enum' => $units,
				],
			],
		];
		$sanitize  = fn( mixed $value ): array => $this->sanitize( $value );
		$authorize = static fn( bool $allowed, string $metaKey, int $postId ): bool => current_user_can(
			'edit_post',
			$postId
		);

		foreach ( [ 'post', 'page' ] as $postType ) {
			register_post_meta(
				$postType,
				self::META_KEY,
				[
					'single'            => true,
					'type'              => 'object',
					'show_in_rest'      => [ 'schema' => $schema ],
					'sanitize_callback' => $sanitize,
					'auth_callback'     => $authorize,
				]
			);
		}
	}

	/** Enqueue the document settings control only for standard Pages and Posts. */
	public function enqueueEditorScript(): void {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! is_admin() || ! $screen || ! in_array( $screen->post_type, [ 'post', 'page' ], true ) ) {
			return;
		}

		$pluginFile = dirname( __DIR__, 3 ) . '/wpessential.php';
		$scriptUrl  = plugins_url( 'frameworks/Modules/SiteKit/assets/post-content-width.js', $pluginFile );
		wp_enqueue_script(
			self::SCRIPT_HANDLE,
			$scriptUrl,
			[ 'wp-plugins', 'wp-edit-post', 'wp-element', 'wp-components', 'wp-core-data', 'wp-data', 'wp-i18n' ],
			(string) ( defined( 'WPE_VERSION' ) ? WPE_VERSION : '1' ),
			true
		);
		wp_localize_script(
			self::SCRIPT_HANDLE,
			'wpessentialContentWidth',
			[
				'metaKey'      => self::META_KEY,
				'units'        => $this->allowedUnits(),
				'defaultWidth' => $this->kitDefaultWidth(),
			]
		);
		if ( function_exists( 'wp_set_script_translations' ) ) {
			wp_set_script_translations( self::SCRIPT_HANDLE, 'wpessential' );
		}
	}

	/** Load the entry-specific width into the editor canvas iframe. */
	public function enqueueEditorStyle(): void {
		if ( ! is_admin() ) {
			return;
		}
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || ! in_array( $screen->post_type, [ 'post', 'page' ], true ) ) {
			return;
		}
		$css = $this->cssForPost( $this->currentPostId(), '.editor-styles-wrapper' );
		if ( $css === '' ) {
			return;
		}
		$version = (string) ( defined( 'WPE_VERSION' ) ? WPE_VERSION : '1' );
		wp_register_style( self::STYLE_HANDLE . '-editor', false, [], $version );
		wp_enqueue_style( self::STYLE_HANDLE . '-editor' );
		wp_add_inline_style( self::STYLE_HANDLE . '-editor', $css );
	}

	/** Print after theme/global styles so the per-entry value takes precedence. */
	public function printFrontendStyle(): void {
		if ( is_admin() || ! is_singular( [ 'post', 'page' ] ) ) {
			return;
		}
		$css = $this->cssForPost( $this->currentPostId(), 'body' );
		if ( $css === '' ) {
			return;
		}
		$version = (string) ( defined( 'WPE_VERSION' ) ? WPE_VERSION : '1' );
		wp_register_style( self::STYLE_HANDLE, false, [], $version );
		wp_enqueue_style( self::STYLE_HANDLE );
		wp_add_inline_style( self::STYLE_HANDLE, $css );
		wp_print_styles( [ self::STYLE_HANDLE ] );
	}

	/** @return list<string> */
	private function allowedUnits(): array {
		$units   = $this->store->values()['units'] ?? [];
		$builtIn = SiteKitUnits::enabled( is_array( $units ) ? $units : [] );
		$custom  = array_keys( SiteKitUnits::custom( is_array( $units ) ? $units : [] ) );

		return array_values( array_unique( array_merge( $builtIn, $custom ) ) );
	}

	private function kitDefaultWidth(): string {
		$values = $this->store->values();
		$stored = $values['content_width'] ?? null;
		if ( is_array( $stored ) && is_numeric( $stored['size'] ?? null ) ) {
			$units = is_array( $values['units'] ?? null ) ? $values['units'] : [];
			return SiteKitUnits::css(
				(float) $stored['size'],
				(string) ( $stored['unit'] ?? 'px' ),
				$units
			);
		}
		if ( is_numeric( $stored ) ) {
			return ( 0 + $stored ) . 'px';
		}
		if ( class_exists( '\WP_Theme_JSON_Resolver' ) ) {
			$theme  = \WP_Theme_JSON_Resolver::get_merged_data();
			$layout = [];
			if ( is_object( $theme ) && method_exists( $theme, 'get_settings' ) ) {
				$settings = $theme->get_settings();
				$layout   = is_array( $settings ) ? ( $settings['layout'] ?? [] ) : [];
			}
			$width = is_array( $layout ) ? ( $layout['contentSize'] ?? '' ) : '';
			return is_string( $width ) ? $width : '';
		}

		return '';
	}

	/** @param mixed $value @return array{mode:string,value?:float,unit?:string} */
	private function sanitize( mixed $value ): array {
		if ( ! is_array( $value ) || ( $value['mode'] ?? '' ) !== 'custom' ) {
			return [ 'mode' => 'default' ];
		}
		$width = $value['value'] ?? null;
		$unit  = is_string( $value['unit'] ?? null ) ? $value['unit'] : '';
		if (
			! is_numeric( $width ) || ! is_finite( (float) $width ) ||
			(float) $width < 1 || (float) $width > 10000 ||
			! in_array( $unit, $this->allowedUnits(), true )
		) {
			return [ 'mode' => 'default' ];
		}

		return [
			'mode'  => 'custom',
			'value' => round( (float) $width, 3 ),
			'unit'  => $unit,
		];
	}

	private function cssForPost( int $postId, string $selector ): string {
		if ( $postId < 1 ) {
			return '';
		}
		$setting = get_post_meta( $postId, self::META_KEY, true );
		$setting = $this->sanitize( $setting );
		if ( $setting['mode'] !== 'custom' ) {
			return '';
		}
		$units  = $this->store->values()['units'] ?? [];
		$length = SiteKitUnits::css( $setting['value'], $setting['unit'], is_array( $units ) ? $units : [] );

		return $selector . '{--wp--style--global--content-size:' . $length . ';}' .
			$selector . ' .wp-site-blocks{--wp--style--global--content-size:' . $length . ';}';
	}

	private function currentPostId(): int {
		if ( function_exists( 'get_queried_object_id' ) ) {
			$postId = (int) get_queried_object_id();
			if ( $postId > 0 ) {
				return $postId;
			}
		}
		global $post;
		if ( is_object( $post ) && isset( $post->ID ) ) {
			return (int) $post->ID;
		}
		return 0;
	}
}
