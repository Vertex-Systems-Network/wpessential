<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WP_REST_Controller;

/** REST controller IDs registered by WordPress or trusted installed PHP integrations. */
final class PostTypeRestProviderRegistry {

	public const ARG = '_wpe_post_type_rest_providers';
	public const ROUTE_CALLBACK_ARG = '_wpe_post_type_rest_route_callback';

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

	/** @return array<string,string> Provider IDs and installed controller class names. */
	public static function customControllers( string $slot ): array {
		if ( ! isset( self::SLOTS[ $slot ] ) || ! function_exists( 'apply_filters' ) ) {
			return [];
		}
		$registered = apply_filters( 'wpessential_post_type_rest_controllers', [], $slot );
		if ( ! is_array( $registered ) ) {
			return [];
		}
		$controllers = [];
		foreach ( $registered as $id => $class ) {
			if ( is_string( $id ) && preg_match( '/^[a-z][a-z0-9_.-]{0,79}$/D', $id ) === 1
				&& ! str_starts_with( $id, 'wordpress.' ) && is_string( $class ) && is_subclass_of( $class, WP_REST_Controller::class ) ) {
				$controllers[ $id ] = $class;
			}
		}
		return $controllers;
	}

	/** @return array<string,callable> Installed integrations can register named route callbacks. */
	public static function routeCallbacks(): array {
		$registered = function_exists( 'apply_filters' ) ? apply_filters( 'wpessential_post_type_rest_route_callbacks', [] ) : [];
		if ( ! is_array( $registered ) ) {
			return [];
		}
		return array_filter(
			$registered,
			static fn ( mixed $callback, mixed $id ): bool => is_string( $id )
				&& preg_match( '/^[a-z][a-z0-9_.-]{0,79}$/D', $id ) === 1
				&& is_callable( $callback ),
			ARRAY_FILTER_USE_BOTH
		);
	}

	public static function routeCallback( mixed $id ): callable {
		$registered = self::routeCallbacks();
		$callback   = is_string( $id ) ? ( $registered[ $id ] ?? null ) : null;
		if ( is_string( $id ) && str_starts_with( $id, 'php:' ) ) {
			foreach ( $registered as $candidate ) {
				if ( is_string( $candidate ) && self::sameSymbol( substr( $id, 4 ), $candidate ) ) {
					return $candidate;
				}
			}
		}
		if ( $callback === null ) {
			throw new InvalidArgumentException( 'Unknown post type REST route callback provider ID.' );
		}
		return $callback;
	}

	public static function nativeClass( string $slot, mixed $id ): string {
		if ( is_string( $id ) ) {
			$registered = self::customControllers( $slot );
			if ( str_starts_with( $id, 'php:' ) ) {
				foreach ( ( self::NATIVE[ $slot ] ?? [] ) + $registered as $candidate ) {
					if ( self::sameSymbol( substr( $id, 4 ), $candidate ) ) {
						return $candidate;
					}
				}
			}
			$class = self::NATIVE[ $slot ][ $id ] ?? $registered[ $id ] ?? null;
			if ( $class !== null ) {
				return $class;
			}
		}
		throw new InvalidArgumentException( 'Unknown or incompatible post type REST provider ID.' );
	}

	private static function sameSymbol( string $submitted, string $registered ): bool {
		return strcasecmp( ltrim( $submitted, '\\' ), ltrim( $registered, '\\' ) ) === 0;
	}

	/**
	 * Resolve registered classes at the native registration/export boundary.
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
