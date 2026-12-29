<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomCode;

use PHPUnit\Framework\TestCase;
use RuntimeException;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleService;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeRepositoryInterface;

final class CustomCodeLifecycleServiceTest extends TestCase {
	public function testLifecyclePreservesSourceAndRequiresCurrentRevision(): void {
		$repository = new LifecycleRepository();
		$service = new CustomCodeLifecycleService( $repository );
		self::assertTrue( $service->apply( 'row01', 1, 'lock' )['is_locked'] );
		try {
			$service->apply( 'row01', 2, 'trash' );
			self::fail( 'Locked row was mutated.' );
		} catch ( RuntimeException ) {
			self::assertSame( 2, $repository->row['revision_no'] );
		}
		$service->apply( 'row01', 2, 'unlock' );
		self::assertSame( 'trash', $service->apply( 'row01', 3, 'trash' )['status'] );
		self::assertSame( 'draft', $service->apply( 'row01', 4, 'restore' )['status'] );
		self::assertSame( 'private-source', $repository->row['source_code'] );
		try {
			$service->apply( 'row01', 1, 'disable' );
			self::fail( 'Stale revision was accepted.' );
		} catch ( RuntimeException ) {
			self::assertSame( 5, $repository->row['revision_no'] );
		}
	}

	public function testUnsupportedActivationCannotWrite(): void {
		foreach ( [ 'php', 'python', 'javascript' ] as $language ) {
			$repository = new LifecycleRepository();
			$repository->row += [ 'language' => $language, 'hook_location' => 'header_before', 'breakpoint_ids' => [ 'mobile' ] ];
			try {
				( new CustomCodeLifecycleService( $repository ) )->apply( 'row01', 1, 'activate' );
				self::fail( 'Unsupported activation was accepted.' );
			} catch ( RuntimeException ) {
				self::assertSame( 1, $repository->row['revision_no'] );
			}
		}
	}

	public function testInvalidActionsAndStatesCannotWrite(): void {
		foreach ( [
			[ 'row01', 1, 'publish', 'draft', false ],
			[ 'row01', 1, 'draft', 'draft', false ],
			[ 'row01', 1, 'disable', 'inactive', false ],
			[ 'missing', 1, 'trash', 'draft', false ],
			[ 'row01', 1, 'restore', 'draft', false ],
			[ 'row01', 1, 'unlock', 'draft', false ],
			[ 'row01', 1, 'lock', 'trash', false ],
			[ 'row01', 1, 'restore', 'trash', true ],
		] as [ $id, $revision, $action, $status, $locked ] ) {
			$repository = new LifecycleRepository();
			$repository->row['status'] = $status;
			$repository->row['is_locked'] = $locked;
			$before = $repository->row;
			try {
				( new CustomCodeLifecycleService( $repository ) )->apply( $id, $revision, $action );
				self::fail( 'Invalid lifecycle transition was accepted.' );
			} catch ( \InvalidArgumentException | RuntimeException ) {
				self::assertSame( $before, $repository->row );
			}
		}
	}

	public function testConcurrentWriteRejectsWithoutReturningSuccess(): void {
		$repository = new LifecycleRepository();
		$repository->conflict = true;
		$this->expectException( RuntimeException::class );
		( new CustomCodeLifecycleService( $repository ) )->apply( 'row01', 1, 'trash' );
	}
}

final class LifecycleRepository implements CustomCodeRepositoryInterface {
	/** @var array<string,mixed> */
	public array $row = [ 'id' => 'row01', 'revision_no' => 1, 'status' => 'draft', 'is_locked' => false, 'source_code' => 'private-source' ];
	public bool $conflict = false;
	public function query( array $filters = [], int $limit = 50, int $offset = 0 ): array { return []; }
	public function tagsForSnippets( array $snippetIds ): array { return []; }
	public function find( string $id ): ?array { return $id === 'row01' ? $this->row : null; }
	public function count( array $filters = [] ): int { return 1; }
	public function save( array $record ): string {
		if ( $this->conflict || $record['expected_revision'] !== $this->row['revision_no'] ) {
			throw new RuntimeException( 'Concurrent write conflict.' );
		}
		$record['revision_no'] = $this->row['revision_no'] + 1;
		$this->row = $record;
		return 'row01';
	}
}
