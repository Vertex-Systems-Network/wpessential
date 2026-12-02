<?php
/**
 * AJAX handler that runs one registered ability as the current user.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\Abilities\AbilityRegistry;
use WPEssential\Platform\Auth\ExecutionChannel;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\WordPress\Abilities\WordPressExecutionContextFactory;

/**
 * Runs a single ability through the ability registry after authorizing it for the UI channel.
 */
final readonly class AbilityAjaxHandler implements AjaxHandlerInterface {

	/**
	 * Creates the handler.
	 *
	 * @param AbilityRegistry                  $abilities   Ability registry.
	 * @param string                           $abilityName Ability name, in the form wpessential/<domain>/<action>.
	 * @param WordPressExecutionContextFactory $contexts    Builds the execution context of the current user.
	 */
	public function __construct(
		private AbilityRegistry $abilities,
		private string $abilityName,
		private WordPressExecutionContextFactory $contexts,
	) {
		if ( ! preg_match( '#^wpessential/[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9-]*$#', $this->abilityName ) ) {
			throw new InvalidArgumentException( 'AJAX ability name must use wpessential/<domain>/<action>.' );
		}
	}

	/**
	 * Authorizes and runs the ability.
	 *
	 * @param array<string,mixed> $payload Ability input.
	 * @return mixed The ability result.
	 * @throws AjaxAuthorizationException When the ability policy denies the request.
	 */
	public function handle( array $payload ): mixed {
		$current = $this->contexts->current();
		$context = new ExecutionContext(
			principal: $current->principal,
			siteId: $current->siteId,
			channel: ExecutionChannel::Ui,
			networkId: $current->networkId,
			correlationId: $current->correlationId,
		);

		$decision = $this->abilities->authorize( $this->abilityName, $context, $payload );
		if ( ! $decision->allowed ) {
			throw new AjaxAuthorizationException( $decision->reason );
		}

		return $this->abilities->execute( $this->abilityName, $payload, $context );
	}
}
