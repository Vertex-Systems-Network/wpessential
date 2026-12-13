<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;
use WPEssential\Platform\Database\DatabaseAdapterInterface;

final readonly class CustomCodeTableNames {

	public string $snippets;
	public string $tags;
	public string $tagRelations;
	public string $revisions;

	public function __construct( DatabaseAdapterInterface $database ) {
		$prefix = $database->networkTablePrefix();
		if ( preg_match( '/^[A-Za-z0-9_]+$/', $prefix ) !== 1 ) {
			throw new RuntimeException( 'Custom Code table prefix is invalid.' );
		}

		$this->snippets    = $prefix . 'wpe_custom_code_snippets';
		$this->tags        = $prefix . 'wpe_custom_code_tags';
		$this->tagRelations = $prefix . 'wpe_custom_code_tag_relations';
		$this->revisions   = $prefix . 'wpe_custom_code_revisions';
	}
}
