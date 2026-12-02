<?php
/**
 * Registers one WordPress AJAX action and routes it to the dispatcher.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/**
 * Connects wp_ajax hooks to the AJAX dispatcher.
 */
final readonly class WordPressAjaxGateway {

	/**
	 * Creates the gateway.
	 *
	 * @param string                            $action      AJAX action name.
	 * @param AjaxDispatcher                    $dispatcher  Dispatches requests.
	 * @param WordPressAjaxEnvironmentInterface $environment WordPress functions.
	 */
	public function __construct(
		private string $action,
		private AjaxDispatcher $dispatcher,
		private WordPressAjaxEnvironmentInterface $environment,
	) {
		if ( trim( $this->action ) === '' ) {
			throw new InvalidArgumentException( 'AJAX action cannot be empty.' );
		}
	}

	/**
	 * Returns the AJAX action name.
	 *
	 * @return string The action name.
	 */
	public function action(): string {
		return $this->action;
	}

	/**
	 * Registers the wp_ajax hooks, and wp_ajax_nopriv when a route allows guests.
	 *
	 * @return void
	 */
	public function register(): void {
		$this->environment->registerAction( 'wp_ajax_' . $this->action, [ $this, 'handle' ] );

		if ( $this->dispatcher->allowsGuestRequests() ) {
			$this->environment->registerAction( 'wp_ajax_nopriv_' . $this->action, [ $this, 'handle' ] );
		}
	}

	/**
	 * Dispatches the current request and sends the response.
	 *
	 * @return void
	 */
	public function handle(): void {
		$response = $this->dispatcher->dispatch( $this->environment->request(), $this->environment->isAuthenticated() );
		$this->environment->respond( $response );
	}
}
