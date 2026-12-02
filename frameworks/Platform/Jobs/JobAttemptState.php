<?php
/**
 * State of one attempt to run a job.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Whether a job attempt is leased, or ended as succeeded, failed, cancelled or abandoned.
 */
enum JobAttemptState: string {

	case Leased    = 'leased';
	case Succeeded = 'succeeded';
	case Failed    = 'failed';
	case Cancelled = 'cancelled';
	case Abandoned = 'abandoned';

	/**
	 * Tells whether the attempt has ended.
	 *
	 * @return bool True for every state except leased.
	 */
	public function isTerminal(): bool {
		return $this !== self::Leased;
	}
}
