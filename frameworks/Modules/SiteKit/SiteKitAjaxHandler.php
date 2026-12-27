<?php

declare(strict_types=1);

namespace WPEssential\Modules\SiteKit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\WordPress\Ajax\AjaxHandlerInterface;

/** In-place saves for the Site Kit screen (the route requires edit_theme_options). */
final class SiteKitAjaxHandler implements AjaxHandlerInterface {

	public function __construct(
		private readonly string $operation,
		private readonly SiteKitStore $store,
		private readonly SiteKitSnippets $snippets,
	) {}

	/** @param array<string,mixed> $payload */
	public function handle( array $payload ): mixed {
		$group = is_string( $payload['group'] ?? null ) ? $payload['group'] : '';

		return match ( $this->operation ) {
			SiteKitAdmin::AJAX_SAVE     => isset( SiteKitSchema::sections()[ $group ] )
				? $this->saveGroup( $group, $payload )
				: throw new InvalidArgumentException( 'Unknown Site Kit group.' ),
			SiteKitAdmin::AJAX_RESET    => isset( SiteKitSchema::sections()[ $group ] )
				? [
					'reset'  => $this->store->resetSection( $group ),
					'reload' => true,
				]
				: throw new InvalidArgumentException( 'Unknown Site Kit group.' ),
			SiteKitAdmin::AJAX_SNIPPETS => $this->saveSnippets( $payload ),
			default                     => throw new InvalidArgumentException( 'Unknown Site Kit operation.' ),
		};
	}

	/** @param array<string,mixed> $payload @return array<string,mixed> */
	private function saveSnippets( array $payload ): array {
		try {
			$rows = $this->snippets->save( array_values( array_filter( (array) ( $payload['snippets'] ?? [] ), 'is_array' ) ), function_exists( 'current_user_can' ) && current_user_can( 'unfiltered_html' ) );
			return [
				'snippets' => count( $rows ),
				'reload'   => true,
			];
		} catch ( InvalidArgumentException ) {
			return [ 'validationError' => __( 'A snippet is invalid. Check its code, language, placement and page IDs. No snippets were saved.', 'wpessential' ) ];
		}
	}

	/** @param array<string,mixed> $payload @return array<string,mixed> */
	private function saveGroup( string $group, array $payload ): array {
		$changed = $this->store->update(
			SiteKitAdmin::groupValues( $group, is_array( $payload['values'] ?? null ) ? $payload['values'] : [] )
		);

		return [
			'changed' => $changed,
			'revision' => $this->store->revision(),
			'reload'  => isset( $changed['custom_colours'] ) || isset( $changed['custom_typography'] ) || isset( $changed['custom_shadows'] ),
		];
	}
}
