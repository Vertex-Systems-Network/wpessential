<?php
/**
 * Contract for the job service.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Jobs\JobFailureClass;
use WPEssential\Platform\Jobs\JobRecord;
use WPEssential\Platform\Jobs\JobType;

/**
 * Registers job types and runs the job lifecycle: enqueue, start, succeed, fail and cancel.
 */
interface JobServiceInterface {

	/**
	 * Registers a job type.
	 *
	 * @param JobType $type The job type.
	 * @return void
	 */
	public function registerType( JobType $type ): void;

	/**
	 * Creates a job.
	 *
	 * @param string               $typeKey        Job type key.
	 * @param array<string, mixed> $payload        Job input.
	 * @param ExecutionContext     $context        Who runs the job.
	 * @param string|null          $idempotencyKey Key used to deduplicate jobs.
	 * @return JobRecord The new or existing job.
	 */
	public function enqueue( string $typeKey, array $payload, ExecutionContext $context, ?string $idempotencyKey = null ): JobRecord;

	/**
	 * Finds a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return JobRecord|null The job, or null when unknown.
	 */
	public function get( string $jobId ): ?JobRecord;

	/**
	 * Starts a job attempt.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function start( string $jobId ): void;

	/**
	 * Marks a job as succeeded.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function succeed( string $jobId ): void;

	/**
	 * Records a job failure.
	 *
	 * @param string          $jobId   Job UUID.
	 * @param JobFailureClass $failure Class of the failure.
	 * @return void
	 */
	public function fail( string $jobId, JobFailureClass $failure ): void;

	/**
	 * Requests cancellation of a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function cancel( string $jobId ): void;

	/**
	 * Confirms a requested cancellation.
	 *
	 * @param string $jobId Job UUID.
	 * @return void
	 */
	public function confirmCancellation( string $jobId ): void;
}
