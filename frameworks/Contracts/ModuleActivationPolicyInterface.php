<?php
/**
 * Contract for deciding which modules may activate.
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
 * Decides whether a module may be activated.
 */
interface ModuleActivationPolicyInterface {

	/**
	 * Tells whether a module may activate.
	 *
	 * @param ModuleManifest $manifest The module manifest.
	 * @return bool True when allowed.
	 */
	public function allows( ModuleManifest $manifest ): bool;
}
