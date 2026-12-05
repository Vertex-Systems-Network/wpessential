<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class PostTypeRuntimeRegistrar {

	private bool $processed = false;

	/** @var list<string> */
	private array $registered = [];

	/** @var list<string> */
	private array $conflicts = [];

	/** @var array<string, string> */
	private array $errors = [];

	private readonly PostTypeRuntimeProviderRegistry $providers;

	public function __construct(
		private readonly RegistrationRuntimeLoader $runtime,
		private readonly ?PermalinkRuntime $permalinks = null,
		?PostTypeRuntimeProviderRegistry $providers = null,
	) {
		$this->providers = $providers ?? new PostTypeRuntimeProviderRegistry();
	}

	public function providers(): PostTypeRuntimeProviderRegistry {
		return $this->providers;
	}

	public function register(): void {
		if ( function_exists( 'add_action' ) ) {
			add_action( 'init', [ $this, 'registerActive' ], 20 );
		}
	}

	public function registerActive(): void {
		if ( $this->processed ) {
			return;
		}
		$this->processed = true;

		if ( ! function_exists( 'post_type_exists' ) || ! function_exists( 'register_post_type' ) ) {
			$this->errors['runtime'] = 'WordPress post type APIs are unavailable.';
			return;
		}

		foreach ( $this->runtime->forKind( RegistrationKind::PostType ) as $key => $entry ) {
			$payload = $entry['payload'] ?? null;
			if ( ! is_array( $payload ) ) {
				$this->errors[ $key ] = 'Compiled post type payload is invalid.';
				continue;
			}
			if ( post_type_exists( $key ) ) {
				$this->conflicts[] = $key;
				continue;
			}

			$permalink     = PermalinkRuntime::extract( $payload );
			$callbackId    = $payload[ PostTypeRestProviderRegistry::ROUTE_CALLBACK_ARG ] ?? null;
			$routeCallback = null;
			unset( $payload[ PostTypeRestProviderRegistry::ROUTE_CALLBACK_ARG ] );
			try {
				if ( $callbackId !== null && ( $payload['show_in_rest'] ?? false ) ) {
					$routeCallback = PostTypeRestProviderRegistry::routeCallback( $callbackId );
				}
				$payload = $this->providers->apply( $payload );
				$payload = PostTypeRestProviderRegistry::resolve( $payload );
				PostTypeCapabilityAssignments::attach( $key, $payload );
			} catch ( \Throwable $exception ) {
				$this->errors[ $key ] = $exception->getMessage();
				continue;
			}
			$result = register_post_type( $key, $payload );
			if ( function_exists( 'is_wp_error' ) && is_wp_error( $result ) ) {
				$this->errors[ $key ] = $result->get_error_message();
				continue;
			}
			if ( $routeCallback !== null && $result instanceof \WP_Post_Type ) {
				add_action(
					'rest_api_init',
					function ( \WP_REST_Server $server ) use ( $routeCallback, $result, $key ): void {
						try {
							$routeCallback( $result, $server );
						} catch ( \Throwable $exception ) {
							$this->errors[ $key ] = $exception->getMessage();
						}
					},
					100
				);
			}
			$this->permalinks?->addPostType( $key, $permalink, $payload );
			$this->registered[] = $key;
		}
	}

	/** @return list<string> */
	public function registered(): array {
		return $this->registered;
	}

	/** @return list<string> */
	public function conflicts(): array {
		return $this->conflicts;
	}

	/** @return array<string, string> */
	public function errors(): array {
		return $this->errors;
	}
}
