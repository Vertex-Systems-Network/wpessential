<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use RuntimeException;

/** Explicit, resumable legacy copy. It never changes the option source or runtime read path. */
final class CustomCodeLegacyImportBatchService {

	private const BATCH_MAX = 10;

	public function __construct(
		private readonly CustomCodeLegacyImportSourceInterface $source,
		private readonly CustomCodeLegacyImportPreview $preview,
		private readonly CustomCodeLegacyImportCheckpointStoreInterface $checkpoints,
		private readonly CustomCodeRepositoryInterface $repository,
		private readonly CustomCodeLegacyImportMapper $mapper = new CustomCodeLegacyImportMapper(),
	) {}

	/**
	 * A verified manifest is authoritative even if a stale client later edits the backup option.
	 *
	 * @return list<string>
	 */
	public function verifiedIds(): array {
		$state = $this->checkpoints->read();
		if ( ( $state['phase'] ?? '' ) !== 'verified' || ( $state['verified_ids'] ?? '' ) === '' ) {
			return [];
		}
		return explode( ',', (string) $state['verified_ids'] );
	}

	/** @return array<string,int|string|bool> */
	public function preview(): array {
		return $this->preview->previewRows( $this->source->read() );
	}

	/**
	 * Read-only workspace state for an administrator resuming an explicit import.
	 * No source code or legacy row payload is returned.
	 *
	 * @return array<string,int|string|bool>
	 */
	public function status(): array {
		$assessment = $this->preview->previewRows( $this->source->read() );
		$checkpoint = $this->checkpoints->read();
		$digest     = (string) ( $assessment['source_digest'] ?? '' );
		$storedHash = (string) ( $checkpoint['source_digest'] ?? '' );
		$isReady    = ! empty( $assessment['import_ready'] );
		$matches    = $checkpoint !== null && $isReady && $digest !== '' && hash_equals( $storedHash, $digest );
		$phase      = (string) ( $checkpoint['phase'] ?? '' );
		$offset     = (int) ( $checkpoint['next_offset'] ?? 0 );
		$count      = (int) ( $assessment['source_count'] ?? 0 );

		return $assessment + [
			'runtime_ready'      => $matches && $phase === 'verified' && isset( $checkpoint['verified_ids'] ),
			'checkpoint_phase'   => $phase,
			'checkpoint_offset'  => $offset,
			'checkpoint_matches' => $matches,
			'can_resume'        => $matches && in_array( $phase, [ 'importing', 'source_changed' ], true ),
			'can_verify'        => $matches && $phase === 'ready_to_verify' && $offset >= $count,
		];
	}

	/**
	 * Copies one bounded batch or verifies a fully copied snapshot.
	 *
	 * @return array<string,int|string|bool>
	 */
	public function run( string $operation, string $expectedDigest, int $expectedOffset = 0, int $batchSize = self::BATCH_MAX, bool $restart = false ): array {
		if ( ! in_array( $operation, [ 'batch', 'verify' ], true ) ) {
			throw new InvalidArgumentException( 'Custom Code import operation is invalid.' );
		}
		if ( $restart && $operation !== 'batch' ) {
			throw new InvalidArgumentException( 'Only an import batch can restart a source snapshot.' );
		}
		if ( $restart && $expectedOffset !== 0 ) {
			throw new InvalidArgumentException( 'A restarted import must begin at offset zero.' );
		}
		if ( preg_match( '/^[a-f0-9]{64}$/D', $expectedDigest ) !== 1 || $expectedOffset < 0 ) {
			throw new InvalidArgumentException( 'Custom Code import cursor is invalid.' );
		}
		$batchSize = max( 1, min( self::BATCH_MAX, $batchSize ) );
		$lock      = $this->checkpoints->acquireLock();
		try {
			return $this->runLocked( $operation, $expectedDigest, $expectedOffset, $batchSize, $restart );
		} finally {
			$this->checkpoints->releaseLock( $lock );
		}
	}

	/** @return array<string,int|string|bool> */
	private function runLocked( string $operation, string $expectedDigest, int $expectedOffset, int $batchSize, bool $restart ): array {
		$rows     = $this->source->read();
		$assessment = $this->preview->previewRows( $rows );
		if ( empty( $assessment['import_ready'] ) || ! is_array( $rows ) || ! array_is_list( $rows ) ) {
			return [
				'phase'       => 'blocked',
				'import_ready' => false,
			] + $this->safeAssessment( $assessment );
		}

		$digest = (string) $assessment['source_digest'];
		if ( ! hash_equals( $digest, $expectedDigest ) ) {
			return [
				'phase'         => 'source_changed',
				'source_digest' => $digest,
				'next_offset'   => 0,
			];
		}

		$state = $this->checkpoints->read();
		if ( $state === null && $operation === 'verify' ) {
			return [
				'phase'       => 'not_started',
				'verified'    => false,
				'next_offset' => 0,
			];
		}
		if ( $restart && ( $state['phase'] ?? '' ) === 'verified' && ( $state['verified_ids'] ?? '' ) !== '' ) {
			throw new RuntimeException( 'The verified snapshot already owns snippet output.' );
		}
		if ( $restart || $state === null ) {
			$state = $this->newCheckpoint( $digest, count( $rows ) );
			$this->checkpoints->write( $state );
		} elseif ( ! hash_equals( (string) ( $state['source_digest'] ?? '' ), $digest ) ) {
			return [
				'phase'           => 'source_changed',
				'source_digest'   => $digest,
				'previous_digest' => (string) ( $state['source_digest'] ?? '' ),
				'next_offset'     => (int) ( $state['next_offset'] ?? 0 ),
			];
		}

		if ( $operation === 'verify' ) {
			return $this->verify( $rows, $digest, $state );
		}

		$offset = (int) ( $state['next_offset'] ?? 0 );
		if ( $expectedOffset !== $offset ) {
			return [
				'phase'       => (string) ( $state['phase'] ?? 'importing' ),
				'stale_cursor' => true,
				'next_offset' => $offset,
				'source_count' => count( $rows ),
			];
		}
		if ( in_array( $state['phase'] ?? '', [ 'ready_to_verify', 'verified' ], true ) ) {
			return $this->publicState( $state );
		}

		$ids        = $this->idsForTarget( $rows, $digest );
		$batch      = array_slice( $rows, $offset, $batchSize );
		$authorId   = max( 0, (int) ( $state['started_by'] ?? 0 ) );
		$startedAt  = max( 1, (int) ( $state['started_at'] ?? time() ) );
		$written    = 0;
		foreach ( $batch as $batchIndex => $legacyRow ) {
			if ( ! is_array( $legacyRow ) ) {
				throw new RuntimeException( 'A malformed legacy row reached the import batch.' );
			}
			$index  = $offset + $batchIndex;
			$record = $this->mapper->map( $legacyRow, $ids[ $index ], $authorId, $startedAt, $index );
			$stored = $this->repository->find( $record['id'] );
			if ( $stored !== null && $this->preview->sameSourceValue( $stored['legacy_record'] ?? null, $legacyRow ) ) {
				continue;
			}
			$this->repository->save( $record );
			++$written;
		}

		$latestAssessment = $this->preview->previewRows( $this->source->read() );
		if ( ! hash_equals( $digest, (string) ( $latestAssessment['source_digest'] ?? '' ) ) ) {
			$state['phase']         = 'source_changed';
			$state['observed_digest'] = (string) ( $latestAssessment['source_digest'] ?? '' );
			$state['updated_at']    = time();
			$this->checkpoints->write( $state );
			return [
				'phase'         => 'source_changed',
				'source_digest' => $state['observed_digest'],
				'next_offset'   => $offset,
			];
		}

		$state['next_offset']   = $offset + count( $batch );
		$state['imported_count'] = $state['next_offset'];
		$state['phase']          = $state['next_offset'] >= count( $rows ) ? 'ready_to_verify' : 'importing';
		$state['updated_at']     = time();
		$this->checkpoints->write( $state );

		return $this->publicState( $state ) + [ 'written_count' => $written ];
	}

	/** @param list<mixed> $rows
	 * @param array<string,int|string> $state
	 * @return array<string,int|string|bool>
	 */
	private function verify( array $rows, string $digest, array $state ): array {
		if ( ! hash_equals( $digest, (string) ( $state['source_digest'] ?? '' ) ) ) {
			return [
				'phase'         => 'source_changed',
				'source_digest' => $digest,
				'next_offset'   => (int) ( $state['next_offset'] ?? 0 ),
			];
		}
		if ( (int) ( $state['next_offset'] ?? 0 ) < count( $rows ) ) {
			return $this->publicState( $state ) + [ 'verified' => false ];
		}

		$ids      = $this->idsForTarget( $rows, $digest );
		$roundTrip = [];
		foreach ( $rows as $index => $legacyRow ) {
			$stored = $this->repository->find( $ids[ $index ] );
			if ( $stored === null || ! $this->preview->sameSourceValue( $stored['legacy_record'] ?? null, $legacyRow ) ) {
				return [
					'phase'          => 'verification_failed',
					'verified'       => false,
					'verified_count' => count( $roundTrip ),
				];
			}
			$roundTrip[] = $stored['legacy_record'];
		}

		if ( ! hash_equals( $digest, $this->preview->sourceDigest( $roundTrip ) ) ) {
			return [
				'phase'          => 'verification_failed',
				'verified'       => false,
				'verified_count' => count( $roundTrip ),
			];
		}

		$state['verified_ids'] = implode( ',', $ids );
		$state['phase']      = 'verified';
		$state['verified_at'] = time();
		$state['updated_at']  = time();
		$this->checkpoints->write( $state );

		return $this->publicState( $state ) + [ 'verified' => true ];
	}

	/** @return array<string,int|string> */
	private function newCheckpoint( string $digest, int $sourceCount ): array {
		return [
			'version'        => 1,
			'phase'          => 'importing',
			'source_digest'  => $digest,
			'source_count'   => $sourceCount,
			'next_offset'    => 0,
			'imported_count' => 0,
			'started_at'     => time(),
			'started_by'     => function_exists( 'get_current_user_id' ) ? max( 0, (int) get_current_user_id() ) : 0,
			'updated_at'     => time(),
		];
	}

	/**
	 * Keep a pre-existing non-import record safe and make collision remaps deterministic.
	 *
	 * @param list<mixed> $rows
	 * @return list<string>
	 */
	private function idsForTarget( array $rows, string $digest ): array {
		return $this->mapper->ids(
			$rows,
			$digest,
			function ( string $candidate, mixed $legacyRow ): bool {
				$stored = $this->repository->find( $candidate );
				return $stored === null || $this->preview->sameSourceValue( $stored['legacy_record'] ?? null, $legacyRow );
			},
		);
	}

	/** @param array<string,int|string> $state
	 * @return array<string,int|string|bool>
	 */
	private function publicState( array $state ): array {
		return [
			'phase'          => (string) ( $state['phase'] ?? 'importing' ),
			'source_digest'  => (string) ( $state['source_digest'] ?? '' ),
			'source_count'   => (int) ( $state['source_count'] ?? 0 ),
			'next_offset'    => (int) ( $state['next_offset'] ?? 0 ),
			'imported_count' => (int) ( $state['imported_count'] ?? 0 ),
		];
	}

	/** @param array<string,int|string|bool> $assessment
	 * @return array<string,int|string|bool>
	 */
	private function safeAssessment( array $assessment ): array {
		$allowed = [ 'source_digest', 'source_count', 'supported_rows', 'inert_php_or_unknown', 'malformed_rows', 'invalid_supported', 'import_ready' ];
		return array_intersect_key( $assessment, array_flip( $allowed ) );
	}
}
