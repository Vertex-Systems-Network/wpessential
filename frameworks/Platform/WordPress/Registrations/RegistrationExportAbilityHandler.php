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
		private bool $email = false,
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

		$export = RegistrationPhpExport::build( $registration );
		$arguments = $export['arguments'];
		unset( $export['arguments'] );
		if ( ( $input['format'] ?? null ) === 'json' ) {
			$document = [
				'schemaVersion' => 1,
				'kind'          => $registration->kind->value,
				'key'           => $registration->key,
				'revision'      => $current->revision,
				'arguments'     => $arguments,
				'warnings'      => $export['warnings'],
			];
			if ( $registration->kind === RegistrationKind::Taxonomy ) {
				$document['objectTypes'] = $registration->payload['object_types'];
			}
			$json = wp_json_encode( $document, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
			if ( ! is_string( $json ) ) {
				return [ 'error' => 'Registration JSON could not be encoded.' ];
			}
			$export = [
				'json'     => $json,
				'warnings' => $export['warnings'],
			];
		}

		if ( $this->email ) {
			$recipient = $input['recipient'] ?? null;
			$subject   = $input['subject'] ?? null;
			$message   = $input['message'] ?? '';
			if ( ! is_string( $recipient ) || strlen( $recipient ) > 254 || ! is_email( $recipient )
				|| ! is_string( $subject ) || strlen( $subject ) > 160 || trim( $subject ) === '' || preg_match( '/[\\r\n]/', $subject )
				|| ! is_string( $message ) || strlen( $message ) > 4000 ) {
				return [ 'error' => 'Enter one valid email address, a subject and an optional short message.' ];
			}

			// Only server-generated code is sent, with no custom headers or attachments.
			$body = sanitize_textarea_field( $message ) . "\n\nSaved revision " . $current->revision . "\n\n" . implode( "\n", $export['warnings'] ) . "\n\n" . ( $export['json'] ?? $export['code'] );
			if ( ! wp_mail( $recipient, sanitize_text_field( $subject ), $body, [ 'Content-Type: text/plain; charset=UTF-8' ] ) ) {
				return [ 'error' => 'The site mail service could not accept the export.' ];
			}

			return [ 'sent' => true ];
		}

		return $export + [
			'key'      => $registration->key,
			'revision' => $current->revision,
		];
	}
}
