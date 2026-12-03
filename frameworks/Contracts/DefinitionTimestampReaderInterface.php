<?php

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Optional scoped, revision-checked timestamp projection. */
interface DefinitionTimestampReaderInterface {

	/** @return array{created_at:string,updated_at:string}|null */
	public function timestamps( string $id, int $revision ): ?array;
}
