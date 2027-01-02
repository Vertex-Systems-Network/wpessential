<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\Database\Migrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;
use WPEssential\Contracts\MigrationInterface;
use WPEssential\Contracts\MigrationStateStoreInterface;

final class MigrationRunner {

	public function __construct(
		private readonly MigrationRegistry $registry,
		private readonly MigrationStateStoreInterface $stateStore,
	) {
	}

	/** @return list<MigrationInterface> */
	private function pending(): array {
		$applied = array_fill_keys( $this->stateStore->appliedIds(), true );
		$pending = [];
		foreach ( $this->registry->ordered() as $migration ) {
			if ( ! isset( $applied[ $migration->id() ] ) ) {
				$pending[] = $migration;
			}
		}

		return $pending;
	}

	/** @return list<string> */
	public function pendingIds(): array {
		return array_map( static fn ( MigrationInterface $migration ): string => $migration->id(), $this->pending() );
	}

	/** @return list<string> applied migration ids */
	public function runPending(): array {
		$pending    = $this->pending();
		$appliedNow = [];
		foreach ( $pending as $migration ) {
			$this->assertSafe( $migration );
		}
		foreach ( $pending as $migration ) {
			$migration->apply();
			$this->stateStore->markApplied( $migration->id() );
			if ( ! in_array( $migration->id(), $this->stateStore->appliedIds(), true ) ) {
				throw new RuntimeException( sprintf( 'Migration "%s" completed but its checkpoint was not confirmed. Inspect the schema before retrying.', $migration->id() ) );
			}
			$appliedNow[] = $migration->id();
		}

		return $appliedNow;
	}

	private function assertSafe( MigrationInterface $migration ): void {
		if ( ! $migration->isDestructive() ) {
			return;
		}

		$recoveryPlan = trim( (string) $migration->recoveryPlan() );
		if ( $recoveryPlan === '' ) {
			throw new RuntimeException(
				sprintf(
					'Destructive migration "%s" requires an explicit recovery plan.',
					$migration->id(),
				)
			);
		}
	}
}
