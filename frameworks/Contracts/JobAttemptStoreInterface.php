<?php
/**
 * Contract for storing job attempt leases.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use DateTimeImmutable;
use WPEssential\Platform\Jobs\JobAttemptState;
use WPEssential\Platform\Jobs\JobFailureClass;
use WPEssential\Platform\Jobs\JobLease;
use WPEssential\Platform\Jobs\JobScope;

/**
 * Leases job attempts to workers and tracks their heartbeats, checkpoints and completion.
 */
interface JobAttemptStoreInterface {

	/**
	 * Leases a job to a worker.
	 *
	 * @param JobScope               $scope        Network and site.
	 * @param string                 $jobId        Job UUID.
	 * @param string                 $workerId     Worker name.
	 * @param int                    $leaseSeconds Lease length in seconds.
	 * @param DateTimeImmutable|null $now          Current time, for tests.
	 * @return JobLease|null The lease, or null when the job is already leased.
	 */
	public function lease( JobScope $scope, string $jobId, string $workerId, int $leaseSeconds, ?DateTimeImmutable $now = null ): ?JobLease;

	/**
	 * Extends a live lease.
	 *
	 * @param JobLease               $lease        The current lease.
	 * @param int                    $leaseSeconds New lease length in seconds.
	 * @param DateTimeImmutable|null $now          Current time, for tests.
	 * @return JobLease|null The extended lease, or null when it is no longer valid.
	 */
	public function heartbeat( JobLease $lease, int $leaseSeconds, ?DateTimeImmutable $now = null ): ?JobLease;

	/**
	 * Saves progress of a leased attempt.
	 *
	 * @param JobLease               $lease      The current lease.
	 * @param int                    $sequence   Checkpoint number.
	 * @param array<string, mixed>   $checkpoint Progress data.
	 * @param DateTimeImmutable|null $now        Current time, for tests.
	 * @return bool True when the checkpoint was saved.
	 */
	public function checkpoint( JobLease $lease, int $sequence, array $checkpoint, ?DateTimeImmutable $now = null ): bool;

	/**
	 * Ends a leased attempt.
	 *
	 * @param JobLease               $lease   The current lease.
	 * @param JobAttemptState        $state   Final state.
	 * @param JobFailureClass|null   $failure Failure class, for failed attempts.
	 * @param DateTimeImmutable|null $now     Current time, for tests.
	 * @return bool True when the attempt was completed.
	 */
	public function complete( JobLease $lease, JobAttemptState $state, ?JobFailureClass $failure = null, ?DateTimeImmutable $now = null ): bool;

	/**
	 * Marks expired leases as abandoned.
	 *
	 * @param JobScope               $scope Network and site.
	 * @param int                    $limit Most attempts to reclaim.
	 * @param DateTimeImmutable|null $now   Current time, for tests.
	 * @return int Number of attempts reclaimed.
	 */
	public function reclaimExpired( JobScope $scope, int $limit = 100, ?DateTimeImmutable $now = null ): int;
}
