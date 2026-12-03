<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Contracts\AbilityHandlerInterface;
use WPEssential\Contracts\DefinitionRepositoryInterface;
use WPEssential\Contracts\DefinitionRevisionRepositoryInterface;
use WPEssential\Platform\Abilities\AbilityRegistry;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Definitions\Definition;

final readonly class RegistrationRevisionRestoreAbilityHandler implements AbilityHandlerInterface {

	public function __construct(
		private DefinitionRepositoryInterface $definitions,
		private AbilityRegistry $abilities,
		private string $type,
		private int $owner,
		private string $saveAbility,
		private string $keyField,
	) {}

	public function handle( array $input, ExecutionContext $context ): mixed {
		$id       = $input['id'] ?? null;
		$expected = $input['expected_revision'] ?? null;
		$revision = $input['revision'] ?? null;
		if ( ( $input['confirmed'] ?? false ) !== true || ! is_string( $id ) || ! is_int( $expected ) || ! is_int( $revision ) || $revision < 1 || $revision >= $expected || ! $this->definitions instanceof DefinitionRevisionRepositoryInterface ) {
			return [ 'error' => 'Confirm a prior saved revision before restoring.' ];
		}
		$current = $this->definitions->get( $id );
		$source  = $this->definitions->revision( $id, $revision )?->definition;
		if ( ! $current instanceof Definition || ! $source instanceof Definition || $current->revision !== $expected
			|| $current->type !== $this->type || $source->type !== $this->type
			|| $current->ownerSurfaceId !== $this->owner || $source->ownerSurfaceId !== $this->owner
			|| $current->schemaVersion !== $source->schemaVersion
			|| ( $current->payload['locked'] ?? false ) === true || ( $current->payload['trashed'] ?? false ) === true
			|| ( $source->payload['trashed'] ?? false ) === true
			|| ( $source->payload[ $this->keyField ] ?? null ) !== ( $current->payload[ $this->keyField ] ?? null )
			|| $source->dependencies !== $current->dependencies ) {
			return [ 'error' => 'Revision is stale, unavailable, locked or incompatible with current identity/dependencies.' ];
		}
		$payload = $source->payload;
		// Restore settings only: never restore old lifecycle or lock values.
		unset( $payload['locked'], $payload['trashed'] );
		if ( array_key_exists( 'locked', $current->payload ) ) {
			$payload['locked'] = $current->payload['locked'];
		}
		return $this->abilities->execute(
			$this->saveAbility,
			[
				'id'                => $id,
				'expected_revision' => $expected,
				'payload'           => $payload,
				'status'            => $current->status->value,
			],
			$context,
		);
	}
}
