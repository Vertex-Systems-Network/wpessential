<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Admin\Ui\BuilderEditorSchema;

/** Managed Custom Code field data for the existing CPT/Taxonomy editor renderer. */
final class CustomCodeEditorConfig {
	/** @return array<string,mixed> */
	public static function make(): array {
		$prefix = 'wpessential-custom-code-';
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
			'levelStatus' => __( 'Save as a managed draft. Legacy snippet execution is unchanged.', 'wpessential' ),
			'basics'      => [
				BuilderEditorSchema::input(
					$prefix . 'name',
					__( 'Name', 'wpessential' ),
					[
						'required'  => true,
						'maxlength' => 120,
					]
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
							'css'
						),
						[
							'type'        => 'textarea',
							'id'          => $prefix . 'source',
							'label'       => __( 'Source code', 'wpessential' ),
							'attributes'  => [
								'rows'       => 18,
								'spellcheck' => 'false',
							],
							'description' => __( 'Raw source requires the unfiltered_html capability.', 'wpessential' ),
						],
					],
				],
				[
					'title'       => __( 'Targeting', 'wpessential' ),
					'description' => __( 'Targeting is saved with the managed draft. It remains inert until a separately reviewed execution feature supports it.', 'wpessential' ),
					'fields'      => [
						[
							'type'        => 'select',
							'id'          => $prefix . 'devices',
							'label'       => __( 'Devices', 'wpessential' ),
							'description' => __( 'Choose registered breakpoint IDs. Leave empty for all devices.', 'wpessential' ),
							'options'     => [
								'mobile' => __( 'Mobile', 'wpessential' ),
								'tablet' => __( 'Tablet', 'wpessential' ),
								'desktop' => __( 'Desktop', 'wpessential' ),
							],
							'attributes'  => [
								'multiple' => true,
								'size'     => 3,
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
							'all'
						),
						BuilderEditorSchema::select(
							$prefix . 'display-scope',
							__( 'Site Area', 'wpessential' ),
							[
								'all' => __( 'All areas', 'wpessential' ),
								'public' => __( 'Public site', 'wpessential' ),
								'admin' => __( 'Admin', 'wpessential' ),
								'login' => __( 'Login', 'wpessential' ),
							],
							'all'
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
							'description' => __( 'Used only when Display On is Selected pages. These rules are stored but not executed.', 'wpessential' ),
						],
					],
				],
				[
					'title'  => __( 'Placement', 'wpessential' ),
					'fields' => [
						BuilderEditorSchema::select(
							$prefix . 'hook',
							__( 'Hook Location', 'wpessential' ),
							$hooks,
							'header_before'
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
							]
						),
					],
				],
			],
			'publishing'  => [
				[
					'type'  => 'message',
					'label' => __( 'Managed drafts do not execute. Activation requires a separate review.', 'wpessential' ),
				],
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
