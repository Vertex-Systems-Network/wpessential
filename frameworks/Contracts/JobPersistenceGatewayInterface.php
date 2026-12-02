<?php
/**
 * Contract for job database access.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Jobs\JobScope;

/**
 * Reads and writes job rows within one network and site.
 */
interface JobPersistenceGatewayInterface {

	/**
	 * Finds a job row by ID.
	 *
	 * @param JobScope $scope Network and site.
	 * @param string   $jobId Job UUID.
	 * @return array<string, scalar|null>|null The row, or null when unknown.
	 */
	public function find( JobScope $scope, string $jobId ): ?array;

	/**
	 * Finds a job row by type and idempotency hash.
	 *
	 * @param JobScope $scope           Network and site.
	 * @param string   $typeKey         Job type key.
	 * @param string   $idempotencyHash Hash of the idempotency key.
	 * @return array<string, scalar|null>|null The row, or null when none.
	 */
	public function findByIdempotency( JobScope $scope, string $typeKey, string $idempotencyHash ): ?array;

	/**
	 * Inserts a job row.
	 *
	 * @param JobScope                   $scope Network and site.
	 * @param array<string, scalar|null> $row   Job row.
	 * @return void
	 */
	public function insert( JobScope $scope, array $row ): void;

	/**
	 * Updates a job row only if its revision still matches.
	 *
	 * @param JobScope                   $scope            Network and site.
	 * @param string                     $jobId            Job UUID.
	 * @param int                        $expectedRevision Revision the caller read.
	 * @param array<string, scalar|null> $row              New job row.
	 * @return bool True when the row was updated.
	 */
	public function updateIfRevision( JobScope $scope, string $jobId, int $expectedRevision, array $row ): bool;
}
