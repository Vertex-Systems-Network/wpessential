<?php
/**
 * Contract for the audit log.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Audit\AuditRecord;

/**
 * Writes audit records.
 */
interface AuditLoggerInterface {

	/**
	 * Writes an audit record.
	 *
	 * @param AuditRecord $record The record to write.
	 * @return void
	 */
	public function record( AuditRecord $record ): void;
}
