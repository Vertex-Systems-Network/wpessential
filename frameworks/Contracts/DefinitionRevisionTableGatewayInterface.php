<?php

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Auth\ExecutionContext;

interface DefinitionRevisionTableGatewayInterface extends DefinitionTableGatewayInterface {

	/** @param array<string, scalar|null> $row @param list<string> $dependencies */
	public function insert( array $row, array $dependencies, ?ExecutionContext $context = null ): void;

	/** @param array<string, scalar|null> $row @param list<string> $dependencies */
	public function updateIfCurrentRevision( string $id, int $expectedRevision, array $row, array $dependencies, ?ExecutionContext $context = null ): bool;

	/** @return list<array<string,mixed>> */
	public function revisionRows( string $id, int $before, int $limit ): array;

	/** @return array<string,mixed>|null */
	public function revisionRow( string $id, int $revision ): ?array;
}
