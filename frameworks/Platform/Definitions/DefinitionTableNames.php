<?php
/**
 * Names of the definition database tables.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;
use WPEssential\Platform\Database\DatabaseAdapterInterface;

/**
 * Holds the network-wide definition and dependency table names.
 */
final readonly class DefinitionTableNames {

	/**
	 * Definitions table name.
	 *
	 * @var string
	 */
	public string $definitions;
	/**
	 * Definition dependencies table name.
	 *
	 * @var string
	 */
	public string $dependencies;

	/**
	 * Builds the table names from the network table prefix.
	 *
	 * @param DatabaseAdapterInterface $database Database adapter.
	 * @return void
	 * @throws RuntimeException When the table prefix contains unexpected characters.
	 */
	public function __construct( DatabaseAdapterInterface $database ) {
		$prefix = $database->networkTablePrefix();
		if ( preg_match( '/^[A-Za-z0-9_]+$/', $prefix ) !== 1 ) {
			throw new RuntimeException( 'Definition persistence table prefix is invalid.' );
		}

		$this->definitions  = $prefix . 'wpe_definitions';
		$this->dependencies = $prefix . 'wpe_definition_dependencies';
	}
}
