<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\WordPress\Ajax\AjaxHandlerInterface;

/** Nonce and capability enforcement is supplied by the shared AjaxDispatcher route. */
final readonly class CustomCodeListAjaxHandler implements AjaxHandlerInterface {

	public const TYPE = 'custom-code.list';

	public function __construct( private CustomCodeListReadModel $list ) {}

	/** @param array<string,mixed> $payload
	 * @return array<string,mixed>
	 */
	public function handle( array $payload ): array {
		return $this->list->list( $payload );
	}
}
