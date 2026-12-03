<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Closure;
use WPEssential\Contracts\AbilityHandlerInterface;
use WPEssential\Contracts\DefinitionRepositoryInterface;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Definitions\Definition;
use WPEssential\Platform\Definitions\DefinitionStatus;

final readonly class RegistrationExportAbilityHandler implements AbilityHandlerInterface {

	public function __construct(
		private DefinitionRepositoryInterface $definitions,
		private Closure $project,
		private string $type,
		private int $owner,
	) {}

	public function handle( array $input, ExecutionContext $context ): mixed {
		$id       = $input['id'] ?? null;
		$revision = $input['expected_revision'] ?? null;
		$current  = is_string( $id ) ? $this->definitions->get( $id ) : null;
		if ( ! $current instanceof Definition || $current->type !== $this->type || $current->ownerSurfaceId !== $this->owner || $current->revision !== $revision || ( $current->payload['trashed'] ?? false ) === true ) {
			return [ 'error' => 'Save or reload the entry before exporting its current revision.' ];
		}

		// Project a published copy for export only; no write or registration occurs.
		$preview = new Definition(
			id: $current->id,
			slug: $current->slug,
			type: $current->type,
			schemaVersion: $current->schemaVersion,
			ownerSurfaceId: $current->ownerSurfaceId,
			status: DefinitionStatus::Published,
			payload: $current->payload,
			revision: $current->revision,
			dependencies: $current->dependencies,
		);
		$registration = ( $this->project )( $preview );

		return RegistrationPhpExport::build( $registration ) + [
			'key'      => $registration->key,
			'revision' => $current->revision,
		];
	}
}
