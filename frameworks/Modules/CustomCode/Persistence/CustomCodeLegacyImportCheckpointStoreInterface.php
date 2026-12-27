<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface CustomCodeLegacyImportCheckpointStoreInterface {
	/** @return array<string, int|string>|null */
	public function read(): ?array;

	/** @param array<string, int|string> $checkpoint */
	public function write( array $checkpoint ): void;

	public function acquireLock(): string;

	public function releaseLock( string $token ): void;
}
