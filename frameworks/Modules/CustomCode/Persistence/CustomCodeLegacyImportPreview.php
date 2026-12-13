<?php

declare(strict_types=1);

namespace WPEssential\\Modules\\CustomCode\\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\\Modules\\SiteKit\\SiteKitSnippets;

/**
 * Read-only legacy import preflight. It never writes options or snippet tables.
 */
final class CustomCodeLegacyImportPreview {

	private const TYPE_MAP = [
		'css'  => 'css',
		'scss' => 'scss',
		'js'   => 'javascript',
		'html' => 'html',
	];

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

		$rows = get_option( SiteKitSnippets::OPTION, [] );
		if ( ! is_array( $rows ) ) {
			return [
				'available'      => true,
				'valid_source'   => false,
				'phase'          => 'preview_only',
				'network_id'     => $this->networkId,
				'site_id'        => $this->siteId,
				'source_count'   => 0,
				'source_digest'  => hash( 'sha256', serialize( $this->canonicalize( $rows ) ) ),
				'malformed_rows' => 1,
				'import_ready'   => false,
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
		$seenIds = [];

		foreach ( $rows as $index => $row ) {
			if ( ! is_array( $row ) ) {
				++$counts['malformed_rows'];
				continue;
			}

			$rawId = $row['id'] ?? null;
			$id    = is_scalar( $rawId )
				? substr( strtolower( (string) preg_replace( '/[^a-z0-9]/i', '', (string) $rawId ) ), 0, 32 )
				: '';
			if ( $id === '' ) {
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
			if ( ! isset( self::TYPE_MAP[ $type ] ) ) {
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
			'import_ready'         => $counts['malformed_rows'] === 0 && $counts['invalid_supported'] === 0,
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
