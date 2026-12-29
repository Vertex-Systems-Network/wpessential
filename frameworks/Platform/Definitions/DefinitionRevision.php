<?php

declare(strict_types=1);

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** A verified saved snapshot. Null actor means no trustworthy attribution was recorded. */
final readonly class DefinitionRevision {

	public function __construct(
		public Definition $definition,
		public ?int $authorId,
		public ?string $actorType,
		public string $savedAt,
	) {}
}
