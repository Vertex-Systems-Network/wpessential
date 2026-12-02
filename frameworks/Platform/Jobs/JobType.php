<?php
/**
 * Definition of a job type.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/**
 * Describes a kind of job: its key, owner, handler ability, idempotency, retry policy and resource classes.
 */
final readonly class JobType {

	/**
	 * Creates the job type.
	 *
	 * @param string             $key                  Type key, in the form wpessential/<domain>/<job>.
	 * @param int                $ownerSurfaceId       Owning surface ID, 1 to 56.
	 * @param string             $handlerAbility       Ability key that runs the job.
	 * @param JobIdempotencyMode $idempotencyMode      How the job stays safe to repeat.
	 * @param RetryPolicy        $retryPolicy          Retry settings.
	 * @param bool               $supportsCancellation Whether a running job can be cancelled.
	 * @param list<string>       $resourceClasses      Resource classes the job uses, each listed once.
	 * @return void
	 * @throws InvalidArgumentException When the key, owner, handler or resource classes are invalid.
	 */
	public function __construct(
		public string $key,
		public int $ownerSurfaceId,
		public string $handlerAbility,
		public JobIdempotencyMode $idempotencyMode,
		public RetryPolicy $retryPolicy = new RetryPolicy(),
		public bool $supportsCancellation = false,
		public array $resourceClasses = [],
	) {
		if ( ! preg_match( '#^wpessential/[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9-]*$#', $this->key ) ) {
			throw new InvalidArgumentException( 'Job type key must use wpessential/<domain>/<job>.' );
		}
		if ( $this->ownerSurfaceId < 1 || $this->ownerSurfaceId > 56 ) {
			throw new InvalidArgumentException( 'Job type owner must be a canonical surface id 1..56.' );
		}
		if ( ! preg_match( '#^wpessential/[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9-]*$#', $this->handlerAbility ) ) {
			throw new InvalidArgumentException( 'Job handler must reference a stable WPEssential Ability key.' );
		}

		$validResources = [
			'db_read',
			'db_write',
			'cpu',
			'filesystem_io',
			'network_io',
			'provider_rate_limited',
			'memory_heavy',
			'destructive_exclusive',
		];
		foreach ( $this->resourceClasses as $resourceClass ) {
			if ( ! is_string( $resourceClass ) || ! in_array( $resourceClass, $validResources, true ) ) {
				throw new InvalidArgumentException( 'Unknown JobService resource class.' );
			}
		}
		if ( count( $this->resourceClasses ) !== count( array_unique( $this->resourceClasses ) ) ) {
			throw new InvalidArgumentException( 'JobService resource classes must be unique.' );
		}
	}
}
