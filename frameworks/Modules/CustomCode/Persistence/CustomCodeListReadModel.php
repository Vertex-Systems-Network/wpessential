<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

use WPEssential\Platform\Admin\Core\BuilderPermissions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/** Read-only, bounded list projection for the Custom Code workspace. */
final readonly class CustomCodeListReadModel {

	private const STATUSES      = [ 'active', 'inactive', 'draft', 'trash' ];
	private const LANGUAGES     = [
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
	private const ORDER_BY      = [ 'name', 'priority', 'updated_at', 'activated_at', 'display_date' ];

	public function __construct( private CustomCodeRepositoryInterface $repository ) {}

	/**
	 * @param array<string,mixed> $request
	 * @return array{
	 *     items:list<array<string,mixed>>,
	 *     page:int,
	 *     per_page:int,
	 *     total:int,
	 *     total_pages:int,
	 *     views:array<string,int>
	 * }
	 */
	public function list( array $request ): array {
		$page    = $this->boundedInteger( $request['page'] ?? 1, 1, 100000 );
		$perPage = $this->boundedInteger( $request['per_page'] ?? 20, 1, 100 );
		$filters = $this->filters( $request );
		$view    = is_string( $request['view'] ?? null ) ? $request['view'] : 'all';
		if ( ! in_array( $view, [ 'all', 'active', 'inactive', 'draft', 'locked', 'trash' ], true ) ) {
			throw new InvalidArgumentException( 'Custom Code list view is invalid.' );
		}

		$viewFilters = $filters;
		if ( in_array( $view, self::STATUSES, true ) ) {
			$viewFilters['status'] = $view;
		} elseif ( $view === 'locked' ) {
			$viewFilters['is_locked'] = true;
		}

		$orderBy = is_string( $request['order_by'] ?? null ) ? $request['order_by'] : 'priority';
		if ( ! in_array( $orderBy, self::ORDER_BY, true ) ) {
			throw new InvalidArgumentException( 'Custom Code sort field is invalid.' );
		}
		$order = strtoupper( is_string( $request['order'] ?? null ) ? $request['order'] : 'ASC' );
		if ( ! in_array( $order, [ 'ASC', 'DESC' ], true ) ) {
			throw new InvalidArgumentException( 'Custom Code sort direction is invalid.' );
		}
		$viewFilters['order_by'] = $orderBy;
		$viewFilters['order']    = $order;
		$total = $this->repository->count( $viewFilters );
		$rows  = $this->repository->query( $viewFilters, $perPage, ( $page - 1 ) * $perPage );
		$tagsBySnippet = $this->repository->tagsForSnippets(
			array_map( static fn ( array $row ): string => (string) ( $row['id'] ?? '' ), $rows ),
		);

		if ( function_exists( 'cache_users' ) && BuilderPermissions::canListUsers() ) {
			$authors = array_filter( array_unique( array_map( 'intval', array_column( $rows, 'author_id' ) ) ) );
			if ( $authors !== [] ) {
				cache_users( array_values( $authors ) );
			}
		}
		$views = [
			'all'      => $this->repository->count( $filters ),
			'active'   => $this->repository->count( $filters + [ 'status' => 'active' ] ),
			'inactive' => $this->repository->count( $filters + [ 'status' => 'inactive' ] ),
			'draft'    => $this->repository->count( $filters + [ 'status' => 'draft' ] ),
			'locked'   => $this->repository->count( $filters + [ 'is_locked' => true ] ),
			'trash'    => $this->repository->count( $filters + [ 'status' => 'trash' ] ),
		];

		return [
			'items'       => array_map(
				fn ( array $row ): array => $this->project( $row, $tagsBySnippet[ (string) ( $row['id'] ?? '' ) ] ?? [] ),
				$rows,
			),
			'page'        => $page,
			'per_page'    => $perPage,
			'total'       => $total,
			'total_pages' => (int) ceil( $total / $perPage ),
			'views'       => $views,
		];
	}

	/** @param array<string,mixed> $request
	 * @return array<string,bool|int|string>
	 */
	private function filters( array $request ): array {
		$filters = [];
		if ( ( $request['display_date'] ?? false ) === true ) {
			$filters['display_date'] = true;
		}
		foreach (
			[
				'search'        => 120,
				'language'      => 32,
				'hook_location' => 32,
			] as $key => $maxLength
		) {
			$value = $request[ $key ] ?? '';
			if ( ! is_string( $value ) ) {
				throw new InvalidArgumentException( 'Custom Code list filter is invalid.' );
			}
			$value = trim( $value );
			if ( strlen( $value ) > $maxLength ) {
				throw new InvalidArgumentException( 'Custom Code list filter is too long.' );
			}
			if ( $value !== '' ) {
				if ( $key === 'language' && ! in_array( $value, self::LANGUAGES, true ) ) {
					throw new InvalidArgumentException( 'Custom Code language filter is invalid.' );
				}
				if ( $key === 'hook_location' && ! in_array( $value, self::HOOK_LOCATIONS, true ) ) {
					throw new InvalidArgumentException( 'Custom Code hook filter is invalid.' );
				}
				$filters[ $key ] = $value;
			}
		}

		foreach ( [ 'priority_min', 'priority_max' ] as $key ) {
			if ( isset( $request[ $key ] ) && $request[ $key ] !== '' ) {
				$filters[ $key ] = $this->boundedInteger( $request[ $key ], 0, 1000 );
			}
		}
		if (
			isset( $filters['priority_min'], $filters['priority_max'] )
			&& $filters['priority_min'] > $filters['priority_max']
		) {
			throw new InvalidArgumentException( 'Custom Code priority range is invalid.' );
		}

		foreach ( [ 'activated_from', 'activated_to' ] as $key ) {
			$value = $request[ $key ] ?? '';
			if ( ! is_string( $value ) ) {
				throw new InvalidArgumentException( 'Custom Code date filter is invalid.' );
			}
			if ( $value !== '' ) {
				$date = \DateTimeImmutable::createFromFormat( '!Y-m-d', $value );
				if ( $date === false || $date->format( 'Y-m-d' ) !== $value ) {
					throw new InvalidArgumentException( 'Custom Code date filter is invalid.' );
				}
				$filters[ $key ] = $value;
			}
		}
		if (
			isset( $filters['activated_from'], $filters['activated_to'] )
			&& $filters['activated_from'] > $filters['activated_to']
		) {
			throw new InvalidArgumentException( 'Custom Code date range is invalid.' );
		}

		return $filters;
	}

	/** @param array<string,mixed> $row
	 * @return array<string,int|string|bool|list<string>|null>
	 */
	private function project( array $row, array $tags = [] ): array {
		$organization = $row['display_rules']['organization'] ?? [];
		if ( is_array( $organization['tags'] ?? null ) ) {
			$tags = array_merge( $tags, $organization['tags'] );
		}
		$flags = [];
		if ( ! empty( $row['author_id'] ) && function_exists( 'get_userdata' ) && BuilderPermissions::canListUsers() ) {
			$author = get_userdata( (int) $row['author_id'] );
			if ( $author ) {
				$flags['author_name'] = (string) $author->display_name;
			}
		}
		if ( isset( $row['display_rules']['review']['state'] ) ) {
			$flags['review_state'] = (string) $row['display_rules']['review']['state'];
		}
		if ( ( $row['status'] ?? '' ) === 'active' && SnippetIncidents::paused( $row ) ) {
			$flags['paused'] = true;
		}
		return $flags + ( ! empty( $organization['pin'] ) ? [ 'pinned' => true ] : [] ) + ( isset( $row['legacy_record'] ) ? [ 'imported' => true ] : [] ) + [
			'id'               => (string) ( $row['id'] ?? '' ),
			'name'             => (string) ( $row['name'] ?? '' ),
			'description'      => (string) ( $row['description'] ?? '' ),
			'language'         => (string) ( $row['language'] ?? '' ),
			'priority'         => (int) ( $row['priority'] ?? 0 ),
			'hook_location'    => (string) ( $row['hook_location'] ?? '' ),
			'shortcode_key'    => (string) ( $row['shortcode_key'] ?? '' ),
			'author_id'        => isset( $row['author_id'] ) ? (int) $row['author_id'] : null,
			'revision_no'      => (int) ( $row['revision_no'] ?? 0 ),
			'status'           => (string) ( $row['status'] ?? '' ),
			'is_locked'        => ! empty( $row['is_locked'] ),
			'created_at'       => (string) ( $row['created_at'] ?? '' ),
			'updated_at'       => (string) ( $row['updated_at'] ?? '' ),
			'activated_at'     => isset( $row['activated_at'] ) ? (string) $row['activated_at'] : null,
			'breakpoint_count' => is_array( $row['breakpoint_ids'] ?? null ) ? count( $row['breakpoint_ids'] ) : 0,
			'target_count'     => is_array( $row['display_rules'] ?? null ) ? count( $row['display_rules'] ) : 0,
			'tags'             => array_values( array_filter( $tags, 'is_string' ) ),
		];
	}

	private function boundedInteger( mixed $value, int $minimum, int $maximum ): int {
		if ( ! is_int( $value ) && ( ! is_string( $value ) || preg_match( '/^\d+$/D', $value ) !== 1 ) ) {
			throw new InvalidArgumentException( 'Custom Code integer filter is invalid.' );
		}
		$integer = (int) $value;
		if ( $integer < $minimum || $integer > $maximum ) {
			throw new InvalidArgumentException( 'Custom Code integer filter is outside the allowed range.' );
		}
		return $integer;
	}
}
