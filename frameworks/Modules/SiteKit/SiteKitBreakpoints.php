<?php

declare(strict_types=1);

namespace WPEssential\Modules\SiteKit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Responsive breakpoints shared by Site Tools Kit, the Customizer and block/editor consumers. */
final class SiteKitBreakpoints {

	/** @return array<string,array{label:string,size:string,media:string,icon:string}> */
	public static function ranges(): array {
		$stored = ( new SiteKitStore() )->values()['breakpoints'] ?? [];
		$enabled = self::enabled( is_array( $stored ) ? $stored : [] );
		$out = [];
		foreach ( $enabled as $key => $row ) {
			$min = 0;
			$max = 0;
			foreach ( $enabled as $other ) {
				if ( $other['dir'] === 'max' && ( $key === 'desktop' || $other['width'] < $row['width'] ) && $row['dir'] !== 'min' ) {
					$min = max( $min, $other['width'] + 1 );
				}
				if ( $other['dir'] === 'min' && $key === 'desktop' ) {
					$max = $other['width'] - 1;
				}
			}
			if ( $row['dir'] === 'min' ) {
				$min = $row['width'];
			} elseif ( $row['dir'] === 'max' ) {
				$max = $row['width'];
			}
			$parts = [];
			if ( $min > 0 ) {
				$parts[] = "(min-width: {$min}px)";
			}
			if ( $max > 0 ) {
				$parts[] = "(max-width: {$max}px)";
			}
			$out[ $key ] = [
				'label' => $row['label'],
				'size'  => $max > 0 ? "{$min}–{$max}px" : "{$min}px+",
				'media' => $parts === [] ? 'all' : implode( ' and ', $parts ),
				'icon'  => $row['icon']['url'] ?: ( str_starts_with( $key, 'mobile' ) ? 'smartphone' : ( str_starts_with( $key, 'tablet' ) ? 'tablet' : 'desktop' ) ),
			];
		}
		return $out;
	}

	/** Map of key => [label, default width, default on, "min" for wider-than or "max" for narrower-than]. */
	public const ALL = [
		'widescreen'   => [ 'Widescreen', 1920, false, 'min' ],
		'desktop'      => [ 'Desktop', 0, true, '' ],
		'laptop'       => [ 'Laptop', 1366, false, 'max' ],
		'tablet_extra' => [ 'Tablet landscape', 1200, false, 'max' ],
		'tablet'       => [ 'Tablet', 1023, true, 'max' ],
		'mobile_extra' => [ 'Phone landscape', 880, false, 'max' ],
		'mobile'       => [ 'Phone', 767, true, 'max' ],
		'mobile_small' => [ 'Small phone', 480, false, 'max' ],
		'mobile_tiny'  => [ 'Smallest phone', 359, false, 'max' ],
	];

	/**
	 * Built-in and user-defined breakpoints in cascade order.
	 *
	 * @param array<string,mixed> $stored The `breakpoints` option value.
	 * @return array<string,array{label:string,width:int,on:bool,dir:string,custom:bool,icon:array{id:int,url:string}}>
	 */
	public static function all( array $stored = [] ): array {
		$out = [];
		foreach ( self::ALL as $key => [ $label, $width, $on, $dir ] ) {
			$row = is_array( $stored[ $key ] ?? null ) ? $stored[ $key ] : [];
			$valid_width = filter_var(
				$row['w'] ?? null,
				FILTER_VALIDATE_INT,
				[
					'options' => [
						'min_range' => 240,
						'max_range' => 3840,
					],
				]
			);
			$w = isset( $row['w'] ) && $valid_width !== false ? (int) $row['w'] : $width;
			$out[ $key ] = [
				'label' => $label,
				'width' => $key === 'desktop' ? 0 : $w,
				'on' => $key === 'desktop' || (bool) ( $row['on'] ?? $on ),
				'dir'   => $dir,
				'custom' => false,
				'icon' => [
					'id'  => 0,
					'url' => '',
				],
			];
		}
		$custom_count = 0;
		foreach ( $stored as $key => $row ) {
			$key = (string) $key;
			if ( isset( self::ALL[ $key ] ) || ! is_array( $row ) || ! in_array( $row['custom'] ?? false, [ true, 1, '1' ], true )
				|| preg_match( '/^custom_[a-z0-9][a-z0-9_-]{0,39}$/D', $key ) !== 1 ) {
				continue;
			}
			$label = is_scalar( $row['label'] ?? null ) ? trim( (string) $row['label'] ) : '';
			$label = function_exists( 'sanitize_text_field' ) ? sanitize_text_field( $label ) : trim( wp_strip_all_tags( $label ) );
			$raw_width = $row['w'] ?? null;
			$valid_width = filter_var(
				$raw_width,
				FILTER_VALIDATE_INT,
				[
					'options' => [
						'min_range' => 240,
						'max_range' => 3840,
					],
				]
			);
			if ( $label === '' || strlen( $label ) > 48 || $valid_width === false ) {
				continue;
			}
			if ( $custom_count >= 12 ) {
				continue;
			}
			$width = (int) $raw_width;
			$dir   = in_array( $row['dir'] ?? '', [ 'min', 'max' ], true ) ? (string) $row['dir'] : 'max';
			$icon  = is_array( $row['icon'] ?? null ) ? $row['icon'] : [];
			$icon_id = max( 0, (int) ( $icon['id'] ?? 0 ) );
			$url = '';
			if ( $icon_id > 0 && function_exists( 'wp_get_attachment_url' ) && function_exists( 'get_post_mime_type' ) ) {
				$mime = (string) get_post_mime_type( $icon_id );
				$url  = str_starts_with( $mime, 'image/' ) ? (string) wp_get_attachment_url( $icon_id ) : '';
				$url  = function_exists( 'esc_url_raw' ) ? esc_url_raw( $url ) : $url;
			}
			$out[ $key ] = [
				'label' => $label,
				'width' => $width,
				'on' => (bool) ( $row['on'] ?? false ),
				'dir' => $dir,
				'custom' => true,
				'icon' => [
					'id'  => $url !== '' ? $icon_id : 0,
					'url' => $url,
				],
			];
			++$custom_count;
		}
		// Wider-than first, then narrower-than from widest to smallest, so smaller screens win.
		uksort(
			$out,
			static function ( string $a, string $b ) use ( $out ): int {
				$rank = static fn ( array $r ): int => $r['dir'] === '' ? 0 : ( $r['dir'] === 'min' ? 1 : 2 );
				$left  = $out[ $a ];
				$right = $out[ $b ];
				if ( $rank( $left ) !== $rank( $right ) ) {
					return $rank( $left ) <=> $rank( $right );
				}
				// For min-width queries, larger thresholds must be emitted later so they
				// override overlapping smaller thresholds. max-width stays wide-to-narrow.
				$width_order = $left['dir'] === 'min' ? 1 : -1;
				return ( $left['width'] <=> $right['width'] ) * $width_order ?: strcmp( $a, $b );
			}
		);

		return $out;
	}

	/**
	 * Enabled breakpoints in cascade order (desktop first, then wider, then narrower by width).
	 *
	 * @param array<string,mixed> $stored The `breakpoints` option value.
	 * @return array<string,array{label:string,width:int,media:string,dir:string,icon:array{id:int,url:string}}>
	 */
	public static function enabled( array $stored = [] ): array {
		$out = [];
		foreach ( self::all( $stored ) as $key => $breakpoint ) {
			if ( $key !== 'desktop' && ! $breakpoint['on'] ) {
				continue;
			}
			$out[ $key ] = [
				'label' => $breakpoint['label'],
				'width' => $breakpoint['width'],
				'media' => $breakpoint['dir'] === '' ? '' : sprintf( '@media (%s-width: %dpx)', $breakpoint['dir'], $breakpoint['width'] ),
				'dir' => $breakpoint['dir'],
				'icon' => $breakpoint['icon'],
			];
		}

		return $out;
	}

	/** @return array<string,string> Translated labels. */
	public static function labels(): array {
		return [
			'widescreen'   => function_exists( '__' ) ? __( 'Widescreen', 'wpessential' ) : 'Widescreen',
			'desktop'      => function_exists( '__' ) ? __( 'Desktop', 'wpessential' ) : 'Desktop',
			'laptop'       => function_exists( '__' ) ? __( 'Laptop', 'wpessential' ) : 'Laptop',
			'tablet_extra' => function_exists( '__' ) ? __( 'Tablet landscape', 'wpessential' ) : 'Tablet landscape',
			'tablet'       => function_exists( '__' ) ? __( 'Tablet', 'wpessential' ) : 'Tablet',
			'mobile_extra' => function_exists( '__' ) ? __( 'Phone landscape', 'wpessential' ) : 'Phone landscape',
			'mobile'       => function_exists( '__' ) ? __( 'Phone', 'wpessential' ) : 'Phone',
			'mobile_small' => function_exists( '__' ) ? __( 'Small phone', 'wpessential' ) : 'Small phone',
			'mobile_tiny'  => function_exists( '__' ) ? __( 'Smallest phone', 'wpessential' ) : 'Smallest phone',
		];
	}

	/** Media query for a device key ('' for desktop or an unknown/disabled key). @param array<string,mixed> $stored */
	public static function media( string $device, array $stored = [] ): string {
		return self::enabled( $stored )[ $device ]['media'] ?? '';
	}
}
