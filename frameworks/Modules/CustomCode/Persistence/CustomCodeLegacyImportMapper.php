<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Modules\SiteKit\SiteKitSnippets;

/** Converts one legacy row into a managed-table record without enabling unsupported behavior. */
final class CustomCodeLegacyImportMapper {

	/**
	 * @param list<mixed> $rows
	 * @param (callable(string, mixed):bool)|null $isAvailable
	 * @return list<string>
	 */
	public function ids( array $rows, string $sourceDigest, ?callable $isAvailable = null ): array {
		$ids  = [];
		$seen = [];
		foreach ( $rows as $index => $row ) {
			$rawId = is_array( $row ) && is_scalar( $row['id'] ?? null ) ? (string) $row['id'] : '';
			$id    = preg_match( '/^[a-z0-9]{1,32}$/D', $rawId ) === 1 ? $rawId : '';
			if ( $id !== '' && ! isset( $seen[ $id ] ) && ( $isAvailable === null || $isAvailable( $id, $row ) ) ) {
				$seen[ $id ] = true;
				$ids[]       = $id;
				continue;
			}

			$encoded = is_array( $row ) ? json_encode( $row ) : json_encode( [ 'row' => $row ] );
			$encoded = is_string( $encoded ) ? $encoded : '';
			$salt    = 0;
			do {
				$candidate = 'cc' . substr( hash( 'sha256', $sourceDigest . ':' . $index . ':' . $encoded . ':' . $salt ), 0, 30 );
				++$salt;
			} while ( isset( $seen[ $candidate ] ) || ( $isAvailable !== null && ! $isAvailable( $candidate, $row ) ) );

			$seen[ $candidate ] = true;
			$ids[]              = $candidate;
		}

		return $ids;
	}

	/**
	 * @param array<string,mixed> $legacy
	 * @return array<string,mixed>
	 */
	public function map( array $legacy, string $id, int $authorId, int $startedAt, int $sourceIndex ): array {
		$type = is_string( $legacy['type'] ?? null ) ? strtolower( trim( $legacy['type'] ) ) : '';
		$source = $legacy;
		$source['type'] = $type;
		$clean = SiteKitSnippets::clean( $source, true );

		$legacyLocation = is_string( $legacy['location'] ?? null ) ? $legacy['location'] : 'footer';
		$locations      = [
			'head'           => 'header_before',
			'footer'         => 'footer_before',
			'body_open'      => 'body_before',
			'before_content' => 'content_before',
			'after_content'  => 'content_after',
			'admin'          => 'footer_after',
			'login'          => 'footer_after',
		];
		$location       = $locations[ $legacyLocation ] ?? 'header_before';
		$legacyContext  = in_array( $legacyLocation, [ 'admin', 'login' ], true ) ? $legacyLocation : ( isset( $locations[ $legacyLocation ] ) ? 'public' : 'unsupported' );
		$isSupported    = SiteKitSnippets::isFreeType( $type );
		$language       = match ( $type ) {
			'css', 'scss', 'html' => $type,
			'js' => 'javascript',
			'php' => 'php',
			default => 'legacy_unknown',
		};
		$code = is_scalar( $legacy['code'] ?? null ) ? (string) $legacy['code'] : '';
		if ( $clean !== null ) {
			$code = $clean['code'];
		}
		if ( strlen( $code ) > 262144 ) {
			$code = '';
		}

		$title = is_scalar( $legacy['title'] ?? null ) ? trim( (string) wp_strip_all_tags( (string) $legacy['title'] ) ) : '';
		if ( $title === '' ) {
			$title = sprintf( 'Legacy snippet %d', $sourceIndex + 1 );
		}
		$description = is_scalar( $legacy['description'] ?? null )
			? (string) wp_strip_all_tags( (string) $legacy['description'] )
			: '';
		$priority = is_numeric( $legacy['priority'] ?? null ) ? max( 0, min( 1000, (int) $legacy['priority'] ) ) : 10;
		$condition = is_string( $legacy['condition'] ?? null ) && in_array( $legacy['condition'], [ 'all', 'front', 'pages' ], true )
			? $legacy['condition']
			: 'all';
		$pageIds = $clean['page_ids'] ?? [];
		$scope   = is_string( $legacy['scope'] ?? null ) && array_key_exists( $legacy['scope'], SiteKitSnippets::SCOPES )
			? $legacy['scope']
			: 'all';
		$enabled = $clean !== null
			&& $isSupported
			&& ! empty( $legacy['enabled'] )
			&& $legacyContext !== 'unsupported';
		$updated = is_numeric( $legacy['updated'] ?? null ) ? (int) $legacy['updated'] : 0;
		$createdAt = gmdate( 'Y-m-d H:i:s', $updated > 0 ? $updated : $startedAt );

		return [
			'id'              => $id,
			'name'            => substr( $title, 0, 120 ),
			'description'     => $description,
			'language'        => $language,
			'source_code'     => $code,
			'priority'        => $priority,
			'status'           => $enabled ? 'active' : 'inactive',
			'is_locked'        => ! $isSupported,
			'hook_location'    => $location,
			'display_rules'    => [
				'schema_version' => 1,
				'source'         => 'legacy',
				'condition'      => $condition,
				'page_ids'       => $pageIds,
				'scope'          => $scope,
				'legacy_location' => $legacyLocation,
				'legacy_context' => $legacyContext,
				'inert'          => ! $enabled,
			],
			'breakpoint_ids'   => [],
			'shortcode_key'    => 'wpecc_' . $id,
			'author_id'        => $authorId > 0 ? $authorId : null,
			'revision_no'      => 1,
			'created_at'       => $createdAt,
			'revision_reason'  => 'import',
			'legacy_record'    => $legacy,
		];
	}
}
