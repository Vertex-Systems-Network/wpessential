<?php
/**
 * Result of an Action Scheduler capability probe.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs\Adapters\ActionScheduler;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Holds the probe state, the missing functions and the supported features.
 */
final readonly class ActionSchedulerProbeReport {

	/**
	 * Creates the report.
	 *
	 * @param ActionSchedulerProbeState $state                Probe state.
	 * @param list<string>              $missingFunctions     Required functions that are missing.
	 * @param array<string, bool|null>  $features             Feature name => supported.
	 * @param bool                      $coexistenceCertified Whether coexistence with other plugins is certified.
	 * @param bool                      $multisiteCertified   Whether Multisite is certified.
	 */
	public function __construct(
		public ActionSchedulerProbeState $state,
		public array $missingFunctions,
		public array $features,
		public bool $coexistenceCertified = false,
		public bool $multisiteCertified = false,
	) {}
}
