<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/** Additional public-page restrictions. Each alternative requires every term in that group. */
final class SnippetConditions {
	/** @return list<list<string>> */
	public static function parse( mixed $source ): array {
		if ( $source === '' ) {
			return [];
		}
		if ( ! is_string( $source ) || strlen( $source ) > 1000 || substr_count( $source, '|' ) >= 10 ) {
			throw new InvalidArgumentException( 'Use up to ten condition groups.' );
		}
		$groups = [];
		foreach ( explode( '|', $source ) as $group ) {
			$terms = array_map( 'trim', explode( '&', $group ) );
			if ( count( $terms ) > 10 ) {
				throw new InvalidArgumentException( 'Use up to ten conditions in each group.' );
			}
			foreach ( $terms as $term ) {
				if ( ! preg_match( '/^(?:front|signed-in|guest|page:[1-9][0-9]{0,14}|(?:type|role):[a-z0-9_-]{1,64})$/D', $term ) ) {
					throw new InvalidArgumentException( 'Use front, signed-in, guest, page:42, type:post or role:editor. Join with & or |.' );
				}
			}
			$groups[] = $terms;
		}
		return $groups;
	}

	public static function matches( mixed $source ): bool {
		try {
			$groups = self::parse( $source );
		} catch ( InvalidArgumentException ) {
			return false;
		}
		foreach ( $groups as $terms ) {
			foreach ( $terms as $term ) {
				$key = explode( ':', $term, 2 );
				$match = match ( $key[0] ) {
					'front' => is_front_page(),
					'signed-in' => is_user_logged_in(),
					'guest' => ! is_user_logged_in(),
					'role' => in_array( $key[1], wp_get_current_user()->roles, true ),
					'type' => is_singular( $key[1] ),
					'page' => is_page( (int) $key[1] ),
					default => false,
				};
				if ( ! $match ) {
					continue 2;
				}
			}
			return true;
		}
		return $groups === [];
	}

	public static function exportGuard( mixed $source ): string {
		$alternatives = [];
		foreach ( self::parse( $source ) as $terms ) {
			$checks = [];
			foreach ( $terms as $term ) {
				$key = explode( ':', $term, 2 );
				$value = var_export( $key[1] ?? '', true );
				$checks[] = match ( $key[0] ) {
					'front' => 'is_front_page()',
					'signed-in' => 'is_user_logged_in()',
					'guest' => '! is_user_logged_in()',
					'role' => 'in_array( ' . $value . ', wp_get_current_user()->roles, true )',
					'type' => 'is_singular( ' . $value . ' )',
					'page' => 'is_page( ' . (int) $key[1] . ' )',
					default => 'false',
				};
			}
			$alternatives[] = '( ' . implode( ' && ', $checks ) . ' )';
		}
		return $alternatives === [] ? '' : '( ' . implode( ' || ', $alternatives ) . ' )';
	}
}
