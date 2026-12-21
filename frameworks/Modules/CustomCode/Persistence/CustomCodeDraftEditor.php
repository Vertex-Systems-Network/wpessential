<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

use WPEssential\Platform\Admin\Core\BuilderPermissions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use RuntimeException;

/** Revision-checked authoring of managed snippets; never writes the legacy execution store. */
final readonly class CustomCodeDraftEditor {
	private const LANGUAGES = [ 'php', 'css', 'javascript', 'less', 'scss', 'xml', 'html', 'python', 'csharp', 'cpp', 'dotnet', 'go' ];
	private const HOOKS = [ 'shortcode', 'header_before', 'header_after', 'footer_before', 'footer_after', 'body_before', 'body_after', 'content_before', 'content_after' ];

	public function __construct( private CustomCodeRepositoryInterface $repository ) {}

	/** @return array<string,mixed> */
	public function read( string $id ): array {
		$record = $this->existing( $id );
		$view = $this->view( $record );
		if ( $view['language'] === 'javascript' && BuilderPermissions::canManageSource() ) {
			$view['diagnostic_key'] = get_current_blog_id() . ':' . get_current_user_id() . ':' . $id . ':' . $view['revision_no'];
		}
		$incident = SnippetIncidents::last( $id );
		if ( $incident !== null ) {
			$view['incident'] = $incident;
		}
		return $view;
	}

	/** @param array<string,mixed> $input @return array<string,mixed> */
	public function propose( array $input, int $actor ): array {
		if ( isset( $input['id'] ) || $actor < 1 ) {
			throw new InvalidArgumentException( 'Only new draft proposals are accepted.' );
		}
		$input['save_status'] = 'draft';
		$record = $this->prepare( $input, $actor );
		$record['display_rules']['review'] = [
			'state'     => 'pending',
			'requester' => $actor,
			'actor'     => $actor,
			'time'      => time(),
		];
		$record['display_rules']['inert'] = true;
		return $this->read( $this->repository->save( $record ) );
	}

	/** @return array<string,mixed> */
	public function review( string $id, int $expected, string $decision, int $actor ): array {
		$record = $this->existing( $id );
		if ( $actor < 1 || (int) $record['revision_no'] !== $expected || ! empty( $record['is_locked'] ) || $record['status'] !== 'draft' ) {
			throw new RuntimeException( 'Reload an unlocked draft before reviewing.' );
		}
		$prior = $record['display_rules']['review'] ?? [];
		$pending = ( $prior['state'] ?? '' ) === 'pending';
		$requester = (int) ( $prior['requester'] ?? 0 );
		if ( $decision === 'request' && ! $pending ) {
			$requester = $actor;
			$state = 'pending';
		} elseif ( $pending && $decision === 'withdraw' && $actor === $requester ) {
			$state = 'withdrawn';
		} elseif ( $pending && $actor !== $requester && $actor !== (int) $record['author_id']
			&& in_array( $decision, [ 'approve', 'reject' ], true ) && BuilderPermissions::canManageSource() ) {
			$state = $decision === 'approve' ? 'approved' : 'rejected';
		} else {
			throw new RuntimeException( 'This review requires a different administrator or a fresh draft.' );
		}
		$record['display_rules']['review'] = [
			'state'     => $state,
			'requester' => $requester,
			'actor'     => $actor,
			'time'      => time(),
		];
		$record['display_rules']['inert'] = true;
		$record['expected_revision'] = $expected;
		$this->repository->save( $record );
		return $this->read( $id );
	}

	/** @param array<string,mixed> $input */
	public function checkImport( array $input ): void {
		$name = $input['name'] ?? null;
		if ( ! is_string( $name ) || ! $this->repository instanceof WpdbCustomCodeRepository
			|| $this->repository->hasName( wp_strip_all_tags( trim( $name ) ) ) ) {
			throw new InvalidArgumentException( 'Name conflict. Rename the snippet before importing and preview again.' );
		}
	}

	/** @param array<string,mixed> $input @return array<string,mixed> */
	public function save( array $input, int $authorId ): array {
		$record = $this->prepare( $input, $authorId );
		return $this->read( $this->repository->save( $record ) );
	}

	/** @param array<string,mixed> $input */
	public function validate( array $input, int $authorId ): void {
		$this->prepare( $input, $authorId );
	}

	/** @param array<string,mixed> $input @return array<string,mixed> */
	private function prepare( array $input, int $authorId ): array {
		$id = $input['id'] ?? null;
		$create = $id === null;
		if ( ! $create && ( ! is_string( $id ) || preg_match( '/^[a-z0-9]{1,32}$/D', $id ) !== 1 ) ) {
			throw new InvalidArgumentException( 'Invalid managed snippet identifier.' );
		}
		if ( $create && array_key_exists( 'expected_revision', $input ) ) {
			throw new InvalidArgumentException( 'New managed snippets cannot specify a revision.' );
		}
		if ( ! $create && ( ! is_int( $input['expected_revision'] ?? null ) || $input['expected_revision'] < 1 ) ) {
			throw new InvalidArgumentException( 'A valid expected revision is required.' );
		}
		$name = $input['name'] ?? null;
		$description = $input['description'] ?? null;
		$language = $input['language'] ?? null;
		$source = $input['source_code'] ?? null;
		$priority = $input['priority'] ?? null;
		$hook = $input['hook_location'] ?? null;
		if ( ! is_string( $name ) || trim( $name ) === '' || strlen( $name ) > 120
			|| ! is_string( $description ) || strlen( $description ) > 4096
			|| ! is_string( $language ) || ! in_array( $language, self::LANGUAGES, true )
			|| ! is_string( $source ) || strlen( $source ) > 262144
			|| ! is_int( $priority ) || $priority < 0 || $priority > 1000
			|| ! is_string( $hook ) || ! in_array( $hook, self::HOOKS, true ) ) {
			throw new InvalidArgumentException( 'Invalid managed snippet editor values.' );
		}
		$existing = $create ? null : $this->existing( $id );
		if ( $existing !== null && ( (int) $existing['revision_no'] !== $input['expected_revision']
			|| ! empty( $existing['is_locked'] ) || ! in_array( $existing['status'], [ 'draft', 'inactive', 'active' ], true ) ) ) {
			throw new RuntimeException( 'Managed snippet is locked, unavailable or has changed. Reload before editing.' );
		}
		if ( ( $existing['display_rules']['review']['state'] ?? '' ) === 'pending' ) {
			throw new RuntimeException( 'Withdraw or finish the review before editing.' );
		}
		$record = $existing ?? [
			'status' => 'draft',
			'is_locked' => false,
			'display_rules' => [],
			'breakpoint_ids' => [],
			'author_id' => $authorId,
		];
		if ( ( $record['display_rules']['source'] ?? '' ) === 'legacy' ) {
			$view = $this->view( $record );
			$record['display_rules'] = self::displayRules( $view['display_rules'] );
			$record['breakpoint_ids'] = $view['breakpoint_ids'];
		}
		// Store protection in the same revision as the edits. Unlocking uses the lifecycle route.
		if ( array_key_exists( 'lock_on_save', $input ) ) {
			if ( ! is_bool( $input['lock_on_save'] ) ) {
				throw new InvalidArgumentException( 'Invalid protection setting.' );
			}
			$record['is_locked'] = $input['lock_on_save'];
		}
		$record['name'] = $name;
		$record['description'] = $description;
		$record['language'] = $language;
		$record['source_code'] = $source;
		$record['priority'] = $priority;
		$record['hook_location'] = $hook;
		if ( array_key_exists( 'breakpoint_ids', $input ) ) {
			$record['breakpoint_ids'] = self::breakpointIds( $input['breakpoint_ids'] );
		}
		if ( array_key_exists( 'display_rules', $input ) ) {
			$record['display_rules'] = self::displayRules( $input['display_rules'] );
		}
		if ( $existing !== null ) {
			$record['expected_revision'] = $input['expected_revision'];
		}
		$organization = $input['organization'] ?? $existing['display_rules']['organization'] ?? null;
		if ( $organization !== null ) {
			if ( ! is_array( $organization ) || ! is_string( $organization['note'] ?? null ) || strlen( $organization['note'] ) > 2000
				|| ! is_bool( $organization['pin'] ?? null ) || ! is_array( $organization['tags'] ?? null )
				|| ! array_is_list( $organization['tags'] ) || count( $organization['tags'] ) > 12 ) {
				throw new InvalidArgumentException( 'Check the note and provide up to 12 tags.' );
			}
			$tags = [];
			foreach ( $organization['tags'] as $tag ) {
				if ( ! is_string( $tag ) || strlen( $tag ) > 160 || trim( $tag ) === '' || str_contains( $tag, ',' ) ) {
					throw new InvalidArgumentException( 'Check the snippet tags.' );
				}
				$tags[] = sanitize_text_field( $tag );
			}
			$record['display_rules']['organization'] = [
				'note' => sanitize_text_field( $organization['note'] ),
				'pin'  => $organization['pin'],
				'tags' => array_values( array_unique( $tags ) ),
			];
		}
		if ( $hook === 'shortcode' && ( $language !== 'html' || ! in_array( $record['display_rules']['scope'] ?? 'all', [ 'public', 'all' ], true ) || $record['breakpoint_ids'] !== [] ) ) {
			throw new InvalidArgumentException( 'Shortcode placement requires public HTML without device restrictions.' );
		}
		$status = $input['save_status'] ?? $record['status'];
		if ( ! in_array( $status, [ 'draft', 'inactive', 'active' ], true ) ) {
			throw new InvalidArgumentException( 'Unknown snippet status.' );
		}
		if ( $status === 'active' && ( ( $input['confirm_activation'] ?? false ) !== true || CustomCodeRuntime::convert( $record ) === null ) ) {
			throw new InvalidArgumentException( 'Confirm activation and check the language, source and targeting. Device rules require styles.' );
		}
		if ( isset( $existing['display_rules']['review'] ) ) {
			if ( $status === 'active' ) {
				throw new RuntimeException( 'Activate the approved revision from the list. Changes require a new review.' );
			}
			$record['display_rules']['review'] = [ 'state' => 'changed' ];
		}
		$record['status'] = $status;
		if ( isset( $input['save_status'] ) ) {
			$record['display_rules']['inert'] = $status !== 'active';
		}
		return $record;
	}

	/** @return list<array<string,mixed>> */
	public function history( string $id, int $before = PHP_INT_MAX ): array {
		$this->existing( $id );
		if ( ! $this->repository instanceof WpdbCustomCodeRepository ) {
			return [];
		}
		return $this->repository->history( $id, $before );
	}

	/** @return array<string,mixed> */
	public function revision( string $id, int $number, int $expected, bool $restore ): array {
		$current = $this->existing( $id );
		if ( ! $this->repository instanceof WpdbCustomCodeRepository || $number < 1 || $number >= $expected
			|| (int) $current['revision_no'] !== $expected || ! empty( $current['is_locked'] ) || $current['status'] === 'trash' ) {
			throw new RuntimeException( 'Revision unavailable. Reload the snippet and check its status.' );
		}
		$snapshot = $this->repository->revision( $id, $number );
		$snapshot['revision_no'] = $number;
		if ( ! $restore ) {
			return $this->view( $snapshot );
		}
		$recordReview = $current['display_rules']['review'] ?? null;
		foreach ( [ 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'display_rules', 'breakpoint_ids' ] as $field ) {
			$current[ $field ] = $snapshot[ $field ];
		}
		if ( ( $recordReview['state'] ?? '' ) === 'pending' ) {
			throw new RuntimeException( 'Finish the review before restoring.' );
		}
		if ( $recordReview !== null || isset( $current['display_rules']['review'] ) ) {
			$current['display_rules']['review'] = [ 'state' => 'changed' ];
		}
		$current['status'] = 'draft';
		$current['display_rules']['inert'] = true;
		$current['expected_revision'] = $expected;
		$current['revision_reason'] = 'restore';
		$this->repository->save( $current );
		return $this->read( $id );
	}

	/** @param mixed $value @return list<string> */
	private static function breakpointIds( mixed $value ): array {
		if ( ! is_array( $value ) || ! array_is_list( $value ) || count( $value ) > 20 ) {
			throw new InvalidArgumentException( 'Invalid device targeting values.' );
		}
		$ids = [];
		foreach ( $value as $id ) {
			if ( ! is_string( $id ) || preg_match( '/^[a-z0-9_-]{1,64}$/D', $id ) !== 1 ) {
				throw new InvalidArgumentException( 'Invalid device targeting values.' );
			}
			$ids[ $id ] = $id;
		}
		return array_values( $ids );
	}

	/** @param mixed $value @return array<string,mixed> */
	private static function displayRules( mixed $value ): array {
		$allowedConditions = [ 'all', 'front', 'pages' ];
		$allowedScopes = [ 'all', 'public', 'admin', 'login' ];
		if ( ! is_array( $value ) || ( array_is_list( $value ) && $value !== [] ) ) {
			throw new InvalidArgumentException( 'Invalid display targeting rules.' );
		}
		$condition = array_key_exists( 'condition', $value ) ? $value['condition'] : 'all';
		$scope = array_key_exists( 'scope', $value ) ? $value['scope'] : 'all';
		$pageIds = array_key_exists( 'page_ids', $value ) ? $value['page_ids'] : [];
		if ( ! is_string( $condition ) || ! in_array( $condition, $allowedConditions, true )
			|| ! is_string( $scope ) || ! in_array( $scope, $allowedScopes, true )
			|| ! is_array( $pageIds ) || ! array_is_list( $pageIds ) || count( $pageIds ) > 500 ) {
			throw new InvalidArgumentException( 'Invalid display targeting rules.' );
		}
		$normalizedIds = [];
		foreach ( $pageIds as $pageId ) {
			if ( ! is_int( $pageId ) || $pageId < 1 || $pageId > 9007199254740991 ) {
				throw new InvalidArgumentException( 'Invalid display targeting rules.' );
			}
			$normalizedIds[ $pageId ] = $pageId;
		}
		if ( $condition === 'pages' && $normalizedIds === [] ) {
			throw new InvalidArgumentException( 'Select at least one page.' );
		}
		if ( $condition !== 'pages' && $normalizedIds !== [] ) {
			throw new InvalidArgumentException( 'Page targeting requires the pages condition.' );
		}
		$targets = [];
		foreach ( [ 'roles', 'post_types', 'exclude_ids' ] as $field ) {
			$items = array_key_exists( $field, $value ) ? $value[ $field ] : [];
			if ( ! is_array( $items ) || ! array_is_list( $items ) || count( $items ) > 100 ) {
				throw new InvalidArgumentException( 'Invalid targeting list.' );
			}
			foreach ( $items as $item ) {
				$valid = $field === 'exclude_ids'
					? is_int( $item ) && $item > 0 && $item <= 9007199254740991
					: is_string( $item ) && preg_match( '/^[a-z0-9_-]{1,64}$/D', $item ) === 1;
				if ( ! $valid ) {
					throw new InvalidArgumentException( 'Invalid role, post type or excluded ID.' );
				}
			}
			$targets[ $field ] = array_values( array_unique( $items ) );
		}
		$audience = $value['audience'] ?? 'all';
		$starts = $value['starts'] ?? 0;
		$ends = $value['ends'] ?? 0;
		if ( ! in_array( $audience, [ 'all', 'in', 'out' ], true )
			|| ! is_int( $starts ) || ! is_int( $ends ) || $starts < 0 || $ends < 0
			|| max( $starts, $ends ) > 253402300799 || ( $ends > 0 && $starts >= $ends ) ) {
			throw new InvalidArgumentException( 'Check the audience and ensure the end is after the start.' );
		}
		if ( ( $audience === 'out' && $targets['roles'] !== [] )
			|| ( in_array( $scope, [ 'login', 'admin' ], true ) && ( $targets['post_types'] !== [] || $targets['exclude_ids'] !== [] ) ) ) {
			throw new InvalidArgumentException( 'Roles require signed-in visitors. Post filters require the public site.' );
		}
		$groups = $value['groups'] ?? '';
		if ( SnippetConditions::parse( $groups ) !== [] ) {
			if ( ! in_array( $scope, [ 'all', 'public' ], true ) ) {
				throw new InvalidArgumentException( 'Additional groups require a public placement.' );
			}
			$targets['groups'] = $groups;
		}
		return $targets + [
			'audience' => $audience,
			'starts' => $starts,
			'ends' => $ends,
			'schema_version' => 1,
			'source' => 'managed',
			'condition' => $condition,
			'page_ids' => array_values( $normalizedIds ),
			'scope' => $scope,
			'inert' => true,
		];
	}

	/** @return array<string,mixed> */
	private function existing( string $id ): array {
		if ( preg_match( '/^[a-z0-9]{1,32}$/D', $id ) !== 1 ) {
			throw new InvalidArgumentException( 'Invalid managed snippet identifier.' );
		}
		$record = $this->repository->find( $id );
		if ( $record === null ) {
			throw new RuntimeException( 'Managed snippet was not found.' );
		}
		return $record;
	}

	/** @param array<string,mixed> $record @return array<string,mixed> */
	private function view( array $record ): array {
		$record['display_rules'] = is_array( $record['display_rules'] ?? null ) ? $record['display_rules'] : [];
		$record['breakpoint_ids'] = is_array( $record['breakpoint_ids'] ?? null ) ? $record['breakpoint_ids'] : [];
		if ( ( $record['display_rules']['source'] ?? '' ) === 'legacy' ) {
			$device = $record['display_rules']['scope'] ?? 'all';
			$record['breakpoint_ids'] = $device === 'all' ? [] : [ $device ];
			$record['display_rules']['scope'] = $record['display_rules']['legacy_context'] ?? 'public';
		}
		$keys = [ 'id', 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'status', 'is_locked', 'revision_no', 'author_id', 'created_at', 'updated_at', 'shortcode_key', 'display_rules', 'breakpoint_ids' ];
		$view = array_intersect_key( $record, array_fill_keys( $keys, true ) );
		$view['is_locked'] = ! empty( $record['is_locked'] );
		$view['revision_no'] = (int) ( $record['revision_no'] ?? 0 );
		$view['priority'] = (int) ( $record['priority'] ?? 10 );
		if ( isset( $view['display_rules']['review'] ) ) {
			$view['review'] = $view['display_rules']['review'];
			unset( $view['display_rules']['review'] );
			$actor = get_current_user_id();
			$view['can_withdraw'] = $actor === (int) ( $view['review']['requester'] ?? 0 );
			$view['can_review'] = ! $view['can_withdraw'] && $actor !== (int) ( $view['author_id'] ?? 0 ) && BuilderPermissions::canManageSource();
		}
		if ( isset( $view['display_rules']['organization'] ) ) {
			$view['organization'] = $view['display_rules']['organization'];
			unset( $view['display_rules']['organization'] );
		}
		return $view;
	}
}
