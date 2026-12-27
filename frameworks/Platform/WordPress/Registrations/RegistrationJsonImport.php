<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/** Convert portable arguments to editor data before canonical validation. */
final class RegistrationJsonImport {

	public const NATIVE_PROVIDERS = [
		'rest_controller_class'           => [ 'WP_REST_Posts_Controller', 'rest_controller', 'wordpress.posts' ],
		'autosave_rest_controller_class'  => [ 'WP_REST_Autosaves_Controller', 'rest_autosave_controller', 'wordpress.autosaves' ],
		'revisions_rest_controller_class' => [ 'WP_REST_Revisions_Controller', 'rest_revisions_controller', 'wordpress.revisions' ],
	];

	private const COMMON = [
		'description',
		'public',
		'hierarchical',
		'publicly_queryable',
		'show_ui',
		'show_in_menu',
		'show_in_nav_menus',
		'show_in_rest',
		'rest_base',
		'rest_namespace',
		'rewrite',
		'query_var',
		'capabilities',
	];

	private const POST_TYPE = [
		'exclude_from_search',
		'show_in_admin_bar',
		'supports',
		'menu_icon',
		'menu_position',
		'has_archive',
		'taxonomies',
		'capability_type',
		'map_meta_cap',
		'can_export',
		'delete_with_user',
		'late_route_registration',
		'template_lock',
	];

	private const TAXONOMY = [
		'show_tagcloud',
		'show_in_quick_edit',
		'show_admin_column',
		'sort',
		'default_term',
		'args',
	];

	/**
	 * @param array<string,mixed> $source
	 * @return array<string,mixed>
	 */
	public static function payload( array $source, RegistrationKind $kind ): array {
		$taxonomy = $kind === RegistrationKind::Taxonomy;
		$fields   = [ 'schemaVersion', 'kind', 'revision', 'key', 'arguments', 'warnings' ];
		if ( $taxonomy ) {
			$fields[] = 'objectTypes';
		}
		$encoded = json_encode( $source, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES, 32 );
		if ( ! is_string( $encoded ) || strlen( $encoded ) > 262144 || array_diff( array_keys( $source ), $fields ) !== []
			|| ( $source['schemaVersion'] ?? null ) !== 1 || ( $source['kind'] ?? null ) !== $kind->value
			|| ! is_string( $source['key'] ?? null ) || ! is_int( $source['revision'] ?? null ) || $source['revision'] < 1 ) {
			throw new InvalidArgumentException( 'Invalid registration export version, type, size or metadata.' );
		}
		if ( ( $source['warnings'] ?? [] ) !== [] ) {
			throw new InvalidArgumentException( 'Review non-portable export warnings before importing this registration.' );
		}
		$args = $source['arguments'] ?? null;
		if ( ! is_array( $args ) || ! is_array( $args['labels'] ?? null ) ) {
			throw new InvalidArgumentException( 'Registration arguments and labels are required.' );
		}
		$labels = $args['labels'];
		unset( $args['labels'] );
		$payload = [
			'name'             => $labels['name'] ?? null,
			'singular_name'    => $labels['singular_name'] ?? null,
			'automatic_labels' => false,
			'labels'           => $labels,
		];
		if ( $taxonomy ) {
			$payload['taxonomy_key'] = $source['key'];
			$payload['object_types'] = $source['objectTypes'] ?? null;
			if ( ( $args['rest_controller_class'] ?? null ) === 'WP_REST_Terms_Controller' ) {
				$payload['runtime_providers']['rest_controller'] = 'wordpress.terms';
				unset( $args['rest_controller_class'] );
			}
			if ( ( $args['meta_box_cb'] ?? null ) === false ) {
				$payload['runtime_providers']['meta_box'] = 'wordpress.disabled';
				unset( $args['meta_box_cb'] );
			}
		} else {
			$payload['post_type_key'] = $source['key'];
			foreach ( self::NATIVE_PROVIDERS as $field => [$class, $target, $provider] ) {
				if ( ( $args[ $field ] ?? null ) === $class ) {
					$payload[ $target ] = $provider;
					unset( $args[ $field ] );
				}
			}
			if ( ( $args['register_meta_box_cb'] ?? null ) === false ) {
				$payload['meta_box_provider'] = 'wordpress.disabled';
				unset( $args['register_meta_box_cb'] );
			}
			if ( isset( $args['template'] ) && is_array( $args['template'] ) && array_is_list( $args['template'] ) ) {
				$payload['template'] = [];
				foreach ( $args['template'] as $block ) {
					if ( ! is_array( $block ) || array_keys( $block ) !== [ 0 ] || ! is_string( $block[0] ) ) {
						throw new InvalidArgumentException( 'Only plain block names are portable.' );
					}
					$payload['template'][] = $block[0];
				}
				unset( $args['template'] );
			}
		}
		$allowed = array_merge( self::COMMON, $taxonomy ? self::TAXONOMY : self::POST_TYPE );
		if ( array_diff( array_keys( $args ), $allowed ) !== [] ) {
			throw new InvalidArgumentException( 'Unsupported registration arguments or executable providers. Review the source.' );
		}
		return $payload + $args;
	}
}
