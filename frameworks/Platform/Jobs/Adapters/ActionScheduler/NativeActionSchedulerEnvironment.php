<?php
/**
 * Native implementation of the Action Scheduler environment checks.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Answers the probe's questions from the running WordPress.
 */
final class NativeActionSchedulerEnvironment implements ActionSchedulerEnvironmentInterface {

	/**
	 * Tells whether a function exists.
	 *
	 * @param string $function Function name.
	 * @return bool True when the function exists.
	 */
	public function hasFunction( string $function ): bool {
		return function_exists( $function );
	}

	/**
	 * Tells whether Action Scheduler has initialized.
	 *
	 * @return bool True when initialized.
	 */
	public function isInitialized(): bool {
		if ( class_exists( 'Action_Scheduler' ) && method_exists( 'Action_Scheduler', 'is_initialized' ) ) {
			return (bool) \Action_Scheduler::is_initialized();
		}
		if ( function_exists( 'did_action' ) ) {
			return did_action( 'action_scheduler_init' ) > 0;
		}

		return false;
	}

	/**
	 * Tells whether Action Scheduler supports a feature.
	 *
	 * @param string $feature Feature name.
	 * @return bool|null True or false, or null when as_supports() is unavailable.
	 */
	public function supports( string $feature ): ?bool {
		if ( ! function_exists( 'as_supports' ) ) {
			return null;
		}

		return (bool) as_supports( $feature );
	}
}
