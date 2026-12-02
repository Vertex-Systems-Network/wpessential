<?php
/**
 * Contract for Definition persistence.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Definitions\Definition;

/**
 * Saves and reads definitions.
 */
interface DefinitionRepositoryInterface {

	/**
	 * Saves a definition.
	 *
	 * @param Definition $definition The definition.
	 * @return void
	 */
	public function save( Definition $definition ): void;

	/**
	 * Finds a definition by ID.
	 *
	 * @param string $id Definition ID.
	 * @return Definition|null The definition, or null when unknown.
	 */
	public function get( string $id ): ?Definition;

	/**
	 * Lists the definitions of one type.
	 *
	 * @param string $type Definition type.
	 * @return list<Definition> The definitions.
	 */
	public function byType( string $type ): array;

	/**
	 * Lists the definitions that depend on another one.
	 *
	 * @param string $id ID of the definition others depend on.
	 * @return list<Definition> The dependents.
	 */
	public function dependentsOf( string $id ): array;
}
