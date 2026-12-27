<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WP_User;

/** Keep capability assignments scoped to an individual registered post type. */
final class PostTypeCapabilityAssignments {
	public const ARG = '_wpe_post_type_capability_assignments';
	public const META = [
		'edit_post',
		'read_post',
		'delete_post',
	];
	public const KEYS = [
		'edit_post',
		'read_post',
		'delete_post',
		'edit_posts',
		'edit_others_posts',
		'delete_posts',
		'publish_posts',
		'read_private_posts',
		'create_posts',
		'delete_private_posts',
		'delete_published_posts',
		'delete_others_posts',
		'edit_private_posts',
		'edit_published_posts',
	];

	/** @return array<string,array{roles:list<string>,users:list<int>}> */
	public static function validate( mixed $value ): array {
		if ( ! is_array( $value ) || count( $value ) > count( self::KEYS ) ) {
			throw new InvalidArgumentException( 'Invalid post type capability assignments.' );
		}
		$assignments = [];
		foreach ( $value as $key => $rule ) {
			if ( ! in_array( $key, self::KEYS, true ) || ! is_array( $rule ) || array_diff( array_keys( $rule ), [ 'roles', 'users' ] ) !== [] ) {
				throw new InvalidArgumentException( 'Invalid post type capability assignment.' );
			}
			$roles = $rule['roles'] ?? [];
			$users = $rule['users'] ?? [];
			if ( ! is_array( $roles ) || ! array_is_list( $roles ) || count( $roles ) > 100
				|| ! is_array( $users ) || ! array_is_list( $users ) || count( $users ) > 100 ) {
				throw new InvalidArgumentException( 'Supply up to 100 roles and 100 users per capability.' );
			}
			foreach ( $roles as $role ) {
				if ( ! is_string( $role ) || preg_match( '/^[a-zA-Z0-9_-]{1,64}$/D', $role ) !== 1 ) {
					throw new InvalidArgumentException( 'Invalid role key in capability assignment.' );
				}
			}
			foreach ( $users as $user ) {
				if ( ! is_int( $user ) || $user < 1 ) {
					throw new InvalidArgumentException( 'Capability assignments require positive WordPress user IDs.' );
				}
			}
			if ( $roles !== [] || $users !== [] ) {
				$assignments[ $key ] = [
					'roles' => array_values( array_unique( $roles ) ),
					'users' => array_values( array_unique( $users ) ),
				];
			}
		}
		return $assignments;
	}

	/** @param array<string,mixed> $args */
	public static function attach( string $type, array &$args ): void {
		$rules = self::validate( $args[ self::ARG ] ?? [] );
		unset( $args[ self::ARG ] );
		if ( $rules === [] || ! function_exists( 'add_filter' ) ) {
			return;
		}

		$grants = [];
		$meta   = [];
		$native = get_post_type_capabilities(
			(object) [
				'capability_type' => $args['capability_type'] ?? 'post',
				'capabilities'    => $args['capabilities'] ?? [],
				'map_meta_cap'    => true,
			]
		);
		foreach ( $rules as $key => $rule ) {
			if ( in_array( $key, self::META, true ) ) {
				$meta[ $key ] = $rule;
				$meta[ $native->{$key} ] = $rule;
				continue;
			}
			$cap = 'wpe_cpt_' . substr( hash( 'sha256', $type . ':' . $key ), 0, 32 );
			$args['capabilities'][ $key ] = $cap;
			$grants[ $cap ] = $rule;
		}
		$args['map_meta_cap'] = true;
		if ( $grants !== [] ) {
			add_filter(
				'user_has_cap',
				static function ( array $all, array $required, array $context, WP_User $user ) use ( $grants ): array {
					foreach ( $required as $cap ) {
						if ( isset( $grants[ $cap ] ) ) {
							$all[ $cap ] = self::matches( $grants[ $cap ], $user );
						}
					}
					return $all;
				},
				10,
				4
			);
		}
		if ( $meta !== [] ) {
			add_filter(
				'map_meta_cap',
				static function ( array $required, string $cap, int $userId, array $context ) use ( $type, $meta ): array {
					if ( ! isset( $meta[ $cap ] ) || ! isset( $context[0] ) || ! is_numeric( $context[0] ) ) {
						return $required;
					}
					$postId = (int) $context[0];
					if ( get_post_type( wp_is_post_revision( $postId ) ?: $postId ) !== $type ) {
						return $required;
					}
					$user = get_userdata( $userId );
					return $user instanceof WP_User && self::matches( $meta[ $cap ], $user ) ? $required : [ 'do_not_allow' ];
				},
				10,
				4
			);
		}
	}

	/** @param array{roles:list<string>,users:list<int>} $rule */
	private static function matches( array $rule, WP_User $user ): bool {
		return $user->exists() && ( ! is_multisite() || is_user_member_of_blog( $user->ID ) )
			&& ( in_array( $user->ID, $rule['users'], true ) || array_intersect( $user->roles, $rule['roles'] ) !== [] );
	}
}
