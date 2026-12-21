<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

use WPEssential\Platform\Admin\Core\BuilderPermissions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Platform\Admin\Core\PromptRuntime;
use WPEssential\Platform\WordPress\Ajax\AjaxHandlerInterface;

/** Dispatcher enforces authenticated update nonce and unfiltered_html. */
final readonly class CustomCodeDraftEditorAjaxHandler implements AjaxHandlerInterface {
	public const TYPE = 'custom-code.editor';

	public function __construct( private CustomCodeDraftEditor $editor ) {}

	/** @param array<string,mixed> $payload @return array<string,mixed> */
	public function handle( array $payload ): array {
		$operation = $payload['operation'] ?? null;
		if ( $operation === 'generate' && is_string( $payload['prompt'] ?? null ) ) {
			return ( new PromptRuntime() )->generate( $payload['prompt'], ( $payload['confirmed'] ?? false ) === true );
		}
		if ( $operation === 'review' && is_string( $payload['id'] ?? null ) && is_int( $payload['expected_revision'] ?? null )
			&& is_string( $payload['decision'] ?? null ) && ( $payload['confirmed'] ?? false ) === true ) {
			return $this->editor->review( $payload['id'], $payload['expected_revision'], $payload['decision'], get_current_user_id() );
		}
		if ( $operation === 'duplicate' && is_string( $payload['id'] ?? null ) ) {
			$original = $this->editor->read( $payload['id'] );
			if ( $original['is_locked'] || $original['status'] === 'trash' || $original['revision_no'] !== ( $payload['expected_revision'] ?? null ) ) {
				throw new InvalidArgumentException( 'Reload the snippet and check its lock before copying.' );
			}
			$copy = array_intersect_key( $original, array_flip( [ 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'display_rules', 'breakpoint_ids' ] ) );
			$copy['name'] = 'Copy of ' . wp_html_excerpt( (string) $copy['name'], 28 );
			$copy['save_status'] = 'draft';
			return $this->editor->save( $copy, get_current_user_id() );
		}
		if ( $operation === 'inspect' && is_string( $payload['source'] ?? null ) && strlen( $payload['source'] ) <= 262144 ) {
			$source = $payload['source'];
			if ( ( $payload['mode'] ?? '' ) === 'html' ) {
				$clean = wp_kses_post( $source );
				if ( $source === $clean ) {
					return [ 'message' => 'WordPress permits this markup.' ];
				}
				return [
					'message'  => 'WordPress filters this markup. Review the sanitized version.',
					'proposal' => $clean,
				];
			}
			if ( ( $payload['mode'] ?? '' ) === 'scss' ) {
				$css = \WPEssential\Modules\SiteKit\SiteKitSnippets::compileScssLite( $source );
				return [ 'message' => $css === null ? 'Unsupported SCSS Lite syntax.' : 'SCSS Lite compiled successfully.' ];
			}
		}
		if ( $operation === 'php-check' ) {
			return CustomCodePhpCheck::inspect( $payload['source'] ?? null );
		}
		if ( $operation === 'completions' ) {
			$root = wp_normalize_path( ABSPATH );
			$names = [];
			foreach ( get_defined_functions()['user'] as $name ) {
				if ( ! preg_match( '/^[a-z][a-z0-9_]+$/iD', $name ) ) {
					continue;
				}
				$function = new \ReflectionFunction( $name );
				$file = wp_normalize_path( (string) $function->getFileName() );
				if ( str_starts_with( $file, $root . 'wp-includes/' ) || str_starts_with( $file, $root . 'wp-admin/includes/' ) ) {
					$names[] = $function->getName() . '()';
				}
			}
			sort( $names );
			return [ 'functions' => $names ];
		}
		if ( in_array( $operation, [ 'compare', 'restore' ], true ) ) {
			if ( ! is_string( $payload['id'] ?? null ) || ! is_int( $payload['number'] ?? null )
				|| ! is_int( $payload['expected_revision'] ?? null ) || ( $operation === 'restore' && ( $payload['confirmed'] ?? false ) !== true ) ) {
				throw new InvalidArgumentException( 'Invalid revision request.' );
			}
			return $this->editor->revision( $payload['id'], $payload['number'], $payload['expected_revision'], $operation === 'restore' );
		}
		if ( $operation === 'history' && is_string( $payload['id'] ?? null ) ) {
			$before = $payload['before'] ?? PHP_INT_MAX;
			if ( ! is_int( $before ) || $before < 1 ) {
				throw new InvalidArgumentException( 'Invalid history cursor.' );
			}
			return [ 'items' => $this->editor->history( $payload['id'], $before ) ];
		}
		if ( in_array( $operation, [ 'validate', 'import-draft' ], true ) && is_array( $payload['record'] ?? null ) ) {
			$input = $payload['record'];
			$import = $operation === 'import-draft' || ( $payload['importing'] ?? false ) === true;
			if ( $import ) {
				$input = array_intersect_key( $input, array_flip( [ 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'display_rules', 'breakpoint_ids' ] ) );
				$input['save_status'] = 'draft';
			}
			$this->editor->validate( $input, get_current_user_id() );
			if ( $import ) {
				try {
					$this->editor->checkImport( $input );
				} catch ( InvalidArgumentException $error ) {
					return [
						'valid'    => false,
						'conflict' => true,
					];
				}
			}
			if ( ( $input['language'] ?? '' ) === 'php' ) {
				$result = CustomCodePhpCheck::inspect( $input['source_code'] ?? null );
				if ( ! $result['valid'] ) {
					throw new InvalidArgumentException( esc_html( $result['message'] ) );
				}
			}
			if ( $operation === 'import-draft' ) {
				if ( ( $payload['proposal'] ?? false ) === true ) {
					return $this->editor->propose( $input, get_current_user_id() );
				}
				return $this->editor->save( $input, get_current_user_id() );
			}
			return [ 'valid' => true ];
		}
		if ( $operation === 'export-php' && is_string( $payload['id'] ?? null ) ) {
			$record = $this->editor->read( $payload['id'] );
			if ( ( $payload['revision'] ?? null ) !== $record['revision_no'] ) {
				throw new InvalidArgumentException( 'Reload the latest revision before exporting.' );
			}
			return [ 'code' => SnippetPhpExport::build( $record ) ];
		}
		if ( $operation === 'email' && is_string( $payload['id'] ?? null ) ) {
			$record = $this->editor->read( $payload['id'] );
			$recipient = $payload['recipient'] ?? null;
			if ( ! is_string( $recipient ) || ! is_email( $recipient ) || ( $payload['revision'] ?? null ) !== $record['revision_no']
				|| ( $payload['confirmed'] ?? false ) !== true || ! BuilderPermissions::canManageSource() ) {
				throw new InvalidArgumentException( 'Check the recipient, permissions and saved revision.' );
			}
			$key = 'wpe_cc_mail_' . get_current_user_id();
			if ( get_transient( $key ) !== false ) {
				throw new InvalidArgumentException( 'Wait one minute before sending another export.' );
			}
			$fields = array_flip( [ 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'display_rules', 'breakpoint_ids' ] );
			$export = [
				'module'  => 'custom-code',
				'version' => 1,
				'record'  => array_intersect_key( $record, $fields ),
			];
			$json = wp_json_encode( $export, JSON_PRETTY_PRINT | JSON_HEX_TAG );
			if ( ! is_string( $json ) ) {
				throw new InvalidArgumentException( 'Could not encode export.' );
			}
			$php     = ( $payload['format'] ?? 'json' ) === 'php';
			$subject = $payload['subject'] ?? ( $php ? 'WPEssential Custom Code PHP' : 'WPEssential Custom Code JSON' );
			$note    = $payload['message'] ?? '';
			if ( ! is_string( $subject ) || trim( $subject ) === '' || strlen( $subject ) > 160 || preg_match( '/[\r\n]/', $subject )
				|| ! is_string( $note ) || strlen( $note ) > 4000 ) {
				throw new InvalidArgumentException( 'Check the email subject and message.' );
			}
			$body = $php ? SnippetPhpExport::build( $record ) : $json;
			if ( $note !== '' ) {
				$body = sanitize_textarea_field( $note ) . "\n\n" . $body;
			}
			set_transient( $key, 1, 60 );
			return [ 'sent' => wp_mail( $recipient, sanitize_text_field( $subject ), $body, [ 'Content-Type: text/plain; charset=UTF-8' ] ) ];
		}
		if ( $operation === 'read' ) {
			if ( ! is_string( $payload['id'] ?? null ) ) {
				throw new InvalidArgumentException( 'Invalid managed snippet read request.' );
			}
			return $this->editor->read( $payload['id'] );
		}
		if ( $operation === 'save' ) {
			if ( ! is_array( $payload['record'] ?? null ) ) {
				throw new InvalidArgumentException( 'Invalid managed snippet save request.' );
			}
			return $this->editor->save( $payload['record'], get_current_user_id() );
		}
		throw new InvalidArgumentException( 'Unknown managed snippet editor operation.' );
	}
}
