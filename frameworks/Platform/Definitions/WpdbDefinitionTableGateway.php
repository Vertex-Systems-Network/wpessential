<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use JsonException;
use RuntimeException;
use Throwable;
use WPEssential\Contracts\DefinitionDeletableTableGatewayInterface;
use WPEssential\Contracts\DefinitionTimestampReaderInterface;
use WPEssential\Contracts\DefinitionRevisionTableGatewayInterface;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Database\DatabaseAdapterInterface;

final class WpdbDefinitionTableGateway implements DefinitionDeletableTableGatewayInterface, DefinitionTimestampReaderInterface, DefinitionRevisionTableGatewayInterface {

	private readonly DefinitionTableNames $tables;

	/** @var array<int,array<string,true>> */
	private array $editorTypes = [];

	/** Trusted module registration only. Never populated from an editor request. */
	public function registerEditorType( int $owner, string $type ): void {
		if ( $owner < 1 || $type === '' ) {
			throw new RuntimeException( 'Invalid revision owner or type.' );
		}
		$this->editorTypes[ $owner ][ $type ] = true;
	}

	public function __construct(
		private readonly DatabaseAdapterInterface $database,
		private readonly DefinitionScope $scope,
		private readonly bool $trackRevisions = false,
	) {
		$this->tables = new DefinitionTableNames( $database );
	}

	public function timestamps( string $id, int $revision ): ?array {
		$row = $this->database->getRow(
			$this->database->prepare(
				"SELECT created_at, updated_at FROM `{$this->tables->definitions}` WHERE network_id = %d AND site_id = %d AND id = %s AND revision = %d",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
				$revision,
			)
		);
		if ( ! is_string( $row['created_at'] ?? null ) || ! is_string( $row['updated_at'] ?? null ) ) {
			return null;
		}

		return [
			'created_at' => $row['created_at'],
			'updated_at' => $row['updated_at'],
		];
	}

	public function find( string $id ): ?array {
		$row = $this->database->getRow(
			$this->database->prepare(
				"SELECT id, slug, type, schema_version, owner_surface_id, status, payload_json, revision, checksum FROM `{$this->tables->definitions}` WHERE network_id = %d AND site_id = %d AND id = %s",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
			)
		);

		return $row === null ? null : $this->withDependencies( $row );
	}

	public function insert( array $row, array $dependencies, ?ExecutionContext $context = null ): void {
		if ( $this->tracks( $row ) ) {
			$this->assertContext( $context );
		}
		$this->database->beginTransaction();
		try {
			$now = gmdate( 'Y-m-d H:i:s' );
			$this->database->insert(
				$this->tables->definitions,
				[
					'network_id'       => $this->scope->networkId,
					'site_id'          => $this->scope->databaseSiteId(),
					'id'               => (string) ( $row['id'] ?? '' ),
					'slug'             => (string) ( $row['slug'] ?? '' ),
					'type'             => (string) ( $row['type'] ?? '' ),
					'schema_version'   => (int) ( $row['schema_version'] ?? 0 ),
					'owner_surface_id' => (int) ( $row['owner_surface_id'] ?? 0 ),
					'status'           => (string) ( $row['status'] ?? '' ),
					'payload_json'     => (string) ( $row['payload_json'] ?? '' ),
					'revision'         => (int) ( $row['revision'] ?? 0 ),
					'checksum'         => (string) ( $row['checksum'] ?? '' ),
					'created_at'       => $now,
					'updated_at'       => $now,
				],
				[ '%d', '%d', '%s', '%s', '%s', '%d', '%d', '%s', '%s', '%d', '%s', '%s', '%s' ]
			);

			$this->replaceDependencies( (string) ( $row['id'] ?? '' ), $dependencies );
			if ( $this->tracks( $row ) ) {
				$this->appendRevision( $row, $dependencies, $now, $context );
			}
			$this->database->commit();
		} catch ( Throwable $exception ) {
			$this->safeRollback();
			throw new RuntimeException( 'Definition insert transaction failed.', 0, $exception );
		}
	}

	public function updateIfCurrentRevision( string $id, int $expectedRevision, array $row, array $dependencies, ?ExecutionContext $context = null ): bool {
		if ( $this->tracks( $row ) ) {
			$this->assertContext( $context );
		}
		$this->database->beginTransaction();
		try {
			if ( $this->tracks( $row ) ) {
				$previous = $this->lockedCurrent( $id, $expectedRevision );
				if ( $previous === null ) {
					$this->database->rollBack();
					return false;
				}
				// Retain the real pre-tracking snapshot, but never guess its actor.
				if ( $this->revisionRow( $id, $expectedRevision ) === null ) {
					$this->appendRevision( $previous, null, (string) $previous['updated_at'], null );
				}
			}
			$affected = $this->database->query(
				$this->database->prepare(
					"UPDATE `{$this->tables->definitions}` SET slug = %s, type = %s, schema_version = %d, owner_surface_id = %d, status = %s, payload_json = %s, revision = %d, checksum = %s, updated_at = UTC_TIMESTAMP(6) WHERE network_id = %d AND site_id = %d AND id = %s AND revision = %d",
					(string) ( $row['slug'] ?? '' ),
					(string) ( $row['type'] ?? '' ),
					(int) ( $row['schema_version'] ?? 0 ),
					(int) ( $row['owner_surface_id'] ?? 0 ),
					(string) ( $row['status'] ?? '' ),
					(string) ( $row['payload_json'] ?? '' ),
					(int) ( $row['revision'] ?? 0 ),
					(string) ( $row['checksum'] ?? '' ),
					$this->scope->networkId,
					$this->scope->databaseSiteId(),
					$id,
					$expectedRevision,
				)
			);

			if ( $affected !== 1 ) {
				$this->database->rollBack();
				return false;
			}

			$this->replaceDependencies( $id, $dependencies );
			if ( $this->tracks( $row ) ) {
				$dates = $this->timestamps( $id, (int) $row['revision'] );
				if ( $dates === null ) {
					throw new RuntimeException( 'Definition revision timestamp is unavailable.' );
				}
				$this->appendRevision( $row, $dependencies, $dates['updated_at'], $context );
			}
			$this->database->commit();
			return true;
		} catch ( Throwable $exception ) {
			$this->safeRollback();
			throw new RuntimeException( 'Definition update transaction failed.', 0, $exception );
		}
	}

	public function deleteIfCurrentRevision( string $id, int $expectedRevision ): bool {
		$this->database->beginTransaction();
		try {
			$affected = $this->database->query(
				$this->database->prepare(
					"DELETE FROM `{$this->tables->definitions}` WHERE network_id = %d AND site_id = %d AND id = %s AND revision = %d",
					$this->scope->networkId,
					$this->scope->databaseSiteId(),
					$id,
					$expectedRevision,
				)
			);
			if ( $affected !== 1 ) {
				$this->database->rollBack();
				return false;
			}
			$this->replaceDependencies( $id, [] );
			if ( $this->trackRevisions ) {
				$this->database->query(
					$this->database->prepare(
						"DELETE FROM `{$this->tables->revisions}` WHERE network_id = %d AND site_id = %d AND id = %s",
						$this->scope->networkId,
						$this->scope->databaseSiteId(),
						$id,
					)
				);
			}
			$this->database->commit();
			return true;
		} catch ( Throwable $exception ) {
			$this->safeRollback();
			throw new RuntimeException( 'Definition delete transaction failed.', 0, $exception );
		}
	}

	public function findByType( string $type ): array {
		$rows = $this->database->getResults(
			$this->database->prepare(
				"SELECT id, slug, type, schema_version, owner_surface_id, status, payload_json, revision, checksum FROM `{$this->tables->definitions}` WHERE network_id = %d AND site_id = %d AND type = %s ORDER BY slug ASC, id ASC",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$type,
			)
		);

		return array_map( $this->withDependencies( ... ), $rows );
	}

	public function findDependents( string $id ): array {
		$rows = $this->database->getResults(
			$this->database->prepare(
				"SELECT d.id, d.slug, d.type, d.schema_version, d.owner_surface_id, d.status, d.payload_json, d.revision, d.checksum FROM `{$this->tables->definitions}` d INNER JOIN `{$this->tables->dependencies}` x ON x.network_id = d.network_id AND x.site_id = d.site_id AND x.definition_id = d.id WHERE d.network_id = %d AND d.site_id = %d AND x.dependency_id = %s ORDER BY d.type ASC, d.slug ASC, d.id ASC",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
			)
		);

		return array_map( $this->withDependencies( ... ), $rows );
	}

	/** @param array<string, mixed> $row @return array<string, scalar|null> */
	private function withDependencies( array $row ): array {
		$id             = (string) ( $row['id'] ?? '' );
		$dependencyRows = $this->database->getResults(
			$this->database->prepare(
				"SELECT dependency_id FROM `{$this->tables->dependencies}` WHERE network_id = %d AND site_id = %d AND definition_id = %s ORDER BY dependency_id ASC",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
			)
		);
		$dependencies   = array_map( static fn ( array $dependency ): string => (string) ( $dependency['dependency_id'] ?? '' ), $dependencyRows );

		try {
			$row['_dependencies_json'] = json_encode( $dependencies, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES );
		} catch ( JsonException $exception ) {
			throw new RuntimeException( 'Unable to encode persisted definition dependency projection.', 0, $exception );
		}

		/** @var array<string, scalar|null> $row */
		return $row;
	}

	/** @param list<string> $dependencies */
	private function replaceDependencies( string $definitionId, array $dependencies ): void {
		$this->database->query(
			$this->database->prepare(
				"DELETE FROM `{$this->tables->dependencies}` WHERE network_id = %d AND site_id = %d AND definition_id = %s",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$definitionId,
			)
		);

		foreach ( $dependencies as $dependencyId ) {
			$this->database->insert(
				$this->tables->dependencies,
				[
					'network_id'    => $this->scope->networkId,
					'site_id'       => $this->scope->databaseSiteId(),
					'definition_id' => $definitionId,
					'dependency_id' => $dependencyId,
					'created_at'    => gmdate( 'Y-m-d H:i:s' ),
				],
				[ '%d', '%d', '%s', '%s', '%s' ]
			);
		}
	}

	/** @param array<string,mixed> $row */
	private function tracks( array $row ): bool {
		$owner = (int) ( $row['owner_surface_id'] ?? 0 );
		$type  = $row['type'] ?? '';
		return $this->trackRevisions && is_string( $type ) && (
			( $owner === 1 && $type === 'post_type' )
			|| ( $owner === 2 && $type === 'taxonomy' )
			|| isset( $this->editorTypes[ $owner ][ $type ] )
		);
	}

	private function assertContext( ?ExecutionContext $context ): void {
		if ( $context !== null && ( $context->siteId !== $this->scope->siteId || ( $context->networkId !== null && $context->networkId !== $this->scope->networkId ) ) ) {
			throw new RuntimeException( 'Definition revision actor scope mismatch.' );
		}
	}

	/** @return array<string,scalar|null>|null */
	private function lockedCurrent( string $id, int $revision ): ?array {
		$row = $this->database->getRow(
			$this->database->prepare(
				"SELECT id, slug, type, schema_version, owner_surface_id, status, payload_json, revision, checksum, updated_at FROM `{$this->tables->definitions}` WHERE network_id = %d AND site_id = %d AND id = %s AND revision = %d FOR UPDATE",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
				$revision,
			)
		);
		return $row === null ? null : $this->withDependencies( $row );
	}

	/** @param array<string,mixed> $row @param list<string>|null $dependencies */
	private function appendRevision( array $row, ?array $dependencies, string $savedAt, ?ExecutionContext $context ): void {
		$dependenciesJson = $dependencies === null ? (string) ( $row['_dependencies_json'] ?? '[]' ) : json_encode( $dependencies, JSON_THROW_ON_ERROR );
		$inserted         = $this->database->insert(
			$this->tables->revisions,
			[
				'network_id'        => $this->scope->networkId,
				'site_id'           => $this->scope->databaseSiteId(),
				'id'                => (string) $row['id'],
				'revision'          => (int) $row['revision'],
				'slug'              => (string) $row['slug'],
				'type'              => (string) $row['type'],
				'schema_version'    => (int) $row['schema_version'],
				'owner_surface_id'  => (int) $row['owner_surface_id'],
				'status'            => (string) $row['status'],
				'payload_json'      => (string) $row['payload_json'],
				'checksum'          => (string) $row['checksum'],
				'dependencies_json' => $dependenciesJson,
				'author_id'         => $context?->principal->userId,
				'actor_type'        => $context?->principal->actorType,
				'saved_at'          => $savedAt,
			],
			[ '%d', '%d', '%s', '%d', '%s', '%s', '%d', '%d', '%s', '%s', '%s', '%s', '%d', '%s', '%s' ]
		);
		if ( ! $inserted ) {
			throw new RuntimeException( 'Definition revision snapshot could not be persisted.' );
		}
	}

	public function revisionRows( string $id, int $before, int $limit ): array {
		if ( ! $this->trackRevisions || $limit < 1 || $limit > 51 || $before < 1 ) {
			return [];
		}
		return $this->database->getResults(
			$this->database->prepare(
				"SELECT * FROM `{$this->tables->revisions}` WHERE network_id = %d AND site_id = %d AND id = %s AND revision < %d ORDER BY revision DESC LIMIT %d",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
				$before,
				$limit,
			)
		);
	}

	public function revisionRow( string $id, int $revision ): ?array {
		if ( ! $this->trackRevisions || $revision < 1 ) {
			return null;
		}
		return $this->database->getRow(
			$this->database->prepare(
				"SELECT * FROM `{$this->tables->revisions}` WHERE network_id = %d AND site_id = %d AND id = %s AND revision = %d",
				$this->scope->networkId,
				$this->scope->databaseSiteId(),
				$id,
				$revision,
			)
		);
	}

	private function safeRollback(): void {
		try {
			$this->database->rollBack();
		} catch ( Throwable ) {
			// Rollback failure must not mask the original exception.
		}
	}
}
