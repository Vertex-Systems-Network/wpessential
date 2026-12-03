<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Contracts\AbilityHandlerInterface;
use WPEssential\Contracts\DefinitionRepositoryInterface;
use WPEssential\Contracts\DefinitionTimestampReaderInterface;
use WPEssential\Contracts\DefinitionRevisionRepositoryInterface;
use WPEssential\Platform\Definitions\DefinitionRevision;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Definitions\Definition;

final readonly class RegistrationRevisionInfoAbilityHandler implements AbilityHandlerInterface {

	public function __construct(
		private DefinitionRepositoryInterface $definitions,
		private string $type,
		private int $owner,
	) {}

	public function handle( array $input, ExecutionContext $context ): mixed {
		$id       = $input['id'] ?? null;
		$revision = $input['expected_revision'] ?? null;
		$current  = is_string( $id ) ? $this->definitions->get( $id ) : null;
		if ( ! $current instanceof Definition || $current->type !== $this->type || $current->ownerSurfaceId !== $this->owner || $current->revision !== $revision ) {
			return [ 'error' => 'Reload the entry to view its current revision information.' ];
		}
		$dates = $this->definitions instanceof DefinitionTimestampReaderInterface ? $this->definitions->timestamps( $current->id, $current->revision ) : null;
		if ( $dates === null ) {
			return [ 'error' => 'Revision timestamps are unavailable.' ];
		}

		$format  = (string) get_option( 'date_format' ) . ' ' . (string) get_option( 'time_format' );
		$history = $this->definitions instanceof DefinitionRevisionRepositoryInterface ? $this->definitions : null;
		$before  = $input['before'] ?? PHP_INT_MAX;
		if ( ! is_int( $before ) || $before < 1 ) {
			return [ 'error' => 'Invalid revision cursor.' ];
		}
		$selected = $input['revision'] ?? null;
		if ( $selected !== null ) {
			if ( ! is_int( $selected ) || $selected < 1 || $selected > $current->revision ) {
				return [ 'error' => 'Invalid historical revision.' ];
			}
			$snapshot = $history?->revision( $current->id, $selected );
			if ( $snapshot === null && $selected === $current->revision ) {
				$snapshot = new DefinitionRevision( $current, null, null, $dates['updated_at'] );
			}
			if ( $snapshot === null || $snapshot->definition->type !== $this->type || $snapshot->definition->ownerSurfaceId !== $this->owner ) {
				return [ 'error' => 'This revision is unavailable.' ];
			}
			return [
				'selected' => $this->preview( $snapshot->definition ),
				'current'  => $this->preview( $current ),
			];
		}
		$items  = ( $input['history'] ?? false ) === true ? ( $history?->revisions( $current->id, $before, 21 ) ?? [] ) : [];
		$items  = array_values( array_filter( $items, fn ( DefinitionRevision $item ): bool => $item->definition->type === $this->type && $item->definition->ownerSurfaceId === $this->owner && $item->definition->revision <= $current->revision ) );
		$latest = $history?->revision( $current->id, $current->revision );
		if ( ( $input['history'] ?? false ) === true && $latest === null && $before > $current->revision ) {
			array_unshift( $items, new DefinitionRevision( $current, null, null, $dates['updated_at'] ) );
		}
		$page    = array_slice( $items, 0, 20 );
		$creator = $history?->revision( $current->id, 1 );
		$next    = count( $items ) > 20 ? $page[ count( $page ) - 1 ]->definition->revision : null;
		return [
			'created_at'  => get_date_from_gmt( substr( $dates['created_at'], 0, 19 ), $format ),
			'updated_at'  => get_date_from_gmt( substr( $dates['updated_at'], 0, 19 ), $format ),
			'revision'    => $current->revision,
			'created_by'  => self::author( $creator ),
			'updated_by'  => self::author( $latest ),
			'items'       => array_map(
				static fn ( DefinitionRevision $item ): array => [
					'revision' => $item->definition->revision,
					'status'   => $item->definition->status->value,
					'author'   => self::author( $item ),
					'saved_at' => get_date_from_gmt( substr( $item->savedAt, 0, 19 ), $format ),
				],
				$page,
			),
			'next_before' => $next,
			'can_restore' => ( $current->payload['locked'] ?? false ) !== true && ( $current->payload['trashed'] ?? false ) !== true,
		];
	}

	/** @return array<string,mixed> */
	private function preview( Definition $definition ): array {
		return [
			'revision'     => $definition->revision,
			'status'       => $definition->status->value,
			'payload'      => $definition->payload,
			'dependencies' => $definition->dependencies,
		];
	}

	private static function author( ?DefinitionRevision $revision ): string {
		if ( $revision?->authorId === null ) {
			return $revision?->actorType ?? 'Unknown (not recorded)';
		}
		$user = get_userdata( $revision->authorId );
		return $user === false ? 'User #' . $revision->authorId : $user->display_name . ' (#' . $revision->authorId . ')';
	}
}
