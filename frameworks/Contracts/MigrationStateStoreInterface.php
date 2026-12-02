<?php
/**
 * Contract for recording applied migrations.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Remembers which migrations have been applied.
 */
interface MigrationStateStoreInterface {

	/**
	 * Lists the IDs of applied migrations.
	 *
	 * @return list<string> Migration IDs.
	 */
	public function appliedIds(): array;

	/**
	 * Records a migration as applied.
	 *
	 * @param string $id Migration ID.
	 * @return void
	 */
	public function markApplied( string $id ): void;
}
