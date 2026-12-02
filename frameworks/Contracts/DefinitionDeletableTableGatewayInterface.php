<?php
/**
 * Contract for table gateway support of permanent Definition removal.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Table gateway support for DefinitionDeletableRepositoryInterface. */
interface DefinitionDeletableTableGatewayInterface extends DefinitionTableGatewayInterface {

	/**
	 * Removes the row and its dependency edges when the revision still matches.
	 *
	 * @param string $id               Definition ID.
	 * @param int    $expectedRevision Revision the caller read.
	 * @return bool True when the row was removed.
	 */
	public function deleteIfCurrentRevision( string $id, int $expectedRevision ): bool;
}
