<?php
/**
 * Checks and dispatches AJAX requests: route lookup, authentication, capability, nonce and payload.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use Throwable;
use WPEssential\Platform\WordPress\Security\NonceManager;

/**
 * Turns a raw AJAX request into an AjaxResponse, running every security check before the handler.
 */
final class AjaxDispatcher {

	/**
	 * Creates the dispatcher.
	 *
	 * @param AjaxRouteRegistry     $routes            Registered routes.
	 * @param NonceManager          $nonces            Creates and verifies nonces.
	 * @param callable(string):bool $capabilityChecker Tells whether the current user has a capability.
	 * @param AjaxNonceScope        $nonceScope        Builds the nonce scope of a route.
	 */
	public function __construct(
		private readonly AjaxRouteRegistry $routes,
		private readonly NonceManager $nonces,
		private readonly mixed $capabilityChecker,
		private readonly AjaxNonceScope $nonceScope = new AjaxNonceScope(),
	) {}

	/**
	 * Tells whether any route accepts signed-out visitors.
	 *
	 * @return bool True when a guest route exists.
	 */
	public function allowsGuestRequests(): bool {
		return $this->routes->hasGuestRoutes();
	}

	/**
	 * Creates a nonce for a route.
	 *
	 * @param string $type Request type.
	 * @return string The nonce.
	 */
	public function createNonce( string $type ): string {
		$route = $this->routes->get( trim( $type ) );
		if ( $route === null ) {
			throw new InvalidArgumentException( 'Cannot create a nonce for an unknown AJAX request type.' );
		}
		if ( ! $route->requiresNonce ) {
			throw new InvalidArgumentException( 'Cannot create a nonce for an AJAX route that does not require one.' );
		}

		return $this->nonces->create( $route->operation, $this->nonceScope->forRoute( $route->type ) );
	}

	/**
	 * Runs all checks for a request, then its handler.
	 *
	 * @param array<string,mixed> $request       Request with type, nonce and payload.
	 * @param bool                $authenticated Whether the user is signed in.
	 * @return AjaxResponse The response to send.
	 */
	public function dispatch( array $request, bool $authenticated ): AjaxResponse {
		$type = isset( $request['type'] ) && is_string( $request['type'] ) ? trim( $request['type'] ) : '';
		if ( $type === '' ) {
			return AjaxResponse::error( 'missing_request_type', 'Request type is required.', 400 );
		}

		$route = $this->routes->get( $type );
		if ( $route === null ) {
			return AjaxResponse::error( 'unknown_request_type', 'Request type is not registered.', 404 );
		}

		if ( ! $authenticated && ! $route->allowGuests ) {
			return AjaxResponse::error( 'authentication_required', 'Authentication is required.', 401 );
		}

		if ( $route->capability !== null && ! ( $this->capabilityChecker )( $route->capability ) ) {
			return AjaxResponse::error( 'capability_denied', 'The current principal is not authorized.', 403 );
		}

		if ( $route->requiresNonce ) {
			$nonce = isset( $request['nonce'] ) && is_string( $request['nonce'] ) ? $request['nonce'] : '';
			$scope = $this->nonceScope->forRoute( $route->type );
			if ( ! $this->nonces->verify( $nonce, $route->operation, $scope ) ) {
				return AjaxResponse::error( 'invalid_nonce', 'Request verification failed.', 403 );
			}
		}

		$payload = $request['payload'] ?? [];
		if ( ! is_array( $payload ) ) {
			return AjaxResponse::error( 'invalid_payload', 'Request payload must be an object.', 422 );
		}

		try {
			return AjaxResponse::success( $route->handler->handle( $payload ) );
		} catch ( AjaxAuthorizationException $exception ) {
			return AjaxResponse::error(
				'policy_denied',
				'The current principal is not authorized for this operation.',
				403,
				[ 'reason' => $exception->reason ],
			);
		} catch ( Throwable ) {
			return AjaxResponse::error( 'handler_failure', 'The request could not be completed.', 500 );
		}
	}
}
