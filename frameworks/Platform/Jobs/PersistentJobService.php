<?php
/**
 * Job service that stores jobs in the database.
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
use Throwable;
use WPEssential\Contracts\JobPersistenceGatewayInterface;
use WPEssential\Contracts\JobServiceInterface;
use WPEssential\Platform\Auth\ExecutionContext;

/**
 * Runs the job lifecycle against the database, with revision checks so concurrent workers cannot overwrite each other.
 */
final class PersistentJobService implements JobServiceInterface {

	/**
	 * Registered job types by key.
	 *
	 * @var array<string, JobType>
	 */
	private array $types = [];

	/**
	 * Creates the service for one network and site.
	 *
	 * @param JobPersistenceGatewayInterface $gateway Database access for jobs.
	 * @param JobScope                       $scope   Network and site this service works in.
	 * @param JobRowCodec                    $codec   Converts jobs to and from rows.
	 */
	public function __construct(
		private readonly JobPersistenceGatewayInterface $gateway,
		private readonly JobScope $scope,
		private readonly JobRowCodec $codec = new JobRowCodec(),
	) {}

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
	 * Stores a new job. For stable-key types a repeated key returns the existing job, also when two requests race to insert it.
	 *
	 * @param string           $typeKey        Job type key.
	 * @param array            $payload        Job input.
	 * @param ExecutionContext $context        Who runs the job. It must match this service's network and site.
	 * @param string|null      $idempotencyKey Key used to deduplicate stable-key jobs.
	 * @return JobRecord The new or existing job.
	 * @throws InvalidArgumentException When the context does not match, or a stable-key type has a missing or too long key.
	 * @throws RuntimeException When the type is not registered or the insert fails.
	 */
	public function enqueue( string $typeKey, array $payload, ExecutionContext $context, ?string $idempotencyKey = null ): JobRecord {
		$this->assertContextScope( $context );
		$type            = $this->type( $typeKey );
		$idempotencyHash = null;

		if ( $type->idempotencyMode === JobIdempotencyMode::StableKey ) {
			$idempotencyKey = trim( (string) $idempotencyKey );
			if ( $idempotencyKey === '' ) {
				throw new InvalidArgumentException( 'Stable-key job types require a non-empty idempotency key.' );
			}
			if ( strlen( $idempotencyKey ) > 191 ) {
				throw new InvalidArgumentException( 'Job idempotency key is too long.' );
			}
			$idempotencyHash = hash( 'sha256', $idempotencyKey );
			$existing        = $this->gateway->findByIdempotency( $this->scope, $typeKey, $idempotencyHash );
			if ( $existing !== null ) {
				return $this->codec->decode( $existing )->record;
			}
		}

		$record = new JobRecord(
			id: self::uuid(),
			typeKey: $typeKey,
			siteId: $this->scope->siteId,
			networkId: $this->scope->networkId,
			payload: $payload,
			idempotencyKey: $idempotencyKey,
		);

		try {
			$this->gateway->insert( $this->scope, $this->codec->encode( $record, $idempotencyHash, 1 ) );
			return $record;
		} catch ( Throwable $exception ) {
			if ( $idempotencyHash !== null ) {
				$existing = $this->gateway->findByIdempotency( $this->scope, $typeKey, $idempotencyHash );
				if ( $existing !== null ) {
					return $this->codec->decode( $existing )->record;
				}
			}
			throw new RuntimeException( 'Persistent Job enqueue failed.', 0, $exception );
		}
	}

	/**
	 * Finds a job in this scope.
	 *
	 * @param string $jobId Job UUID.
	 * @return JobRecord|null The job, or null when unknown.
	 */
	public function get( string $jobId ): ?JobRecord {
		$row = $this->gateway->find( $this->scope, $jobId );
		return $row === null ? null : $this->codec->decode( $row )->record;
	}

	/**
	 * Starts a job attempt.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function start( string $jobId ): void {
		$this->mutate(
			$jobId,
			static function ( JobRecord $record ): void {
				$record->start();
			}
		);
	}

	/**
	 * Marks a job as succeeded.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function succeed( string $jobId ): void {
		$this->mutate(
			$jobId,
			static function ( JobRecord $record ): void {
				$record->succeed();
			}
		);
	}

	/**
	 * Records a job failure using the retry policy of its type.
	 *
	 * @param string          $jobId   Job UUID.
	 * @param JobFailureClass $failure Class of the failure.
	 * @return void
	 */
	public function fail( string $jobId, JobFailureClass $failure ): void {
		$this->mutate(
			$jobId,
			function ( JobRecord $record ) use ( $failure ): void {
				$record->fail( $failure, $this->type( $record->typeKey )->retryPolicy );
			}
		);
	}

	/**
	 * Requests cancellation of a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function cancel( string $jobId ): void {
		$this->mutate(
			$jobId,
			function ( JobRecord $record ): void {
				$record->requestCancellation( $this->type( $record->typeKey )->supportsCancellation );
			}
		);
	}

	/**
	 * Confirms a requested cancellation.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function confirmCancellation( string $jobId ): void {
		$this->mutate(
			$jobId,
			static function ( JobRecord $record ): void {
				$record->confirmCancellation();
			}
		);
	}

	/**
	 * Loads a job, applies a change and saves it only if its revision is unchanged. Retries up to 3 times.
	 *
	 * @param string                    $jobId    Job UUID.
	 * @param callable(JobRecord):mixed $mutation Change to apply to the job.
	 * @return void
	 * @throws RuntimeException When the job is unknown, or every attempt lost a concurrent revision race.
	 */
	private function mutate( string $jobId, callable $mutation ): void {
		for ( $attempt = 0; $attempt < 3; $attempt++ ) {
			$row = $this->gateway->find( $this->scope, $jobId );
			if ( $row === null ) {
				throw new RuntimeException( sprintf( 'Job "%s" is not persisted in the active scope.', $jobId ) );
			}

			$snapshot = $this->codec->decode( $row );
			$mutation( $snapshot->record );
			$nextRevision = $snapshot->revision + 1;
			$encoded      = $this->codec->encode( $snapshot->record, $snapshot->idempotencyHash, $nextRevision );

			if ( $this->gateway->updateIfRevision( $this->scope, $jobId, $snapshot->revision, $encoded ) ) {
				return;
			}
		}

		throw new RuntimeException( sprintf( 'Job "%s" mutation lost a concurrent revision race.', $jobId ) );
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
	 * Requires the context to match this service's network and site.
	 *
	 * @param ExecutionContext $context Execution context.
	 * @return void
	 * @throws InvalidArgumentException When the scope differs.
	 */
	private function assertContextScope( ExecutionContext $context ): void {
		if ( $context->networkId !== $this->scope->networkId || $context->siteId !== $this->scope->siteId ) {
			throw new InvalidArgumentException( 'Job execution context does not match the persistent JobService scope.' );
		}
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
