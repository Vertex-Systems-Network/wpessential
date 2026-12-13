<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface CustomCodeRepositoryInterface {

	/**
	 * @param array<string, mixed> $filters
	 * @return list<array<string, mixed>>
	 */
	public function query( array $filters = [], int $limit = 50, int $offset = 0 ): array;

	/** @return array<string, mixed>|null */
	public function find( string $id ): ?array;

	/**
	 * Saves or updates one snippet without changing its stable id or shortcode key.
	 *
	 * @param array<string, mixed> $record
	 */
	public function save( array $record ): string;

	/** @param array<string, mixed> $filters */
	public function count( array $filters = [] ): int;
}
