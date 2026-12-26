<?php

declare(strict_types=1);

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use RuntimeException;
use WPEssential\Contracts\DefinitionRepositoryInterface;
use WPEssential\Contracts\DefinitionRevisionRepositoryInterface;

/** Called only after the module has authorized full definition reads and resolved ownership. */
final class EditorRevisionPage {

	/** @return array<string,mixed> */
	public static function read( DefinitionRepositoryInterface $store, Definition $current, mixed $before ): array {
		if ( ! is_int( $before ) || $before < 1 || $before > $current->revision + 1 ) {
			throw new InvalidArgumentException( 'Invalid revision cursor.' );
		}
		$rows  = $store instanceof DefinitionRevisionRepositoryInterface ? $store->revisions( $current->id, $before, 6 ) : [];
		$items = [];
		foreach ( array_slice( $rows, 0, 5 ) as $row ) {
			$saved = $row->definition;
			if ( $saved->id !== $current->id || $saved->type !== $current->type || $saved->ownerSurfaceId !== $current->ownerSurfaceId || $saved->revision >= $before || $saved->revision < 1 ) {
				throw new RuntimeException( 'Unexpected revision identity.' );
			}
			$before  = $saved->revision;
			$items[] = [
				'revision' => $saved->revision,
				'savedAt'  => $row->savedAt,
				'author'   => $row->authorId !== null ? 'User #' . $row->authorId : $row->actorType,
				'payload'  => $saved->payload,
			];
		}
		return [
			'id'       => $current->id,
			'revision' => $current->revision,
			'items'    => $items,
			'more'     => count( $rows ) > 5,
		];
	}
}
