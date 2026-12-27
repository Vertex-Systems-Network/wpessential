<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomCode;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditor;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeRepositoryInterface;

final class CustomCodeDraftEditorTest extends TestCase {
	/** @return array<string,mixed> */
	private function values(): array {
		return [
			'name' => 'Sample',
			'description' => 'Description',
			'language' => 'css',
			'source_code' => 'body { color: red; }',
			'priority' => 10,
			'hook_location' => 'header_before',
		];
	}

	public function testCreateStaysDraftAndReturnsStoredRecord(): void {
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::once() )->method( 'save' )->with( self::callback( static function ( array $record ): bool {
			return $record['status'] === 'draft' && $record['author_id'] === 17
				&& $record['source_code'] === 'body { color: red; }'
				&& ! isset( $record['id'] ) && ! isset( $record['expected_revision'] );
		} ) )->willReturn( 'abc123' );
		$repo->expects( self::once() )->method( 'find' )->with( 'abc123' )->willReturn(
			$this->values() + [ 'id' => 'abc123', 'status' => 'draft', 'revision_no' => '1', 'is_locked' => '0' ],
		);
		$result = ( new CustomCodeDraftEditor( $repo ) )->save( $this->values(), 17 );
		self::assertSame( 'abc123', $result['id'] );
		self::assertSame( 'draft', $result['status'] );
		self::assertFalse( $result['is_locked'] );
		self::assertSame( 1, $result['revision_no'] );
	}

	public function testEditPreservesUnsubmittedTargetingAndRejectsStaleOrLockedRecords(): void {
		$existing = $this->values() + [
			'id' => 'abc123', 'status' => 'inactive', 'revision_no' => 4, 'is_locked' => false,
			'display_rules' => [ 'page' => [ 2 ] ], 'breakpoint_ids' => [ 'mobile' ],
			'legacy_record' => [ 'origin' => 'import' ], 'author_id' => 3,
		];
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::exactly( 3 ) )->method( 'find' )->willReturn( $existing, $existing, $existing );
		$repo->expects( self::once() )->method( 'save' )->with( self::callback( static function ( array $record ): bool {
			return $record['expected_revision'] === 4 && $record['status'] === 'inactive'
				&& $record['display_rules'] === [ 'page' => [ 2 ] ] && $record['breakpoint_ids'] === [ 'mobile' ]
				&& $record['legacy_record'] === [ 'origin' => 'import' ] && $record['author_id'] === 3;
		} ) )->willReturn( 'abc123' );
		$editor = new CustomCodeDraftEditor( $repo );
		$editor->save( $this->values() + [ 'id' => 'abc123', 'expected_revision' => 4 ], 17 );
		try {
			$editor->save( $this->values() + [ 'id' => 'abc123', 'expected_revision' => 3 ], 17 );
			self::fail( 'Stale edit accepted.' );
		} catch ( RuntimeException ) {
			self::assertTrue( true );
		}
		$locked = $existing;
		$locked['is_locked'] = true;
		$lockedRepo = $this->createMock( CustomCodeRepositoryInterface::class );
		$lockedRepo->method( 'find' )->willReturn( $locked );
		$lockedRepo->expects( self::never() )->method( 'save' );
		$this->expectException( RuntimeException::class );
		( new CustomCodeDraftEditor( $lockedRepo ) )->save( $this->values() + [ 'id' => 'abc123', 'expected_revision' => 4 ], 17 );
	}

	public function testTargetingIsValidatedSavedAndReturned(): void {
		$rules = [ 'condition' => 'pages', 'page_ids' => [ 12, 34 ], 'scope' => 'public' ];
		$values = $this->values() + [ 'display_rules' => $rules, 'breakpoint_ids' => [ 'mobile', 'tablet' ] ];
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::once() )->method( 'save' )->with( self::callback( static fn ( array $record ): bool =>
			$record['breakpoint_ids'] === [ 'mobile', 'tablet' ]
			&& $record['display_rules']['condition'] === 'pages'
			&& $record['display_rules']['page_ids'] === [ 12, 34 ]
			&& $record['display_rules']['inert'] === true
		) )->willReturn( 'abc123' );
		$repo->expects( self::once() )->method( 'find' )->willReturn(
			$values + [ 'id' => 'abc123', 'status' => 'draft', 'revision_no' => 1, 'is_locked' => false ],
		);
		$result = ( new CustomCodeDraftEditor( $repo ) )->save( $values, 17 );
		self::assertSame( [ 'mobile', 'tablet' ], $result['breakpoint_ids'] );
		self::assertSame( $rules, array_intersect_key( $result['display_rules'], $rules ) );
	}

	public function testEmptySelectedPagesCannotBeSaved(): void {
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::never() )->method( 'save' );
		$this->expectException( InvalidArgumentException::class );
		$values = $this->values();
		$values['display_rules'] = [ 'condition' => 'pages' ];
		( new CustomCodeDraftEditor( $repo ) )->save( $values, 17 );
	}

	public function testAllPagesRejectsExplicitPageIds(): void {
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::never() )->method( 'save' );
		$rules = [ 'condition' => 'all', 'page_ids' => [ 12 ] ];
		$this->expectException( InvalidArgumentException::class );
		$this->expectExceptionMessage( 'Page targeting requires the pages condition.' );
		( new CustomCodeDraftEditor( $repo ) )->save( $this->values() + [ 'display_rules' => $rules ], 17 );
	}

	public function testMalformedRulesCannotSilentlyBroadenTargeting(): void {
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::never() )->method( 'save' );
		$editor = new CustomCodeDraftEditor( $repo );
		$cases = [
			[ 'condition' => null ],
			[ 'scope' => null ],
			[ 'page_ids' => null ],
			[ 'condition' => 'pages', 'page_ids' => [ 9007199254740992 ] ],
			[ 'condition' => 'pages', 'page_ids' => range( 1, 501 ) ],
		];
		foreach ( $cases as $rules ) {
			try {
				$editor->save( $this->values() + [ 'display_rules' => $rules ], 17 );
				self::fail( 'Invalid targeting was accepted.' );
			} catch ( InvalidArgumentException $error ) {
				self::assertSame( 'Invalid display targeting rules.', $error->getMessage() );
			}
		}
	}

	public function testInvalidTargetingIsRejectedBeforeSave(): void {
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::never() )->method( 'save' );
		$this->expectException( InvalidArgumentException::class );
		$values = $this->values();
		$values['breakpoint_ids'] = [ '../admin' ];
		( new CustomCodeDraftEditor( $repo ) )->save( $values, 17 );
	}

	public function testActivationRequiresConfirmationAndScheduleMustBeOrdered(): void {
		foreach ( [
			[ 'save_status' => 'active' ],
			[ 'display_rules' => [ 'starts' => 100, 'ends' => 99 ] ],
			[ 'display_rules' => [ 'audience' => 'unknown' ] ],
			[ 'display_rules' => [ 'audience' => 'out', 'roles' => [ 'editor' ] ] ],
			[ 'display_rules' => [ 'roles' => [ 'bad role' ] ] ],
			[ 'display_rules' => [ 'scope' => 'admin', 'post_types' => [ 'page' ] ] ],
			[ 'display_rules' => [ 'exclude_ids' => [ 0 ] ] ],
		] as $extra ) {
			$repo = $this->createMock( CustomCodeRepositoryInterface::class );
			$repo->expects( self::never() )->method( 'save' );
			try {
				( new CustomCodeDraftEditor( $repo ) )->save( $extra + $this->values(), 17 );
				self::fail( 'Invalid activation or schedule was accepted.' );
			} catch ( InvalidArgumentException $error ) {
				self::assertNotSame( '', $error->getMessage() );
			}
		}
	}

	public function testClientCannotProvideStatusOrRevisionOnCreate(): void {
		$repo = $this->createMock( CustomCodeRepositoryInterface::class );
		$repo->expects( self::never() )->method( 'save' );
		$this->expectException( InvalidArgumentException::class );
		( new CustomCodeDraftEditor( $repo ) )->save( $this->values() + [ 'expected_revision' => 5, 'status' => 'active' ], 17 );
	}
}
