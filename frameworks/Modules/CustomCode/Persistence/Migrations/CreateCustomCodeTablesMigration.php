<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Migration exceptions are internal diagnostics and are not rendered directly.

namespace WPEssential\Modules\CustomCode\Persistence\Migrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;
use WPEssential\Contracts\MigrationInterface;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeTableNames;
use WPEssential\Platform\Database\DatabaseAdapterInterface;

/**
 * Creates the empty, fixed Custom Code storage schema.
 *
 * Data import is deliberately separate: core migrations run at plugin bootstrap.
 */
final readonly class CreateCustomCodeTablesMigration implements MigrationInterface {

	private CustomCodeTableNames $tables;

	public function __construct( private DatabaseAdapterInterface $database ) {
		$this->tables = new CustomCodeTableNames( $database );
	}

	public function id(): string {
		return '120.custom-code-storage-v1';
	}

	public function sequence(): int {
		return 120;
	}

	public function isDestructive(): bool {
		return false;
	}

	public function recoveryPlan(): ?string {
		return null;
	}

	public function apply(): void {
		$charset    = trim( $this->database->charsetCollate() );
		$charsetSql = $charset === '' ? '' : ' ' . $charset;

		$snippetsSql = "CREATE TABLE IF NOT EXISTS `{$this->tables->snippets}` (
			network_id BIGINT UNSIGNED NOT NULL,
			site_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
			id CHAR(32) NOT NULL,
			name VARCHAR(120) NOT NULL,
			description TEXT NOT NULL,
			language VARCHAR(24) NOT NULL,
			source_code MEDIUMTEXT NOT NULL,
			priority SMALLINT UNSIGNED NOT NULL DEFAULT 10,
			status VARCHAR(16) NOT NULL,
			is_locked TINYINT(1) NOT NULL DEFAULT 0,
			hook_location VARCHAR(32) NOT NULL,
			display_rules_json LONGTEXT NOT NULL,
			breakpoint_ids_json TEXT NOT NULL,
			shortcode_key VARCHAR(48) NOT NULL,
			author_id BIGINT UNSIGNED NULL,
			revision_no BIGINT UNSIGNED NOT NULL DEFAULT 1,
			created_at DATETIME(6) NOT NULL,
			updated_at DATETIME(6) NOT NULL,
			activated_at DATETIME(6) NULL,
			legacy_record_json LONGTEXT NULL,
			PRIMARY KEY (network_id, site_id, id),
			UNIQUE KEY scope_shortcode (network_id, site_id, shortcode_key),
			KEY scope_status_updated (network_id, site_id, status, updated_at),
			KEY scope_hook_status (network_id, site_id, hook_location, status),
			KEY scope_language_status (network_id, site_id, language, status),
			KEY scope_priority_id (network_id, site_id, priority, id)
		) ENGINE=InnoDB{$charsetSql}";

		$tagsSql = "CREATE TABLE IF NOT EXISTS `{$this->tables->tags}` (
			network_id BIGINT UNSIGNED NOT NULL,
			site_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
			id CHAR(32) NOT NULL,
			label VARCHAR(191) NOT NULL,
			normalized_label VARCHAR(191) NOT NULL,
			author_id BIGINT UNSIGNED NULL,
			created_at DATETIME(6) NOT NULL,
			updated_at DATETIME(6) NOT NULL,
			PRIMARY KEY (network_id, site_id, id),
			UNIQUE KEY scope_normalized_label (network_id, site_id, normalized_label)
		) ENGINE=InnoDB{$charsetSql}";

		$tagRelationsSql = "CREATE TABLE IF NOT EXISTS `{$this->tables->tagRelations}` (
			network_id BIGINT UNSIGNED NOT NULL,
			site_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
			snippet_id CHAR(32) NOT NULL,
			tag_id CHAR(32) NOT NULL,
			created_at DATETIME(6) NOT NULL,
			PRIMARY KEY (network_id, site_id, snippet_id, tag_id),
			KEY scope_tag_snippet (network_id, site_id, tag_id, snippet_id)
		) ENGINE=InnoDB{$charsetSql}";

		$revisionsSql = "CREATE TABLE IF NOT EXISTS `{$this->tables->revisions}` (
			network_id BIGINT UNSIGNED NOT NULL,
			site_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
			snippet_id CHAR(32) NOT NULL,
			revision_no BIGINT UNSIGNED NOT NULL,
			snapshot_json LONGTEXT NOT NULL,
			checksum CHAR(64) NOT NULL,
			author_id BIGINT UNSIGNED NULL,
			reason VARCHAR(32) NOT NULL,
			created_at DATETIME(6) NOT NULL,
			PRIMARY KEY (network_id, site_id, snippet_id, revision_no),
			KEY scope_created (network_id, site_id, created_at)
		) ENGINE=InnoDB{$charsetSql}";

		foreach ( [ $snippetsSql, $tagsSql, $tagRelationsSql, $revisionsSql ] as $sql ) {
			if ( $this->database->query( $sql ) === false ) {
				throw new RuntimeException( 'Failed to create Custom Code storage tables: ' . $this->database->lastError() );
			}
		}
	}
}
