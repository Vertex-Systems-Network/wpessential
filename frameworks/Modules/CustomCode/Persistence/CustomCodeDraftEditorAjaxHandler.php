<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\WordPress\Ajax\AjaxHandlerInterface;

/** Dispatcher enforces authenticated update nonce and unfiltered_html. */
final readonly class CustomCodeDraftEditorAjaxHandler implements AjaxHandlerInterface {
	public const TYPE = 'custom-code.editor';

	public function __construct( private CustomCodeDraftEditor $editor ) {}

	/** @param array<string,mixed> $payload @return array<string,mixed> */
	public function handle( array $payload ): array {
		$operation = $payload['operation'] ?? null;
		if ( $operation === 'read' ) {
			if ( ! is_string( $payload['id'] ?? null ) ) {
				throw new InvalidArgumentException( 'Invalid managed snippet read request.' );
			}
			return $this->editor->read( $payload['id'] );
		}
		if ( $operation === 'save' ) {
			if ( ! is_array( $payload['record'] ?? null ) ) {
				throw new InvalidArgumentException( 'Invalid managed snippet save request.' );
			}
			return $this->editor->save( $payload['record'], get_current_user_id() );
		}
		throw new InvalidArgumentException( 'Unknown managed snippet editor operation.' );
	}
}
