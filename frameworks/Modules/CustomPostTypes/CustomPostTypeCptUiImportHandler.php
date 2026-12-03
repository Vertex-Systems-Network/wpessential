<?php

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Messages are internal and rendered as text in the admin UI.

namespace WPEssential\Modules\CustomPostTypes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use WPEssential\Contracts\AbilityHandlerInterface;
use WPEssential\Platform\Auth\ExecutionContext;

/** Bounded CPT UI JSON adapter: no PHP, no source-plugin execution, and no update path. */
final readonly class CustomPostTypeCptUiImportHandler implements AbilityHandlerInterface {

	private const BOOLEAN_FIELDS = [
		'public',
		'hierarchical',
		'exclude_from_search',
		'publicly_queryable',
		'show_ui',
		'show_in_menu',
		'show_in_nav_menus',
		'show_in_admin_bar',
		'show_in_rest',
		'can_export',
		'delete_with_user',
		'map_meta_cap',
		'late_route_registration',
	];

	private const NATIVE_PROVIDERS = [
		'rest_controller_class'           => [ 'WP_REST_Posts_Controller', 'rest_controller', 'wordpress.posts' ],
		'autosave_rest_controller_class'  => [ 'WP_REST_Autosaves_Controller', 'rest_autosave_controller', 'wordpress.autosaves' ],
		'revisions_rest_controller_class' => [ 'WP_REST_Revisions_Controller', 'rest_revisions_controller', 'wordpress.revisions' ],
	];

	private const REJECTED = [
		'register_meta_box_cb',
		'meta_box_cb',
		'meta_box_callback',
		'callback',
		'rest_controller',
		'rest_autosave_controller',
		'rest_revisions_controller',
		'feature_args',
		'supports_feature_args',
		'_builtin',
		'_edit_link',
	];

	public function __construct(
		private CustomPostTypeValidationService $validation,
		private CustomPostTypeAbilityHandler $save,
		private bool $commit = false,
	) {}

	public function handle( array $input, ExecutionContext $context ): mixed {
		$json = $input['source'] ?? null;
		try {
			[$payload, $unsupported] = $this->parseSource( $json );
		} catch ( InvalidArgumentException $exception ) {
			if ( $this->commit ) {
				throw $exception;
			}
			// Only mapper-authored messages are returned; transport and infrastructure errors stay private.
			return [
				'valid'              => false,
				'payload'            => null,
				'issues'             => [
					[
						'severity' => 'blocked',
						'field'    => 'source',
						'message'  => $exception->getMessage(),
					],
				],
				'unsupported_fields' => [],
				'source_hash'        => null,
			];
		}
		if ( ! is_string( $json ) ) {
			throw new InvalidArgumentException( 'Invalid CPT UI source.' );
		}
		$report = $this->validation->validate( [ 'payload' => $payload ] );
		$hash   = hash( 'sha256', $json );
		if ( ! $this->commit ) {
			return [
				'valid'              => $report['valid'],
				'payload'            => $payload,
				'issues'             => $report['issues'],
				'unsupported_fields' => $unsupported,
				'source_hash'        => $hash,
			];
		}

		$expected = $input['source_hash'] ?? null;
		if ( ( $input['confirmed'] ?? false ) !== true || ! is_string( $expected ) || ! hash_equals( $hash, $expected ) || ! $report['valid'] || isset( $input['id'] ) || isset( $input['expected_revision'] ) || isset( $input['status'] ) ) {
			throw new InvalidArgumentException( 'Confirm a current, valid import preview. Imports create drafts only and cannot overwrite existing definitions.' );
		}

		return $this->save->handle(
			[
				'payload' => $payload,
				'status'  => 'draft',
			],
			$context,
		);
	}

	/** @return array{0:array<string,mixed>,1:list<string>} */
	private function parseSource( mixed $json ): array {
		if ( ! is_string( $json ) || strlen( $json ) > 262144 || trim( $json ) === '' ) {
			throw new InvalidArgumentException( 'Paste one CPT UI post type JSON export (maximum 256 KiB).' );
		}
		try {
			$source = json_decode( $json, true, 32, JSON_THROW_ON_ERROR );
		} catch ( \JsonException ) {
			throw new InvalidArgumentException( 'CPT UI source must be valid JSON.' );
		}
		if ( ! is_array( $source ) || array_is_list( $source ) ) {
			throw new InvalidArgumentException( 'CPT UI export must be an object.' );
		}
		if ( ! array_key_exists( 'name', $source ) ) {
			if ( count( $source ) !== 1 ) {
				throw new InvalidArgumentException( 'Import one post type at a time: paste its entry from the CPT UI export.' );
			}
			$key = array_key_first( $source );
			$row = $source[ $key ];
			if ( ! is_string( $key ) || ! is_array( $row ) || array_is_list( $row ) || ( isset( $row['name'] ) && $row['name'] !== $key ) ) {
				throw new InvalidArgumentException( 'The CPT UI export key must match its post type name.' );
			}
			$source = $row + [ 'name' => $key ];
		}
		if ( count( $source ) > 100 ) {
			throw new InvalidArgumentException( 'CPT UI export has too many fields.' );
		}

		return $this->map( $source );
	}

	/**
	 * @param array<string,mixed> $source
	 * @return array{0:array<string,mixed>,1:list<string>}
	 */
	private function map( array $source ): array {
		$payload = [ 'automatic_labels' => false ];
		$used    = [];
		foreach ( [
			'name'           => 'post_type_key',
			'label'          => 'name',
			'singular_label' => 'singular_name',
		] as $field => $target ) {
			$value = $source[ $field ] ?? null;
			if ( ! is_string( $value ) || trim( $value ) === '' ) {
				throw new InvalidArgumentException( 'CPT UI export requires name, label and singular_label.' );
			}
			$payload[ $target ] = trim( $value );
			$used[]             = $field;
		}
		$postTypeKey = $payload['post_type_key'] ?? null;
		if ( ! is_string( $postTypeKey ) || preg_match( '/^[a-z0-9_-]{1,20}$/D', $postTypeKey ) !== 1 ) {
			throw new InvalidArgumentException( 'CPT UI post type key has an invalid shape.' );
		}

		foreach ( self::BOOLEAN_FIELDS as $field ) {
			$used[] = $field;
			if ( isset( $source[ $field ] ) && $source[ $field ] !== '' ) {
				$payload[ $field ] = $this->boolean( $source[ $field ] );
			}
		}
		foreach ( [ 'description', 'rest_base', 'rest_namespace', 'menu_icon' ] as $field ) {
			$used[] = $field;
			if ( isset( $source[ $field ] ) && $source[ $field ] !== '' ) {
				$payload[ $field ] = $this->text( $source[ $field ] );
			}
		}

		foreach ( [
			'has_archive'  => 'has_archive_string',
			'query_var'    => 'query_var_slug',
			'show_in_menu' => 'show_in_menu_string',
		] as $field => $textField ) {
			$used[] = $field;
			$used[] = $textField;
			if ( isset( $source[ $field ] ) && $source[ $field ] !== '' ) {
				$enabled           = $this->boolean( $source[ $field ] );
				$custom            = isset( $source[ $textField ] ) ? $this->text( $source[ $textField ] ) : '';
				$payload[ $field ] = $enabled && $custom !== '' ? $custom : $enabled;
			}
		}

		$used = array_merge( $used, [ 'rewrite', 'rewrite_slug', 'rewrite_withfront', 'rewrite_feeds', 'rewrite_pages' ] );
		if ( isset( $source['rewrite'] ) && $source['rewrite'] !== '' ) {
			$rewrite = $this->boolean( $source['rewrite'] );
			if ( $rewrite ) {
				$map = [];
				if ( isset( $source['rewrite_slug'] ) && $source['rewrite_slug'] !== '' ) {
					$map['slug'] = trim( $this->text( $source['rewrite_slug'] ), '/' );
				}
				foreach ( [
					'rewrite_withfront' => 'with_front',
					'rewrite_feeds'     => 'feeds',
					'rewrite_pages'     => 'pages',
				] as $field => $target ) {
					if ( isset( $source[ $field ] ) && $source[ $field ] !== '' ) {
						$map[ $target ] = $this->boolean( $source[ $field ] );
					}
				}
				$rewrite = $map === [] ? true : $map;
			}
			$payload['rewrite'] = $rewrite;
		}

		$used = array_merge( $used, [ 'menu_position', 'capability_type', 'supports', 'taxonomies', 'labels' ] );
		if ( isset( $source['menu_position'] ) && $source['menu_position'] !== '' ) {
			$value = $source['menu_position'];
			if ( ! is_int( $value ) && ( ! is_string( $value ) || preg_match( '/^[0-9]{1,3}$/D', $value ) !== 1 ) ) {
				throw new InvalidArgumentException( 'CPT UI menu position must be a whole number.' );
			}
			$payload['menu_position'] = (int) $value;
		}
		if ( isset( $source['capability_type'] ) && $source['capability_type'] !== '' ) {
			$payload['capability_type'] = $source['capability_type'];
		}
		foreach ( [ 'supports', 'taxonomies' ] as $field ) {
			if ( ! isset( $source[ $field ] ) ) {
				continue;
			}
			$list = $source[ $field ];
			if ( ! is_array( $list ) || ! array_is_list( $list ) || count( $list ) > 100 ) {
				throw new InvalidArgumentException( 'CPT UI supports and taxonomies must be bounded string lists.' );
			}
			foreach ( $list as $item ) {
				if ( ! is_string( $item ) ) {
					throw new InvalidArgumentException( 'CPT UI supports and taxonomies must be string lists.' );
				}
			}
			if ( $field === 'supports' && ( $list === [] || in_array( 'none', $list, true ) ) ) {
				throw new InvalidArgumentException( 'CPT UI no-supports mode needs manual review; choose explicit supported editor features before importing.' );
			}
			$payload[ $field ] = $list;
		}
		$unsupported = [];
		if ( isset( $source['labels'] ) ) {
			$labels = $source['labels'];
			if ( ! is_array( $labels ) || ( $labels !== [] && array_is_list( $labels ) ) ) {
				throw new InvalidArgumentException( 'CPT UI labels must be an object.' );
			}
			foreach ( $labels as $key => $label ) {
				if ( is_string( $key ) && in_array( $key, CustomPostTypeDefinitionProjector::LABEL_KEYS, true ) ) {
					$payload['labels'][ $key ] = $this->text( $label );
				} elseif ( $label !== '' && $label !== null ) {
					$unsupported[] = 'labels.' . $key;
				}
			}
		}

		foreach ( self::NATIVE_PROVIDERS as $field => [$class, $target, $id] ) {
			$used[] = $field;
			$value  = $source[ $field ] ?? '';
			if ( $value === '' || $value === null ) {
				continue;
			}
			if ( $value !== $class ) {
				throw new InvalidArgumentException( 'CPT UI executable controller classes cannot be imported. Only known native controller identities are supported.' );
			}
			$payload[ $target ] = $id;
		}
		foreach ( self::REJECTED as $field ) {
			$used[] = $field;
			if ( isset( $source[ $field ] ) && ! in_array( $source[ $field ], [ '', false, [] ], true ) ) {
				throw new InvalidArgumentException( 'CPT UI executable or internal-only fields are not importable.' );
			}
		}
		foreach ( array_keys( $source ) as $field ) {
			if ( ! in_array( $field, $used, true ) ) {
				$unsupported[] = (string) $field;
			}
		}
		sort( $unsupported, SORT_STRING );
		return [ $payload, array_values( array_unique( $unsupported ) ) ];
	}

	private function boolean( mixed $value ): bool {
		return match ( $value ) {
			true, 1, '1', 'true' => true,
			false, 0, '0', 'false' => false,
			default => throw new InvalidArgumentException( 'CPT UI boolean settings must be true/false or 1/0.' ),
		};
	}

	private function text( mixed $value ): string {
		if ( ! is_string( $value ) ) {
			throw new InvalidArgumentException( 'CPT UI text settings must be strings.' );
		}
		return trim( $value );
	}
}
