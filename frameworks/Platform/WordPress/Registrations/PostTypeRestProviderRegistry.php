<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/** Core-only REST providers. User input selects stable IDs, never PHP class names. */
final class PostTypeRestProviderRegistry {

	public const ARG = '_wpe_post_type_rest_providers';

	public const SLOTS = [
		'rest_controller'           => 'rest_controller_class',
		'rest_autosave_controller'  => 'autosave_rest_controller_class',
		'rest_revisions_controller' => 'revisions_rest_controller_class',
	];

	private const NATIVE = [
		'rest_controller'           => [ 'wordpress.posts' => 'WP_REST_Posts_Controller' ],
		'rest_autosave_controller'  => [ 'wordpress.autosaves' => 'WP_REST_Autosaves_Controller' ],
		'rest_revisions_controller' => [ 'wordpress.revisions' => 'WP_REST_Revisions_Controller' ],
	];

	public static function nativeClass( string $slot, mixed $id ): string {
		if ( ! is_string( $id ) || ! isset( self::NATIVE[ $slot ][ $id ] ) ) {
			throw new InvalidArgumentException( 'Unknown or incompatible post type REST provider ID.' );
		}
		return self::NATIVE[ $slot ][ $id ];
	}

	/**
	 * Resolve only the fixed WordPress class map at the native registration/export boundary.
	 *
	 * @param array<string,mixed> $args
	 * @return array<string,mixed>
	 */
	public static function resolve( array $args ): array {
		$providers = $args[ self::ARG ] ?? [];
		unset( $args[ self::ARG ] );
		if ( ! is_array( $providers ) || ( $providers !== [] && array_is_list( $providers ) ) ) {
			throw new InvalidArgumentException( 'Compiled post type REST providers must be a map.' );
		}
		foreach ( $providers as $slot => $id ) {
			if ( ! is_string( $slot ) || ! isset( self::SLOTS[ $slot ] ) ) {
				throw new InvalidArgumentException( 'Unknown post type REST provider slot.' );
			}
			$args[ self::SLOTS[ $slot ] ] = self::nativeClass( $slot, $id );
		}
		return $args;
	}
}
