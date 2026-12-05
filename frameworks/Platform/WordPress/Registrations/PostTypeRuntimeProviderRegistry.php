<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Closure;
use InvalidArgumentException;
use RuntimeException;

/** Trusted code integrations for native register_post_type() callback and support schemas. */
final class PostTypeRuntimeProviderRegistry {

	public const ARG = '_wpe_post_type_runtime_providers';

	/** @var array<string,array{label:string,description:string,callback:mixed}> */
	private array $metaBoxProviders = [];

	/** @var array<string,array{id:string,feature:string,label:string,description:string,fields:array<string,array<string,mixed>>}> */
	private array $supportSchemas = [];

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

	/**
	 * Register a declarative, typed schema for arguments attached to one built-in post-type support.
	 * No callback or executable descriptor is accepted for support schemas.
	 *
	 * @param array<string,array<string,mixed>> $fields Field key to a scalar field definition.
	 */
	public function registerSupportArgumentSchema( string $feature, string $id, string $label, array $fields, string $description = '' ): void {
		$id      = $this->providerId( $id );
		$feature = trim( $feature );
		$label   = trim( $label );
		if ( ! in_array( $feature, [ 'title', 'editor', 'author', 'thumbnail', 'excerpt', 'trackbacks', 'custom-fields', 'comments', 'revisions', 'page-attributes', 'post-formats', 'autosave' ], true ) ) {
			throw new InvalidArgumentException( 'Support argument schemas must target a supported WordPress post-type feature.' );
		}
		if ( $label === '' || strlen( $label ) > 120 || strlen( trim( $description ) ) > 500 || $fields === [] || count( $fields ) > 32 || isset( $this->supportSchemas[ $id ] ) ) {
			throw new InvalidArgumentException( 'Support argument schemas require a unique provider id, label and between 1 and 32 fields.' );
		}
		foreach ( $this->supportSchemas as $schema ) {
			if ( $schema['feature'] === $feature ) {
				throw new InvalidArgumentException( sprintf( 'A support argument schema is already registered for feature "%s".', $feature ) );
			}
		}

		$normalized = [];
		foreach ( $fields as $key => $field ) {
			if ( ! is_string( $key ) || preg_match( '/^[a-z][a-z0-9_]{0,63}$/', $key ) !== 1 || ! is_array( $field ) || array_is_list( $field ) ) {
				throw new InvalidArgumentException( 'Support argument field definitions need stable lowercase keys and typed field maps.' );
			}
			$normalized[ $key ] = $this->normalizeSupportField( $field );
		}
		$this->supportSchemas[ $id ] = [
			'id'          => $id,
			'feature'     => $feature,
			'label'       => $label,
			'description' => trim( $description ),
			'fields'      => $normalized,
		];
	}

	/** Replace only the base implementation; integrations should register once through the filter. */
	public function merge( self $providers ): void {
		// The extension filter may register directly on the base instance and return it.
		// Merging that same object into itself would report each valid registration as a duplicate.
		if ( $providers === $this ) {
			return;
		}
		foreach ( $providers->metaBoxProviders as $id => $provider ) {
			if ( $id === 'wordpress.disabled' ) {
				continue;
			}
			if ( array_key_exists( $id, $this->metaBoxProviders ) ) {
				throw new InvalidArgumentException( sprintf( 'Post type meta-box provider id "%s" is already registered.', $id ) );
			}
			$this->metaBoxProviders[ $id ] = $provider;
		}
		foreach ( $providers->supportSchemas as $id => $schema ) {
			if ( isset( $this->supportSchemas[ $id ] ) ) {
				throw new InvalidArgumentException( sprintf( 'Post type support schema id "%s" is already registered.', $id ) );
			}
			foreach ( $this->supportSchemas as $existing ) {
				if ( $existing['feature'] === $schema['feature'] ) {
					throw new InvalidArgumentException( sprintf( 'A post type support schema for "%s" is already registered.', $schema['feature'] ) );
				}
			}
			$this->supportSchemas[ $id ] = $schema;
		}
	}

	/** @return list<array{id:string,feature:string,label:string,description:string,fields:array<string,array<string,mixed>>}> */
	public function supportArgumentCatalog(): array {
		$schemas = $this->supportSchemas;
		ksort( $schemas, SORT_STRING );
		return array_values( $schemas );
	}

	/** @param mixed $values @return array<string,bool|int|string> */
	public function validateSupportArguments( string $feature, string $id, mixed $values ): array {
		$id     = $this->providerId( $id );
		$schema = $this->supportSchemas[ $id ] ?? null;
		if ( ! is_array( $schema ) || $schema['feature'] !== $feature ) {
			throw new InvalidArgumentException( sprintf( 'Support argument schema "%s" is unavailable for feature "%s".', $id, $feature ) );
		}
		if ( ! is_array( $values ) || ( $values !== [] && array_is_list( $values ) ) ) {
			throw new InvalidArgumentException( 'Support arguments must be a named scalar map.' );
		}
		$unknown = array_diff( array_keys( $values ), array_keys( $schema['fields'] ) );
		if ( $unknown !== [] ) {
			throw new InvalidArgumentException( sprintf( 'Unsupported "%s" support argument "%s".', $feature, (string) reset( $unknown ) ) );
		}

		$validated = [];
		foreach ( $schema['fields'] as $key => $field ) {
			if ( ! array_key_exists( $key, $values ) ) {
				if ( $field['required'] ) {
					throw new InvalidArgumentException( sprintf( 'Support argument "%s" is required for feature "%s".', $key, $feature ) );
				}
				continue;
			}
			$validated[ $key ] = $this->validateSupportFieldValue( $key, $field, $values[ $key ] );
		}
		return $validated;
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
			throw new RuntimeException( sprintf( 'Post type meta-box provider "%s" is unavailable. Install or enable its registering plugin.', $id ) );
		}
		$callback = $provider['callback'];
		if ( $callback !== false && ! is_callable( $callback ) ) {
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

	/** @param array<string,mixed> $field @return array<string,mixed> */
	private function normalizeSupportField( array $field ): array {
		$allowed = [ 'label', 'type', 'required', 'min', 'max', 'max_length', 'options' ];
		if ( array_diff( array_keys( $field ), $allowed ) !== [] || ! is_string( $field['label'] ?? null ) || trim( $field['label'] ) === '' || ! is_string( $field['type'] ?? null ) ) {
			throw new InvalidArgumentException( 'Support argument fields may declare only a label, scalar type, requiredness and type-specific bounds.' );
		}
		$type = $field['type'];
		if ( ! in_array( $type, [ 'boolean', 'integer', 'string', 'enum' ], true ) ) {
			throw new InvalidArgumentException( 'Support argument field types must be boolean, integer, string or enum.' );
		}
		$typeKeys = match ( $type ) {
			'integer' => [ 'min', 'max' ],
			'string'  => [ 'max_length' ],
			'enum'    => [ 'options' ],
			default   => [],
		};
		if ( array_diff( array_keys( $field ), array_merge( [ 'label', 'type', 'required' ], $typeKeys ) ) !== [] || strlen( trim( $field['label'] ) ) > 120 ) {
			throw new InvalidArgumentException( sprintf( 'Support argument type "%s" does not accept the supplied field constraints.', $type ) );
		}
		$required = $field['required'] ?? false;
		if ( ! is_bool( $required ) ) {
			throw new InvalidArgumentException( 'Support argument requiredness must be boolean.' );
		}
		$out = [
			'label'    => trim( $field['label'] ),
			'type'     => $type,
			'required' => $required,
		];
		if ( $type === 'integer' ) {
			$min = $field['min'] ?? -1000000;
			$max = $field['max'] ?? 1000000;
			if ( ! is_int( $min ) || ! is_int( $max ) || $min < -1000000 || $max > 1000000 || $min > $max ) {
				throw new InvalidArgumentException( 'Integer support argument bounds must be ordered within ±1000000.' );
			}
			$out['min'] = $min;
			$out['max'] = $max;
		} elseif ( $type === 'string' ) {
			$maxLength = $field['max_length'] ?? 255;
			if ( ! is_int( $maxLength ) || $maxLength < 1 || $maxLength > 255 ) {
				throw new InvalidArgumentException( 'String support argument max_length must be from 1 to 255.' );
			}
			$out['max_length'] = $maxLength;
		} elseif ( $type === 'enum' ) {
			$options = $field['options'] ?? null;
			if ( ! is_array( $options ) || ! array_is_list( $options ) || $options === [] || count( $options ) > 32 ) {
				throw new InvalidArgumentException( 'Enum support argument options must be a non-empty list of up to 32 values.' );
			}
			foreach ( $options as $option ) {
				if ( ! is_string( $option ) || $option === '' || strlen( $option ) > 100 ) {
					throw new InvalidArgumentException( 'Enum support argument options must be non-empty strings of at most 100 bytes.' );
				}
			}
			if ( count( array_unique( $options ) ) !== count( $options ) ) {
				throw new InvalidArgumentException( 'Enum support argument options must be unique.' );
			}
			$out['options'] = $options;
		}
		return $out;
	}

	/** @param array<string,mixed> $field */
	private function validateSupportFieldValue( string $key, array $field, mixed $value ): bool|int|string {
		$type = $field['type'];
		$valid = match ( $type ) {
			'boolean' => is_bool( $value ),
			'integer' => is_int( $value ) && $value >= $field['min'] && $value <= $field['max'],
			'string'  => is_string( $value ) && strlen( $value ) <= $field['max_length'],
			'enum'    => is_string( $value ) && in_array( $value, $field['options'], true ),
			default   => false,
		};
		if ( ! $valid ) {
			throw new InvalidArgumentException( sprintf( 'Support argument "%s" must match its registered %s schema.', $key, $type ) );
		}
		return $value;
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
