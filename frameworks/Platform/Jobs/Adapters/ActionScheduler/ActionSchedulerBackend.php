<?php
/**
 * Backend that queues WPEssential jobs as Action Scheduler actions.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use RuntimeException;

/**
 * Enqueues, schedules, looks up and cancels the Action Scheduler action of a job.
 */
final readonly class ActionSchedulerBackend {

	public const DISPATCH_HOOK = 'wpessential/hook_job_dispatch';
	public const GROUP         = 'wpessential-jobs';

	/**
	 * Creates the backend.
	 *
	 * @param ActionSchedulerBackendEnvironmentInterface $environment Action Scheduler functions.
	 */
	public function __construct( private ActionSchedulerBackendEnvironmentInterface $environment ) {}

	/**
	 * Queues a job to run as soon as possible. A duplicate returns the existing action.
	 *
	 * @param string $jobId Job UUID.
	 * @return int Action Scheduler action ID.
	 * @throws RuntimeException When no action could be created or found.
	 */
	public function enqueueJob( string $jobId ): int {
		$args     = $this->args( $jobId );
		$actionId = $this->environment->enqueueAsync( self::DISPATCH_HOOK, $args, self::GROUP, true );

		if ( $actionId > 0 ) {
			return $actionId;
		}

		$existing = $this->environment->firstScheduledActionId( self::DISPATCH_HOOK, $args, self::GROUP );
		if ( $existing !== null ) {
			return $existing;
		}

		throw new RuntimeException( 'Action Scheduler did not materialize the WPEssential job action.' );
	}

	/**
	 * Schedules a job to run at a time. A duplicate returns the existing action.
	 *
	 * @param string $jobId     Job UUID.
	 * @param int    $timestamp Unix time to run at.
	 * @return int Action Scheduler action ID.
	 * @throws InvalidArgumentException When the timestamp is not positive.
	 * @throws RuntimeException When no action could be created or found.
	 */
	public function scheduleJobAt( string $jobId, int $timestamp ): int {
		if ( $timestamp <= 0 ) {
			throw new InvalidArgumentException( 'Action Scheduler timestamp must be positive.' );
		}

		$args     = $this->args( $jobId );
		$actionId = $this->environment->scheduleSingle( $timestamp, self::DISPATCH_HOOK, $args, self::GROUP, true );

		if ( $actionId > 0 ) {
			return $actionId;
		}

		$existing = $this->environment->firstScheduledActionId( self::DISPATCH_HOOK, $args, self::GROUP );
		if ( $existing !== null ) {
			return $existing;
		}

		throw new RuntimeException( 'Action Scheduler did not materialize the scheduled WPEssential job action.' );
	}

	/**
	 * Tells whether a pending action exists for the job.
	 *
	 * @param string $jobId Job UUID.
	 * @return bool True when an action is pending.
	 */
	public function hasJob( string $jobId ): bool {
		return $this->environment->firstScheduledActionId(
			self::DISPATCH_HOOK,
			$this->args( $jobId ),
			self::GROUP,
		) !== null;
	}

	/**
	 * Lists the pending action IDs of a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return list<int> Action IDs.
	 */
	public function actionIds( string $jobId ): array {
		return $this->environment->scheduledActionIds(
			self::DISPATCH_HOOK,
			$this->args( $jobId ),
			self::GROUP,
		);
	}

	/**
	 * Cancels the pending action of a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return int|null The cancelled action ID, or null when none was pending.
	 */
	public function cancelJob( string $jobId ): ?int {
		return $this->environment->unschedule(
			self::DISPATCH_HOOK,
			$this->args( $jobId ),
			self::GROUP,
		);
	}

	/**
	 * Builds the action arguments for a job.
	 *
	 * @param string $jobId Job UUID.
	 * @return array{job_id:string} Action arguments.
	 * @throws InvalidArgumentException When the ID is not a canonical UUIDv4.
	 */
	private function args( string $jobId ): array {
		$jobId = strtolower( trim( $jobId ) );
		if ( preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $jobId ) !== 1 ) {
			throw new InvalidArgumentException( 'WPEssential Job ID must be a canonical UUIDv4.' );
		}

		return [ 'job_id' => $jobId ];
	}
}
