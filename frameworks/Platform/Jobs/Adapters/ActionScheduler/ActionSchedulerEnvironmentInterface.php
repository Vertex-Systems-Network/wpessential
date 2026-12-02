<?php
/**
 * Contract for the Action Scheduler checks the probe needs.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Wraps function and feature checks so the probe can be tested without Action Scheduler.
 */
interface ActionSchedulerEnvironmentInterface {

	/**
	 * Tells whether a function exists.
	 *
	 * @param string $function Function name.
	 * @return bool True when the function exists.
	 */
	public function hasFunction( string $function ): bool;

	/**
	 * Tells whether Action Scheduler has initialized.
	 *
	 * @return bool True when initialized.
	 */
	public function isInitialized(): bool;

	/**
	 * Tells whether Action Scheduler supports a feature.
	 *
	 * @param string $feature Feature name.
	 * @return bool|null True or false, or null when it cannot be told.
	 */
	public function supports( string $feature ): ?bool;
}
