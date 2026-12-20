<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;

/** Stores progress metadata only; source code remains in the legacy option and snippet tables. */
final class WordPressCustomCodeLegacyImportCheckpointStore implements CustomCodeLegacyImportCheckpointStoreInterface {
	public const OPTION      = 'wpessential_custom_code_import_v1';
	private const LOCK_OPTION = 'wpessential_custom_code_import_lock_v1';
	private const LOCK_TTL    = 600;

	public function read(): ?array {
		if ( ! function_exists( 'get_option' ) ) {
			throw new RuntimeException( 'Custom Code import checkpoint storage is unavailable.' );
		}
		$state = get_option( self::OPTION, null );
		if ( ! is_array( $state ) || (int) ( $state['version'] ?? 0 ) !== 1 ) {
			return null;
		}
		$clean = [];
		foreach ( [ 'version', 'phase', 'source_digest', 'observed_digest', 'source_count', 'next_offset', 'imported_count', 'started_at', 'started_by', 'updated_at', 'verified_at', 'verified_ids' ] as $key ) {
			if ( ! array_key_exists( $key, $state ) ) {
				continue;
			}
			$value = $state[ $key ];
			if ( ! is_int( $value ) && ! is_string( $value ) ) {
				return null;
			}
			$clean[ $key ] = $value;
		}

		return $clean;
	}

	public function write( array $checkpoint ): void {
		if ( ! function_exists( 'get_option' ) || ! function_exists( 'update_option' ) || ! function_exists( 'add_option' ) ) {
			throw new RuntimeException( 'Custom Code import checkpoint storage is unavailable.' );
		}
		$stored = get_option( self::OPTION, null );
		if ( $stored === null ) {
			$created = add_option( self::OPTION, $checkpoint, '', false );
			if ( ! $created && get_option( self::OPTION, null ) !== $checkpoint ) {
				throw new RuntimeException( 'Custom Code import checkpoint could not be created.' );
			}
			return;
		}

		update_option( self::OPTION, $checkpoint, false );
		if ( get_option( self::OPTION, null ) !== $checkpoint ) {
			throw new RuntimeException( 'Custom Code import checkpoint could not be updated.' );
		}
	}

	public function acquireLock(): string {
		if ( ! function_exists( 'add_option' ) || ! function_exists( 'get_option' ) || ! function_exists( 'delete_option' ) ) {
			throw new RuntimeException( 'Custom Code import locking is unavailable.' );
		}

		$now  = time();
		$lock = get_option( self::LOCK_OPTION, null );
		if ( is_array( $lock ) && (int) ( $lock['expires_at'] ?? 0 ) < $now ) {
			delete_option( self::LOCK_OPTION );
		}

		$token = bin2hex( random_bytes( 16 ) );
		if (
			! add_option(
				self::LOCK_OPTION,
				[
					'token'      => $token,
					'expires_at' => $now + self::LOCK_TTL,
				],
				'',
				false
			)
		) {
			throw new RuntimeException( 'A Custom Code import batch is already running.' );
		}

		return $token;
	}

	public function releaseLock( string $token ): void {
		if ( ! function_exists( 'get_option' ) || ! function_exists( 'delete_option' ) ) {
			return;
		}
		$lock = get_option( self::LOCK_OPTION, null );
		if ( is_array( $lock ) && hash_equals( (string) ( $lock['token'] ?? '' ), $token ) ) {
			delete_option( self::LOCK_OPTION );
		}
	}
}
