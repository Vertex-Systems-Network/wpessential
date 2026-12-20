<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomCode;

use WPEssential\Modules\CustomCode\Persistence\CustomCodeRuntime;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleService;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditor;
use PHPUnit\Framework\TestCase;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportBatchService;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportCheckpointStoreInterface;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportMapper;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportPreview;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportSourceInterface;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeRepositoryInterface;

final class CustomCodeLegacyImportBatchServiceTest extends TestCase {

	public function testCutoverActivatesOnlyTheSavedRevisionOnce(): void {
		$rows = [ $this->row( 'first', 'body{color:red}' ) ];
		$source = new FakeLegacySource( $rows );
		$repository = new FakeCustomCodeRepository();
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), new FakeCheckpointStore(), $repository );
		$digest = (string) $service->preview()['source_digest'];
		$runtime = static fn () => ( new CustomCodeRuntime( $repository, $service, 1 ) )->rows( $rows );
		$service->run( 'batch', $digest );
		self::assertSame( $rows, $runtime() );
		$service->run( 'verify', $digest );
		self::assertCount( 1, $runtime() );
		$lifecycle = new CustomCodeLifecycleService( $repository );
		$lifecycle->apply( 'first', 1, 'disable' );
		self::assertSame( [], $runtime() );
		$changed = [ $this->row( 'first', 'body{color:green}' ) ];
		$source->value = $changed;
		self::assertSame( [], ( new CustomCodeRuntime( $repository, $service, 1 ) )->rows( $changed ) );
		$source->value = $rows;
		$editor = new CustomCodeDraftEditor( $repository );
		$editor->save( [
			'id' => 'first', 'expected_revision' => 2, 'name' => 'Edited', 'description' => '',
			'language' => 'css', 'source_code' => 'body{color:blue}', 'priority' => 10, 'hook_location' => 'header_before',
		], 1 );
		self::assertSame( [], $runtime() );
		$lifecycle->apply( 'first', 3, 'activate' );
		self::assertSame( [ 'body{color:blue}' ], array_column( $runtime(), 'code' ) );
		self::assertSame( $rows, $source->read() );
		$lifecycle->apply( 'first', 4, 'trash' );
		self::assertSame( [], $runtime() );
	}

	public function testBatchImportResumesAndVerifiesExactLegacyRows(): void {
		$source = new FakeLegacySource( [
			$this->row( 'first', 'body{color:red}' ),
			$this->row( 'second', '.box{color:blue}', 'scss' ),
			$this->row( 'third', 'console.log(1)', 'js' ),
		] );
		$state      = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$preview    = new CustomCodeLegacyImportPreview( 1, 1 );
		$service    = new CustomCodeLegacyImportBatchService( $source, $preview, $state, $repository, new CustomCodeLegacyImportMapper() );
		$digest     = (string) $service->preview()['source_digest'];

		$first = $service->run( 'batch', $digest, 0, 2 );
		self::assertSame( 'importing', $first['phase'] );
		self::assertSame( 2, $first['next_offset'] );
		self::assertCount( 2, $repository->records );

		$second = $service->run( 'batch', $digest, 2, 2 );
		self::assertSame( 'ready_to_verify', $second['phase'] );
		self::assertSame( 3, $second['next_offset'] );

		$verified = $service->run( 'verify', $digest );
		self::assertSame( 'verified', $verified['phase'] );
		self::assertTrue( $verified['verified'] );
		self::assertSame( 1, $repository->records[ 'second' ]['revision_no'] );
	}

	public function testVerificationAllowsUnrelatedManagedRowsAndCanonicalKeyOrder(): void {
		$row = $this->row( 'stable', 'body{color:red}' );
		$source = new FakeLegacySource( [ $row ] );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$repository->records['unrelated'] = [ 'id' => 'unrelated', 'legacy_record' => null, 'revision_no' => 1 ];
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$digest = (string) $service->preview()['source_digest'];
		$service->run( 'batch', $digest, 0, 1 );

		$repository->records['stable']['legacy_record'] = array_reverse( $row, true );
		$result = $service->run( 'verify', $digest );

		self::assertSame( 'verified', $result['phase'] );
		self::assertTrue( $result['verified'] );
		self::assertCount( 2, $repository->records );
	}

	public function testRetryDoesNotCreateDuplicateRevisionForCopiedBatch(): void {
		$source = new FakeLegacySource( [ $this->row( 'stable', 'body{color:red}' ) ] );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$digest = (string) $service->preview()['source_digest'];

		$service->run( 'batch', $digest, 0, 1 );
		$revision = $repository->records['stable']['revision_no'];
		$state->value['next_offset'] = 0; // Simulates a crash after row commit and before checkpoint update.
		$state->value['phase'] = 'importing';
		$service->run( 'batch', $digest, 0, 1 );

		self::assertSame( $revision, $repository->records['stable']['revision_no'] );
	}

	public function testSourceDriftRequiresRestartAndPreservesRowsAlreadyCopied(): void {
		$source = new FakeLegacySource( [ $this->row( 'first', 'body{color:red}' ) ] );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$oldDigest = (string) $service->preview()['source_digest'];
		$service->run( 'batch', $oldDigest, 0, 1 );

		$source->value[] = $this->row( 'second', 'body{color:blue}' );
		$newDigest = (string) $service->preview()['source_digest'];
		$stale = $service->run( 'batch', $oldDigest, 1, 1 );
		self::assertSame( 'source_changed', $stale['phase'] );
		self::assertArrayHasKey( 'first', $repository->records );

		$restarted = $service->run( 'batch', $newDigest, 0, 1, true );
		self::assertSame( 1, $restarted['next_offset'] );
		$finished = $service->run( 'batch', $newDigest, 1, 1 );
		self::assertSame( 2, $finished['next_offset'] );
		self::assertSame( 'verified', $service->run( 'verify', $newDigest )['phase'] );
		self::assertCount( 2, $repository->records );
	}

	public function testUnstructuredOrMalformedSourceCannotMutateManagedStorage(): void {
		foreach ( [ 'not-a-list' => 'scalar', [ [ 'type' => 'css', 'code' => 'x' ], 'malformed' ] ] as $rows ) {
			$source = new FakeLegacySource( $rows );
			$state = new FakeCheckpointStore();
			$repository = new FakeCustomCodeRepository();
			$preview = new CustomCodeLegacyImportPreview( 1, 1 );
			$service = new CustomCodeLegacyImportBatchService( $source, $preview, $state, $repository );
			$digest = $preview->sourceDigest( $rows );
			$result = $service->run( 'batch', $digest, 0 );

			self::assertSame( 'blocked', $result['phase'] );
			self::assertSame( [], $repository->records );
			self::assertNull( $state->value );
		}
	}

	public function testPreviewRequiresJsonSafeListBeforeImport(): void {
		$preview = new CustomCodeLegacyImportPreview( 1, 1 );
		$valid = $preview->previewRows( [ $this->row( 'valid', 'body{color:red}' ) ] );
		$associative = $preview->previewRows( [ 'unexpected-key' => $this->row( 'valid', 'body{color:red}' ) ] );

		self::assertTrue( $valid['import_ready'] );
		self::assertFalse( $associative['import_ready'] );
		self::assertFalse( $associative['list_source'] );
	}

	public function testStatusReportsResumableCheckpointWithoutReturningCodeOrMutatingSource(): void {
		$rows = [
			$this->row( 'statusrow', 'body{color:red}' ),
			$this->row( 'statusrowtwo', 'body{color:blue}' ),
		];
		$source = new FakeLegacySource( $rows );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$before = $service->status();

		self::assertSame( 2, $before['source_count'] );
		self::assertFalse( $before['checkpoint_matches'] );
		self::assertNull( $state->value );
		self::assertSame( [], $repository->records );
		self::assertArrayNotHasKey( 'code', $before );

		$digest = (string) $before['source_digest'];
		$service->run( 'batch', $digest, 0, 1 );
		$after = $service->status();

		self::assertSame( 'importing', $after['checkpoint_phase'] );
		self::assertSame( 1, $after['checkpoint_offset'] );
		self::assertTrue( $after['checkpoint_matches'] );
		self::assertTrue( $after['can_resume'] );
		self::assertFalse( $after['can_verify'] );
	}

	public function testLegacyIdCollisionDoesNotOverwriteExistingManagedRecord(): void {
		$row = $this->row( 'stable', 'body{color:red}' );
		$source = new FakeLegacySource( [ $row ] );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$repository->records['stable'] = [ 'id' => 'stable', 'name' => 'Existing record', 'legacy_record' => null, 'revision_no' => 1 ];
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$digest = (string) $service->preview()['source_digest'];

		$copied = $service->run( 'batch', $digest, 0, 1 );
		$verified = $service->run( 'verify', $digest );

		self::assertSame( 'Existing record', $repository->records['stable']['name'] );
		self::assertNotSame( 'stable', $repository->records[array_key_last( $repository->records )]['id'] );
		self::assertSame( 'ready_to_verify', $copied['phase'] );
		self::assertSame( 'verified', $verified['phase'] );
	}

	public function testPhpAndUnknownLegacyLanguagesArePreservedButInactive(): void {
		$source = new FakeLegacySource( [
			$this->row( 'phprow', 'return 1;', 'php' ),
			$this->row( 'futurelang', 'opaque', 'future-language' ),
		] );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$digest = (string) $service->preview()['source_digest'];
		$service->run( 'batch', $digest, 0, 10 );

		self::assertSame( 'php', $repository->records['phprow']['language'] );
		self::assertSame( 'legacy_unknown', $repository->records['futurelang']['language'] );
		self::assertSame( 'inactive', $repository->records['phprow']['status'] );
		self::assertSame( 'inactive', $repository->records['futurelang']['status'] );
		self::assertTrue( $repository->records['phprow']['is_locked'] );
		self::assertTrue( $repository->records['futurelang']['is_locked'] );
		self::assertSame( $source->value[1], $repository->records['futurelang']['legacy_record'] );
	}

	public function testAdminAndLoginRowsRetainLegacyContextForLaterTargeting(): void {
		$source = new FakeLegacySource( [
			array_replace( $this->row( 'admincss', 'body{color:red}' ), [ 'location' => 'admin' ] ),
			array_replace( $this->row( 'loginjs', 'console.log(1)', 'js' ), [ 'location' => 'login' ] ),
		] );
		$state = new FakeCheckpointStore();
		$repository = new FakeCustomCodeRepository();
		$service = new CustomCodeLegacyImportBatchService( $source, new CustomCodeLegacyImportPreview( 1, 1 ), $state, $repository );
		$digest = (string) $service->preview()['source_digest'];
		$service->run( 'batch', $digest, 0, 10 );

		self::assertSame( 'active', $repository->records['admincss']['status'] );
		self::assertSame( 'admin', $repository->records['admincss']['display_rules']['legacy_context'] );
		self::assertSame( 'active', $repository->records['loginjs']['status'] );
		self::assertSame( 'login', $repository->records['loginjs']['display_rules']['legacy_context'] );
	}

	public function testDuplicateAndMalformedIdsMapDeterministicallyWithoutOverwriting(): void {
		$rows = [ $this->row( 'same', 'a' ), $this->row( 'same', 'b' ), $this->row( '', 'c' ) ];
		$mapper = new CustomCodeLegacyImportMapper();
		$digest = ( new CustomCodeLegacyImportPreview( 1, 1 ) )->sourceDigest( $rows );
		$first = $mapper->ids( $rows, $digest );
		$second = $mapper->ids( $rows, $digest );

		self::assertSame( $first, $second );
		self::assertSame( 'same', $first[0] );
		self::assertCount( 3, array_unique( $first ) );
		self::assertMatchesRegularExpression( '/^[a-z0-9]{32}$/', $first[1] );
	}

	/** @return array<string,mixed> */
	private function row( string $id, string $code, string $type = 'css' ): array {
		return [
			'id'       => $id,
			'title'    => 'Snippet ' . $id,
			'type'     => $type,
			'scope'    => 'all',
			'location' => 'head',
			'enabled'  => true,
			'code'     => $code,
			'updated'  => 1735689600,
		];
	}
}

final class FakeLegacySource implements CustomCodeLegacyImportSourceInterface {
	public function __construct( public mixed $value ) {}

	public function read(): mixed {
		return $this->value;
	}
}

final class FakeCheckpointStore implements CustomCodeLegacyImportCheckpointStoreInterface {
	/** @var array<string,int|string>|null */
	public ?array $value = null;
	private bool $locked = false;

	public function read(): ?array {
		return $this->value;
	}

	public function write( array $checkpoint ): void {
		$this->value = $checkpoint;
	}

	public function acquireLock(): string {
		if ( $this->locked ) {
			throw new \RuntimeException( 'lock held' );
		}
		$this->locked = true;
		return 'test-lock';
	}

	public function releaseLock( string $token ): void {
		$this->locked = false;
	}
}

final class FakeCustomCodeRepository implements CustomCodeRepositoryInterface {
	/** @var array<string,array<string,mixed>> */
	public array $records = [];

	public function query( array $filters = [], int $limit = 50, int $offset = 0 ): array {
		return array_slice( array_values( $this->records ), $offset, $limit );
	}

	public function tagsForSnippets( array $snippetIds ): array {
		return [];
	}

	public function find( string $id ): ?array {
		return $this->records[ $id ] ?? null;
	}

	public function save( array $record ): string {
		$id = (string) $record['id'];
		if ( isset( $this->records[ $id ] ) ) {
			$record['revision_no'] = (int) $this->records[ $id ]['revision_no'] + 1;
		}
		$this->records[ $id ] = $record;
		return $id;
	}

	public function count( array $filters = [] ): int {
		$records = array_filter(
			$this->records,
			static fn ( array $record ): bool => ! isset( $filters['status'] ) || $record['status'] === $filters['status']
		);
		return count( $records );
	}
}
