<?php
/**
 * Contract for the handler behind one AJAX route.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Handles the payload of one AJAX route after the dispatcher has run its security checks.
 */
interface AjaxHandlerInterface {

	/**
	 * Handles the request payload.
	 *
	 * @param array<string,mixed> $payload Validated request payload.
	 * @return mixed Data returned to the client.
	 */
	public function handle( array $payload ): mixed;
}
