<?php
/**
 * Action Scheduler implementation of the backend environment.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;

/**
 * Calls the Action Scheduler public API functions.
 */
final class NativeActionSchedulerBackendEnvironment implements ActionSchedulerBackendEnvironmentInterface {

	/**
	 * Queues an async action.
	 *
	 * @param string                     $hook   Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group  Action group.
	 * @param bool                       $unique Whether to keep the action unique.
	 * @return int Action ID, or 0 when not created.
	 */
	public function enqueueAsync( string $hook, array $args, string $group, bool $unique ): int {
		$this->requireFunction( 'as_enqueue_async_action' );
		return (int) as_enqueue_async_action( $hook, $args, $group, $unique );
	}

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
	public function scheduleSingle( int $timestamp, string $hook, array $args, string $group, bool $unique ): int {
		$this->requireFunction( 'as_schedule_single_action' );
		return (int) as_schedule_single_action( $timestamp, $hook, $args, $group, $unique );
	}

	/**
	 * Finds the first pending action.
	 *
	 * @param string                     $hook  Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group Action group.
	 * @return int|null Action ID, or null when none.
	 */
	public function firstScheduledActionId( string $hook, array $args, string $group ): ?int {
		$ids = $this->scheduledActionIds( $hook, $args, $group );
		return $ids[0] ?? null;
	}

	/**
	 * Lists up to 100 pending action IDs, oldest first.
	 *
	 * @param string                     $hook  Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group Action group.
	 * @return list<int> Sorted action IDs.
	 */
	public function scheduledActionIds( string $hook, array $args, string $group ): array {
		$this->requireFunction( 'as_get_scheduled_actions' );
		$ids = as_get_scheduled_actions(
			[
				'hook'     => $hook,
				'args'     => $args,
				'group'    => $group,
				'status'   => 'pending',
				'per_page' => 100,
				'orderby'  => 'date',
				'order'    => 'ASC',
			],
			'ids'
		);

		if ( ! is_array( $ids ) ) {
			return [];
		}

		$ids = array_values( array_filter( array_map( 'intval', $ids ), static fn ( int $id ): bool => $id > 0 ) );
		sort( $ids );
		return $ids;
	}

	/**
	 * Cancels the next matching action.
	 *
	 * @param string                     $hook  Action hook.
	 * @param array<string, scalar|null> $args  Action arguments.
	 * @param string                     $group Action group.
	 * @return int|null Cancelled action ID, or null when none.
	 */
	public function unschedule( string $hook, array $args, string $group ): ?int {
		$this->requireFunction( 'as_unschedule_action' );
		$id = as_unschedule_action( $hook, $args, $group );
		return is_int( $id ) && $id > 0 ? $id : null;
	}

	/**
	 * Requires an Action Scheduler function to exist.
	 *
	 * @param string $function Function name.
	 * @return void
	 * @throws RuntimeException When the function is unavailable.
	 */
	private function requireFunction( string $function ): void {
		if ( ! function_exists( $function ) ) {
			throw new RuntimeException( sprintf( 'Action Scheduler public API "%s" is unavailable.', $function ) );
		}
	}
}
