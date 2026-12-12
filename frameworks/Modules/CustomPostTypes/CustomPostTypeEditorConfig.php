<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomPostTypes;

use WPEssential\Platform\Admin\Ui\BuilderEditorSchema;
use WPEssential\Platform\WordPress\Registrations\PostTypeRestProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\PostTypeCapabilityAssignments;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** CPT data for the shared editor; no module-owned markup. */
final class CustomPostTypeEditorConfig {

	/** @param array<string,string> $menuChoices @param list<array<string,mixed>> $providerCatalog @param list<string> $icons @return array<string,mixed> */
	public static function make( array $menuChoices, array $providerCatalog, array $icons ): array {
		$config = [
			'surface'     => 'cpt',
			'title'       => __( 'Add custom post type', 'wpessential' ),
			'icon'        => 'file',
			'levelStatus' => __( 'Essential controls are shown: the settings most sites need. Advanced and Expert values you saved stay as they are.', 'wpessential' ),
			'basics'      => [
				[
					'type'        => 'text',
					'id'          => 'wpessential-cpt-name',
					'label'       => __( 'Plural name', 'wpessential' ),
					'key'         => 'name',
					'placeholder' => 'Books',
					'required'    => true,
					'help'        => __( 'The plural name shown for this post type in the WordPress admin.', 'wpessential' ),
					'attributes'  => [ 'data-wpe-counter-target' => '20' ],
				],
				[
					'type'        => 'text',
					'id'          => 'wpessential-cpt-singular',
					'label'       => __( 'Singular name', 'wpessential' ),
					'key'         => 'singular_name',
					'placeholder' => 'Book',
					'required'    => true,
					'help'        => __( 'The singular name used when referring to one item of this post type.', 'wpessential' ),
					'attributes'  => [ 'data-wpe-counter-target' => '20' ],
				],
				[
					'type'        => 'text',
					'id'          => 'wpessential-cpt-key',
					'label'       => __( 'Post type key', 'wpessential' ),
					'key'         => 'post_type_key',
					'placeholder' => 'book',
					'required'    => true,
					'help'        => __( 'Generated from the singular name. You can edit the key; changing a saved key requires a content migration.', 'wpessential' ),
				],
				[
					'type'  => 'textarea',
					'id'    => 'wpessential-cpt-description',
					'label' => __( 'Description', 'wpessential' ),
					'key'   => 'description',
					'help'  => __( 'Optional summary describing what this post type is used for.', 'wpessential' ),
				],
			],
			'options'     => [
				[
					'title'       => __( 'Behavior', 'wpessential' ),
					'description' => __( 'Choose public visibility, REST access, hierarchy and archive behavior.', 'wpessential' ),
					'class'       => 'wpessential-cpt-options wpessential-cpt-options--behavior wpe-ui-checks',
					'fields'      => [
						[
							'type'    => 'checkbox',
							'id'      => 'wpessential-cpt-public',
							'label'   => __( 'Public', 'wpessential' ),
							'checked' => true,
						],
						[
							'type'    => 'checkbox',
							'id'      => 'wpessential-cpt-rest',
							'label'   => __( 'Show in REST API', 'wpessential' ),
							'checked' => true,
						],
						[
							'type'  => 'checkbox',
							'id'    => 'wpessential-cpt-hierarchical',
							'label' => __( 'Hierarchical', 'wpessential' ),
						],
						[
							'type'  => 'checkbox',
							'id'    => 'wpessential-cpt-archive',
							'label' => __( 'Has archive', 'wpessential' ),
						],
					],
				],
				[
					'title'       => __( 'Editor supports', 'wpessential' ),
					'description' => __( 'Choose the controls available when editing an item of this post type.', 'wpessential' ),
					'class'       => 'wpessential-cpt-options wpessential-cpt-options--checkbox-grid wpessential-cpt-options--supports wpe-ui-checks',
					'fields'      => [
						[
							'type'    => 'editor-supports',
							'choices' => self::supports(),
						],
					],
				],
				[
					'title'  => __( 'Protection', 'wpessential' ),
					'class'  => 'wpessential-cpt-options wpe-ui-checks',
					'fields' => [
						[
							'type'    => 'select',
							'id'      => 'wpessential-cpt-locked',
							'label'   => __( 'Protection', 'wpessential' ),
							'choices' => [
								''       => __( 'Unlocked', 'wpessential' ),
								'locked' => __( 'Locked', 'wpessential' ),
							],
							'help'    => __( 'Locked entries cannot be deleted or moved to the Trash until they are unlocked.', 'wpessential' ),
						],
					],
				],
				...self::advanced( $menuChoices, $providerCatalog, $icons ),
			],
			'auxiliary'   => [
				[
					'type'       => 'group',
					'fields'     => [],
					'attributes' => [
						'id'     => 'wpessential-cpt-support-argument-schemas',
						'class'  => 'wpessential-cpt-support-argument-schemas',
						'hidden' => true,
					],
				],
			],
			'publishing'  => [
				[
					'type'    => 'select',
					'id'      => 'wpessential-cpt-status',
					'selected' => 'published',
					'label'   => __( 'Status', 'wpessential' ),
					'choices' => [
						'draft'     => __( 'Draft', 'wpessential' ),
						'published' => __( 'Active', 'wpessential' ),
						'disabled'  => __( 'Inactive', 'wpessential' ),
						'archived'  => __( 'Archived', 'wpessential' ),
					],
				],
			],
			'validation'  => [ 'effectiveArgs' => __( 'Effective register_post_type() arguments', 'wpessential' ) ],
			'actions'     => [
				[
					'label'      => __( 'Cancel edit', 'wpessential' ),
					'style'      => 'ghost',
					'attributes' => [
						'id'     => 'wpessential-cpt-cancel',
						'hidden' => true,
					],
				],
				[
					'label'      => __( 'Validate', 'wpessential' ),
					'style'      => 'secondary',
					'attributes' => [ 'id' => 'wpessential-cpt-validate' ],
				],
				[
					'label'      => __( 'Save custom post type', 'wpessential' ),
					'style'      => 'primary',
					'attributes' => [
						'type' => 'submit',
						'id'   => 'wpessential-cpt-save',
					],
				],
			],
		];

		$tabTitles = [
			__( 'Behavior', 'wpessential' )          => __( 'Visibility', 'wpessential' ),
			__( 'Editor supports', 'wpessential' )   => __( 'Supports', 'wpessential' ),
			__( 'Where it appears', 'wpessential' )  => __( 'Appearance', 'wpessential' ),
			__( 'Web address', 'wpessential' )       => __( 'Permalink', 'wpessential' ),
			__( 'Permissions, export & REST', 'wpessential' ) => __( 'Permissions', 'wpessential' ),
			__( 'REST controllers', 'wpessential' )  => __( 'REST API Controllers', 'wpessential' ),
			__( 'Meta-box provider', 'wpessential' ) => __( 'Custom Fields', 'wpessential' ),
		];
		foreach ( $config['options'] as &$option ) {
			$option['attributes']['data-wpe-editor-tab-title'] = $tabTitles[ $option['title'] ] ?? $option['title'];
			if ( $option['title'] === __( 'REST controllers', 'wpessential' ) ) {
				$option['visibility'] = [
					'field'  => 'wpessential-cpt-rest',
					'values' => [ true ],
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
			'plural' => 'wpessential-cpt-name',
			'singular' => 'wpessential-cpt-singular',
			'automatic' => 'wpessential-cpt-opt-automatic_labels',
			'hierarchical' => 'wpessential-cpt-hierarchical',
			'templates' => 'cpt',
			'automaticAttributes' => [
				'data-wpessential-cpt-opt' => 'automatic_labels',
				'data-kind'                => 'tri',
			],
		];
	}

	/** @return array<string,string> */
	private static function supports(): array {
		return [
			'title'           => __( 'Title', 'wpessential' ),
			'editor'          => __( 'Editor', 'wpessential' ),
			'thumbnail'       => __( 'Featured image', 'wpessential' ),
			'excerpt'         => __( 'Excerpt', 'wpessential' ),
			'custom-fields'   => __( 'Custom fields', 'wpessential' ),
			'comments'        => __( 'Comments', 'wpessential' ),
			'revisions'       => __( 'Revisions', 'wpessential' ),
			'page-attributes' => __( 'Page attributes', 'wpessential' ),
			'author'          => __( 'Author', 'wpessential' ),
			'trackbacks'      => __( 'Trackbacks', 'wpessential' ),
			'post-formats'    => __( 'Post formats', 'wpessential' ),
			'autosave'        => __( 'Autosave', 'wpessential' ),
		];
	}

	/** @param array<string,string> $menuChoices @param list<array<string,mixed>> $providerCatalog @param list<string> $icons @return list<array<string,mixed>> */
	private static function advanced( array $menuChoices, array $providerCatalog, array $icons ): array {
		$tri      = static fn ( string $key, string $label, string $help = '' ): array => BuilderEditorSchema::select(
			'wpessential-cpt-opt-' . $key,
			$label,
			[
				''      => __( 'Default (WordPress)', 'wpessential' ),
				'true'  => __( 'Yes', 'wpessential' ),
				'false' => __( 'No', 'wpessential' ),
			],
			'',
			[
				'data-wpessential-cpt-opt' => $key,
				'data-kind'                => 'tri',
			],
			$help
		);
		$text     = static fn ( string $key, string $label, string $placeholder = '', string $help = '', string $kind = 'text' ): array => BuilderEditorSchema::input(
			'wpessential-cpt-opt-' . $key,
			$label,
			[
				'type'                     => $kind === 'int' ? 'number' : 'text',
				'min'                      => $kind === 'int' ? '0' : null,
				'max'                      => $kind === 'int' ? '999' : null,
				'placeholder'              => $placeholder,
				'data-wpessential-cpt-opt' => $key,
				'data-kind'                => $kind,
			],
			$help
		);
		$boolText = static fn ( string $key, string $label, string $customLabel, string $placeholder, string $help = '' ): array => [
			BuilderEditorSchema::select(
				'wpessential-cpt-opt-' . $key,
				$label,
				[
					''       => __( 'Default (WordPress)', 'wpessential' ),
					'true'   => __( 'Yes', 'wpessential' ),
					'false'  => __( 'No', 'wpessential' ),
					'custom' => $customLabel,
				],
				'',
				[
					'data-wpessential-cpt-opt' => $key,
					'data-kind'                => 'bool-text',
				],
				$help
			),
			BuilderEditorSchema::input(
				'wpessential-cpt-opt-' . $key . '-custom',
				$customLabel,
				[
					'placeholder'                     => $placeholder,
					'data-wpessential-cpt-opt-custom' => $key,
				]
			),
		];
		$section  = static function ( string $tier, string $title, string $desc, array $fields ): array {
			return compact( 'tier', 'title', 'fields' ) + [ 'description' => $desc ];
		};

		$yesNo = [
			''      => __( 'Default', 'wpessential' ),
			'true'  => __( 'Yes', 'wpessential' ),
			'false' => __( 'No', 'wpessential' ),
		];

		$iconPicker = [
			'type'    => 'icon-picker',
			'choices' => $icons,
		];

		// Advanced: where it appears.
		$sections[] = $section(
			'advanced',
			__( 'Where it appears', 'wpessential' ),
			__( 'The admin menu, navigation menus, the admin bar and site search.', 'wpessential' ),
			[
				$iconPicker,
				[
					'type'       => 'hidden',
					'id'         => 'wpessential-cpt-opt-menu_icon',
					'attributes' => [
						'data-wpessential-cpt-opt' => 'menu_icon',
						'data-kind'                => 'text',
					],
				],
				$tri( 'show_ui', __( 'Show admin screens', 'wpessential' ), __( 'The list and edit screens in the dashboard.', 'wpessential' ) ),
				BuilderEditorSchema::select(
					'wpessential-cpt-opt-show_in_menu',
					__( 'Place under menu', 'wpessential' ),
					$menuChoices,
					'',
					[
						'data-wpessential-cpt-opt' => 'show_in_menu',
						'data-kind'                => 'menu-parent',
					],
					__( 'Choose the existing WordPress admin menu where people will find this post type. Choose No menu to keep its screens accessible without a sidebar item.', 'wpessential' )
				),
				$tri( 'show_in_nav_menus', __( 'Available in navigation menus', 'wpessential' ) ),
				$tri( 'show_in_admin_bar', __( 'Show in the admin bar "New" menu', 'wpessential' ) ),
				$tri( 'exclude_from_search', __( 'Exclude from front-end search', 'wpessential' ) ),
				$tri( 'publicly_queryable', __( 'Publicly queryable', 'wpessential' ), __( 'Off hides single pages and archives from visitors while keeping the admin screens.', 'wpessential' ) ),
			]
		);

		$rewriteOptions = [];
		foreach ( [
			'with_front' => __( 'Prefix with the permalink front base', 'wpessential' ),
			'feeds'      => __( 'Feed permalinks', 'wpessential' ),
			'pages'      => __( 'Paged permalinks', 'wpessential' ),
		] as $key => $label ) {
			$rewriteOptions[] = BuilderEditorSchema::select( 'wpessential-cpt-rewrite-' . $key, $label, $yesNo, '', [ 'data-wpessential-cpt-rewrite' => $key ], __( 'Used when Pretty permalinks is Custom.', 'wpessential' ) );
		}

		// Advanced: web address.
		$sections[] = $section(
			'advanced',
			__( 'Web address', 'wpessential' ),
			__( 'How the archive and single pages are reached, for example /books/ and /books/my-book/.', 'wpessential' ),
			[
				BuilderEditorSchema::input(
					'wpessential-cpt-archive-slug',
					__( 'Archive slug', 'wpessential' ),
					[ 'placeholder' => 'books' ],
					__( 'Used when "Has archive" is on; empty uses the post type key.', 'wpessential' )
				),
				BuilderEditorSchema::select(
					'wpessential-cpt-opt-rewrite',
					__( 'Pretty permalinks', 'wpessential' ),
					[
						''       => __( 'Default (on, key as slug)', 'wpessential' ),
						'false'  => __( 'Off', 'wpessential' ),
						'custom' => __( 'Custom', 'wpessential' ),
					],
					'',
					[
						'data-wpessential-cpt-opt' => 'rewrite',
						'data-kind'                => 'rewrite',
					]
				),
				BuilderEditorSchema::input(
					'wpessential-cpt-rewrite-slug',
					__( 'Permalink slug', 'wpessential' ),
					[
						'placeholder'                  => 'library/books',
						'data-wpessential-cpt-rewrite' => 'slug',
					],
					__( 'Used when Pretty permalinks is Custom.', 'wpessential' )
				),
				BuilderEditorSchema::select(
					'wpessential-cpt-opt-permalink',
					__( 'URL format', 'wpessential' ),
					[
						''          => __( 'Default: /books/my-book/', 'wpessential' ),
						'hide_base' => __( 'Hide the base: /my-book/', 'wpessential' ),
						'custom'    => __( 'Custom pattern', 'wpessential' ),
					],
					'',
					[
						'data-wpessential-cpt-opt' => 'permalink',
						'data-kind'                => 'permalink',
					],
					__( 'Like Settings → Permalinks. With the base hidden, a page or post with the same name always wins.', 'wpessential' )
				),
				BuilderEditorSchema::input(
					'wpessential-cpt-permalink-pattern',
					__( 'URL pattern', 'wpessential' ),
					[ 'placeholder' => 'books/%book_genre%/%postname%' ],
					__( 'End with the post name tag. Tags you can use:', 'wpessential' ) . ' %postname% %year% %monthnum% %day% %author% %your_taxonomy_key%'
				),
				$rewriteOptions,
				$boolText( 'query_var', __( 'Query variable', 'wpessential' ), __( 'Custom query variable', 'wpessential' ), 'book' ),
				[
					'type'       => 'message',
					'label'      => __( 'Example URL preview', 'wpessential' ),
					'attributes' => [
						'data-wpessential-cpt-url-preview' => '',
						'aria-live'                        => 'polite',
					],
				],
			]
		);

		$taxonomies = [];
		foreach ( function_exists( 'get_taxonomies' ) ? get_taxonomies( [ 'show_ui' => true ], 'objects' ) : [] as $taxonomy ) {
			$taxonomies[] = [
				'type'       => 'checkbox',
				'id'         => 'wpessential-cpt-taxonomy-' . $taxonomy->name,
				'label'      => (string) $taxonomy->label . ' (' . $taxonomy->name . ')',
				'switch'     => false,
				'attributes' => [ 'data-wpessential-cpt-taxonomy' => $taxonomy->name ],
			];
		}
		$sections[] = $section(
			'advanced',
			__( 'Taxonomies', 'wpessential' ),
			__( 'Categories, tags or your own taxonomies to use with this post type.', 'wpessential' ),
			[
				[
					'type'   => 'group',
					'class'  => 'wpe-ui-checks wpessential-cpt-taxonomy-grid',
					'fields' => $taxonomies,
				],
			]
		);

		$labelConfig = self::labelEditor();
		$labelFields = [];
		foreach ( CustomPostTypeDefinitionProjector::LABEL_KEYS as $key ) {
			$labelFields[] = [
				'id' => 'wpessential-cpt-label-' . $key,
				'key' => $key,
				'label' => ucfirst( str_replace( '_', ' ', $key ) ),
				'generation' => $key === 'parent_item_colon' ? 'hierarchical' : 'common',
				'attributes' => [ 'data-wpessential-cpt-label' => $key ],
			];
		}
		$labels = BuilderEditorSchema::labels( $labelConfig, $labelFields );

		$sections[] = $section(
			'advanced',
			__( 'Labels', 'wpessential' ),
			__( 'The words WordPress shows for this post type. Generated labels follow the names; explicit text overrides generation. Reset returns to the selected default.', 'wpessential' ),
			[ $labels ]
		);

		$sections[] = $section(
			'advanced',
			__( 'Permissions, export & REST', 'wpessential' ),
			__( 'Who can edit, what happens on export or when a user is deleted, and the REST address.', 'wpessential' ),
			[
				BuilderEditorSchema::select(
					'wpessential-cpt-opt-capability_type',
					__( 'Capability type (singular)', 'wpessential' ),
					[
						''           => __( 'Default: Post', 'wpessential' ),
						'post'       => __( 'Post', 'wpessential' ),
						'page'       => __( 'Page', 'wpessential' ),
						'attachment' => __( 'Attachment', 'wpessential' ),
						'custom'     => __( 'Custom capability type', 'wpessential' ),
					],
					'post',
					[
						'data-wpessential-cpt-opt' => 'capability_type',
						'data-kind'                => 'capability-type',
					],
					__( 'Empty uses the same permissions as Posts.', 'wpessential' )
				),
				BuilderEditorSchema::input(
					'wpessential-cpt-capability-custom',
					__( 'Custom singular capability', 'wpessential' ),
					[ 'placeholder' => 'book' ],
					__( 'Only used when Custom capability type is selected.', 'wpessential' )
				),
				BuilderEditorSchema::input(
					'wpessential-cpt-capability-plural',
					__( 'Capability type (plural)', 'wpessential' ),
					[ 'placeholder' => 'books' ],
					__( 'Optional. Empty adds an "s".', 'wpessential' )
				),
				$tri( 'can_export', __( 'Include in Tools → Export', 'wpessential' ) ),
				$tri( 'delete_with_user', __( 'Delete posts with their author', 'wpessential' ) ),
			]
		);

		// Offer WordPress controllers and controllers registered by installed integrations.
		$restProviders = [];
		foreach ( [
			'rest_controller'           => [ __( 'REST controller', 'wpessential' ), 'wordpress.posts', __( 'WordPress posts controller', 'wpessential' ) ],
			'rest_autosave_controller'  => [ __( 'REST autosave controller', 'wpessential' ), 'wordpress.autosaves', __( 'WordPress autosaves controller', 'wpessential' ) ],
			'rest_revisions_controller' => [ __( 'REST revisions controller', 'wpessential' ), 'wordpress.revisions', __( 'WordPress revisions controller', 'wpessential' ) ],
		] as $slot => [$label, $id, $providerLabel] ) {
			$restProviders[] = BuilderEditorSchema::select(
				'wpessential-cpt-opt-' . $slot,
				$label,
				[
					''  => __( 'Default (WordPress)', 'wpessential' ),
					$id => $providerLabel,
				] + PostTypeRestProviderRegistry::customControllers( $slot ) + [ '_custom' => __( 'Custom', 'wpessential' ) ],
				'',
				[
					'data-wpessential-cpt-opt' => $slot,
					'data-kind'                => 'rest-provider',
				],
				__( 'Select a WordPress controller or a custom controller registered by an installed plugin.', 'wpessential' )
			);
			$restProviders[] = BuilderEditorSchema::input(
				'wpessential-cpt-opt-' . $slot . '-custom',
				__( 'Custom PHP class', 'wpessential' ),
				[ 'data-wpessential-cpt-opt-custom' => $slot ],
				__( 'Enter the fully qualified name of a controller registered for this slot.', 'wpessential' )
			);
		}
		$callbacks = [ '' => __( 'WordPress routes only', 'wpessential' ) ];
		foreach ( PostTypeRestProviderRegistry::routeCallbacks() as $id => $callback ) {
			$callbacks[ $id ] = is_string( $callback ) ? $id . ' (' . $callback . ')' : $id;
		}
		$restProviders[] = BuilderEditorSchema::select(
			'wpessential-cpt-opt-rest_route_callback',
			__( 'Custom REST route callback', 'wpessential' ),
			$callbacks + [ '_custom' => __( 'Custom', 'wpessential' ) ],
			'',
			[
				'data-wpessential-cpt-opt' => 'rest_route_callback',
				'data-kind'                => 'rest-provider',
			],
			__( 'Select a PHP function registered by an installed plugin to add routes for this post type.', 'wpessential' )
		);
		$restProviders[] = BuilderEditorSchema::input(
			'wpessential-cpt-opt-rest_route_callback-custom',
			__( 'Custom PHP function', 'wpessential' ),
			[ 'data-wpessential-cpt-opt-custom' => 'rest_route_callback' ],
			__( 'Enter a function registered as a REST route callback by an installed plugin.', 'wpessential' )
		);
		$restProviders[] = $text( 'rest_namespace', __( 'REST namespace', 'wpessential' ), 'wp/v2' );
		$restProviders[] = $text( 'rest_base', __( 'REST base', 'wpessential' ), 'books', __( 'URL path for this collection in the REST API; for example /wp/v2/books/.', 'wpessential' ) );
		$restProviders[] = $tri( 'late_route_registration', __( 'Late REST route registration', 'wpessential' ), __( 'Register this post type after the main WordPress REST routes. Use this only when another integration requires that order.', 'wpessential' ) );
		$sections[]      = $section(
			'advanced',
			__( 'REST controllers', 'wpessential' ),
			__( 'Choose controller providers and route registration order. Turning REST off preserves your selections.', 'wpessential' ),
			[ $restProviders ]
		);

		$metaBoxProviders = [
			'' => __( 'Default (WordPress)', 'wpessential' ),
		];
		foreach ( $providerCatalog as $provider ) {
			if ( ! $provider['available'] ) {
				continue;
			}
			$metaBoxProviders[ $provider['id'] ] = $provider['label'] . ' (' . $provider['id'] . ')';
		}
		$sections[] = $section(
			'expert',
			__( 'Meta-box provider', 'wpessential' ),
			__( 'Choose a callback supplied by an installed trusted integration. Default leaves WordPress behavior unchanged.', 'wpessential' ),
			[
				BuilderEditorSchema::select(
					'wpessential-cpt-opt-meta_box_provider',
					__( 'Editor meta boxes', 'wpessential' ),
					$metaBoxProviders,
					'',
					[
						'data-wpessential-cpt-opt' => 'meta_box_provider',
						'data-kind'                => 'text',
					],
					__( 'Only providers registered by trusted PHP integrations appear here. Missing providers remain visible when editing and block runtime registration until restored.', 'wpessential' )
				),
			]
		);

		// Expert: developer settings.
		$developer   = [
			BuilderEditorSchema::input(
				'wpessential-cpt-opt-template',
				__( 'Block template', 'wpessential' ),
				[
					'placeholder'              => 'core/heading, core/paragraph',
					'data-wpessential-cpt-opt' => 'template',
					'data-kind'                => 'list',
				],
				__( 'Blocks every new post starts with, separated by commas. Needed before you lock the template.', 'wpessential' )
			),
		];
		$developer[] = BuilderEditorSchema::select(
			'wpessential-cpt-opt-template_lock',
			__( 'Block template lock', 'wpessential' ),
			[
				''            => __( 'Default (not locked)', 'wpessential' ),
				'all'         => __( 'All: blocks cannot be moved, added or removed', 'wpessential' ),
				'insert'      => __( 'Insert: blocks can be moved but not added or removed', 'wpessential' ),
				'contentOnly' => __( 'Content only: only the text and media can change', 'wpessential' ),
			],
			'',
			[
				'data-wpessential-cpt-opt' => 'template_lock',
				'data-kind'                => 'text',
			],
			__( 'How much editors can change the block layout of new posts.', 'wpessential' )
		);

		$sections[] = $section(
			'expert',
			__( 'Templates', 'wpessential' ),
			__( 'Configure the starting block template and its editing restrictions.', 'wpessential' ),
			[ $developer ]
		);

		$caps              = [ $tri( 'map_meta_cap', __( 'Map meta capabilities', 'wpessential' ), __( 'Lets WordPress check per-post permissions (editing others\' posts and so on).', 'wpessential' ) ) ];
		$capabilityOptions = [];
		foreach ( [ ...PostTypeCapabilityAssignments::KEYS, 'read' ] as $cap ) {
			$label = match ( $cap ) {
				'read' => __( 'Read', 'wpessential' ),
				'edit_post' => __( 'Edit a post', 'wpessential' ),
				'read_post' => __( 'Read a post', 'wpessential' ),
				'delete_post' => __( 'Delete a post', 'wpessential' ),
				'edit_posts' => __( 'Edit posts', 'wpessential' ),
				'edit_others_posts' => __( 'Edit others’ posts', 'wpessential' ),
				'publish_posts' => __( 'Publish posts', 'wpessential' ),
				'delete_posts' => __( 'Delete posts', 'wpessential' ),
				'read_private_posts' => __( 'Read private posts', 'wpessential' ),
				'create_posts' => __( 'Create posts', 'wpessential' ),
				'delete_private_posts' => __( 'Delete private posts', 'wpessential' ),
				'delete_published_posts' => __( 'Delete published posts', 'wpessential' ),
				'delete_others_posts' => __( 'Delete others’ posts', 'wpessential' ),
				'edit_private_posts' => __( 'Edit private posts', 'wpessential' ),
				'edit_published_posts' => __( 'Edit published posts', 'wpessential' ),
			};
			if ( $cap !== 'read' ) {
				$capabilityOptions[ $cap ] = $label;
			}
			$caps[]                    = BuilderEditorSchema::input(
				'wpessential-cpt-cap-' . $cap,
				$label . ' (' . $cap . ')',
				[
					'data-wpessential-cpt-cap' => $cap,
					'maxlength'                => 64,
				],
				self::capabilityDescription( $cap )
			);
		}
		if ( current_user_can( 'list_users' ) ) {
			$users = [];
			foreach ( get_users(
				[
					'fields'  => [
						'ID',
						'display_name',
					],
					'orderby' => 'display_name',
				]
			) as $user ) {
				$users[ (string) $user->ID ] = $user->display_name . ' (#' . $user->ID . ')';
			}
			$caps[] = BuilderEditorSchema::assignments( 'roles', __( 'Role-based capabilities', 'wpessential' ), __( 'Role', 'wpessential' ), array_map( 'translate_user_role', wp_roles()->get_names() ), $capabilityOptions );
			$caps[] = BuilderEditorSchema::assignments( 'users', __( 'User-based capabilities', 'wpessential' ), __( 'User', 'wpessential' ), $users, $capabilityOptions );
		}
		$sections[] = $section(
			'expert',
			__( 'Capability map', 'wpessential' ),
			__( 'Enter a custom capability name or leave the field empty to use the WordPress mapping.', 'wpessential' ),
			[ $caps ]
		);

		return $sections;
	}
	private static function capabilityDescription( string $key ): string {
		$descriptions = [
			'edit_post' => 'Meta capability for editing one item. WordPress maps this using the item ID; do not assign it directly to a role.',
			'read_post' => 'Meta capability for reading one item. WordPress checks its status and the current user.',
			'delete_post' => 'Meta capability for deleting one item. WordPress maps this using its author and status.',
			'edit_posts' => 'Primitive capability for editing items and accessing their administration screens.',
			'edit_others_posts' => 'Allows editing items owned by other users. Without author support this behaves like edit_posts.',
			'delete_posts' => 'Primitive capability for deleting items of this post type.',
			'publish_posts' => 'Allows publishing items of this post type.',
			'read_private_posts' => 'Allows reading private items of this post type.',
			'create_posts' => 'Allows creating new items. By default WordPress uses the resolved edit_posts capability.',
			'read' => 'Basic read capability used by meta capability mapping. WordPress defaults this to read.',
			'delete_private_posts' => 'Allows deleting private items when meta capability mapping is enabled.',
			'delete_published_posts' => 'Allows deleting published items when meta capability mapping is enabled.',
			'delete_others_posts' => 'Allows deleting other users’ items when meta capability mapping is enabled.',
			'edit_private_posts' => 'Allows editing private items when meta capability mapping is enabled.',
			'edit_published_posts' => 'Allows editing published items when meta capability mapping is enabled.',
		];
		return ( $descriptions[ $key ] ?? '' ) . ' Leave empty to use the WordPress default.';
	}
}
