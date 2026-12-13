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

final class TaxonomyRuntimeProviderRegistry {

	/** @var array<string, class-string> */
	private array $restControllers = [];

	/** @var array<string, mixed> */
	private array $metaBoxCallbacks = [];

	/** @var array<string, mixed> */
	private array $metaBoxSanitizeCallbacks = [];

	/** @var array<string, mixed> */
	private array $termCountCallbacks = [];

	/** @var array<string,array{id:string,label:string,description:string,fields:array<string,array<string,mixed>>}> */
	private array $argumentSchemas = [];

	public function __construct() {
		// Only lifecycle-safe defaults are registered here. Admin-only WordPress callback
		// functions are not guaranteed to be loaded during frontend init, so explicit
		// editor/count providers are registered by trusted PHP modules when needed.
		$this->registerRestController( 'wordpress.terms', 'WP_REST_Terms_Controller' );
		$this->registerMetaBoxProvider( 'wordpress.disabled', false );
	}

	/** @param class-string $className */
	public function registerRestController( string $id, string $className ): void {
		$id = $this->providerId( $id );
		if ( ! $this->className( $className ) || isset( $this->restControllers[ $id ] ) ) {
			throw new InvalidArgumentException( 'Taxonomy REST controller provider must use a unique provider id and valid class name.' );
		}
		$this->restControllers[ $id ] = $className;
	}

	public function registerMetaBoxProvider( string $id, mixed $callback ): void {
		$id = $this->providerId( $id );
		if ( array_key_exists( $id, $this->metaBoxCallbacks ) ) {
			throw new InvalidArgumentException( 'Taxonomy meta-box provider id is already registered.' );
		}
		$this->assertTrustedCallbackDescriptor( $callback, true, 'Taxonomy meta-box provider' );
		$this->metaBoxCallbacks[ $id ] = $callback;
	}

	public function registerMetaBoxSanitizeProvider( string $id, mixed $callback ): void {
		$id = $this->providerId( $id );
		if ( array_key_exists( $id, $this->metaBoxSanitizeCallbacks ) ) {
			throw new InvalidArgumentException( 'Taxonomy meta-box sanitizer provider id is already registered.' );
		}
		$this->assertTrustedCallbackDescriptor( $callback, false, 'Taxonomy meta-box sanitizer provider' );
		$this->metaBoxSanitizeCallbacks[ $id ] = $callback;
	}

	public function registerTermCountProvider( string $id, mixed $callback ): void {
		$id = $this->providerId( $id );
		if ( array_key_exists( $id, $this->termCountCallbacks ) ) {
			throw new InvalidArgumentException( 'Taxonomy term-count provider id is already registered.' );
		}
		$this->assertTrustedCallbackDescriptor( $callback, false, 'Taxonomy term-count provider' );
		$this->termCountCallbacks[ $id ] = $callback;
	}

	/** Register typed, non-executable extra register_taxonomy() args owned by a trusted plugin. */
	public function registerArgumentSchema( string $id, string $label, array $fields, string $description = '' ): void {
		$id = $this->providerId( $id );
		$label = trim( $label );
		if ( $label === '' || strlen( $label ) > 120 || strlen( trim( $description ) ) > 500 || $fields === [] || count( $fields ) > 32 || isset( $this->argumentSchemas[ $id ] ) ) {
			throw new InvalidArgumentException( 'Taxonomy argument schemas require a unique ID, label and between 1 and 32 fields.' );
		}
		$normalized = [];
		foreach ( $fields as $key => $field ) {
			if ( ! is_string( $key ) || preg_match( '/^[a-z][a-z0-9_]{0,63}$/', $key ) !== 1 || ! is_array( $field ) || array_is_list( $field ) ) {
				throw new InvalidArgumentException( 'Taxonomy argument fields need stable lowercase keys and typed field maps.' );
			}
			if ( in_array( $key, [ 'labels', 'args', 'rewrite', 'capabilities', 'default_term', 'description', 'public', 'publicly_queryable', 'hierarchical', 'show_ui', 'show_in_menu', 'show_in_nav_menus', 'show_tagcloud', 'show_in_quick_edit', 'show_admin_column', 'show_in_rest', 'rest_base', 'rest_namespace', 'rest_controller_class', 'query_var', 'update_count_callback', 'meta_box_cb', 'meta_box_sanitize_cb', 'sort', '_builtin' ], true ) ) {
				throw new InvalidArgumentException( sprintf( 'Taxonomy custom argument "%s" is reserved for the core registration contract.', $key ) );
			}
			$normalized[ $key ] = $this->normalizeArgumentField( $field );
		}
		$this->argumentSchemas[ $id ] = [
			'id'          => $id,
			'label'       => $label,
			'description' => trim( $description ),
			'fields'      => $normalized,
		];
	}

	public function merge( self $providers ): void {
		foreach ( [ 'restControllers', 'metaBoxCallbacks', 'metaBoxSanitizeCallbacks', 'termCountCallbacks', 'argumentSchemas' ] as $property ) {
			foreach ( $providers->{$property} as $id => $value ) {
				if ( $property === 'metaBoxCallbacks' && $id === 'wordpress.disabled' ) {
					continue;
				}
				$exists = in_array( $property, [ 'metaBoxCallbacks', 'metaBoxSanitizeCallbacks', 'termCountCallbacks' ], true )
					? array_key_exists( $id, $this->{$property} )
					: isset( $this->{$property}[ $id ] );
				if ( $exists ) {
					if ( $this->{$property}[ $id ] === $value ) {
						continue;
					}
					throw new InvalidArgumentException( sprintf( 'Taxonomy provider ID "%s" is already registered.', $id ) );
				}
				$this->{$property}[ $id ] = $value;
			}
		}
	}

	public function hasArgumentSchema( string $id ): bool {
		return isset( $this->argumentSchemas[ $id ] );
	}

	/** @return list<array{id:string,label:string,description:string,fields:array<string,array<string,mixed>>}> */
	public function argumentSchemaCatalog(): array {
		$schemas = $this->argumentSchemas;
		ksort( $schemas, SORT_STRING );
		return array_values( $schemas );
	}

	/** @return array<string,bool|int|string> */
	public function validateArguments( string $id, mixed $values ): array {
		$id = $this->providerId( $id );
		$schema = $this->argumentSchemas[ $id ] ?? null;
		if ( ! is_array( $schema ) || ! is_array( $values ) || ( $values !== [] && array_is_list( $values ) ) ) {
			throw new InvalidArgumentException( 'Taxonomy custom arguments must use an available typed schema and named values.' );
		}
		if ( array_diff( array_keys( $values ), array_keys( $schema['fields'] ) ) !== [] ) {
			throw new InvalidArgumentException( 'Taxonomy custom arguments contain an unregistered field.' );
		}
		$result = [];
		foreach ( $schema['fields'] as $key => $field ) {
			if ( ! array_key_exists( $key, $values ) ) {
				if ( $field['required'] ) {
					throw new InvalidArgumentException( sprintf( 'Taxonomy argument "%s" is required.', $key ) );
				}
				continue;
			}
			$value = $values[ $key ];
			$valid = match ( $field['type'] ) {
				'boolean' => is_bool( $value ),
				'integer' => is_int( $value ) && $value >= $field['min'] && $value <= $field['max'],
				'string' => is_string( $value ) && strlen( $value ) <= $field['max_length'],
				'enum' => is_string( $value ) && in_array( $value, $field['options'], true ),
				default => false,
			};
			if ( ! $valid ) {
				throw new InvalidArgumentException( sprintf( 'Taxonomy argument "%s" does not match its registered schema.', $key ) );
			}
			$result[ $key ] = $value;
		}
		return $result;
	}

	public function argumentSchemaForValues( mixed $values ): array {
		if ( ! is_array( $values ) || ! is_string( $values['schema_id'] ?? null ) ) {
			throw new InvalidArgumentException( 'Taxonomy custom arguments require a schema ID.' );
		}
		return $this->validateArguments( $values['schema_id'], $values['values'] ?? null );
	}

	private function normalizeArgumentField( array $field ): array {
		$allowed = [ 'label', 'type', 'required', 'min', 'max', 'max_length', 'options' ];
		$type = $field['type'] ?? null;
		if ( array_diff( array_keys( $field ), $allowed ) !== [] || ! is_string( $field['label'] ?? null ) || trim( $field['label'] ) === '' || ! in_array( $type, [ 'boolean', 'integer', 'string', 'enum' ], true ) ) {
			throw new InvalidArgumentException( 'Taxonomy argument fields support only typed scalar schema definitions.' );
		}
		$typeKeys = match ( $type ) {
			'integer' => [ 'min', 'max' ],
			'string'  => [ 'max_length' ],
			'enum'    => [ 'options' ],
			default   => [],
		};
		if ( array_diff( array_keys( $field ), array_merge( [ 'label', 'type', 'required' ], $typeKeys ) ) !== [] || strlen( trim( $field['label'] ) ) > 120 || ! is_bool( $field['required'] ?? false ) ) {
			throw new InvalidArgumentException( 'Taxonomy argument field constraints are invalid.' );
		}
		$out = [
			'label'    => trim( $field['label'] ),
			'type'     => $type,
			'required' => $field['required'] ?? false,
		];
		if ( $type === 'integer' ) {
			$min = $field['min'] ?? -1000000;
			$max = $field['max'] ?? 1000000;
			if ( ! is_int( $min ) || ! is_int( $max ) || $min < -1000000 || $max > 1000000 || $min > $max ) {
				throw new InvalidArgumentException( 'Taxonomy integer argument bounds are invalid.' );
			}
			$out['min'] = $min;
			$out['max'] = $max;
		} elseif ( $type === 'string' ) {
			$max = $field['max_length'] ?? 255;
			if ( ! is_int( $max ) || $max < 1 || $max > 255 ) {
				throw new InvalidArgumentException( 'Taxonomy string argument max_length must be from 1 to 255.' );
			}
			$out['max_length'] = $max;
		} elseif ( $type === 'enum' ) {
			$options = $field['options'] ?? null;
			if ( ! is_array( $options ) || ! array_is_list( $options ) || $options === [] || count( $options ) > 32 ) {
				throw new InvalidArgumentException( 'Taxonomy enum arguments need 1 to 32 options.' );
			}
			foreach ( $options as $option ) {
				if ( ! is_string( $option ) || $option === '' || strlen( $option ) > 100 ) {
					throw new InvalidArgumentException( 'Taxonomy enum options must be non-empty strings of at most 100 bytes.' );
				}
			}
			if ( count( array_unique( $options ) ) !== count( $options ) ) {
				throw new InvalidArgumentException( 'Taxonomy enum options must be unique.' );
			}
			$out['options'] = $options;
		}
		return $out;
	}

	public function hasRestController( string $id ): bool {
		return isset( $this->restControllers[ $id ] );
	}

	public function resolveRestControllerClass( mixed $requested ): ?string {
		if ( ! is_string( $requested ) || trim( $requested ) === '' ) {
			return null;
		}
		$this->loadRestControllerBase();
		$name = ltrim( trim( $requested ), '\\' );
		$this->loadRestControllerClass( $name );
		foreach ( $this->restControllers as $registered ) {
			if ( ltrim( $registered, '\\' ) === $name ) {
				return $registered;
			}
		}
		if ( $name === 'WP_REST_Terms_Controller' && class_exists( $name ) ) {
			return $name;
		}
		if ( class_exists( $name ) && class_exists( 'WP_REST_Controller' ) && is_subclass_of( $name, 'WP_REST_Controller' ) ) {
			return $name;
		}
		foreach ( $this->restControllers as $className ) {
			if ( class_exists( $className ) && class_exists( $name ) && is_a( $name, $className, true ) ) {
				return $name;
			}
		}
		return null;
	}

	private function loadRestControllerBase(): void {
		if ( class_exists( 'WP_REST_Controller' ) || ! defined( 'ABSPATH' ) ) {
			return;
		}
		$coreController = ABSPATH . 'wp-includes/rest-api/class-wp-rest-controller.php';
		if ( is_readable( $coreController ) ) {
			require_once $coreController;
		}
	}

	private function loadRestControllerClass( string $name ): void {
		if ( $name !== 'WP_REST_Terms_Controller' || class_exists( $name ) || ! defined( 'ABSPATH' ) ) {
			return;
		}
		$coreController = ABSPATH . 'wp-includes/rest-api/endpoints/class-wp-rest-terms-controller.php';
		if ( is_readable( $coreController ) ) {
			require_once $coreController;
		}
	}

	public function hasMetaBoxProvider( string $id ): bool {
		return array_key_exists( $id, $this->metaBoxCallbacks );
	}

	public function hasMetaBoxSanitizeProvider( string $id ): bool {
		return array_key_exists( $id, $this->metaBoxSanitizeCallbacks );
	}

	public function hasTermCountProvider( string $id ): bool {
		return array_key_exists( $id, $this->termCountCallbacks );
	}

	/**
	 * Returns a JSON-safe, deterministic provider inventory for diagnostics/admin UX.
	 *
	 * Provider implementation descriptors are intentionally never exposed. Callers receive
	 * only registered IDs plus whether the descriptor is resolvable at the current runtime
	 * boundary. The registry remains the single authority for actual callback/class lookup.
	 *
	 * @return array<string,list<array{id:string,available:bool}>>
	 */
	public function catalog(): array {
		return [
			'rest_controller'   => $this->catalogEntries( 'rest_controller', $this->restControllers ),
			'meta_box'          => $this->catalogEntries( 'meta_box', $this->metaBoxCallbacks ),
			'meta_box_sanitize' => $this->catalogEntries( 'meta_box_sanitize', $this->metaBoxSanitizeCallbacks ),
			'term_count'        => $this->catalogEntries( 'term_count', $this->termCountCallbacks ),
		];
	}

	/**
	 * Resolve persisted provider IDs at the last responsible runtime boundary.
	 *
	 * Compiled registration manifests remain JSON-safe because only provider IDs are
	 * persisted. Native PHP callables/classes are introduced here, after loading the
	 * compiled manifest and immediately before invoking register_taxonomy().
	 *
	 * @param array<string,mixed> $args
	 * @param array<string,mixed> $providerIds
	 * @return array<string,mixed>
	 */
	public function apply( array $args, array $providerIds ): array {
		$allowed = [ 'rest_controller', 'meta_box', 'meta_box_sanitize', 'term_count' ];
		foreach ( array_keys( $providerIds ) as $key ) {
			if ( ! is_string( $key ) || ! in_array( $key, $allowed, true ) ) {
				throw new InvalidArgumentException( sprintf( 'Unknown Taxonomy runtime provider slot "%s".', (string) $key ) );
			}
		}

		if ( array_key_exists( 'rest_controller', $providerIds ) ) {
			$id        = $this->requiredPersistedId( $providerIds['rest_controller'], 'rest_controller' );
			$className = $this->restControllers[ $id ] ?? null;
			if ( is_string( $className ) ) {
				$this->loadRestControllerBase();
				$this->loadRestControllerClass( $className );
			}
			if ( ! is_string( $className ) || ! class_exists( $className ) ) {
				throw new RuntimeException( sprintf( 'Taxonomy REST controller provider "%s" is unavailable at runtime.', $id ) );
			}
			$args['rest_controller_class'] = $className;
		}

		if ( array_key_exists( 'meta_box', $providerIds ) ) {
			$id = $this->requiredPersistedId( $providerIds['meta_box'], 'meta_box' );
			if ( ! array_key_exists( $id, $this->metaBoxCallbacks ) ) {
				throw new RuntimeException( sprintf( 'Taxonomy meta-box provider "%s" is unavailable at runtime.', $id ) );
			}
			$callback = $this->metaBoxCallbacks[ $id ];
			if ( $callback !== false && ! is_callable( $callback ) ) {
				throw new RuntimeException( sprintf( 'Taxonomy meta-box provider "%s" is not callable at runtime.', $id ) );
			}
			$args['meta_box_cb'] = $callback;
		}

		if ( array_key_exists( 'meta_box_sanitize', $providerIds ) ) {
			$id       = $this->requiredPersistedId( $providerIds['meta_box_sanitize'], 'meta_box_sanitize' );
			$callback = $this->metaBoxSanitizeCallbacks[ $id ] ?? null;
			if ( ! is_callable( $callback ) ) {
				throw new RuntimeException( sprintf( 'Taxonomy meta-box sanitizer provider "%s" is unavailable at runtime.', $id ) );
			}
			$args['meta_box_sanitize_cb'] = $callback;
		}

		if ( array_key_exists( 'term_count', $providerIds ) ) {
			$id       = $this->requiredPersistedId( $providerIds['term_count'], 'term_count' );
			$callback = $this->termCountCallbacks[ $id ] ?? null;
			if ( ! is_callable( $callback ) ) {
				throw new RuntimeException( sprintf( 'Taxonomy term-count provider "%s" is unavailable at runtime.', $id ) );
			}
			$args['update_count_callback'] = $callback;
		}

		return $args;
	}

	/**
	 * @param array<string,mixed> $providers
	 * @return list<array{id:string,available:bool}>
	 */
	private function catalogEntries( string $slot, array $providers ): array {
		ksort( $providers, SORT_STRING );
		$entries = [];
		foreach ( $providers as $id => $descriptor ) {
			$entries[] = [
				'id'        => $id,
				'available' => $this->descriptorAvailable( $slot, $descriptor ),
			];
		}
		return $entries;
	}

	private function descriptorAvailable( string $slot, mixed $descriptor ): bool {
		if ( $slot === 'rest_controller' ) {
			if ( $descriptor === 'WP_REST_Terms_Controller' && defined( 'ABSPATH' ) ) {
				return is_readable( ABSPATH . 'wp-includes/rest-api/endpoints/class-wp-rest-terms-controller.php' );
			}
			return is_string( $descriptor ) && class_exists( $descriptor );
		}
		if ( $slot === 'meta_box' ) {
			return $descriptor === false || is_callable( $descriptor );
		}
		return is_callable( $descriptor );
	}

	private function providerId( string $id ): string {
		$id = trim( $id );
		if ( preg_match( '/^[a-z0-9][a-z0-9._-]{0,127}$/', $id ) !== 1 ) {
			throw new InvalidArgumentException( 'Taxonomy runtime provider id has an invalid shape.' );
		}
		return $id;
	}

	private function requiredPersistedId( mixed $value, string $slot ): string {
		if ( ! is_string( $value ) ) {
			throw new InvalidArgumentException( sprintf( 'Taxonomy runtime provider slot "%s" must contain a provider id string.', $slot ) );
		}
		return $this->providerId( $value );
	}

	private function className( string $className ): bool {
		return $this->qualifiedName( $className );
	}

	private function qualifiedName( string $name ): bool {
		$name = ltrim( $name, '\\' );
		if ( $name === '' ) {
			return false;
		}

		foreach ( explode( '\\', $name ) as $segment ) {
			if ( $segment === '' || preg_match( '/^[A-Za-z_][A-Za-z0-9_]*$/D', $segment ) !== 1 ) {
				return false;
			}
		}

		return true;
	}

	private function methodName( string $method ): bool {
		return preg_match( '/^[A-Za-z_][A-Za-z0-9_]*$/D', $method ) === 1;
	}

	private function assertTrustedCallbackDescriptor( mixed $callback, bool $allowFalse, string $label ): void {
		if ( $callback === false ) {
			if ( $allowFalse ) {
				return;
			}
			throw new InvalidArgumentException( $label . ' cannot be disabled with false.' );
		}

		if ( $callback instanceof Closure || ( is_object( $callback ) && is_callable( $callback ) ) ) {
			return;
		}

		if ( is_string( $callback ) ) {
			$parts = explode( '::', $callback );
			if ( count( $parts ) === 1 && $this->qualifiedName( $parts[0] ) ) {
				return;
			}
			if ( count( $parts ) === 2 && $this->className( $parts[0] ) && $this->methodName( $parts[1] ) ) {
				return;
			}
			throw new InvalidArgumentException( $label . ' string has an invalid callable identifier shape.' );
		}

		if ( is_array( $callback ) && array_is_list( $callback ) && count( $callback ) === 2 && is_string( $callback[1] ) ) {
			[$target, $method] = $callback;
			if ( ! $this->methodName( $method ) ) {
				throw new InvalidArgumentException( $label . ' method name has an invalid shape.' );
			}
			if ( is_object( $target ) ) {
				return;
			}
			if ( is_string( $target ) && $this->className( $target ) ) {
				return;
			}
		}

		throw new InvalidArgumentException( $label . ' must be a trusted callable descriptor.' );
	}
}
