<?php

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Definitions\Definition;
use WPEssential\Platform\Definitions\DefinitionRevision;

interface DefinitionRevisionRepositoryInterface extends DefinitionRepositoryInterface {

	public function saveWithContext( Definition $definition, ExecutionContext $context ): void;

	/** @return list<DefinitionRevision> */
	public function revisions( string $id, int $before, int $limit ): array;

	public function revision( string $id, int $revision ): ?DefinitionRevision;
}
