<?php
/**
 * WordPress implementation of the AJAX environment.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use JsonException;
use RuntimeException;

/**
 * Reads the request and sends the response through native WordPress functions.
 */
final class NativeWordPressAjaxEnvironment implements WordPressAjaxEnvironmentInterface {

	/**
	 * Adds a WordPress action.
	 *
	 * @param string   $hook     Action name.
	 * @param callable $callback Callback to run.
	 * @return void
	 */
	public function registerAction( string $hook, callable $callback ): void {
		if ( ! function_exists( 'add_action' ) ) {
			throw new RuntimeException( 'WordPress action API is unavailable.' );
		}
		add_action( $hook, $callback );
	}

	/**
	 * Reads the posted request and decodes payload_json into payload.
	 *
	 * @return array<string,mixed> The request.
	 */
	public function request(): array {
		$request     = is_array( $_POST ) ? wp_unslash( $_POST ) : []; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- AjaxDispatcher verifies the nonce.
		$payloadJson = $request['payload_json'] ?? null;
		if ( ! is_string( $payloadJson ) ) {
			return $request;
		}

		unset( $request['payload_json'] );
		try {
			$payload = json_decode( $payloadJson, true, flags: JSON_THROW_ON_ERROR );
		} catch ( JsonException ) {
			$request['payload'] = null;
			return $request;
		}

		$request['payload'] = is_array( $payload ) ? $payload : null;
		return $request;
	}

	/**
	 * Tells whether the visitor is signed in.
	 *
	 * @return bool True for a signed-in user.
	 */
	public function isAuthenticated(): bool {
		return function_exists( 'is_user_logged_in' ) && is_user_logged_in();
	}

	/**
	 * Tells whether the current user has a capability.
	 *
	 * @param string $capability Capability name.
	 * @return bool True when allowed.
	 */
	public function currentUserCan( string $capability ): bool {
		return function_exists( 'current_user_can' ) && current_user_can( $capability );
	}

	/**
	 * Sends the JSON response and ends the request.
	 *
	 * @param AjaxResponse $response The response.
	 * @return void
	 */
	public function respond( AjaxResponse $response ): void {
		if ( ! function_exists( 'wp_send_json' ) ) {
			throw new RuntimeException( 'WordPress JSON response API is unavailable.' );
		}
		wp_send_json( $response->payload(), $response->status );
	}
}
