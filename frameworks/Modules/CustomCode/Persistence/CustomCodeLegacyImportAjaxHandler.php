<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\WordPress\Ajax\AjaxHandlerInterface;

/** Nonce and capability enforcement is supplied by the shared AjaxDispatcher route. */
final readonly class CustomCodeLegacyImportAjaxHandler implements AjaxHandlerInterface {
	public const TYPE = 'custom-code.legacy-import';

	public function __construct( private CustomCodeLegacyImportBatchService $importer ) {}

	/** @param array<string,mixed> $payload
	 * @return array<string,int|string|bool>
	 */
	public function handle( array $payload ): array {
		$operation = is_string( $payload['operation'] ?? null ) ? $payload['operation'] : '';
		if ( $operation === 'preview' ) {
			return $this->importer->preview();
		}
		if ( $operation === 'status' ) {
			return $this->importer->status();
		}

		$digest = is_string( $payload['source_digest'] ?? null ) ? strtolower( $payload['source_digest'] ) : '';
		$offset = is_int( $payload['offset'] ?? null ) ? $payload['offset'] : 0;
		$size   = is_int( $payload['batch_size'] ?? null ) ? $payload['batch_size'] : 10;
		$restart = ( $payload['restart'] ?? false ) === true;
		if ( ! in_array( $operation, [ 'batch', 'verify' ], true ) || $digest === '' ) {
			throw new InvalidArgumentException( 'Custom Code import request is invalid.' );
		}

		return $this->importer->run( $operation, $digest, $offset, $size, $restart );
	}
}
