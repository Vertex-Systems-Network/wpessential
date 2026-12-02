<?php
/**
 * Stored job record with its revision.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A job record as stored, with its revision and idempotency hash.
 */
final readonly class PersistentJobSnapshot {

	/**
	 * Creates the snapshot.
	 *
	 * @param JobRecord   $record          The job record.
	 * @param int         $revision        Revision number, for optimistic locking.
	 * @param string|null $idempotencyHash Hash of the idempotency key, if any.
	 */
	public function __construct(
		public JobRecord $record,
		public int $revision,
		public ?string $idempotencyHash,
	) {}
}
