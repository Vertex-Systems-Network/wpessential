<?php
/**
 * Contract for ability handlers that authorize their own input.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Auth\PolicyDecision;

/**
 * An ability handler that can allow or deny a request based on its input.
 */
interface InputAuthorizingAbilityHandlerInterface extends AbilityHandlerInterface {

	/**
	 * Decides whether the input is allowed.
	 *
	 * @param array<string,mixed> $input   Ability input.
	 * @param ExecutionContext    $context Who runs the ability.
	 * @return PolicyDecision The decision.
	 */
	public function authorizeInput( array $input, ExecutionContext $context ): PolicyDecision;
}
