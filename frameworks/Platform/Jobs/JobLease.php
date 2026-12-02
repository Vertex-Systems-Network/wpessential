<?php
/**
 * Lease a worker holds on one job attempt.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use DateTimeImmutable;

/**
 * Holds the identifiers, token and expiry of a worker's lease on a job attempt.
 */
final readonly class JobLease {

	/**
	 * Creates the lease.
	 *
	 * @param JobScope          $scope              Network and site of the job.
	 * @param string            $attemptId          Attempt ID.
	 * @param string            $jobId              Job ID.
	 * @param int               $attemptNumber      Attempt number, starting at 1.
	 * @param string            $workerId           Worker holding the lease.
	 * @param string            $token              Lease token.
	 * @param DateTimeImmutable $expiresAt          When the lease expires.
	 * @param int               $checkpointSequence Last saved checkpoint number.
	 */
	public function __construct(
		public JobScope $scope,
		public string $attemptId,
		public string $jobId,
		public int $attemptNumber,
		public string $workerId,
		public string $token,
		public DateTimeImmutable $expiresAt,
		public int $checkpointSequence = 0,
	) {}
}
