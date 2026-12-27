<?php

declare(strict_types=1);

use WPEssential\Platform\Admin\Ui\ConfiguredBuilder;

// Playground-only storage adapter. No module-specific rendering or JavaScript.
add_action(
	'in_admin_header',
	static function (): void {
		if ( ! isset( $_GET['wpe-builder-example'] ) || ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$schema = [
			'id'       => 'example-books',
			'title'    => 'Books',
			'sections' => [ 'details' => [ 'title' => 'Details' ] ],
			'fields'   => [
				[ 'key' => 'name', 'label' => 'Book name', 'required' => true, 'column' => [ 'sort' => 'text' ] ],
				[ 'key' => 'pages', 'label' => 'Pages', 'type' => 'number', 'column' => [ 'sort' => 'number' ] ],
				[ 'key' => 'featured', 'label' => 'Featured', 'type' => 'toggle' ],
				[
					'key' => 'formats', 'label' => 'Formats', 'type' => 'multiselect',
					'options' => [ 'print' => 'Print', 'audio' => 'Audio' ],
					'visibility' => [ 'field' => 'wpessential-example-books-field-featured', 'values' => [ true ] ],
				],
				[ 'key' => 'notes', 'label' => 'Notes', 'type' => 'textarea', 'section' => 'details' ],
			],
		];
		$record = get_user_meta( get_current_user_id(), '_wpe_builder_test_book', true );
		if ( isset( $_GET['wpe-read-only'] ) ) {
			$schema['permissions'] = [ 'create' => false, 'edit' => false ];
		}
		if ( isset( $_GET['wpe-locked-record'] ) && is_array( $record ) ) {
			$record['editable'] = false;
		}
		echo ConfiguredBuilder::render(
			$schema,
			is_array( $record ) ? [ $record ] : [],
			[ 'ajaxAction' => 'wpe_test_book', 'type' => 'save', 'nonce' => wp_create_nonce( 'wpe_test_book' ) ]
		);
	}
);

add_action(
	'wp_ajax_wpe_test_book',
	static function (): void {
		check_ajax_referer( 'wpe_test_book', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( [], 403 );
		}
		$input = json_decode( wp_unslash( $_POST['payload_json'] ?? '' ), true );
		$user  = get_current_user_id();
		$prior = get_user_meta( $user, '_wpe_builder_test_book', true );
		$data  = $input['payload'] ?? [];
		if ( ( $input['id'] ?? null ) !== ( $prior['id'] ?? '' ) || ( $input['expected_revision'] ?? null ) !== ( $prior['revision'] ?? 0 ) ) {
			wp_send_json_error( [], 409 );
		}
		if ( empty( $data['name'] ) || ! is_int( $data['pages'] ?? null ) || ! is_bool( $data['featured'] ?? null ) ) {
			wp_send_json_error( [], 422 );
		}
		$record = [
			'id'       => 'book',
			'revision' => $input['expected_revision'] + 1,
			'payload'  => [
				'name'     => sanitize_text_field( $data['name'] ),
				'pages'    => $data['pages'],
				'featured' => $data['featured'],
				'formats'  => array_values( array_intersect( [ 'print', 'audio' ], $data['formats'] ) ),
				'notes'    => sanitize_textarea_field( $data['notes'] ),
			],
		];
		update_user_meta( $user, '_wpe_builder_test_book', $record );
		wp_send_json_success( [ 'definition' => $record ] );
	}
);
