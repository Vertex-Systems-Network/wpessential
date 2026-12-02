<?php
/**
 * Value object describing one registered AJAX route.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\WordPress\Security\NonceOperation;

/**
 * Holds the type, handler and security requirements of one AJAX route.
 */
final readonly class AjaxRoute {

	/**
	 * Creates the route.
	 *
	 * @param string               $type          Request type: lowercase letters, digits, dots, dashes or underscores.
	 * @param AjaxHandlerInterface $handler       Handler that runs the request.
	 * @param NonceOperation       $operation     Nonce operation.
	 * @param string|null          $capability    Capability the user must have, or null for none.
	 * @param bool                 $allowGuests   Whether signed-out visitors may call the route.
	 * @param bool                 $requiresNonce Whether a valid nonce is required.
	 */
	public function __construct(
		public string $type,
		public AjaxHandlerInterface $handler,
		public NonceOperation $operation,
		public ?string $capability = null,
		public bool $allowGuests = false,
		public bool $requiresNonce = true,
	) {
		if ( preg_match( '/^[a-z0-9][a-z0-9._-]*$/', $this->type ) !== 1 ) {
			throw new InvalidArgumentException( 'AJAX request type is invalid.' );
		}
		if ( $this->capability !== null && trim( $this->capability ) === '' ) {
			throw new InvalidArgumentException( 'AJAX capability cannot be blank.' );
		}
	}
}
