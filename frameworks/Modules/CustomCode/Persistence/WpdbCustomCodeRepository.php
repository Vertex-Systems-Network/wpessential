<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Repository exceptions are internal diagnostics and are not rendered directly.

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use JsonException;
use RuntimeException;
use WPEssential\Platform\Database\DatabaseAdapterInterface;

final class WpdbCustomCodeRepository implements CustomCodeRepositoryInterface {

	private const STATUSES = [
		'draft',
		'active',
		'inactive',
		'trash',
	];

	private const LANGUAGES = [
		'php',
		'css',
		'javascript',
		'less',
		'scss',
		'xml',
		'html',
		'python',
		'csharp',
		'cpp',
		'dotnet',
		'go',
		'legacy_unknown',
	];

	private const HOOK_LOCATIONS = [
		'shortcode',
		'header_before',
		'header_after',
		'footer_before',
		'footer_after',
		'body_before',
		'body_after',
		'content_before',
		'content_after',
	];

	private readonly CustomCodeTableNames $tables;

	public function __construct(
		private readonly DatabaseAdapterInterface $database,
		private readonly int $networkId,
		private readonly int $siteId,
	) {
		if ( $networkId < 1 || $siteId < 1 ) {
			throw new RuntimeException( 'Custom Code repository scope is invalid.' );
		}
		$this->tables = new CustomCodeTableNames( $database );
	}

	/**
	 * @param array<string, mixed> $filters
	 * @return list<array<string, mixed>>
	 */
	public function query( array $filters = [], int $limit = 50, int $offset = 0 ): array {
		$limit  = max( 1, min( 100, $limit ) );
		$offset = max( 0, $offset );
		$where  = $this->where( $filters );

		$sql = "SELECT * FROM `{$this->tables->snippets}` "
			. "WHERE {$where['sql']} "
			. "ORDER BY {$this->orderBy( $filters )} "
			. "LIMIT {$limit} OFFSET {$offset}";
		$prepared = $this->database->prepare( $sql, ...$where['args'] );
		$rows     = $this->database->getResults( $prepared );

		return array_map(
			fn ( array $row ): array => $this->hydrate( $row ),
			$rows,
		);
	}

	/**
	 * @param list<string> $snippetIds
	 * @return array<string,list<string>>
	 */
	public function tagsForSnippets( array $snippetIds ): array {
		$ids = [];
		foreach ( $snippetIds as $snippetId ) {
			if ( is_string( $snippetId ) && preg_match( '/^[a-z0-9]{1,32}$/D', $snippetId ) === 1 ) {
				$ids[ $snippetId ] = true;
			}
		}
		$ids = array_keys( $ids );
		$labelsBySnippet = array_fill_keys( $ids, [] );
		if ( $ids === [] ) {
			return $labelsBySnippet;
		}

		$placeholders = implode( ', ', array_fill( 0, count( $ids ), '%s' ) );
		$sql = "SELECT relation.snippet_id, tag.label FROM `{$this->tables->tagRelations}` AS relation "
			. "INNER JOIN `{$this->tables->tags}` AS tag "
			. 'ON tag.network_id = relation.network_id AND tag.site_id = relation.site_id AND tag.id = relation.tag_id '
			. "WHERE relation.network_id = %d AND relation.site_id = %d AND relation.snippet_id IN ({$placeholders}) "
			. 'ORDER BY tag.normalized_label ASC';
		$rows = $this->database->getResults(
			$this->database->prepare( $sql, $this->networkId, $this->siteId, ...$ids ),
		);
		foreach ( $rows as $row ) {
			$snippetId = $row['snippet_id'] ?? null;
			$label = $row['label'] ?? null;
			if ( is_string( $snippetId ) && isset( $labelsBySnippet[ $snippetId ] ) && is_string( $label ) ) {
				$labelsBySnippet[ $snippetId ][] = $label;
			}
		}

		return $labelsBySnippet;
	}

	/** @return array<string, mixed>|null */
	public function find( string $id ): ?array {
		$id = $this->cleanId( $id );
		if ( $id === '' ) {
			return null;
		}

		$sql = "SELECT * FROM `{$this->tables->snippets}` "
			. 'WHERE network_id = %d AND site_id = %d AND id = %s LIMIT 1';
		$row = $this->database->getRow(
			$this->database->prepare( $sql, $this->networkId, $this->siteId, $id ),
		);

		return $row === null ? null : $this->hydrate( $row );
	}

	public function hasName( string $name ): bool {
		$sql = "SELECT COUNT(*) FROM `{$this->tables->snippets}` WHERE network_id = %d AND site_id = %d AND name = %s";
		$count = $this->database->getVar( $this->database->prepare( $sql, $this->networkId, $this->siteId, $name ) );
		if ( ! is_numeric( $count ) ) {
			throw new RuntimeException( 'Could not check snippet names.' );
		}
		return (int) $count > 0;
	}

	/** Imported IDs remain reserved by the legacy cutover checkpoint. */
	public function deleteTrashed( string $id, int $revision ): void {
		if ( $revision < 1 || $id === '' || $this->cleanId( $id ) !== $id ) {
			throw new RuntimeException( 'Invalid deletion request.' );
		}
		$this->database->beginTransaction();
		try {
			$deleted = $this->database->query(
				$this->database->prepare(
					"DELETE FROM `{$this->tables->snippets}` WHERE network_id = %d AND site_id = %d AND id = %s AND revision_no = %d AND status = 'trash' AND is_locked = 0 AND legacy_record_json IS NULL",
					$this->networkId,
					$this->siteId,
					$id,
					$revision,
				)
			);
			if ( $deleted !== 1 ) {
				throw new RuntimeException( 'Only unlocked native snippets in Trash can be deleted at their current revision.' );
			}
			foreach ( [ $this->tables->revisions, $this->tables->tagRelations ] as $table ) {
				$sql = "DELETE FROM `{$table}` WHERE network_id = %d AND site_id = %d AND snippet_id = %s";
				if ( $this->database->query( $this->database->prepare( $sql, $this->networkId, $this->siteId, $id ) ) === false ) {
					throw new RuntimeException( 'Snippet history could not be deleted.' );
				}
			}
			$this->database->commit();
		} catch ( \Throwable $error ) {
			$this->database->rollBack();
			throw $error;
		}
	}

	/**
	 * Writes a snippet and its immutable revision in one transaction.
	 *
	 * @param array<string, mixed> $record
	 */
	public function save( array $record ): string {
		$id = $this->cleanId( $record['id'] ?? '' );
		if ( $id === '' ) {
			$id = bin2hex( random_bytes( 16 ) );
		}

		$expectedRevision = $record['expected_revision'] ?? null;
		if ( $expectedRevision !== null && ( ! is_int( $expectedRevision ) || $expectedRevision < 1 ) ) {
			throw new RuntimeException( 'Custom Code expected revision is invalid.' );
		}
		$existing    = $this->find( $id );
		if ( $expectedRevision !== null && ( $existing === null || (int) $existing['revision_no'] !== $expectedRevision ) ) {
			throw new RuntimeException( 'Custom Code revision conflict.' );
		}
		$language    = strtolower( trim( (string) ( $record['language'] ?? 'css' ) ) );
		$status      = (string) ( $record['status'] ?? 'draft' );
		$location    = (string) ( $record['hook_location'] ?? 'header_before' );
		$name        = is_scalar( $record['name'] ?? null ) ? trim( (string) $record['name'] ) : '';
		$name        = wp_strip_all_tags( $name );
		$description = is_scalar( $record['description'] ?? null )
			? wp_strip_all_tags( (string) $record['description'] )
			: '';
		$sourceCode = is_string( $record['source_code'] ?? null ) ? $record['source_code'] : '';
		$priority   = is_numeric( $record['priority'] ?? null ) ? (int) $record['priority'] : 10;
		$locked     = ! empty( $record['is_locked'] );
		$shortcode  = $existing['shortcode_key'] ?? (string) ( $record['shortcode_key'] ?? 'wpecc_' . $id );
		$revisionNo = max( 1, (int) ( $record['revision_no'] ?? ( (int) ( $existing['revision_no'] ?? 0 ) + 1 ) ) );
		if ( $existing !== null ) {
			$revisionNo = max( $revisionNo, (int) $existing['revision_no'] + 1 );
		}

		$this->assertValidRecord( $name, $language, $status, $location, $priority, $sourceCode, $shortcode );

		$displayRules  = $record['display_rules'] ?? [];
		$breakpointIds = $record['breakpoint_ids'] ?? [];
		if ( ! is_array( $displayRules ) || ! is_array( $breakpointIds ) ) {
			throw new RuntimeException( 'Custom Code targeting data is invalid.' );
		}
		$this->assertValidBreakpointIds( $breakpointIds );

		$now         = gmdate( 'Y-m-d H:i:s' );
		$createdAt   = $existing['created_at'] ?? $now;
		$activatedAt = $existing['activated_at'] ?? null;
		if ( $status === 'active' && ( $existing === null || $existing['status'] !== 'active' ) ) {
			$activatedAt = $now;
		}
		$authorId     = isset( $record['author_id'] ) ? max( 0, (int) $record['author_id'] ) : null;
		$legacyRecord = $record['legacy_record'] ?? null;
		if ( $legacyRecord !== null && ! is_array( $legacyRecord ) ) {
			throw new RuntimeException( 'Custom Code legacy record is invalid.' );
		}

		$breakpointIds    = array_values( array_unique( $breakpointIds ) );
		$displayRulesJson = $this->encode( $displayRules );
		$breakpointJson   = $this->encode( $breakpointIds );
		$legacyJson       = $legacyRecord === null ? null : $this->encode( $legacyRecord );
		$snapshot         = [
			'schema_version' => 1,
			'id'             => $id,
			'name'           => $name,
			'description'    => $description,
			'language'       => $language,
			'source_code'    => $sourceCode,
			'priority'       => $priority,
			'status'         => $status,
			'is_locked'      => $locked,
			'hook_location'  => $location,
			'display_rules'  => $displayRules,
			'breakpoint_ids' => $breakpointIds,
			'shortcode_key'  => $shortcode,
			'author_id'      => $authorId,
			'activated_at'   => $activatedAt,
			'legacy_record'  => $legacyRecord,
		];
		$snapshotJson = $this->encode( $snapshot );
		$checksum     = hash( 'sha256', $snapshotJson );
		$reason       = in_array( $record['revision_reason'] ?? '', [ 'create', 'edit', 'import', 'restore' ], true )
			? (string) $record['revision_reason']
			: ( $existing === null ? 'create' : 'edit' );

		$this->persistWithRevision(
			$id,
			$name,
			$description,
			$language,
			$sourceCode,
			$priority,
			$status,
			$locked,
			$location,
			$displayRulesJson,
			$breakpointJson,
			$shortcode,
			$authorId,
			$revisionNo,
			$createdAt,
			$now,
			$activatedAt,
			$legacyJson,
			$snapshotJson,
			$checksum,
			$reason,
			$expectedRevision,
		);

		return $id;
	}

	/** @param array<string, mixed> $filters */
	public function count( array $filters = [] ): int {
		$where = $this->where( $filters );
		$sql   = "SELECT COUNT(*) FROM `{$this->tables->snippets}` WHERE {$where['sql']}";
		$count = $this->database->getVar( $this->database->prepare( $sql, ...$where['args'] ) );

		return max( 0, (int) $count );
	}

	/**
	 * @param array<string, mixed> $filters
	 * @return array{sql:string,args:list<mixed>}
	 */
	private function where( array $filters ): array {
		$clauses = [ 'network_id = %d', 'site_id = %d' ];
		$args    = [ $this->networkId, $this->siteId ];

		if ( isset( $filters['status'] ) ) {
			$statuses = is_array( $filters['status'] ) ? $filters['status'] : [ $filters['status'] ];
			$statuses = array_values(
				array_filter(
					$statuses,
					static fn ( mixed $value ): bool => is_string( $value ) && in_array( $value, self::STATUSES, true ),
				),
			);
			if ( $statuses === [] ) {
				$clauses[] = '1 = 0';
			} else {
				$placeholders = implode( ', ', array_fill( 0, count( $statuses ), '%s' ) );
				$clauses[]    = 'status IN (' . $placeholders . ')';
				array_push( $args, ...$statuses );
			}
		} else {
			$clauses[] = "status <> 'trash'";
		}

		$filterValues = [
			'language'      => self::LANGUAGES,
			'hook_location' => self::HOOK_LOCATIONS,
		];
		foreach ( $filterValues as $key => $allowed ) {
			if ( isset( $filters[ $key ] ) && is_string( $filters[ $key ] ) ) {
				if ( ! in_array( $filters[ $key ], $allowed, true ) ) {
					$clauses[] = '1 = 0';
				} else {
					$column = $key === 'hook_location' ? 'hook_location' : 'language';
					$clauses[] = $column . ' = %s';
					$args[]    = $filters[ $key ];
				}
			}
		}

		if ( isset( $filters['is_locked'] ) && is_bool( $filters['is_locked'] ) ) {
			$clauses[] = 'is_locked = %d';
			$args[]    = $filters['is_locked'] ? 1 : 0;
		}
		if ( isset( $filters['priority_min'] ) && is_numeric( $filters['priority_min'] ) ) {
			$clauses[] = 'priority >= %d';
			$args[]    = max( 0, min( 1000, (int) $filters['priority_min'] ) );
		}
		if ( isset( $filters['priority_max'] ) && is_numeric( $filters['priority_max'] ) ) {
			$clauses[] = 'priority <= %d';
			$args[]    = max( 0, min( 1000, (int) $filters['priority_max'] ) );
		}

		$dateFilters = [
			'activated_from' => '>=',
			'activated_to'   => '<=',
		];
		foreach ( $dateFilters as $key => $operator ) {
			$value = $filters[ $key ] ?? null;
			if ( is_string( $value ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $value ) === 1 ) {
				$time = $operator === '>=' ? ' 00:00:00' : ' 23:59:59';
				$column = ! empty( $filters['display_date'] ) ? 'COALESCE(activated_at, updated_at, created_at)' : 'activated_at';
				$clauses[] = $column . ' ' . $operator . ' %s';
				$args[]    = $value . $time;
			}
		}

		$search = $filters['search'] ?? null;
		if ( is_string( $search ) && trim( $search ) !== '' ) {
			$like = '%' . addcslashes( trim( $search ), '\\%_' ) . '%';
			$clauses[] = '(name LIKE %s OR description LIKE %s OR shortcode_key LIKE %s)';
			array_push( $args, $like, $like, $like );
		}

		return [
			'sql'  => implode( ' AND ', $clauses ),
			'args' => $args,
		];
	}

	/** @param array<string, mixed> $filters */
	private function orderBy( array $filters ): string {
		$columns = [
			'priority'     => 'priority',
			'updated_at'   => 'updated_at',
			'name'         => 'name',
			'activated_at' => 'activated_at',
			'display_date' => 'COALESCE(activated_at, updated_at, created_at)',
		];
		$requestedColumn = $filters['order_by'] ?? null;
		$column          = is_string( $requestedColumn ) && isset( $columns[ $requestedColumn ] )
			? $columns[ $requestedColumn ]
			: 'priority';
		$direction = strtoupper( (string) ( $filters['order'] ?? 'ASC' ) ) === 'DESC' ? 'DESC' : 'ASC';

		return $column . ' ' . $direction . ', id ASC';
	}

	/**
	 * @param array<string, mixed> $row
	 * @return array<string, mixed>
	 */
	private function hydrate( array $row ): array {
		$jsonColumns = [
			'display_rules_json'  => 'display_rules',
			'breakpoint_ids_json' => 'breakpoint_ids',
			'legacy_record_json'  => 'legacy_record',
		];
		foreach ( $jsonColumns as $source => $target ) {
			$value = $row[ $source ] ?? null;
			try {
				$row[ $target ] = $value === null || $value === ''
					? ( $source === 'legacy_record_json' ? null : [] )
					: json_decode( (string) $value, true, 512, JSON_THROW_ON_ERROR );
			} catch ( JsonException $exception ) {
				throw new RuntimeException( 'Stored Custom Code data is invalid.', 0, $exception );
			}
		}

		return $row;
	}

	/**
	 * @param list<mixed> $breakpointIds
	 */
	private function assertValidBreakpointIds( array $breakpointIds ): void {
		foreach ( $breakpointIds as $breakpointId ) {
			if ( ! is_string( $breakpointId ) || $breakpointId === '' || strlen( $breakpointId ) > 64 ) {
				throw new RuntimeException( 'Custom Code breakpoint data is invalid.' );
			}
		}
	}

	private function assertValidRecord(
		string $name,
		string $language,
		string $status,
		string $location,
		int $priority,
		string $sourceCode,
		string $shortcode,
	): void {
		if (
			$name === ''
			|| strlen( $name ) > 120
			|| ! in_array( $language, self::LANGUAGES, true )
			|| ! in_array( $status, self::STATUSES, true )
			|| ! in_array( $location, self::HOOK_LOCATIONS, true )
			|| $priority < 0
			|| $priority > 1000
			|| strlen( $sourceCode ) > 262144
			|| preg_match( '/^wpecc_[a-z0-9]{1,32}$/', $shortcode ) !== 1
		) {
			throw new RuntimeException( 'Custom Code record failed validation.' );
		}
	}

	/**
	 * @param array<mixed> $value
	 */
	private function encode( array $value ): string {
		try {
			$json = wp_json_encode( $value, JSON_THROW_ON_ERROR );
		} catch ( JsonException $exception ) {
			throw new RuntimeException( 'Custom Code data could not be encoded.', 0, $exception );
		}
		if ( ! is_string( $json ) ) {
			throw new RuntimeException( 'Custom Code data could not be encoded.' );
		}

		return $json;
	}

	private function persistWithRevision(
		string $id,
		string $name,
		string $description,
		string $language,
		string $sourceCode,
		int $priority,
		string $status,
		bool $locked,
		string $location,
		string $displayRulesJson,
		string $breakpointJson,
		string $shortcode,
		?int $authorId,
		int $revisionNo,
		string $createdAt,
		string $now,
		?string $activatedAt,
		?string $legacyJson,
		string $snapshotJson,
		string $checksum,
		string $reason,
		?int $expectedRevision,
	): void {
		$this->database->beginTransaction();
		try {
			if ( $expectedRevision !== null ) {
				$current = $this->database->getRow(
					$this->database->prepare(
						"SELECT revision_no FROM `{$this->tables->snippets}` WHERE network_id = %d AND site_id = %d AND id = %s FOR UPDATE",
						$this->networkId,
						$this->siteId,
						$id,
					),
				);
				if ( $current === null || (int) $current['revision_no'] !== $expectedRevision ) {
					throw new RuntimeException( 'Custom Code revision conflict.' );
				}
			}
			$this->saveSnippetRow(
				$id,
				$name,
				$description,
				$language,
				$sourceCode,
				$priority,
				$status,
				$locked,
				$location,
				$displayRulesJson,
				$breakpointJson,
				$shortcode,
				$authorId,
				$revisionNo,
				$createdAt,
				$now,
				$activatedAt,
				$legacyJson,
			);
			$actor = function_exists( 'get_current_user_id' ) ? get_current_user_id() : 0;
			$this->saveRevisionRow( $id, $revisionNo, $snapshotJson, $checksum, $actor > 0 ? $actor : $authorId, $reason, $now );
			$this->database->commit();
		} catch ( \Throwable $exception ) {
			try {
				$this->database->rollBack();
			} catch ( \Throwable $rollbackException ) {
				throw new RuntimeException(
					'Custom Code transaction could not be rolled back.',
					0,
					$rollbackException,
				);
			}
			throw $exception;
		}
	}

	private function saveSnippetRow(
		string $id,
		string $name,
		string $description,
		string $language,
		string $sourceCode,
		int $priority,
		string $status,
		bool $locked,
		string $location,
		string $displayRulesJson,
		string $breakpointJson,
		string $shortcode,
		?int $authorId,
		int $revisionNo,
		string $createdAt,
		string $now,
		?string $activatedAt,
		?string $legacyJson,
	): void {
		$sql = "INSERT INTO `{$this->tables->snippets}`
			(network_id, site_id, id, name, description, language, source_code, priority, status, is_locked,
			 hook_location, display_rules_json, breakpoint_ids_json, shortcode_key, author_id, revision_no,
			 created_at, updated_at, activated_at, legacy_record_json)
			VALUES (%d, %d, %s, %s, %s, %s, %s, %d, %s, %d, %s, %s, %s, %s, NULLIF(%d, 0), %d, %s, %s,
			 NULLIF(%s, ''), NULLIF(%s, ''))
			ON DUPLICATE KEY UPDATE
				name = VALUES(name),
				description = VALUES(description),
				language = VALUES(language),
				source_code = VALUES(source_code),
				priority = VALUES(priority),
				status = VALUES(status),
				is_locked = VALUES(is_locked),
				hook_location = VALUES(hook_location),
				display_rules_json = VALUES(display_rules_json),
				breakpoint_ids_json = VALUES(breakpoint_ids_json),
				author_id = VALUES(author_id),
				revision_no = VALUES(revision_no),
				updated_at = VALUES(updated_at),
				activated_at = VALUES(activated_at),
				legacy_record_json = VALUES(legacy_record_json)";
		$result = $this->database->query(
			$this->database->prepare(
				$sql,
				$this->networkId,
				$this->siteId,
				$id,
				$name,
				$description,
				$language,
				$sourceCode,
				$priority,
				$status,
				$locked ? 1 : 0,
				$location,
				$displayRulesJson,
				$breakpointJson,
				$shortcode,
				$authorId ?? 0,
				$revisionNo,
				$createdAt,
				$now,
				$activatedAt,
				$legacyJson,
			)
		);
		if ( $result === false ) {
			throw new RuntimeException( 'Custom Code record could not be saved.' );
		}
	}

	/** @return list<array<string,mixed>> */
	public function history( string $id, int $before = PHP_INT_MAX ): array {
		$sql = "SELECT revision_no, reason, created_at, author_id FROM `{$this->tables->revisions}` "
			. 'WHERE network_id = %d AND site_id = %d AND snippet_id = %s AND revision_no < %d ORDER BY revision_no DESC LIMIT 30';
		return array_values( $this->database->getResults( $this->database->prepare( $sql, $this->networkId, $this->siteId, $id, $before ) ) );
	}

	/** @return array<string,mixed> */
	public function revision( string $id, int $number ): array {
		$sql = "SELECT snapshot_json, checksum FROM `{$this->tables->revisions}` "
			. 'WHERE network_id = %d AND site_id = %d AND snippet_id = %s AND revision_no = %d LIMIT 1';
		$row = $this->database->getRow( $this->database->prepare( $sql, $this->networkId, $this->siteId, $id, $number ) );
		$json = $row['snapshot_json'] ?? null;
		if ( ! is_string( $json ) || ! hash_equals( (string) ( $row['checksum'] ?? '' ), hash( 'sha256', $json ) ) ) {
			throw new RuntimeException( 'The requested revision is missing or corrupt.' );
		}
		$snapshot = json_decode( $json, true );
		if ( ! is_array( $snapshot ) || ( $snapshot['id'] ?? null ) !== $id || ( $snapshot['schema_version'] ?? null ) !== 1 ) {
			throw new RuntimeException( 'Unsupported snippet revision.' );
		}
		return $snapshot;
	}

	private function saveRevisionRow(
		string $id,
		int $revisionNo,
		string $snapshotJson,
		string $checksum,
		?int $authorId,
		string $reason,
		string $now,
	): void {
		$sql = "INSERT INTO `{$this->tables->revisions}` "
			. '(network_id, site_id, snippet_id, revision_no, snapshot_json, checksum, author_id, reason, created_at) '
			. 'VALUES (%d, %d, %s, %d, %s, %s, NULLIF(%d, 0), %s, %s)';
		$result = $this->database->query(
			$this->database->prepare(
				$sql,
				$this->networkId,
				$this->siteId,
				$id,
				$revisionNo,
				$snapshotJson,
				$checksum,
				$authorId ?? 0,
				$reason,
				$now,
			)
		);
		if ( $result === false ) {
			throw new RuntimeException( 'Custom Code revision could not be saved.' );
		}
	}

	private function cleanId( mixed $value ): string {
		if ( ! is_scalar( $value ) ) {
			return '';
		}

		$id = strtolower( trim( (string) $value ) );
		return preg_match( '/^[a-z0-9]{1,32}$/', $id ) === 1 ? $id : '';
	}
}
