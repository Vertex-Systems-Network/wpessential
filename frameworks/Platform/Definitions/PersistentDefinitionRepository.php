<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use JsonException;
use RuntimeException;
use WPEssential\Contracts\DefinitionCreateOnlyRepositoryInterface;
use WPEssential\Contracts\DefinitionDeletableRepositoryInterface;
use WPEssential\Contracts\DefinitionDeletableTableGatewayInterface;
use WPEssential\Contracts\DefinitionTableGatewayInterface;
use WPEssential\Contracts\DefinitionTimestampReaderInterface;
use WPEssential\Contracts\DefinitionRevisionRepositoryInterface;
use WPEssential\Contracts\DefinitionRevisionTableGatewayInterface;
use WPEssential\Platform\Auth\ExecutionContext;

final class PersistentDefinitionRepository implements DefinitionCreateOnlyRepositoryInterface, DefinitionDeletableRepositoryInterface, DefinitionTimestampReaderInterface, DefinitionRevisionRepositoryInterface {

	public function __construct(
		private readonly DefinitionTableGatewayInterface $gateway,
		private readonly DefinitionRowCodec $codec = new DefinitionRowCodec(),
	) {
	}

	/** Opt in only the exact definition type owned by this module. */
	public function registerEditorType( int $owner, string $type ): void {
		if ( $this->gateway instanceof WpdbDefinitionTableGateway ) {
			$this->gateway->registerEditorType( $owner, $type );
		}
	}

	/**
	 * Atomic create-only: delegate directly to the transactional gateway
	 * INSERT and its physical (scope,id) / (scope,type,slug) unique keys.
	 * Never read then save, upsert or convert an insertion conflict to update.
	 */
	public function create( Definition $definition ): void {
		if ( $definition->revision !== 1 ) {
			throw new RuntimeException( 'Created persisted definitions must begin at revision 1.' );
		}

		$row = $this->codec->encode( $definition );
		$this->gateway->insert( $row, $definition->dependencies );
	}

	public function save( Definition $definition ): void {
		$this->persist( $definition, null );
	}

	public function saveWithContext( Definition $definition, ExecutionContext $context ): void {
		$this->persist( $definition, $context );
	}

	private function persist( Definition $definition, ?ExecutionContext $context ): void {
		$row         = $this->codec->encode( $definition );
		$existingRow = $this->gateway->find( $definition->id );

		if ( $existingRow === null ) {
			if ( $definition->revision !== 1 ) {
				throw new RuntimeException( 'New persisted definitions must begin at revision 1.' );
			}
			if ( $this->gateway instanceof DefinitionRevisionTableGatewayInterface ) {
				$this->gateway->insert( $row, $definition->dependencies, $context );
			} else {
				$this->gateway->insert( $row, $definition->dependencies );
			}
			return;
		}

		$existing = $this->decodeGatewayRow( $existingRow );
		if ( $definition->revision <= $existing->revision ) {
			throw new RuntimeException( 'Definition revision must advance monotonically.' );
		}

		$updated = $this->gateway instanceof DefinitionRevisionTableGatewayInterface
			? $this->gateway->updateIfCurrentRevision( $definition->id, $existing->revision, $row, $definition->dependencies, $context )
			: $this->gateway->updateIfCurrentRevision( $definition->id, $existing->revision, $row, $definition->dependencies );
		if ( ! $updated ) {
			throw new RuntimeException( 'Definition write conflict: persisted revision changed concurrently.' );
		}
	}

	public function deleteIfCurrentRevision( string $id, int $expectedRevision ): bool {
		if ( ! $this->gateway instanceof DefinitionDeletableTableGatewayInterface ) {
			throw new RuntimeException( 'This definition store does not support deleting definitions.' );
		}

		return $this->gateway->deleteIfCurrentRevision( $id, $expectedRevision );
	}

	public function revisions( string $id, int $before, int $limit ): array {
		if ( ! $this->gateway instanceof DefinitionRevisionTableGatewayInterface ) {
			return [];
		}
		return array_map( $this->decodeRevision( ... ), $this->gateway->revisionRows( $id, $before, $limit ) );
	}

	public function revision( string $id, int $revision ): ?DefinitionRevision {
		if ( ! $this->gateway instanceof DefinitionRevisionTableGatewayInterface ) {
			return null;
		}
		$row = $this->gateway->revisionRow( $id, $revision );
		return $row === null ? null : $this->decodeRevision( $row );
	}

	/** @param array<string,mixed> $row */
	private function decodeRevision( array $row ): DefinitionRevision {
		$canonical = [];
		foreach ( [ 'id', 'slug', 'type', 'schema_version', 'owner_surface_id', 'status', 'payload_json', 'revision', 'checksum' ] as $key ) {
			$value              = $row[ $key ] ?? null;
			$canonical[ $key ] = is_scalar( $value ) ? $value : null;
		}
		$canonical['_dependencies_json'] = (string) ( $row['dependencies_json'] ?? '' );
		return new DefinitionRevision(
			$this->decodeGatewayRow( $canonical ),
			isset( $row['author_id'] ) ? (int) $row['author_id'] : null,
			is_string( $row['actor_type'] ?? null ) ? $row['actor_type'] : null,
			(string) $row['saved_at'],
		);
	}

	public function timestamps( string $id, int $revision ): ?array {
		return $this->gateway instanceof DefinitionTimestampReaderInterface ? $this->gateway->timestamps( $id, $revision ) : null;
	}

	public function get( string $id ): ?Definition {
		$row = $this->gateway->find( $id );
		return $row === null ? null : $this->decodeGatewayRow( $row );
	}

	public function byType( string $type ): array {
		return array_map( $this->decodeGatewayRow( ... ), $this->gateway->findByType( $type ) );
	}

	public function dependentsOf( string $id ): array {
		return array_map( $this->decodeGatewayRow( ... ), $this->gateway->findDependents( $id ) );
	}

	/** @param array<string, scalar|null> $row */
	private function decodeGatewayRow( array $row ): Definition {
		$dependenciesJson = $row['_dependencies_json'] ?? '[]';
		unset( $row['_dependencies_json'] );

		if ( ! is_string( $dependenciesJson ) ) {
			throw new RuntimeException( 'Persisted definition dependency projection is invalid.' );
		}

		try {
			$dependencies = json_decode( $dependenciesJson, true, flags: JSON_THROW_ON_ERROR );
		} catch ( JsonException $exception ) {
			throw new RuntimeException( 'Persisted definition dependency projection is invalid.', 0, $exception );
		}

		if ( ! is_array( $dependencies ) || array_filter( $dependencies, static fn ( $item ): bool => ! is_string( $item ) ) !== [] ) {
			throw new RuntimeException( 'Persisted definition dependencies must be a list of UUID strings.' );
		}

		return $this->codec->decode( $row, array_values( $dependencies ) );
	}
}
