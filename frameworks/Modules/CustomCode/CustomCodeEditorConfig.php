<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Modules\SiteKit\SiteKitBreakpoints;
use WPEssential\Platform\Admin\Ui\BuilderEditorSchema;

/** Managed Custom Code field data for the existing CPT/Taxonomy editor renderer. */
final class CustomCodeEditorConfig {
	/** @return array<string,mixed> */
	public static function make(): array {
		$prefix = 'wpessential-custom-code-';
		$devices = [];
		foreach ( SiteKitBreakpoints::ranges() as $key => $device ) {
			$devices[ $key ] = [
				'label'      => $device['label'] . ' · ' . $device['size'],
				'attributes' => [ 'data-device-icon' => $device['icon'] ],
			];
		}
		$roles = function_exists( 'wp_roles' ) ? wp_roles()->get_names() : [];
		$postTypes = [];
		if ( function_exists( 'get_post_types' ) ) {
			foreach ( get_post_types( [ 'public' => true ], 'objects' ) as $postType ) {
				$postTypes[ $postType->name ] = $postType->label;
			}
		}
		$languages = [
			'php'        => 'PHP',
			'css'        => 'CSS',
			'javascript' => 'JavaScript',
			'less'       => 'LESS',
			'scss'       => 'SASS / SCSS',
			'xml'        => 'XML',
			'html'       => 'HTML',
			'python'     => 'Python',
			'csharp'     => 'C#',
			'cpp'        => 'C++',
			'dotnet'     => '.NET',
			'go'         => 'Go',
		];
		$hooks = [
			'shortcode'      => __( 'Shortcode only (public HTML)', 'wpessential' ),
			'header_before'  => __( 'Before header', 'wpessential' ),
			'header_after'   => __( 'After header', 'wpessential' ),
			'footer_before'  => __( 'Before footer', 'wpessential' ),
			'footer_after'   => __( 'After footer', 'wpessential' ),
			'body_before'    => __( 'Before body', 'wpessential' ),
			'body_after'     => __( 'After body', 'wpessential' ),
			'content_before' => __( 'Before content', 'wpessential' ),
			'content_after'  => __( 'After content', 'wpessential' ),
		];

		return [
			'surface'     => 'custom-code',
			'title'       => __( 'Create managed snippet', 'wpessential' ),
			'icon'        => 'code',
			'levelStatus' => __( 'Saving a draft does not activate it.', 'wpessential' ),
			'basics'      => [
				BuilderEditorSchema::input(
					$prefix . 'name',
					__( 'Name', 'wpessential' ),
					[
						'required'  => true,
						'maxlength' => 120,
					],
					__( 'Give this snippet a recognizable title for the list.', 'wpessential' )
				),
				[
					'type'        => 'textarea',
					'id'          => $prefix . 'description',
					'label'       => __( 'Description', 'wpessential' ),
					'description' => __( 'Explain the purpose of this snippet.', 'wpessential' ),
				],
			],
			'options'     => [
				[
					'title'       => __( 'Code', 'wpessential' ),
					'description' => __( 'New snippets stay inactive. Saving does not execute code.', 'wpessential' ),
					'fields'      => [
						BuilderEditorSchema::select(
							$prefix . 'language',
							__( 'Language', 'wpessential' ),
							$languages,
							'css',
							[],
							__( 'Choose syntax and suggestions. Only CSS, SCSS, HTML and JavaScript can run.', 'wpessential' )
						),
						[
							'type'        => 'textarea',
							'id'          => $prefix . 'source',
							'label'       => __( 'Source code', 'wpessential' ),
							'attributes'  => [
								'rows'       => 18,
								'spellcheck' => 'false',
							],
							'description' => __( 'Use Format to adjust indentation. Type to see suggestions or press Ctrl+Space.', 'wpessential' ),
						],
					],
				],
				[
					'title'       => __( 'Targeting', 'wpessential' ),
					'description' => __( 'Activate from the list after saving. Device filters require CSS or SCSS. Admin and login require all pages.', 'wpessential' ),
					'fields'      => [
						[
							'type'        => 'select',
							'id'          => $prefix . 'devices',
							'label'       => __( 'Devices', 'wpessential' ),
							'description' => __( 'Select enabled Site Kit widths for CSS or SCSS. Leave empty for all devices.', 'wpessential' ),
							'options'     => $devices,
							'attributes'  => [
								'multiple'           => true,
								'data-wpe-multiselect' => true,
								'data-placeholder'   => __( 'Choose devices…', 'wpessential' ),
							],
						],
						BuilderEditorSchema::select(
							$prefix . 'display-condition',
							__( 'Display On', 'wpessential' ),
							[
								'all' => __( 'All pages', 'wpessential' ),
								'front' => __( 'Front page', 'wpessential' ),
								'pages' => __( 'Selected pages', 'wpessential' ),
							],
							'all',
							[],
							__( 'Limit public output to the front page or selected WordPress pages.', 'wpessential' )
						),
						BuilderEditorSchema::select(
							$prefix . 'display-scope',
							__( 'Site Area', 'wpessential' ),
							[
								'all' => __( 'Default (public site)', 'wpessential' ),
								'public' => __( 'Public site', 'wpessential' ),
								'admin' => __( 'Admin', 'wpessential' ),
								'login' => __( 'Login', 'wpessential' ),
							],
							'all',
							[],
							__( 'Choose the public site, dashboard or login screen. Admin and login require All pages.', 'wpessential' )
						),
						[
							'type' => 'text',
							'id' => $prefix . 'page-ids',
							'label' => __( 'Page IDs', 'wpessential' ),
							'placeholder' => '12, 34',
							'visibility'  => [
								'field'  => $prefix . 'display-condition',
								'values' => [ 'pages' ],
							],
							'description' => __( 'Used only when Display On is Selected pages. Use up to 100 page IDs for activation.', 'wpessential' ),
						],
						BuilderEditorSchema::select(
							$prefix . 'audience',
							__( 'Audience', 'wpessential' ),
							[
								'all' => __( 'Everyone', 'wpessential' ),
								'in'  => __( 'Signed in', 'wpessential' ),
								'out' => __( 'Signed out', 'wpessential' ),
							],
							'all',
							[],
							__( 'Limit output by WordPress login state. Check page cache settings before use.', 'wpessential' )
						),
						BuilderEditorSchema::select(
							$prefix . 'roles',
							__( 'User roles', 'wpessential' ),
							$roles,
							'',
							[
								'multiple'             => true,
								'data-wpe-multiselect' => true,
								'data-placeholder'     => __( 'Choose roles…', 'wpessential' ),
							],
							__( 'Match any selected role. Leave empty to ignore roles. Visitors must be signed in to match a role.', 'wpessential' )
						),
						BuilderEditorSchema::select(
							$prefix . 'post-types',
							__( 'Post types', 'wpessential' ),
							$postTypes,
							'',
							[
								'multiple'             => true,
								'data-wpe-multiselect' => true,
								'data-placeholder'     => __( 'Choose post types…', 'wpessential' ),
							],
							__( 'Match individual public posts of these types. Leave empty to include archives and other views.', 'wpessential' )
						),
						BuilderEditorSchema::input(
							$prefix . 'exclude-ids',
							__( 'Exclude posts and pages', 'wpessential' ),
							[ 'placeholder' => '42, 73' ],
							__( 'Enter up to 100 comma-separated IDs. Exclusions override other matches.', 'wpessential' )
						),
						BuilderEditorSchema::input(
							$prefix . 'groups',
							__( 'Additional condition groups', 'wpessential' ),
							[ 'maxlength' => 1000 ],
							__( 'Public pages only. Use & for AND and | for OR. Example: role:editor & type:post | guest & page:42. Also supports front and signed-in. Existing restrictions still apply.', 'wpessential' )
						),
						BuilderEditorSchema::select(
							$prefix . 'timezone',
							__( 'Schedule time zone', 'wpessential' ),
							[ 'UTC' => 'UTC' ],
							'UTC',
							[],
							__( 'Switch zones to convert both times. Saved schedules reopen in UTC.', 'wpessential' )
						),
						BuilderEditorSchema::input(
							$prefix . 'starts',
							__( 'Schedule start', 'wpessential' ),
							[ 'type' => 'datetime-local' ],
							__( 'Earliest time an active snippet may run. Leave blank to start immediately.', 'wpessential' )
						),
						BuilderEditorSchema::input(
							$prefix . 'ends',
							__( 'Schedule end', 'wpessential' ),
							[ 'type' => 'datetime-local' ],
							__( 'Stop output at this time without deleting the snippet. Leave blank for no expiry.', 'wpessential' )
						),
					],
				],
				[
					'title'  => __( 'Placement', 'wpessential' ),
					'fields' => [
						BuilderEditorSchema::select(
							$prefix . 'hook',
							__( 'Hook Location', 'wpessential' ),
							$hooks,
							'header_before',
							[],
							__( 'Choose where markup or scripts appear. Styles load through the stylesheet queue.', 'wpessential' )
						),
						BuilderEditorSchema::input(
							$prefix . 'priority',
							__( 'Priority', 'wpessential' ),
							[
								'type'     => 'number',
								'min'      => 0,
								'max'      => 1000,
								'value'    => 10,
								'required' => true,
							],
							__( 'Lower values run first. Use 10 for normal priority.', 'wpessential' )
						),
					],
				],
				[
					'title'  => __( 'Organization', 'wpessential' ),
					'fields' => [
						BuilderEditorSchema::input( $prefix . 'tags', __( 'Tags', 'wpessential' ), [ 'maxlength' => 600 ], __( 'Separate up to 12 tags with commas.', 'wpessential' ) ),
						BuilderEditorSchema::input( $prefix . 'note', __( 'Internal note', 'wpessential' ), [ 'maxlength' => 500 ], __( 'Visible to snippet editors. Excluded from exports.', 'wpessential' ) ),
						BuilderEditorSchema::select(
							$prefix . 'pin',
							__( 'Pin on this results page', 'wpessential' ),
							[
								''    => __( 'No', 'wpessential' ),
								'yes' => __( 'Yes', 'wpessential' ),
							]
						),
					],
				],
				BuilderEditorSchema::protection( 'custom-code' ),
			],
			'publishing'  => [
				BuilderEditorSchema::select(
					$prefix . 'status',
					__( 'Status', 'wpessential' ),
					[
						'draft'    => __( 'Draft', 'wpessential' ),
						'inactive' => __( 'Inactive', 'wpessential' ),
						'active'   => __( 'Active', 'wpessential' ),
					],
					'draft',
					[],
					__( 'Only Active runs on matching requests. Draft and Inactive keep the code offline.', 'wpessential' )
				),
			],
			'validation'  => [],
			'actions'     => [
				[
					'label'      => __( 'Save draft', 'wpessential' ),
					'style'      => 'primary',
					'attributes' => [ 'type' => 'submit' ],
				],
				[
					'label'      => __( 'Reset to Default', 'wpessential' ),
					'style'      => 'secondary',
					'attributes' => [ 'type' => 'reset' ],
				],
				[
					'label'      => __( 'Validate', 'wpessential' ),
					'style'      => 'secondary',
					'attributes' => [
						'type' => 'button',
						'id'   => $prefix . 'validate',
					],
				],
				[
					'label'      => __( 'Cancel', 'wpessential' ),
					'style'      => 'secondary',
					'attributes' => [
						'type'                    => 'button',
						'data-wpe-managed-cancel' => true,
					],
				],
			],
		];
	}
}
