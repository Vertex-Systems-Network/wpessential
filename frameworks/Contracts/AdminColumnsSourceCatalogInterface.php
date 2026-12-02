<?php
/**
 * Contract for discovering Admin Columns sources.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Optional read-only source discovery seam for Admin Columns authoring.
 *
 * Implementations own discovery and certification. Consumers must treat the
 * returned rows as untrusted bootstrap metadata and fail closed when malformed.
 */
interface AdminColumnsSourceCatalogInterface {

	/**
	 * Lists the sources available to Admin Columns authoring.
	 *
	 * @return list<array<string,mixed>> Source rows, to be treated as untrusted.
	 */
	public function adminColumnSources(): array;
}
