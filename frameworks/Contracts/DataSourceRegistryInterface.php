<?php
/**
 * Contract for the data source registry.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\DataSources\DataSourceDescriptor;

/**
 * Registers and looks up data sources by ID.
 */
interface DataSourceRegistryInterface {

	/**
	 * Registers a data source.
	 *
	 * @param DataSourceDescriptor $descriptor The data source.
	 * @return void
	 */
	public function register( DataSourceDescriptor $descriptor ): void;

	/**
	 * Tells whether a data source is registered.
	 *
	 * @param string $id Data source ID.
	 * @return bool True when registered.
	 */
	public function has( string $id ): bool;

	/**
	 * Finds a data source.
	 *
	 * @param string $id Data source ID.
	 * @return DataSourceDescriptor|null The data source, or null when unknown.
	 */
	public function find( string $id ): ?DataSourceDescriptor;

	/**
	 * Finds a data source or fails.
	 *
	 * @param string $id Data source ID.
	 * @return DataSourceDescriptor The data source.
	 */
	public function require( string $id ): DataSourceDescriptor;

	/**
	 * Lists every registered data source.
	 *
	 * @return list<DataSourceDescriptor> The data sources.
	 */
	public function all(): array;
}
