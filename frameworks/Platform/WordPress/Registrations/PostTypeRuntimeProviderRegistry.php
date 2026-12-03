<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Closure;
use InvalidArgumentException;
use RuntimeException;

/** Trusted code integrations for native register_post_type() callback slots. */
final class PostTypeRuntimeProviderRegistry {

	public const ARG = '_wpe_post_type_runtime_providers';

	/** @var array<string,array{label:string,description:string,callback:mixed}> */
	private array $metaBoxProviders = [];

	public function __construct() {
		$this->metaBoxProviders['wordpress.disabled'] = [
			'label'       => 'Disabled',
			'description' => 'Do not register a post editor meta box callback.',
			'callback'    => false,
		];
	}

	/**
	 * Register a trusted plugin-owned callback under a stable ID. This is a PHP integration API;
	 * the admin UI can select the ID, but never receives or evaluates the callback descriptor.
	 *
	 * Integrations may register providers through the `wpessential_post_type_runtime_providers`
	 * filter during plugin bootstrap. Persist only the returned stable ID in a CPT definition.
	 *
	 * @param callable|string|array{0:object|string,1:string} $callback
	 */
	public function registerMetaBoxProvider( string $id, string $label, mixed $callback, string $description = '' ): void {
		$id    = $this->providerId( $id );
		$label = trim( $label );
		if ( $id === 'wordpress.disabled' || $label === '' || array_key_exists( $id, $this->metaBoxProviders ) ) {
			throw new InvalidArgumentException( 'Post type meta-box providers require a unique non-reserved id and a label.' );
		}
		$this->assertTrustedCallableDescriptor( $callback );
		$this->metaBoxProviders[ $id ] = [
			'label'       => $label,
			'description' => trim( $description ),
			'callback'    => $callback,
		];
	}

	/** Replace only the base implementation; integrations should register once through the filter. */
	public function merge( self $providers ): void {
		foreach ( $providers->metaBoxProviders as $id => $provider ) {
			if ( $id === 'wordpress.disabled' ) {
				continue;
			}
			if ( array_key_exists( $id, $this->metaBoxProviders ) ) {
				// phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- This is an exception message, not HTML output.
				throw new InvalidArgumentException( sprintf( 'Post type meta-box provider id "%s" is already registered.', $id ) );
			}
			$this->metaBoxProviders[ $id ] = $provider;
		}
	}

	public function hasMetaBoxProvider( string $id ): bool {
		return array_key_exists( $id, $this->metaBoxProviders );
	}

	/** @return list<array{id:string,label:string,description:string,available:bool}> */
	public function catalog(): array {
		$providers = $this->metaBoxProviders;
		ksort( $providers, SORT_STRING );
		$catalog = [];
		foreach ( $providers as $id => $provider ) {
			$catalog[] = [
				'id'          => $id,
				'label'       => $provider['label'],
				'description' => $provider['description'],
				'available'   => $provider['callback'] === false || is_callable( $provider['callback'] ),
			];
		}
		return $catalog;
	}

	/**
	 * Resolve a persisted provider ID only at the WordPress registration boundary.
	 *
	 * @param array<string,mixed> $args
	 * @return array<string,mixed>
	 */
	public function apply( array $args ): array {
		$providers = $args[ self::ARG ] ?? [];
		unset( $args[ self::ARG ] );
		if ( ! is_array( $providers ) || ( $providers !== [] && array_is_list( $providers ) ) ) {
			throw new InvalidArgumentException( 'Compiled post type runtime providers must be a map.' );
		}
		foreach ( array_keys( $providers ) as $slot ) {
			if ( ! is_string( $slot ) || $slot !== 'meta_box' ) {
				// phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- This is an exception message, not HTML output.
				throw new InvalidArgumentException( sprintf( 'Unknown post type runtime provider slot "%s".', (string) $slot ) );
			}
		}
		if ( ! array_key_exists( 'meta_box', $providers ) ) {
			return $args;
		}

		$id = $providers['meta_box'];
		if ( ! is_string( $id ) ) {
			throw new InvalidArgumentException( 'Post type meta-box provider must be a registered provider ID.' );
		}
		$id = $this->providerId( $id );
		$provider = $this->metaBoxProviders[ $id ] ?? null;
		if ( ! is_array( $provider ) ) {
			// phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- This is an exception message, not HTML output.
			throw new RuntimeException( sprintf( 'Post type meta-box provider "%s" is unavailable. Install or enable its registering plugin.', $id ) );
		}
		$callback = $provider['callback'];
		if ( $callback !== false && ! is_callable( $callback ) ) {
			// phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- This is an exception message, not HTML output.
			throw new RuntimeException( sprintf( 'Post type meta-box provider "%s" is not callable at runtime.', $id ) );
		}
		$args['register_meta_box_cb'] = $callback;
		return $args;
	}

	private function providerId( string $id ): string {
		$id = trim( $id );
		if ( preg_match( '/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9._-]{0,118}$/', $id ) !== 1 ) {
			throw new InvalidArgumentException( 'Post type runtime provider id must be a stable namespaced id such as vendor.meta-box.' );
		}
		return $id;
	}

	private function assertTrustedCallableDescriptor( mixed $callback ): void {
		if ( $callback instanceof Closure || ( is_object( $callback ) && is_callable( $callback ) ) ) {
			return;
		}
		if ( is_string( $callback ) && $this->qualifiedCallableName( $callback ) ) {
			return;
		}
		if ( is_array( $callback ) && array_is_list( $callback ) && count( $callback ) === 2 && is_string( $callback[1] ) ) {
			[$target, $method] = $callback;
			if ( preg_match( '/^[A-Za-z_][A-Za-z0-9_]*$/D', $method ) === 1
				&& ( is_object( $target ) || ( is_string( $target ) && $this->qualifiedName( $target ) ) )
			) {
				return;
			}
		}
		throw new InvalidArgumentException( 'Post type meta-box provider must be registered as a trusted PHP callable descriptor.' );
	}

	private function qualifiedCallableName( string $name ): bool {
		$parts = explode( '::', $name );
		if ( count( $parts ) === 2 ) {
			return $this->qualifiedName( $parts[0] ) && preg_match( '/^[A-Za-z_][A-Za-z0-9_]*$/D', $parts[1] ) === 1;
		}
		return count( $parts ) === 1 && $this->qualifiedName( $name );
	}

	private function qualifiedName( string $name ): bool {
		$name = ltrim( $name, '\\' );
		if ( $name === '' ) {
			return false;
		}
		foreach ( explode( '\\', $name ) as $segment ) {
			if ( preg_match( '/^[A-Za-z_][A-Za-z0-9_]*$/D', $segment ) !== 1 ) {
				return false;
			}
		}
		return true;
	}
}
