<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** A failed conversion pauses only that saved revision. Never store code or exception details. */
final class SnippetIncidents {
	private const KEY = 'wpessential_snippet_incidents';

	/** @return array<string,mixed> */
	private static function entries(): array {
		$entries = function_exists( 'get_option' ) ? get_option( self::KEY, [] ) : [];
		return is_array( $entries ) ? $entries : [];
	}

	/** @param array<string,mixed> $record */
	public static function paused( array $record ): bool {
		$entry = self::entries()[ $record['id'] ?? '' ] ?? null;
		return is_array( $entry ) && (int) ( $record['revision_no'] ?? 0 ) === ( $entry['revision'] ?? null );
	}

	/** @param array<string,mixed> $record */
	public static function pause( array $record ): void {
		$id = $record['id'] ?? '';
		$revision = (int) ( $record['revision_no'] ?? 0 );
		if ( ! is_string( $id ) || $id === '' || $revision < 1 || ! function_exists( 'update_option' ) ) {
			return;
		}
		$entries = self::entries();
		if ( ( $entries[ $id ]['revision'] ?? 0 ) >= $revision ) {
			return;
		}
		unset( $entries[ $id ] );
		$entries[ $id ] = [
			'revision' => $revision,
			'time'     => time(),
		];
		update_option( self::KEY, array_slice( $entries, -100, null, true ), false );
	}

	/** @return array<string,int>|null */
	public static function last( string $id ): ?array {
		$value = self::entries()[ $id ] ?? null;
		if ( ! is_array( $value ) || ! isset( $value['revision'], $value['time'] ) ) {
			return null;
		}
		return [
			'revision' => (int) $value['revision'],
			'time'     => (int) $value['time'],
		];
	}
}
