<?php
/**
 * Contract for the component blueprint registry.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Components\ComponentBlueprintDescriptor;

/** Shared lookup boundary for canonical component blueprints. */
interface ComponentBlueprintRegistryInterface {

	public const CONTRACT_VERSION = 1;

	/**
	 * Finds a blueprint by ID and revision.
	 *
	 * @param string $blueprintId Blueprint ID.
	 * @param int    $revision    Blueprint revision.
	 * @return ComponentBlueprintDescriptor|null The blueprint, or null when unknown.
	 */
	public function get( string $blueprintId, int $revision ): ?ComponentBlueprintDescriptor;
}
