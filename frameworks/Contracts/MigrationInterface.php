<?php
/**
 * Contract for a database migration.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A single, ordered schema or data migration.
 */
interface MigrationInterface {

	/**
	 * Returns the migration ID.
	 *
	 * @return string The ID.
	 */
	public function id(): string;

	/**
	 * Returns the order this migration runs in.
	 *
	 * @return int The sequence number.
	 */
	public function sequence(): int;

	/**
	 * Tells whether the migration removes data.
	 *
	 * @return bool True when it can remove data.
	 */
	public function isDestructive(): bool;

	/**
	 * Describes how to recover if the migration fails.
	 *
	 * @return string|null The plan, or null when none is needed.
	 */
	public function recoveryPlan(): ?string;

	/**
	 * Applies the migration.
	 *
	 * @return void
	 */
	public function apply(): void;
}
