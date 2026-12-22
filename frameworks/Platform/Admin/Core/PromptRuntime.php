<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Core;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Closure;
use InvalidArgumentException;

/** Text-only WordPress AI Client adapter. Credentials and model selection stay with WordPress. */
final readonly class PromptRuntime {
	public function __construct( private ?Closure $client = null ) {}

	/** @return array<string,string> */
	public function generate( string $prompt, bool $confirmed ): array {
		if ( ! $confirmed || ! BuilderPermissions::canManageSource()
			|| trim( $prompt ) === '' || strlen( $prompt ) > 8192 ) {
			throw new InvalidArgumentException( 'Review and confirm a prompt up to 8 KiB.' );
		}
		$client = $this->client ?? 'wp_ai_client_prompt';
		if ( $this->client === null && ! function_exists( 'wp_ai_client_prompt' ) ) {
			return [ 'error' => 'WordPress AI Client is unavailable.' ];
		}
		$key = 'wpe_prompt_' . get_current_user_id();
		if ( get_transient( $key ) ) {
			return [ 'error' => 'Wait 30 seconds before requesting another proposal.' ];
		}
		set_transient( $key, 1, 30 );
		try {
			$builder = $client( $prompt );
			if ( ! is_object( $builder ) || ! is_callable( [ $builder, 'generate_text' ] ) ) {
				return [ 'error' => 'Check the WordPress AI Client configuration.' ];
			}
			$result = $builder->generate_text();
		} catch ( \Throwable ) {
			return [ 'error' => 'Generation failed. Check the configured WordPress AI provider.' ];
		}
		if ( ! is_string( $result ) || trim( $result ) === '' || strlen( $result ) > 262144 ) {
			return [ 'error' => 'No usable proposal returned. Check the provider or shorten your request.' ];
		}
		return [ 'text' => $result ];
	}
}
