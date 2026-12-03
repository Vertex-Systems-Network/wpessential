<?php

declare(strict_types=1);

namespace WPEssential\Platform\Definitions\Migrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;
use WPEssential\Contracts\MigrationInterface;
use WPEssential\Platform\Database\DatabaseAdapterInterface;
use WPEssential\Platform\Definitions\DefinitionTableNames;

final readonly class CreateDefinitionRevisionsMigration implements MigrationInterface {

	public function __construct( private DatabaseAdapterInterface $database ) {}

	public function id(): string {
		return '007a.create-definition-revisions';
	}

	public function sequence(): int {
		return 75;
	}

	public function isDestructive(): bool {
		return false;
	}

	public function recoveryPlan(): ?string {
		return null;
	}

	public function apply(): void {
		$tables     = new DefinitionTableNames( $this->database );
		$charset    = trim( $this->database->charsetCollate() );
		$charsetSql = $charset === '' ? '' : ' ' . $charset;
		$sql        = "CREATE TABLE IF NOT EXISTS `{$tables->revisions}` (
			network_id BIGINT UNSIGNED NOT NULL,
			site_id BIGINT UNSIGNED NOT NULL,
			id CHAR(36) NOT NULL,
			revision BIGINT UNSIGNED NOT NULL,
			slug VARCHAR(191) NOT NULL,
			type VARCHAR(191) NOT NULL,
			schema_version INT UNSIGNED NOT NULL,
			owner_surface_id TINYINT UNSIGNED NOT NULL,
			status VARCHAR(32) NOT NULL,
			payload_json LONGTEXT NOT NULL,
			checksum CHAR(64) NOT NULL,
			dependencies_json LONGTEXT NOT NULL,
			author_id BIGINT UNSIGNED NULL,
			actor_type VARCHAR(64) NULL,
			saved_at DATETIME(6) NOT NULL,
			PRIMARY KEY (network_id, site_id, id, revision)
		) ENGINE=InnoDB{$charsetSql}";
		if ( $this->database->query( $sql ) === false ) {
			throw new RuntimeException( 'Failed to create Definition revision history.' );
		}
	}
}
