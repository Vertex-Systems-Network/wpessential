<?php
/**
 * State of Action Scheduler as found by the probe.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Whether Action Scheduler is absent, not initialized, incompatible or ready.
 */
enum ActionSchedulerProbeState: string {

	case Absent         = 'absent';
	case NotInitialized = 'not_initialized';
	case Incompatible   = 'incompatible';
	case Ready          = 'ready';
}
