<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use RuntimeException;

/** Managed-record lifecycle only; never invokes the legacy execution store. */
final readonly class CustomCodeLifecycleService {
	public function __construct( private CustomCodeRepositoryInterface $repository ) {}

	/** @return array{id:string,revision:int,status:string,is_locked:bool} */
	public function apply( string $id, int $revision, string $action ): array {
		if ( preg_match( '/^[a-z0-9]{1,32}$/D', $id ) !== 1 || $revision < 1
			|| ! in_array( $action, [ 'lock', 'unlock', 'trash', 'restore', 'disable', 'draft', 'activate', 'delete' ], true ) ) {
			throw new InvalidArgumentException( 'Invalid Custom Code lifecycle request.' );
		}
		$record = $this->repository->find( $id );
		if ( $record === null || (int) $record['revision_no'] !== $revision ) {
			throw new RuntimeException( 'Custom Code revision conflict.' );
		}
		$locked = ! empty( $record['is_locked'] );
		$status = (string) $record['status'];
		if ( $locked && $action !== 'unlock' ) {
			throw new RuntimeException( 'Unlock this Custom Code record before changing it.' );
		}
		$review = $record['display_rules']['review']['state'] ?? null;
		if ( $review === 'pending' || ( $action === 'activate' && $review !== null && $review !== 'approved' ) ) {
			throw new RuntimeException( 'Finish the review before changing the snippet status.' );
		}
		if ( $action === 'delete' ) {
			if ( $status !== 'trash' || ! $this->repository instanceof WpdbCustomCodeRepository || isset( $record['legacy_record'] ) ) {
				throw new RuntimeException( 'Permanent deletion is unavailable.' );
			}
			$this->repository->deleteTrashed( $id, $revision );
			return [
				'id'        => $id,
				'revision'  => $revision,
				'status'    => 'deleted',
				'is_locked' => false,
			];
		}
		if ( ( $status === 'trash' && $action !== 'restore' && $action !== 'unlock' )
			|| ( $status !== 'trash' && $action === 'restore' )
			|| ( $action === 'lock' && $locked )
			|| ( $action === 'unlock' && ! $locked )
			|| ( $action === 'draft' && $status === 'draft' )
			|| ( $action === 'disable' && $status === 'inactive' ) ) {
			throw new RuntimeException( 'Custom Code action is unavailable in this state.' );
		}
		if ( $action === 'activate' ) {
			if ( ! in_array( $status, [ 'draft', 'inactive' ], true ) || CustomCodeRuntime::convert( $record ) === null ) {
				throw new RuntimeException( 'Check the code, placement and targeting. Only CSS, SCSS, JavaScript and HTML can run. Devices require styles.' );
			}
			$record['display_rules']['inert'] = false;
		}
		$record['expected_revision'] = $revision;
		$record['revision_reason'] = 'edit';
		if ( $action === 'lock' || $action === 'unlock' ) {
			$record['is_locked'] = $action === 'lock';
		} else {
			$record['status'] = match ( $action ) {
				'trash' => 'trash',
				'disable' => 'inactive',
				'activate' => 'active',
				default => 'draft',
			};
		}
		$this->repository->save( $record );
		return [
			'id' => $id,
			'revision' => $revision + 1,
			'status' => (string) $record['status'],
			'is_locked' => ! empty( $record['is_locked'] ),
		];
	}
}
