<?php
/**
 * Contract for the code that runs one ability.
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
 * Runs an ability for an execution context.
 */
interface AbilityHandlerInterface {

	/**
	 * Runs the ability.
	 *
	 * @param array<string, mixed> $input   Ability input.
	 * @param ExecutionContext     $context Who runs the ability.
	 * @return mixed The ability result.
	 */
	public function handle( array $input, ExecutionContext $context ): mixed;
}
