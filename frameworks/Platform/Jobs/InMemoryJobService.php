<?php
/**
 * In-memory job service.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use RuntimeException;
use WPEssential\Contracts\JobServiceInterface;
use WPEssential\Platform\Auth\ExecutionContext;

/**
 * Keeps job types and records in memory, for tests and development.
 */
final class InMemoryJobService implements JobServiceInterface {

	/**
	 * Registered job types by key.
	 *
	 * @var array<string, JobType>
	 */
	private array $types = [];

	/**
	 * Jobs by ID.
	 *
	 * @var array<string, JobRecord>
	 */
	private array $jobs = [];

	/**
	 * Job IDs by deduplication key.
	 *
	 * @var array<string, string>
	 */
	private array $idempotencyIndex = [];

	/**
	 * Registers a job type.
	 *
	 * @param JobType $type The job type.
	 * @return void
	 * @throws RuntimeException When the key is already registered.
	 */
	public function registerType( JobType $type ): void {
		if ( isset( $this->types[ $type->key ] ) ) {
			throw new RuntimeException( sprintf( 'Job type "%s" is already registered.', $type->key ) );
		}
		$this->types[ $type->key ] = $type;
	}

	/**
	 * Creates a job. For stable-key types a repeated key returns the existing job.
	 *
	 * @param string           $typeKey        Job type key.
	 * @param array            $payload        Job input.
	 * @param ExecutionContext $context        Who runs the job, and on which site.
	 * @param string|null      $idempotencyKey Key used to deduplicate stable-key jobs.
	 * @return JobRecord The new or existing job.
	 * @throws RuntimeException When the type is not registered.
	 * @throws InvalidArgumentException When a stable-key type has a missing or too long key.
	 */
	public function enqueue( string $typeKey, array $payload, ExecutionContext $context, ?string $idempotencyKey = null ): JobRecord {
		$type = $this->types[ $typeKey ] ?? null;
		if ( ! $type instanceof JobType ) {
			throw new RuntimeException( sprintf( 'Job type "%s" is not registered.', $typeKey ) );
		}

		$dedupeKey = null;
		if ( $type->idempotencyMode === JobIdempotencyMode::StableKey ) {
			$idempotencyKey = trim( (string) $idempotencyKey );
			if ( $idempotencyKey === '' ) {
				throw new InvalidArgumentException( 'Stable-key job types require a non-empty idempotency key.' );
			}
			if ( strlen( $idempotencyKey ) > 191 ) {
				throw new InvalidArgumentException( 'Job idempotency key is too long.' );
			}
			$dedupeKey  = implode(
				':',
				[
					(string) ( $context->networkId ?? 0 ),
					(string) $context->siteId,
					$typeKey,
					hash( 'sha256', $idempotencyKey ),
				]
			);
			$existingId = $this->idempotencyIndex[ $dedupeKey ] ?? null;
			if ( $existingId !== null ) {
				return $this->jobs[ $existingId ];
			}
		}

		$record                    = new JobRecord(
			id: self::uuid(),
			typeKey: $typeKey,
			siteId: $context->siteId,
			networkId: $context->networkId,
			payload: $payload,
			idempotencyKey: $idempotencyKey,
		);
		$this->jobs[ $record->id ] = $record;
		if ( $dedupeKey !== null ) {
			$this->idempotencyIndex[ $dedupeKey ] = $record->id;
		}

		return $record;
	}

	/**
	 * Finds a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return JobRecord|null The job, or null when unknown.
	 */
	public function get( string $jobId ): ?JobRecord {
		return $this->jobs[ $jobId ] ?? null;
	}

	/**
	 * Starts a job attempt.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function start( string $jobId ): void {
		$this->job( $jobId )->start();
	}

	/**
	 * Marks a job as succeeded.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function succeed( string $jobId ): void {
		$this->job( $jobId )->succeed();
	}

	/**
	 * Records a job failure using the retry policy of its type.
	 *
	 * @param string          $jobId   Job UUID.
	 * @param JobFailureClass $failure Class of the failure.
	 * @return void
	 */
	public function fail( string $jobId, JobFailureClass $failure ): void {
		$record = $this->job( $jobId );
		$record->fail( $failure, $this->type( $record->typeKey )->retryPolicy );
	}

	/**
	 * Requests cancellation of a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function cancel( string $jobId ): void {
		$record = $this->job( $jobId );
		$record->requestCancellation( $this->type( $record->typeKey )->supportsCancellation );
	}

	/**
	 * Confirms a requested cancellation.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function confirmCancellation( string $jobId ): void {
		$this->job( $jobId )->confirmCancellation();
	}

	/**
	 * Finds a job or fails.
	 *
	 * @param string $jobId Job UUID.
	 * @return JobRecord The job.
	 * @throws RuntimeException When the job is unknown.
	 */
	private function job( string $jobId ): JobRecord {
		$job = $this->jobs[ $jobId ] ?? null;
		if ( ! $job instanceof JobRecord ) {
			throw new RuntimeException( sprintf( 'Job "%s" is not registered.', $jobId ) );
		}
		return $job;
	}

	/**
	 * Finds a job type or fails.
	 *
	 * @param string $typeKey Job type key.
	 * @return JobType The type.
	 * @throws RuntimeException When the type is not registered.
	 */
	private function type( string $typeKey ): JobType {
		$type = $this->types[ $typeKey ] ?? null;
		if ( ! $type instanceof JobType ) {
			throw new RuntimeException( sprintf( 'Job type "%s" is not registered.', $typeKey ) );
		}
		return $type;
	}

	/**
	 * Generates a random version 4 UUID.
	 *
	 * @return string The UUID.
	 */
	private static function uuid(): string {
		$bytes    = random_bytes( 16 );
		$bytes[6] = chr( ( ord( $bytes[6] ) & 0x0f ) | 0x40 );
		$bytes[8] = chr( ( ord( $bytes[8] ) & 0x3f ) | 0x80 );
		$hex      = bin2hex( $bytes );

		return sprintf( '%s-%s-%s-%s-%s', substr( $hex, 0, 8 ), substr( $hex, 8, 4 ), substr( $hex, 12, 4 ), substr( $hex, 16, 4 ), substr( $hex, 20 ) );
	}
}
