<?php
/**
 * How a job is kept safe to run more than once.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The idempotency strategy of a job type: natural, stable key, checkpoint or reconciliation.
 */
enum JobIdempotencyMode: string {

	case Natural        = 'natural';
	case StableKey      = 'stable_key';
	case Checkpoint     = 'checkpoint';
	case Reconciliation = 'reconciliation';
}
