<?php
/**
 * Contract for the Action Scheduler functions the backend needs.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Wraps Action Scheduler functions so the backend can be tested without it.
 */
interface ActionSchedulerBackendEnvironmentInterface {

	/**
	 * Queues an async action.
	 *
	 * @param string                     $hook   Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group  Action group.
	 * @param bool                       $unique Whether to keep the action unique.
	 * @return int Action ID, or 0 when not created.
	 */
	public function enqueueAsync( string $hook, array $args, string $group, bool $unique ): int;

	/**
	 * Schedules a single action.
	 *
	 * @param int                        $timestamp Unix time to run at.
	 * @param string                     $hook      Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group     Action group.
	 * @param bool                       $unique    Whether to keep the action unique.
	 * @return int Action ID, or 0 when not created.
	 */
	public function scheduleSingle( int $timestamp, string $hook, array $args, string $group, bool $unique ): int;

	/**
	 * Finds the first pending action.
	 *
	 * @param string                     $hook  Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group Action group.
	 * @return int|null Action ID, or null when none.
	 */
	public function firstScheduledActionId( string $hook, array $args, string $group ): ?int;

	/**
	 * Lists pending action IDs.
	 *
	 * @param string                     $hook  Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group Action group.
	 * @return list<int> Action IDs.
	 */
	public function scheduledActionIds( string $hook, array $args, string $group ): array;

	/**
	 * Cancels the next matching action.
	 *
	 * @param string                     $hook  Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group Action group.
	 * @return int|null Cancelled action ID, or null when none.
	 */
	public function unschedule( string $hook, array $args, string $group ): ?int;
}
