<?php
/**
 * Contract for the WordPress functions the AJAX gateway needs.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Wraps WordPress functions so the AJAX gateway can be tested without WordPress.
 */
interface WordPressAjaxEnvironmentInterface {

	/**
	 * Adds a WordPress action.
	 *
	 * @param string   $hook     Action name.
	 * @param callable $callback Callback to run.
	 * @return void
	 */
	public function registerAction( string $hook, callable $callback ): void;

	/**
	 * Reads the posted request.
	 *
	 * @return array<string,mixed> The request.
	 */
	public function request(): array;

	/**
	 * Tells whether the visitor is signed in.
	 *
	 * @return bool True for a signed-in user.
	 */
	public function isAuthenticated(): bool;

	/**
	 * Tells whether the current user has a capability.
	 *
	 * @param string $capability Capability name.
	 * @return bool True when allowed.
	 */
	public function currentUserCan( string $capability ): bool;

	/**
	 * Sends the JSON response.
	 *
	 * @param AjaxResponse $response The response.
	 * @return void
	 */
	public function respond( AjaxResponse $response ): void;
}
