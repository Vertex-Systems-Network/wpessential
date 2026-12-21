<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Modules\SiteKit\SiteKitBreakpoints;
use WPEssential\Modules\SiteKit\SiteKitSnippets;

/** Feed only verified imports and explicitly activated records into the existing safe-mode renderer. */
final class CustomCodeRuntime {
	/** @var list<array<string,mixed>>|null */
	private ?array $snapshot = null;

	public function __construct(
		private readonly CustomCodeRepositoryInterface $repository,
		private readonly CustomCodeLegacyImportBatchService $importer,
		private readonly int $siteId,
	) {}

	/**
	 * @param list<array<string,mixed>> $legacy
	 * @return list<array<string,mixed>>
	 */
	public function rows( array $legacy ): array {
		if ( function_exists( 'get_current_blog_id' ) && get_current_blog_id() !== $this->siteId ) {
			return $legacy;
		}
		if ( $this->snapshot !== null ) {
			return $this->snapshot;
		}
		$ids = $this->importer->verifiedIds();
		$rows = $ids === [] ? $legacy : [];
		$imports = array_flip( $ids );
		$seen = [];
		$ordered = [];
		try {
			$offset = 0;
			do {
				$page = $this->repository->query( [ 'status' => 'active' ], 100, $offset );
				$size = count( $page );
				$offset += $size;
				foreach ( $page as $record ) {
					$id = (string) $record['id'];
					if ( isset( $seen[ $id ] ) || $record['status'] !== 'active' ) {
						continue;
					}
					$seen[ $id ] = true;
					if ( isset( $record['legacy_record'] ) && ! isset( $imports[ $id ] ) ) {
						continue;
					}
					if ( ( $record['display_rules']['inert'] ?? true ) !== false ) {
						continue;
					}
					$rules = $record['display_rules'];
					$now = time();
					$audience = $rules['audience'] ?? 'all';
					if ( ( ! empty( $rules['starts'] ) && $now < $rules['starts'] )
						|| ( ! empty( $rules['ends'] ) && $now >= $rules['ends'] )
						|| ( $audience !== 'all' && ( $audience === 'in' ) !== is_user_logged_in() ) ) {
						continue;
					}
					if ( ! empty( $rules['roles'] ) && ! array_intersect( $rules['roles'], wp_get_current_user()->roles ) ) {
						continue;
					}
					if ( ! empty( $rules['post_types'] ) && ! is_singular( $rules['post_types'] ) ) {
						continue;
					}
					if ( ! empty( $rules['exclude_ids'] ) && is_singular() && in_array( get_queried_object_id(), $rules['exclude_ids'], true ) ) {
						continue;
					}
					if ( isset( $rules['groups'] ) && ! SnippetConditions::matches( $rules['groups'] ) ) {
						continue;
					}
					$managed = ( $rules['source'] ?? '' ) === 'managed' && ! isset( $record['legacy_record'] );
					if ( $managed && SnippetIncidents::paused( $record ) ) {
						continue;
					}
					try {
						$row = self::convert( $record );
					} catch ( \Throwable ) {
						$row = null;
					}
					if ( $row === null && $managed ) {
						SnippetIncidents::pause( $record );
					}
					if ( $row !== null ) {
						if ( $managed && $row['type'] === 'js' && \WPEssential\Platform\Admin\Core\BuilderPermissions::canManageSource() ) {
							$row['diagnostic_key'] = $this->siteId . ':' . get_current_user_id() . ':' . $id . ':' . (int) $record['revision_no'];
						}
						if ( isset( $imports[ $id ] ) ) {
							$ordered[ $imports[ $id ] ] = $row;
						} else {
							$rows[] = $row;
						}
					}
				}
			} while ( $size === 100 );
			ksort( $ordered );
			$rows = array_merge( array_values( $ordered ), $rows );
		} catch ( \RuntimeException ) {
			// Never resurrect deactivated code after cutover during a database failure.
			$rows = $ids === [] ? $legacy : [];
		}
		$this->snapshot = $rows;
		return $rows;
	}

	/** @param array<string,mixed> $record
	 * @return array<string,mixed>|null
	 */
	public static function convert( array $record ): ?array {
		$rules = $record['display_rules'] ?? [];
		if ( ! is_array( $rules ) ) {
			return null;
		}
		if ( ( $rules['source'] ?? '' ) === 'legacy' ) {
			$original = $record['legacy_record'] ?? null;
			if ( ! is_array( $original ) || ! SiteKitSnippets::isFreeType( $original['type'] ?? null ) ) {
				return null;
			}
			$original['enabled'] = true;
			$original['id'] = $record['id'];
			return SiteKitSnippets::clean( $original, true );
		}
		$type = $record['language'] ?? '';
		$type = $type === 'javascript' ? 'js' : $type;
		$devices = $record['breakpoint_ids'] ?? [];
		$scope = $rules['scope'] ?? 'all';
		$manual = ( $record['hook_location'] ?? '' ) === 'shortcode';
		if ( $manual && ( $type !== 'html' || ! in_array( $scope, [ 'all', 'public' ], true ) ) ) {
			return null;
		}
		$location = match ( $record['hook_location'] ?? '' ) {
			'shortcode' => 'footer', // Use the existing HTML sanitizer before separating manual output.
			'header_before', 'header_after' => 'head',
			'footer_before', 'footer_after' => 'footer',
			'body_before' => 'body_open',
			'body_after' => 'footer',
			'content_before' => 'before_content',
			'content_after' => 'after_content',
			default => null,
		};
		if ( $location === null || ! SiteKitSnippets::isFreeType( $type )
			|| ! in_array( $scope, [ 'all', 'public', 'admin', 'login' ], true )
			|| ! is_array( $devices ) || ! array_is_list( $devices )
			|| ( $devices !== [] && ! in_array( $type, [ 'css', 'scss' ], true ) ) ) {
			return null;
		}
		$media = [];
		$ranges = $devices === [] ? [] : SiteKitBreakpoints::ranges();
		foreach ( $devices as $device ) {
			if ( ! is_string( $device ) || ! isset( $ranges[ $device ] ) ) {
				return null;
			}
			$media[] = $ranges[ $device ]['media'];
		}
		$input = [
			'id'        => $record['id'] ?? '',
			'title'     => $record['name'] ?? '',
			'type'      => $type,
			'code'      => $record['source_code'] ?? '',
			'enabled'   => true,
			'priority'  => $record['priority'] ?? 10,
			'condition' => $rules['condition'] ?? 'all',
			'page_ids'  => $rules['page_ids'] ?? [],
			'location'  => in_array( $scope, [ 'admin', 'login' ], true ) ? $scope : $location,
		];
		$row = SiteKitSnippets::clean( $input, true );
		if ( $row === null || ( $row['condition'] === 'pages' && $row['page_ids'] !== ( $rules['page_ids'] ?? [] ) ) ) {
			return null;
		}
		if ( $manual ) {
			$row['location'] = 'shortcode';
			$row['shortcode_key'] = (string) ( $record['shortcode_key'] ?? '' );
		}
		$row['managed_media'] = implode( ', ', $media );
		return $row;
	}
}
