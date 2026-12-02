<?php
/**
 * Contract for the service registry.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Holds the services modules register, by ID.
 */
interface ServiceRegistryInterface {

	/**
	 * Tells whether a service is registered.
	 *
	 * @param string $id Service ID.
	 * @return bool True when registered.
	 */
	public function has( string $id ): bool;

	/**
	 * Registers a service.
	 *
	 * @param string $id      Service ID.
	 * @param object $service The service.
	 * @return void
	 */
	public function set( string $id, object $service ): void;

	/**
	 * Returns a registered service.
	 *
	 * @param string $id Service ID.
	 * @return object The service.
	 */
	public function get( string $id ): object;
}
