<?php
/**
 * Value object for an AJAX response.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Ajax;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Holds the outcome of one AJAX request and turns it into a JSON payload.
 */
final readonly class AjaxResponse {

	/**
	 * Creates a response.
	 *
	 * @param bool                $success   Whether the request succeeded.
	 * @param mixed               $data      Data returned on success.
	 * @param string|null         $errorCode Error code on failure.
	 * @param string              $message   Error message on failure.
	 * @param int                 $status    HTTP status.
	 * @param array<string,mixed> $meta      Extra failure details.
	 */
	private function __construct(
		public bool $success,
		public mixed $data,
		public ?string $errorCode,
		public string $message,
		public int $status,
		public array $meta = [],
	) {}

	/**
	 * Builds a success response.
	 *
	 * @param mixed $data   Data returned to the client.
	 * @param int   $status HTTP status.
	 * @return self The response.
	 */
	public static function success( mixed $data = null, int $status = 200 ): self {
		return new self( true, $data, null, '', $status );
	}

	/**
	 * Builds an error response.
	 *
	 * @param string              $code    Error code.
	 * @param string              $message Error message.
	 * @param int                 $status  HTTP status.
	 * @param array<string,mixed> $meta    Extra details.
	 * @return self The response.
	 */
	public static function error( string $code, string $message, int $status = 400, array $meta = [] ): self {
		return new self( false, null, $code, $message, $status, $meta );
	}

	/**
	 * Builds the JSON payload sent to the client.
	 *
	 * @return array<string,mixed> The payload.
	 */
	public function payload(): array {
		return $this->success
			? [
				'success' => true,
				'data'    => $this->data,
			]
			: [
				'success' => false,
				'error'   => [
					'code'    => $this->errorCode,
					'message' => $this->message,
				],
				'meta'    => $this->meta,
			];
	}
}
