<?php
/**
 * Contract for a WPEssential module.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Modules\ModuleManifest;

/**
 * A module the kernel registers and boots.
 */
interface ModuleInterface {

	/**
	 * Returns the module manifest.
	 *
	 * @return ModuleManifest The manifest.
	 */
	public function manifest(): ModuleManifest;

	/**
	 * Registers the module's services.
	 *
	 * @param ServiceRegistryInterface $services Service registry.
	 * @return void
	 */
	public function register( ServiceRegistryInterface $services ): void;

	/**
	 * Boots the module after it has registered its services.
	 *
	 * @param ServiceRegistryInterface $services Service registry.
	 * @return void
	 */
	public function boot( ServiceRegistryInterface $services ): void;
}
