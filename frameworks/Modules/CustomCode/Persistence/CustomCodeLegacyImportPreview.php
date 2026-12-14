<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Modules\SiteKit\SiteKitSnippets;

/**
 * Read-only legacy import preflight. It never writes options or snippet tables.
 */
final class CustomCodeLegacyImportPreview {

	private const SUPPORTED_TYPES = [ 'css', 'scss', 'js', 'html' ];

	public function __construct(
		private readonly int $networkId,
		private readonly int $siteId,
	) {}

	/**
	 * Returns counts and a stable digest without returning source code or mutating storage.
	 *
	 * @return array<string, int|string|bool>
	 */
	public function preview(): array {
		if ( ! function_exists( 'get_option' ) ) {
			return $this->unavailable();
		}

		return $this->previewRows( get_option( SiteKitSnippets::OPTION, [] ) );
	}

	/**
	 * Assess a source value without mutating it or returning snippet source.
	 *
	 * @return array<string, int|string|bool>
	 */
	public function previewRows( mixed $rows ): array {
		if ( ! is_array( $rows ) ) {
			return [
				'available'          => true,
				'valid_source'       => false,
				'phase'              => 'preview_only',
				'network_id'         => $this->networkId,
				'site_id'            => $this->siteId,
				'source_count'       => 0,
				'source_digest'      => hash( 'sha256', serialize( $this->canonicalize( $rows ) ) ),
				'malformed_rows'     => 1,
				'serialization_safe' => $this->isJsonSafe( $rows ),
				'import_ready'       => false,
			];
		}

		$counts = [
			'supported_rows'       => 0,
			'inert_php_or_unknown' => 0,
			'malformed_rows'       => 0,
			'invalid_supported'    => 0,
			'duplicate_ids'        => 0,
			'remapped_ids'         => 0,
			'empty_rows'           => 0,
			'code_bytes'           => 0,
		];
		$seenIds           = [];
		$serializationSafe = $this->isJsonSafe( $rows );

		foreach ( $rows as $index => $row ) {
			if ( ! is_array( $row ) ) {
				++$counts['malformed_rows'];
				continue;
			}

			$rawId = $row['id'] ?? null;
			$id    = is_scalar( $rawId ) ? (string) $rawId : '';
			if ( preg_match( '/^[a-z0-9]{1,32}$/D', $id ) !== 1 ) {
				++$counts['remapped_ids'];
			} elseif ( isset( $seenIds[ $id ] ) ) {
				++$counts['duplicate_ids'];
				++$counts['remapped_ids'];
			} else {
				$seenIds[ $id ] = true;
			}

			$code = $row['code'] ?? '';
			if ( is_string( $code ) ) {
				$counts['code_bytes'] += strlen( $code );
			} elseif ( is_scalar( $code ) ) {
				$counts['code_bytes'] += strlen( (string) $code );
			}

			$type = is_string( $row['type'] ?? null ) ? strtolower( $row['type'] ) : '';
			if ( ! in_array( $type, self::SUPPORTED_TYPES, true ) ) {
				++$counts['inert_php_or_unknown'];
				continue;
			}

			if ( trim( is_scalar( $code ) ? (string) $code : '' ) === '' ) {
				++$counts['empty_rows'];
				++$counts['invalid_supported'];
				continue;
			}

			if ( SiteKitSnippets::clean( $row, true ) === null ) {
				++$counts['invalid_supported'];
				continue;
			}

			++$counts['supported_rows'];
		}

		return [
			'available'            => true,
			'valid_source'         => true,
			'phase'                => 'preview_only',
			'network_id'           => $this->networkId,
			'site_id'              => $this->siteId,
			'source_count'         => count( $rows ),
			'source_digest'        => hash( 'sha256', serialize( $this->canonicalize( $rows ) ) ),
			'serialization_safe'   => $serializationSafe,
			'import_ready'         => $serializationSafe && array_is_list( $rows ) && $counts['malformed_rows'] === 0,
			'list_source'          => array_is_list( $rows ),
			'supported_rows'       => $counts['supported_rows'],
			'inert_php_or_unknown' => $counts['inert_php_or_unknown'],
			'malformed_rows'       => $counts['malformed_rows'],
			'invalid_supported'    => $counts['invalid_supported'],
			'duplicate_ids'        => $counts['duplicate_ids'],
			'remapped_ids'         => $counts['remapped_ids'],
			'empty_rows'           => $counts['empty_rows'],
			'code_bytes'           => $counts['code_bytes'],
		];
	}

	/** Stable digest used by the importer to bind every batch to one source snapshot. */
	public function sourceDigest( mixed $rows ): string {
		return hash( 'sha256', serialize( $this->canonicalize( $rows ) ) );
	}

	/** Compare source values using the same key-order-insensitive canonical form as the snapshot digest. */
	public function sameSourceValue( mixed $left, mixed $right ): bool {
		return hash_equals( $this->sourceDigest( $left ), $this->sourceDigest( $right ) );
	}

	/** @return array<string, int|string|bool> */
	private function unavailable(): array {
		return [
			'available'    => false,
			'valid_source' => false,
			'phase'        => 'preview_only',
			'network_id'   => $this->networkId,
			'site_id'      => $this->siteId,
			'import_ready' => false,
		];
	}

	private function isJsonSafe( mixed $value, int $depth = 0 ): bool {
		if ( $depth > 32 ) {
			return false;
		}
		if ( is_string( $value ) ) {
			return preg_match( '//u', $value ) === 1;
		}
		if ( is_float( $value ) ) {
			return is_finite( $value );
		}
		if ( is_array( $value ) ) {
			foreach ( $value as $key => $child ) {
				if ( is_string( $key ) && preg_match( '//u', $key ) !== 1 ) {
					return false;
				}
				if ( ! $this->isJsonSafe( $child, $depth + 1 ) ) {
					return false;
				}
			}
			return true;
		}

		return is_null( $value ) || is_bool( $value ) || is_int( $value );
	}

	private function canonicalize( mixed $value, int $depth = 0 ): mixed {
		if ( $depth > 32 ) {
			return '[maximum-depth]';
		}

		if ( ! is_array( $value ) ) {
			return is_null( $value ) || is_scalar( $value )
				? $value
				: '[unsupported:' . get_debug_type( $value ) . ']';
		}

		if ( ! array_is_list( $value ) ) {
			ksort( $value );
		}

		$canonical = [];
		foreach ( $value as $key => $child ) {
			$canonical[ $key ] = $this->canonicalize( $child, $depth + 1 );
		}

		return $canonical;
	}
}
