<?php
/**
 * Lifecycle state of a job.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Where a job is in its lifecycle, from scheduled to a terminal state.
 */
enum JobState: string {

	case Scheduled       = 'scheduled';
	case Available       = 'available';
	case Blocked         = 'blocked';
	case Running         = 'running';
	case RetryWait       = 'retry_wait';
	case CancelRequested = 'cancel_requested';
	case Cancelled       = 'cancelled';
	case Succeeded       = 'succeeded';
	case FailedFinal     = 'failed_final';
	case Expired         = 'expired';
	case OrphanedAdapter = 'orphaned_adapter';

	/**
	 * Tells whether the job has finished for good.
	 *
	 * @return bool True for cancelled, succeeded, failed final and expired.
	 */
	public function isTerminal(): bool {
		return in_array( $this, [ self::Cancelled, self::Succeeded, self::FailedFinal, self::Expired ], true );
	}
}
