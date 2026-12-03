<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Contracts\AbilityHandlerInterface;
use WPEssential\Contracts\DefinitionRepositoryInterface;
use WPEssential\Contracts\DefinitionTimestampReaderInterface;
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

		$format = (string) get_option( 'date_format' ) . ' ' . (string) get_option( 'time_format' );
		return [
			'created_at' => get_date_from_gmt( substr( $dates['created_at'], 0, 19 ), $format ),
			'updated_at' => get_date_from_gmt( substr( $dates['updated_at'], 0, 19 ), $format ),
			'revision'   => $current->revision,
		];
	}
}
