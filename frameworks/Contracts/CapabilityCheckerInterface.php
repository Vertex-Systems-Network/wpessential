<?php
/**
 * Contract for capability checks.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Auth\ExecutionContext;

/**
 * Tells whether an execution context has a capability.
 */
interface CapabilityCheckerInterface {

	/**
	 * Tells whether the context has a capability.
	 *
	 * @param ExecutionContext $context    Who is asking.
	 * @param string           $capability Capability name.
	 * @return bool True when allowed.
	 */
	public function can( ExecutionContext $context, string $capability ): bool;
}
