<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WP_User;

/** Site-local role and user grants scoped to one taxonomy registration. */
final class TaxonomyCapabilityAssignments {
	public const ARG = '_wpe_taxonomy_capability_assignments';
	public const KEYS = [ 'manage_terms', 'edit_terms', 'delete_terms', 'assign_terms' ];

	/** @return array<string,array{roles:list<string>,users:list<int>}> */
	public static function validate( mixed $value ): array {
		if ( ! is_array( $value ) || count( $value ) > count( self::KEYS ) ) {
			throw new InvalidArgumentException( 'Invalid taxonomy capability assignments.' );
		}
		$out = [];
		foreach ( $value as $key => $rule ) {
			if ( ! in_array( $key, self::KEYS, true ) || ! is_array( $rule ) || array_diff( array_keys( $rule ), [ 'roles', 'users' ] ) !== [] ) {
				throw new InvalidArgumentException( 'Invalid taxonomy capability assignment.' );
			}
			$roles = $rule['roles'] ?? [];
			$users = $rule['users'] ?? [];
			if ( ! is_array( $roles ) || ! array_is_list( $roles ) || count( $roles ) > 100 || ! is_array( $users ) || ! array_is_list( $users ) || count( $users ) > 100 ) {
				throw new InvalidArgumentException( 'Supply up to 100 roles and users per taxonomy capability.' );
			}
			foreach ( $roles as $role ) {
				if ( ! is_string( $role ) || preg_match( '/^[a-zA-Z0-9_-]{1,64}$/D', $role ) !== 1 ) {
					throw new InvalidArgumentException( 'Invalid role key in taxonomy capability assignment.' );
				}
			}
			foreach ( $users as $user ) {
				if ( ! is_int( $user ) || $user < 1 ) {
					throw new InvalidArgumentException( 'Taxonomy capability assignments require positive WordPress user IDs.' );
				}
			}
			if ( $roles !== [] || $users !== [] ) {
				$out[ $key ] = [
					'roles' => array_values( array_unique( $roles ) ),
					'users' => array_values( array_unique( $users ) ),
				];
			}
		}
		return $out;
	}

	/** @param array<string,mixed> $args */
	public static function attach( string $taxonomy, array &$args ): void {
		$rules = self::validate( $args[ self::ARG ] ?? [] );
		unset( $args[ self::ARG ] );
		if ( $rules === [] || ! function_exists( 'add_filter' ) ) {
			return;
		}
		$map = [];
		foreach ( $rules as $key => $rule ) {
			// A taxonomy-specific capability prevents a role grant for one taxonomy from leaking
			// to every other taxonomy that uses WordPress's shared manage_categories capability.
			$cap = 'wpe_tax_' . substr( hash( 'sha256', $taxonomy . ':' . $key ), 0, 32 );
			$args['capabilities'][ $key ] = $cap;
			$map[ $cap ] = $rule;
		}
		add_filter(
			'user_has_cap',
			static function (
				array $all,
				array $required,
				array $context,
				WP_User $user
			) use ( $map ): array {
				foreach ( $required as $cap ) {
					if ( isset( $map[ $cap ] ) ) {
						$all[ $cap ] = self::matches( $map[ $cap ], $user );
					}
				}
				return $all;
			},
			10,
			4
		);
	}

	/** @param array{roles:list<string>,users:list<int>} $rule */
	private static function matches( array $rule, WP_User $user ): bool {
		return $user->exists() && ( ! is_multisite() || is_user_member_of_blog( $user->ID ) )
			&& ( in_array( $user->ID, $rule['users'], true ) || array_intersect( $user->roles, $rule['roles'] ) !== [] );
	}
}
