<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomCode;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeListReadModel;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeRepositoryInterface;

final class CustomCodeListReadModelTest extends TestCase {

	public function testReadReturnsPagedProjectionAndCountsWithoutSourceCode(): void {
		$repository = new ListReadFakeRepository();
		$readModel  = new CustomCodeListReadModel( $repository );
		$result     = $readModel->list(
			[
				'page'        => 2,
				'per_page'    => 5,
				'view'        => 'active',
				'search'      => 'banner',
				'language'    => 'css',
				'hook_location' => 'header_before',
				'order_by'    => 'name',
				'order'       => 'DESC',
			]
		);

		self::assertSame( 2, $result['page'] );
		self::assertSame( 5, $result['per_page'] );
		self::assertSame( 6, $result['total'] );
		self::assertSame( 2, $result['total_pages'] );
		self::assertSame( 5, $repository->lastLimit );
		self::assertSame( 5, $repository->lastOffset );
		self::assertSame( 'active', $repository->lastFilters['status'] );
		self::assertSame( 'banner', $repository->lastFilters['search'] );
		self::assertSame( 'name', $repository->lastFilters['order_by'] );
		self::assertSame(
			[ 'all' => 15, 'active' => 6, 'inactive' => 2, 'draft' => 5, 'locked' => 3, 'trash' => 1 ],
			$result['views']
		);
		self::assertArrayNotHasKey( 'source_code', $result['items'][0] );
		self::assertArrayNotHasKey( 'legacy_record', $result['items'][0] );
		self::assertArrayNotHasKey( 'display_rules', $result['items'][0] );
		self::assertSame( 2, $result['items'][0]['breakpoint_count'] );
		self::assertSame( 1, $result['items'][0]['target_count'] );
		self::assertSame( [ 'Campaign', 'Homepage' ], $result['items'][0]['tags'] );
	}

	public function testReadRejectsInvalidViewFiltersAndSortFields(): void {
		$readModel = new CustomCodeListReadModel( new ListReadFakeRepository() );
		foreach (
			[
				[ 'view' => 'unknown' ],
				[ 'language' => 'eval' ],
				[ 'hook_location' => 'arbitrary_hook' ],
				[ 'order_by' => 'source_code' ],
				[ 'order' => 'RANDOM' ],
				[ 'per_page' => 101 ],
				[ 'activated_from' => '2026-02-30' ],
				[ 'priority_min' => 20, 'priority_max' => 10 ],
			] as $request
		) {
			try {
				$readModel->list( $request );
				self::fail( 'Invalid request was accepted: ' . wp_json_encode( $request ) );
			} catch ( InvalidArgumentException ) {
				self::assertTrue( true );
			}
		}
	}
}

final class ListReadFakeRepository implements CustomCodeRepositoryInterface {
	/** @var array<string,mixed> */
	public array $lastFilters = [];
	public int $lastLimit = 0;
	public int $lastOffset = 0;

	public function query( array $filters = [], int $limit = 50, int $offset = 0 ): array {
		$this->lastFilters = $filters;
		$this->lastLimit   = $limit;
		$this->lastOffset  = $offset;
		return [
			[
				'id' => 'row01', 'name' => 'Hero banner', 'description' => 'Homepage hero', 'language' => 'css',
				'priority' => 10, 'hook_location' => 'header_before', 'shortcode_key' => 'wpecc_row01',
				'author_id' => 3, 'revision_no' => 2, 'status' => 'active', 'is_locked' => false,
				'created_at'   => '2026-12-14 10:00:00',
				'updated_at'   => '2026-12-14 11:00:00',
				'activated_at' => '2026-12-14 11:00:00',
				'breakpoint_ids' => [ 'tablet', 'desktop' ], 'display_rules' => [ [ 'type' => 'home' ] ],
				'source_code' => 'should never leave repository', 'legacy_record' => [ 'code' => 'private' ],
			],
		];
	}

	public function tagsForSnippets( array $snippetIds ): array {
		return [ 'row01' => [ 'Campaign', 'Homepage' ] ];
	}

	public function find( string $id ): ?array {
		return null;
	}

	public function save( array $record ): string {
		return (string) ( $record['id'] ?? '' );
	}

	public function count( array $filters = [] ): int {
		if ( ( $filters['status'] ?? '' ) === 'active' ) {
			return 6;
		}
		if ( ( $filters['status'] ?? '' ) === 'inactive' ) {
			return 2;
		}
		if ( ( $filters['status'] ?? '' ) === 'draft' ) {
			return 5;
		}
		if ( ( $filters['status'] ?? '' ) === 'trash' ) {
			return 1;
		}
		if ( ! empty( $filters['is_locked'] ) ) {
			return 3;
		}
		return 15;
	}
}
