<?php
/**
 * Plugin Name: WPEssential CPT Support Argument Test Fixture
 * Description: Registers one typed support schema for packaged CPT Builder tests.
 */

add_filter(
	'wpessential_post_type_runtime_providers',
	static function ( $providers ) {
		if ( ! $providers instanceof \WPEssential\Platform\WordPress\Registrations\PostTypeRuntimeProviderRegistry ) {
			return $providers;
		}

		$providers->registerSupportArgumentSchema(
			'editor',
			'tests.editor-options',
			'Test editor options',
			[
				'format_mode' => [
					'label'   => 'Editor format mode',
					'type'    => 'enum',
					'options' => [ 'rich', 'plain' ],
				],
				'max_words' => [
					'label' => 'Maximum words',
					'type'  => 'integer',
					'min'   => 0,
					'max'   => 1000,
				],
				'media_buttons' => [
					'label' => 'Show media buttons',
					'type'  => 'boolean',
				],
			],
			'Test-only schema for verifying typed CPT support arguments.',
		);

		return $providers;
	},
);
