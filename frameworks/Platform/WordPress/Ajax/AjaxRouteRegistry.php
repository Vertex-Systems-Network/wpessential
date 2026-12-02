<?php
/**
 * Registry of AJAX routes by request type.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;

/**
 * Stores the registered AJAX routes and rejects duplicate request types.
 */
final class AjaxRouteRegistry {

	/**
	 * Registered routes by request type.
	 *
	 * @var array<string,AjaxRoute>
	 */
	private array $routes = [];

	/**
	 * Registers a route.
	 *
	 * @param AjaxRoute $route The route to add.
	 * @return void
	 * @throws RuntimeException When the request type is already registered.
	 */
	public function register( AjaxRoute $route ): void {
		if ( isset( $this->routes[ $route->type ] ) ) {
			throw new RuntimeException( sprintf( 'AJAX request type "%s" is already registered.', $route->type ) );
		}
		$this->routes[ $route->type ] = $route;
	}

	/**
	 * Finds a route.
	 *
	 * @param string $type Request type.
	 * @return AjaxRoute|null The route, or null when unknown.
	 */
	public function get( string $type ): ?AjaxRoute {
		return $this->routes[ $type ] ?? null;
	}

	/**
	 * Tells whether any route accepts signed-out visitors.
	 *
	 * @return bool True when a guest route exists.
	 */
	public function hasGuestRoutes(): bool {
		foreach ( $this->routes as $route ) {
			if ( $route->allowGuests ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Lists the registered request types.
	 *
	 * @return list<string> Sorted request types.
	 */
	public function types(): array {
		$types = array_keys( $this->routes );
		sort( $types );
		return $types;
	}
}
