<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\WordPress\Ajax\AjaxHandlerInterface;

/** Shared dispatcher independently enforces nonce and unfiltered_html capability. */
final readonly class CustomCodeLifecycleAjaxHandler implements AjaxHandlerInterface {
	public const TYPE = 'custom-code.lifecycle';
	public function __construct( private CustomCodeLifecycleService $lifecycle ) {}
	/** @param array<string,mixed> $payload
	 * @return array{id:string,revision:int,status:string,is_locked:bool}
	 */
	public function handle( array $payload ): array {
		if ( ! is_string( $payload['id'] ?? null ) || ! is_int( $payload['expected_revision'] ?? null )
			|| ! is_string( $payload['operation'] ?? null ) ) {
			throw new InvalidArgumentException( 'Invalid Custom Code lifecycle payload.' );
		}
		if ( $payload['operation'] === 'delete' && ( ( $payload['confirmed'] ?? false ) !== true || ! current_user_can( 'manage_options' ) ) ) {
			throw new InvalidArgumentException( 'Permanent deletion requires administrator confirmation.' );
		}
		return $this->lifecycle->apply( $payload['id'], $payload['expected_revision'], $payload['operation'] );
	}
}
