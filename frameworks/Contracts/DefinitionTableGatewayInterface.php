<?php
/**
 * Contract for the Definition table gateway.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Reads and writes definition rows and their dependency edges.
 */
interface DefinitionTableGatewayInterface {

	/**
	 * Finds a definition row by ID.
	 *
	 * @param string $id Definition ID.
	 * @return array<string, scalar|null>|null The row, or null when unknown.
	 */
	public function find( string $id ): ?array;

	/**
	 * Inserts a definition row and its dependency edges.
	 *
	 * @param array<string, scalar|null> $row          Row to insert.
	 * @param list<string>               $dependencies IDs the definition depends on.
	 * @return void
	 */
	public function insert( array $row, array $dependencies ): void;

	/**
	 * Updates a definition row only if it is still at the revision the caller saw.
	 *
	 * @param string                     $id               Definition ID.
	 * @param int                        $expectedRevision Revision the caller read.
	 * @param array<string, scalar|null> $row              New row.
	 * @param list<string>               $dependencies     IDs the definition depends on.
	 * @return bool True when the row was updated.
	 */
	public function updateIfCurrentRevision( string $id, int $expectedRevision, array $row, array $dependencies ): bool;

	/**
	 * Lists the rows of one definition type.
	 *
	 * @param string $type Definition type.
	 * @return list<array<string, scalar|null>> The rows.
	 */
	public function findByType( string $type ): array;

	/**
	 * Lists the rows that depend on a definition.
	 *
	 * @param string $id ID of the definition others depend on.
	 * @return list<array<string, scalar|null>> The rows.
	 */
	public function findDependents( string $id ): array;
}
