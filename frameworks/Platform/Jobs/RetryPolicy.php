<?php
/**
 * Retry settings of a job type.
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
 * Sets how many attempts a job gets and how the delay between them grows.
 */
final readonly class RetryPolicy {

	/**
	 * Creates the policy.
	 *
	 * @param int   $maxAttempts         Attempts allowed, at least 1.
	 * @param int   $initialDelaySeconds Delay after the first attempt, in seconds.
	 * @param float $backoffFactor       Delay multiplier per attempt, at least 1.0.
	 * @param int   $maxDelaySeconds     Longest delay, in seconds.
	 * @return void
	 * @throws InvalidArgumentException When a value is out of range.
	 */
	public function __construct(
		public int $maxAttempts = 3,
		public int $initialDelaySeconds = 30,
		public float $backoffFactor = 2.0,
		public int $maxDelaySeconds = 3600,
	) {
		if ( $this->maxAttempts < 1 ) {
			throw new InvalidArgumentException( 'Job maxAttempts must be at least one.' );
		}
		if ( $this->initialDelaySeconds < 0 || $this->maxDelaySeconds < 0 ) {
			throw new InvalidArgumentException( 'Job retry delays cannot be negative.' );
		}
		if ( $this->backoffFactor < 1.0 ) {
			throw new InvalidArgumentException( 'Job backoff factor must be at least 1.0.' );
		}
	}

	/**
	 * Works out the delay before the next attempt.
	 *
	 * @param int $attempt Attempt that just failed, starting at 1.
	 * @return int Delay in seconds, capped at the maximum.
	 * @throws InvalidArgumentException When the attempt is not positive.
	 */
	public function delayAfterAttempt( int $attempt ): int {
		if ( $attempt < 1 ) {
			throw new InvalidArgumentException( 'Attempt must be positive.' );
		}
		$delay = (int) round( $this->initialDelaySeconds * ( $this->backoffFactor ** ( $attempt - 1 ) ) );
		return min( $delay, $this->maxDelaySeconds );
	}
}
