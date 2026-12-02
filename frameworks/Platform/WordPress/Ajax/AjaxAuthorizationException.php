<?php
/**
 * Exception thrown when an ability policy denies an AJAX request.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;

/**
 * Carries the policy denial reason back to the dispatcher.
 */
final class AjaxAuthorizationException extends RuntimeException {

	/**
	 * Creates the exception.
	 *
	 * @param string $reason Why the policy denied the request.
	 */
	public function __construct( public readonly string $reason ) {
		parent::__construct( 'AJAX ability authorization denied.' );
	}
}
