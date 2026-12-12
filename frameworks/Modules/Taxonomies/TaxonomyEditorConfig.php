<?php

declare(strict_types=1);

namespace WPEssential\Modules\Taxonomies;

use WPEssential\Platform\Admin\Ui\BuilderEditorSchema;
use WPEssential\Platform\WordPress\Registrations\TaxonomyCapabilityAssignments;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Taxonomy data for the same editor used by CPT. No render callbacks or HTML. */
final class TaxonomyEditorConfig {
	/** @param list<array<string,mixed>> $objectTypes @param array<string,mixed> $catalog @return array<string,mixed> */
	public static function make( array $objectTypes, array $catalog, bool $isNew ): array {
		$config = [
			'surface'     => 'taxonomy',
			'title'       => __( 'Add taxonomy', 'wpessential' ),
			'icon'        => 'tag',
			'levelStatus' => __( 'Essential controls are shown: the settings most sites need. Advanced and Expert values you saved stay as they are.', 'wpessential' ),
			'basics'      => [
				[
					'type'        => 'text',
					'id'          => 'wpessential-taxonomy-name',
					'label'       => __( 'Plural name', 'wpessential' ),
					'key'         => 'name',
					'placeholder' => 'Genres',
					'required'    => true,
				],
				[
					'type'        => 'text',
					'id'          => 'wpessential-taxonomy-singular',
					'label'       => __( 'Singular name', 'wpessential' ),
					'key'         => 'singular_name',
					'placeholder' => 'Genre',
					'required'    => true,
				],
				[
					'type'        => 'text',
					'id'          => 'wpessential-taxonomy-key',
					'label'       => __( 'Taxonomy key', 'wpessential' ),
					'key'         => 'taxonomy_key',
					'placeholder' => 'book_genre',
					'required'    => true,
					'help'        => __( 'Filled in from the singular name. Lowercase, up to 32 characters; it cannot change after saving.', 'wpessential' ),
				],
				...self::objectTypes( $objectTypes ),
				[
					'type'  => 'textarea',
					'id'    => 'wpessential-taxonomy-description',
					'label' => __( 'Description', 'wpessential' ),
					'key'   => 'description',
				],
			],
			'options'     => [
				[
					'title'       => __( 'Visibility', 'wpessential' ),
					'description' => __( 'Choose public visibility, REST access, hierarchy and admin columns.', 'wpessential' ),
					'class'       => 'wpessential-cpt-options wpessential-cpt-options--behavior wpe-ui-checks',
					'fields'      => [
						[
							'type'    => 'checkbox',
							'id'      => 'wpessential-taxonomy-public',
							'label'   => __( 'Public', 'wpessential' ),
							'checked' => true,
						],
						[
							'type'    => 'checkbox',
							'id'      => 'wpessential-taxonomy-rest',
							'label'   => __( 'Show in REST API', 'wpessential' ),
							'checked' => true,
						],
						[
							'type'  => 'checkbox',
							'id'    => 'wpessential-taxonomy-hierarchical',
							'label' => __( 'Hierarchical', 'wpessential' ),
						],
						[
							'type'  => 'checkbox',
							'id'    => 'wpessential-taxonomy-admin-column',
							'label' => __( 'Show admin column', 'wpessential' ),
						],
						[
							'type'   => 'group',
							'fields' => [ self::optionalBoolean( 'wpessential-taxonomy-show-ui', __( 'Show Admin UI', 'wpessential' ), 'show_ui' ) ],
						],
					],
				],
				[
					'title'  => __( 'Protection', 'wpessential' ),
					'class'  => 'wpessential-cpt-options wpe-ui-checks',
					'fields' => [
						[
							'type'    => 'select',
							'id'      => 'wpessential-taxonomy-locked',
							'label'   => __( 'Protection', 'wpessential' ),
							'choices' => [
								''       => __( 'Unlocked', 'wpessential' ),
								'locked' => __( 'Locked', 'wpessential' ),
							],
							'help'    => __( 'Locked entries cannot be deleted or moved to the Trash until they are unlocked.', 'wpessential' ),
						],
					],
				],
				[
					'id'     => 'wpessential-taxonomy-labels',
					'title'  => __( 'Customize labels', 'wpessential' ),
					'class'  => 'wpessential-cpt-options wpessential-cpt-options--labels',
					'fields' => self::labels(),
				],
				[
					'id'     => 'wpessential-taxonomy-tier-advanced',
					'title'  => __( 'Advanced visibility & admin policy', 'wpessential' ),
					'class'  => 'wpessential-cpt-options',
					'tier'   => 'advanced',
					'fields' => self::visibility( $catalog ),
				],
				[
					'id'     => 'wpessential-taxonomy-tier-expert',
					'title'  => __( 'Expert controls', 'wpessential' ),
					'class'  => 'wpessential-cpt-options wpessential-cpt-options--expert',
					'tier'   => 'expert',
					'fields' => self::providers( $catalog ),
				],
				[
					'title'  => __( 'Argument schemas', 'wpessential' ),
					'class'  => 'wpessential-cpt-options wpessential-cpt-options--schemas',
					'tier'   => 'expert',
					'fields' => [
						[
							'type'       => 'group',
							'attributes' => [ 'id' => 'wpessential-taxonomy-argument-schemas' ],
							'fields'     => [],
						],
					],
				],
				...self::policies( $catalog ),
			],
			'publishing'  => [
				[
					'type'     => 'select',
					'id'       => 'wpessential-taxonomy-status',
					'label'    => __( 'Status', 'wpessential' ),
					'choices'  => [
						'draft'     => __( 'Draft', 'wpessential' ),
						'published' => __( 'Active', 'wpessential' ),
						'disabled'  => __( 'Inactive', 'wpessential' ),
						'archived'  => __( 'Archived', 'wpessential' ),
					],
					'selected' => 'published',
				],
			],
			'validation'  => [],
			'actions'     => [
				[
					'label'      => __( 'Cancel edit', 'wpessential' ),
					'style'      => 'ghost',
					'attributes' => [
						'id'     => 'wpessential-taxonomy-cancel',
						'hidden' => true,
					],
				],
				[
					'label'      => __( 'Validate', 'wpessential' ),
					'style'      => 'secondary',
					'attributes' => [ 'id' => 'wpessential-taxonomy-validate' ],
				],
				[
					'label'      => __( 'Save taxonomy', 'wpessential' ),
					'style'      => 'primary',
					'attributes' => [
						'type' => 'submit',
						'id'   => 'wpessential-taxonomy-save',
					],
				],
			],
		];

		$tabTitles = [
			__( 'Customize labels', 'wpessential' ) => __( 'Labels', 'wpessential' ),
			__( 'Advanced visibility & admin policy', 'wpessential' ) => __( 'Appearance', 'wpessential' ),
			__( 'Expert controls', 'wpessential' )  => __( 'REST API & editor', 'wpessential' ),
		];
		foreach ( $config['options'] as &$option ) {
			$option['attributes']['data-wpe-editor-tab-title'] = $tabTitles[ $option['title'] ] ?? $option['title'];
			$stateId = match ( $option['id'] ?? '' ) {
				'wpessential-taxonomy-routing-policy' => 'wpessential-taxonomy-routing-policy-state',
				'wpessential-taxonomy-rest-policy' => 'wpessential-taxonomy-rest-policy-state',
				default => '',
			};
			if ( $stateId !== '' ) {
				$option['fields'][] = [
					'type'       => 'message',
					'attributes' => [
						'id'   => $stateId,
						'role' => 'status',
					],
				];
			}
		}
		unset( $option );
		$config['labelEditor'] = self::labelEditor();
		return BuilderEditorSchema::screen( $config );
	}

	/** @return array<string,mixed> */
	private static function labelEditor(): array {
		return [
			'plural' => 'wpessential-taxonomy-name',
			'singular' => 'wpessential-taxonomy-singular',
			'automatic' => 'wpessential-taxonomy-automatic-labels',
			'hierarchical' => 'wpessential-taxonomy-hierarchical',
			'templates' => 'taxonomy',
		];
	}

	/** @return array<string,mixed> */
	private static function optionalBoolean( string $id, string $label, string $field ): array {
		return BuilderEditorSchema::select(
			$id,
			$label,
			[
				'inherit' => __( 'Default / inherit', 'wpessential' ),
				'true'    => __( 'Enabled', 'wpessential' ),
				'false'   => __( 'Disabled', 'wpessential' ),
			],
			'inherit',
			[
				'data-wpessential-taxonomy-optional-bool' => $field,
				'aria-describedby'                        => $id . '-state',
			]
		) + [
			'state' => [
				'id' => $id . '-state',
				'data-wpessential-taxonomy-inheritance-state' => $field,
			],
		];
	}

	/** @return list<array<string,mixed>> */
	private static function visibility( array $catalog ): array {
		$fields = [];
		foreach ( [
			'publicly_queryable' => __( 'Publicly queryable', 'wpessential' ),
			'show_in_menu'       => __( 'Show in menu', 'wpessential' ),
			'show_in_nav_menus'  => __( 'Show in navigation menus', 'wpessential' ),
			'show_tagcloud'      => __( 'Show tag cloud', 'wpessential' ),
			'show_in_quick_edit' => __( 'Show in quick edit', 'wpessential' ),
		] as $key => $label ) {
			$fields[] = self::optionalBoolean( 'wpessential-taxonomy-' . str_replace( '_', '-', $key ), $label, $key );
		}
		return $fields;
	}

	/** @param array<string,mixed> $catalog @return list<array<string,mixed>> */
	private static function providers( array $catalog ): array {
		$fields = [];
		foreach ( [
			'rest_controller'   => __( 'REST controller provider', 'wpessential' ),
			'meta_box'          => __( 'Meta-box provider', 'wpessential' ),
			'meta_box_sanitize' => __( 'Meta-box sanitizer provider', 'wpessential' ),
			'term_count'        => __( 'Term-count provider', 'wpessential' ),
		] as $slot => $label ) {
			if ( $slot === 'rest_controller' ) {
				continue; // Render the controller selector with the REST API policy.
			}
			$id      = 'wpessential-taxonomy-provider-' . str_replace( '_', '-', $slot );
			$choices = [ '' => __( 'WordPress default', 'wpessential' ) ];
			foreach ( $catalog[ $slot ] ?? [] as $entry ) {
				if ( ! is_string( $entry['id'] ?? null ) || $entry['id'] === '' ) {
					continue;
				}
				$available               = ( $entry['available'] ?? false ) === true;
				$choices[ $entry['id'] ] = [
					'label'      => $entry['id'] . ' — ' . ( $available ? __( 'available', 'wpessential' ) : __( 'unavailable', 'wpessential' ) ),
					'attributes' => [
						'disabled' => ! $available,
						'data-wpessential-taxonomy-provider-available' => $available ? 'true' : 'false',
					],
				];
			}
			$fields[] = BuilderEditorSchema::select(
				$id,
				$label,
				$choices,
				'',
				[
					'data-wpessential-taxonomy-runtime-provider' => $slot,
					'aria-describedby' => $id . '-state',
				]
			) + [
				'state' => [
					'id'   => $id . '-state',
					'data-wpessential-taxonomy-provider-state' => $slot,
					'role' => 'status',
				],
			];
		}
		return [
			[
				'type'       => 'group',
				'attributes' => [ 'id' => 'wpessential-taxonomy-runtime-providers' ],
				'fields'     => $fields,
			],
		];
	}

	/** @param array<string,mixed> $catalog @return list<array<string,mixed>> */
	private static function taxonomyRestController( array $catalog ): array {
		$choices = [ '' => __( 'WordPress default', 'wpessential' ) ];
		foreach ( $catalog['rest_controller'] ?? [] as $entry ) {
			if ( ! is_string( $entry['id'] ?? null ) || $entry['id'] === '' ) {
				continue;
			}
			$available = ( $entry['available'] ?? false ) === true;
			$choices[ $entry['id'] ] = [
				'label' => $entry['id'] . ' — ' . ( $available ? __( 'available', 'wpessential' ) : __( 'unavailable', 'wpessential' ) ),
				'attributes' => [
					'disabled' => ! $available,
					'data-wpessential-taxonomy-provider-available' => $available ? 'true' : 'false',
				],
			];
		}
		$choices['_custom'] = __( 'Custom class…', 'wpessential' );
		return [
			BuilderEditorSchema::select(
				'wpessential-taxonomy-provider-rest-controller',
				__( 'Controller Class', 'wpessential' ),
				$choices,
				'',
				[
					'data-wpessential-taxonomy-runtime-provider' => 'rest_controller',
					'data-wpe-taxonomy-rest-controller-select' => '',
				],
				__( 'Select a registered provider or enter a custom class name.', 'wpessential' )
			),
			BuilderEditorSchema::input(
				'wpessential-taxonomy-rest-controller-custom',
				__( 'Custom Controller Class', 'wpessential' ),
				[
					'placeholder' => 'Vendor\\Taxonomy_Controller',
					'autocomplete' => 'off',
					'data-wpe-taxonomy-rest-controller-custom' => '',
				],
				__( 'Use a fully qualified PHP class implementing WP_REST_Controller.', 'wpessential' )
			),
		];
	}

	private static function capabilitySelect( string $id, string $label, string $default ): array {
		$options = [
			'' => __( 'WordPress default', 'wpessential' ),
		];
		$existing = [ $default => true ];
		if ( function_exists( 'wp_roles' ) ) {
			foreach ( wp_roles()->roles as $role ) {
				foreach ( array_keys( $role['capabilities'] ?? [] ) as $capability ) {
					if ( is_string( $capability ) && preg_match( '/^[a-zA-Z0-9_-]{1,64}$/D', $capability ) === 1 ) {
						$existing[ $capability ] = true;
					}
				}
			}
		}
		ksort( $existing );
		foreach ( array_keys( $existing ) as $capability ) {
			$options[ $capability ] = $capability === $default
				? $capability . ' — ' . __( 'WordPress default', 'wpessential' )
				: $capability;
		}
		$options['custom'] = __( 'Custom capability…', 'wpessential' );
		return [
			BuilderEditorSchema::select(
				$id,
				$label,
				$options,
				'',
				[
					'data-wpe-tax-capability-select' => '',
					'data-wpe-tax-capability-default' => $default,
				],
				__( 'Choose a WordPress capability or enter a custom capability name.', 'wpessential' )
			),
			BuilderEditorSchema::input(
				$id . '-custom',
				// translators: %s is the taxonomy capability field label.
				sprintf( __( 'Custom %s capability', 'wpessential' ), strtolower( $label ) ),
				[
					'maxlength' => 64,
					'autocomplete' => 'off',
					'data-wpe-tax-capability-custom' => '',
				]
			),
		];
	}

	/** @return list<array<string,mixed>> */
	private static function capabilityAssignments(): array {
		$capabilities = array_combine( TaxonomyCapabilityAssignments::KEYS, array_map( 'ucwords', str_replace( '_', ' ', TaxonomyCapabilityAssignments::KEYS ) ) );
		$roles = function_exists( 'wp_roles' ) ? array_map( 'translate_user_role', wp_roles()->get_names() ) : [];
		$users = [];
		if ( current_user_can( 'list_users' ) ) {
			foreach (
				get_users(
					[
						'fields' => [ 'ID', 'display_name' ],
						'orderby' => 'display_name',
					]
				) as $user
			) {
				$users[ (string) $user->ID ] = $user->display_name . ' (#' . $user->ID . ')';
			}
		}
		return [
			BuilderEditorSchema::assignments( 'roles', __( 'Role-based capabilities', 'wpessential' ), __( 'Role', 'wpessential' ), $roles, $capabilities ),
			BuilderEditorSchema::assignments( 'users', __( 'User-based capabilities', 'wpessential' ), __( 'User', 'wpessential' ), $users, $capabilities ),
		];
	}

	/** @return list<array<string,mixed>> */
	private static function labels(): array {
		$labels = [];
		foreach ( self::labelFields() as $key => $label ) {
			$labels[] = [
				'id' => 'wpessential-taxonomy-label-' . str_replace( '_', '-', $key ),
				'key' => $key,
				'label' => $label . ' (' . $key . ')',
				'wrapperAttributes' => [ 'data-wpessential-taxonomy-label-row' => $key ],
				'generation' => TaxonomyLabelPolicy::generationMode( $key ),
				'attributes' => [
					'data-wpessential-taxonomy-label-field' => $key,
					'data-wpessential-taxonomy-label-generation' => TaxonomyLabelPolicy::generationMode( $key ),
				],
			];
		}
		$fields = BuilderEditorSchema::labels( self::labelEditor(), $labels );
		return $fields;
	}

	/** @param list<array<string,mixed>> $objectTypes @return list<array<string,mixed>> */
	private static function objectTypes( array $objectTypes ): array {
		$options = [];
		foreach ( $objectTypes as $objectType ) {
			$key    = $objectType['key'];
			$source = $objectType['source'] === 'wpessential' ? __( 'WPEssential', 'wpessential' ) : __( 'WordPress/runtime', 'wpessential' );
			$status = $objectType['runtime_registered']
				? __( 'registered', 'wpessential' )
				/* translators: %s: definition status. */
				: sprintf( __( 'definition status: %s', 'wpessential' ), $objectType['status'] );
			$options[ $key ] = $objectType['label'] . ' (' . $key . '; ' . $source . '; ' . $status . ')';
		}
		return [
			BuilderEditorSchema::select(
				'wpessential-taxonomy-object-types',
				__( 'Linked post types', 'wpessential' ),
				$options,
				'post',
				[
					'multiple'             => true,
					'data-wpe-multiselect' => true,
					'data-wpe-search'      => true,
					'data-wpessential-taxonomy-object-types' => true,
				],
				__( 'Search and select one or more post types for this taxonomy.', 'wpessential' )
			),
			BuilderEditorSchema::input( 'wpessential-taxonomy-object-types-extra', __( 'Additional/external post type keys', 'wpessential' ), [ 'placeholder' => 'external_book, legacy_item' ], __( 'Comma-separated keys for post types not listed above.', 'wpessential' ) ),
		];
	}

	/** @param array<string,mixed> $catalog @return list<array<string,mixed>> */
	private static function policies( array $catalog ): array {
		$policies = [
			[
				'id'          => 'wpessential-taxonomy-rest-policy',
				'title'       => __( 'REST API', 'wpessential' ),
				'description' => __( 'The “Show in REST API” control remains the exposure switch. Set the REST base and namespace, then choose a registered controller or enter an available custom WP_REST_Controller class.', 'wpessential' ),
				'tier'        => 'advanced',
				'fields'      => [
					BuilderEditorSchema::input( 'wpessential-taxonomy-rest-base', __( 'REST base', 'wpessential' ), [ 'placeholder' => 'genres' ], __( 'Leave blank for the WordPress default taxonomy key. Use a safe lowercase route segment only.', 'wpessential' ) ),
					BuilderEditorSchema::input( 'wpessential-taxonomy-rest-namespace', __( 'REST namespace', 'wpessential' ), [ 'placeholder' => 'wp/v2' ], __( 'Leave blank for the WordPress default wp/v2 namespace. Custom values must be versioned safe paths such as acme/v1.', 'wpessential' ) ),
					...self::taxonomyRestController( $catalog ),
				],
			],
			[
				'id'          => 'wpessential-taxonomy-routing-policy',
				'title'       => __( 'Rewrite & query variable policy', 'wpessential' ),
				'description' => __( 'These controls author only the canonical WordPress rewrite and query_var fields. Validate to preview the effective path and collision warnings. Saving does not flush rewrite rules.', 'wpessential' ),
				'tier'        => 'expert',
				'fields'      => [
					BuilderEditorSchema::select(
						'wpessential-taxonomy-rewrite-mode',
						__( 'Rewrite mode', 'wpessential' ),
						[
							''       => __( 'Default / WordPress', 'wpessential' ),
							'true'   => __( 'Enabled', 'wpessential' ),
							'false'  => __( 'Disabled', 'wpessential' ),
							'custom' => __( 'Custom options', 'wpessential' ),
						],
						'',
						[],
						__( 'Default removes the authored override and uses WordPress taxonomy defaults. Custom enables only the typed options below.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-permalink-mode',
						__( 'URL format', 'wpessential' ),
						[
							''          => __( 'Default: /genre/fiction/', 'wpessential' ),
							'hide_base' => __( 'Hide the base: /fiction/', 'wpessential' ),
						],
						'',
						[],
						__( 'Hide the base to use /fiction/ instead of /genre/fiction/. A page or post with the same name always wins.', 'wpessential' )
					),
					BuilderEditorSchema::input( 'wpessential-taxonomy-rewrite-slug', __( 'Rewrite slug', 'wpessential' ), [ 'placeholder' => 'library/genre' ], __( 'Used only in Custom mode. Safe lowercase path segments are allowed, including nested paths.', 'wpessential' ) ),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-rewrite-with-front',
						__( 'Use front base', 'wpessential' ),
						[
							''      => __( 'Default', 'wpessential' ),
							'true'  => __( 'Enabled', 'wpessential' ),
							'false' => __( 'Disabled', 'wpessential' ),
						],
						'',
						[],
						__( 'Used only in Custom mode. Default leaves with_front absent from the typed rewrite map.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-rewrite-hierarchical',
						__( 'Rewrite path hierarchy', 'wpessential' ),
						[
							''      => __( 'Default', 'wpessential' ),
							'true'  => __( 'Enabled', 'wpessential' ),
							'false' => __( 'Disabled', 'wpessential' ),
						],
						'',
						[],
						__( 'Used only in Custom mode. This controls hierarchical URL paths, not whether the taxonomy itself is hierarchical.', 'wpessential' )
					),
					BuilderEditorSchema::input(
						'wpessential-taxonomy-rewrite-ep-mask',
						__( 'Endpoint mask', 'wpessential' ),
						[
							'type'      => 'number',
							'min'       => '0',
							'step'      => '1',
							'inputmode' => 'numeric',
						],
						__( 'Used only in Custom mode. Optional non-negative WordPress endpoint mask integer.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-query-var-mode',
						__( 'Query variable mode', 'wpessential' ),
						[
							''       => __( 'Default / WordPress', 'wpessential' ),
							'true'   => __( 'Enabled with taxonomy key', 'wpessential' ),
							'false'  => __( 'Disabled', 'wpessential' ),
							'custom' => __( 'Custom name', 'wpessential' ),
						],
						'',
						[],
						__( 'Default removes the authored override. Custom uses the safe machine name below.', 'wpessential' )
					),
					BuilderEditorSchema::input( 'wpessential-taxonomy-query-var-name', __( 'Custom query variable name', 'wpessential' ), [ 'placeholder' => 'library_genre' ], __( 'Used only in Custom mode. Lowercase letters, numbers, dashes and underscores; maximum 64 characters.', 'wpessential' ) ),
				],
			],
			[
				'id'          => 'wpessential-taxonomy-runtime-defaults',
				'title'       => __( 'Defaults', 'wpessential' ),
				'description' => __( 'These controls author only existing canonical Taxonomy fields. Blank or Default values remove the authored override. Term ordering itself remains owned by Content Order.', 'wpessential' ),
				'tier'        => 'expert',
				'fields'      => [
					BuilderEditorSchema::input( 'wpessential-taxonomy-default-term-name', __( 'Default term name', 'wpessential' ), [ 'placeholder' => 'General' ], __( 'Optional. WordPress may create this term when the taxonomy is registered. A name is required whenever default-term details are authored.', 'wpessential' ) ),
					BuilderEditorSchema::input( 'wpessential-taxonomy-default-term-slug', __( 'Default term slug', 'wpessential' ), [ 'placeholder' => 'general' ], __( 'Optional lowercase machine slug for the default term.', 'wpessential' ) ),
					BuilderEditorSchema::input( 'wpessential-taxonomy-default-term-description', __( 'Default term description', 'wpessential' ), [], __( 'Optional description stored with the default term.', 'wpessential' ) ),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-sort',
						__( 'Preserve object-term sort order', 'wpessential' ),
						[
							'inherit' => __( 'Default / disabled', 'wpessential' ),
							'true'    => __( 'Enabled', 'wpessential' ),
							'false'   => __( 'Explicitly disabled', 'wpessential' ),
						],
						'inherit',
						[],
						__( 'Default removes the authored sort key. This does not create a persistent term-ordering engine.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-args-orderby',
						__( 'Object-term order by', 'wpessential' ),
						[
							''            => __( 'Default', 'wpessential' ),
							'name'        => __( 'Name', 'wpessential' ),
							'slug'        => __( 'Slug', 'wpessential' ),
							'term_group'  => __( 'Term group', 'wpessential' ),
							'term_id'     => __( 'Term ID', 'wpessential' ),
							'id'          => __( 'ID', 'wpessential' ),
							'description' => __( 'Description', 'wpessential' ),
							'parent'      => __( 'Parent', 'wpessential' ),
							'term_order'  => __( 'Term order', 'wpessential' ),
							'count'       => __( 'Count', 'wpessential' ),
							'include'     => __( 'Include order', 'wpessential' ),
							'none'        => __( 'None', 'wpessential' ),
						],
						'',
						[],
						__( 'Optional allowlisted wp_get_object_terms() ordering field.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-args-order',
						__( 'Object-term order direction', 'wpessential' ),
						[
							''     => __( 'Default', 'wpessential' ),
							'ASC'  => __( 'Ascending', 'wpessential' ),
							'DESC' => __( 'Descending', 'wpessential' ),
						],
						'',
						[],
						__( 'Optional direction used only with the bounded object-term argument map.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-args-fields',
						__( 'Object-term fields mode', 'wpessential' ),
						[
							''                   => __( 'Default', 'wpessential' ),
							'all'                => __( 'All term objects', 'wpessential' ),
							'all_with_object_id' => __( 'All with object ID', 'wpessential' ),
							'ids'                => __( 'Term IDs', 'wpessential' ),
							'tt_ids'             => __( 'Term taxonomy IDs', 'wpessential' ),
							'names'              => __( 'Names', 'wpessential' ),
							'slugs'              => __( 'Slugs', 'wpessential' ),
						],
						'',
						[],
						__( 'Optional allowlisted result shape for wp_get_object_terms().', 'wpessential' )
					),
				],
			],
			[
				'id'     => 'wpessential-taxonomy-capability-policy',
				'title'  => __( 'Capability Map', 'wpessential' ),
				'tier'   => 'expert',
				'fields' => [
					self::capabilitySelect(
						'wpessential-taxonomy-capability-manage-terms',
						__( 'Manage terms capability', 'wpessential' ),
						'manage_categories'
					),
					self::capabilitySelect(
						'wpessential-taxonomy-capability-edit-terms',
						__( 'Edit terms capability', 'wpessential' ),
						'manage_categories'
					),
					self::capabilitySelect(
						'wpessential-taxonomy-capability-delete-terms',
						__( 'Delete terms capability', 'wpessential' ),
						'manage_categories'
					),
					self::capabilitySelect(
						'wpessential-taxonomy-capability-assign-terms',
						__( 'Assign terms capability', 'wpessential' ),
						'edit_posts'
					),
					...self::capabilityAssignments(),
					[
						'type'       => 'message',
						'attributes' => [
							'id'   => 'wpessential-taxonomy-capability-policy-state',
							'role' => 'status',
						],
					],
				],
			],
		];
		usort( $policies, static fn ( array $left, array $right ): int => ( ( $left['title'] ?? '' ) === __( 'Defaults', 'wpessential' ) ? 1 : 0 ) <=> ( ( $right['title'] ?? '' ) === __( 'Defaults', 'wpessential' ) ? 1 : 0 ) );
		return $policies;
	}
	private static function labelFields(): array {
		$labels = [
			'name'                       => __( 'Plural name', 'wpessential' ),
			'singular_name'              => __( 'Singular name', 'wpessential' ),
			'menu_name'                  => __( 'Menu name', 'wpessential' ),
			'search_items'               => __( 'Search items', 'wpessential' ),
			'popular_items'              => __( 'Popular items', 'wpessential' ),
			'all_items'                  => __( 'All items', 'wpessential' ),
			'parent_item'                => __( 'Parent item', 'wpessential' ),
			'parent_item_colon'          => __( 'Parent item with colon', 'wpessential' ),
			'name_field_description'     => __( 'Name field description', 'wpessential' ),
			'slug_field_description'     => __( 'Slug field description', 'wpessential' ),
			'parent_field_description'   => __( 'Parent field description', 'wpessential' ),
			'desc_field_description'     => __( 'Description field description', 'wpessential' ),
			'edit_item'                  => __( 'Edit item', 'wpessential' ),
			'view_item'                  => __( 'View item', 'wpessential' ),
			'update_item'                => __( 'Update item', 'wpessential' ),
			'add_new_item'               => __( 'Add new item', 'wpessential' ),
			'new_item_name'              => __( 'New item name', 'wpessential' ),
			'template_name'              => __( 'Template name', 'wpessential' ),
			'separate_items_with_commas' => __( 'Separate items with commas', 'wpessential' ),
			'add_or_remove_items'        => __( 'Add or remove items', 'wpessential' ),
			'choose_from_most_used'      => __( 'Choose from most used', 'wpessential' ),
			'not_found'                  => __( 'Not found', 'wpessential' ),
			'no_terms'                   => __( 'No terms', 'wpessential' ),
			'filter_by_item'             => __( 'Filter by item', 'wpessential' ),
			'items_list_navigation'      => __( 'Items list navigation', 'wpessential' ),
			'items_list'                 => __( 'Items list', 'wpessential' ),
			'most_used'                  => __( 'Most used', 'wpessential' ),
			'back_to_items'              => __( 'Back to items', 'wpessential' ),
			'item_link'                  => __( 'Item link', 'wpessential' ),
			'item_link_description'      => __( 'Item link description', 'wpessential' ),
		];

		$ordered = [];
		foreach ( TaxonomyLabelPolicy::overrideKeys() as $key ) {
			$ordered[ $key ] = $labels[ $key ] ?? ucwords( str_replace( '_', ' ', $key ) );
		}
		return $ordered;
	}
}
