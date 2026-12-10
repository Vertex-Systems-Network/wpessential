<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Native override submissions displayed through the common content editor. */
final class ExistingRegistrationEditor {
	/** @param 'cpt'|'taxonomy' $surface @param array<string,mixed> $override @param list<string> $flags */
	public static function render( string $surface, object $registration, array $override, array $flags, string $action ): string {
		$prefix = 'wpessential-' . $surface . '-';
		$basics = [];
		foreach ( [
			'name'          => 'Plural name',
			'singular_name' => 'Singular name',
			'menu_name'     => 'Menu name',
		] as $key => $label ) {
			$basics[] = BuilderEditorSchema::input(
				$prefix . 'existing-' . $key,
				$label,
				[
					'name'  => 'override[labels][' . $key . ']',
					'value' => (string) ( $override['labels'][ $key ] ?? $registration->labels->$key ?? '' ),
				]
			);
		}
		$basics[] = BuilderEditorSchema::input(
			$prefix . 'key',
			__( 'Registration key', 'wpessential' ),
			[
				'value'    => (string) $registration->name,
				'readonly' => true,
			]
		);
		$fields   = [];
		foreach ( $flags as $flag ) {
			$fields[] = BuilderEditorSchema::select(
				$prefix . 'existing-' . $flag,
				ucwords( str_replace( '_', ' ', $flag ) ),
				[
					''  => __( 'Keep original', 'wpessential' ),
					'1' => __( 'Enabled', 'wpessential' ),
					'0' => __( 'Disabled', 'wpessential' ),
				],
				array_key_exists( $flag, $override ) ? ( $override[ $flag ] ? '1' : '0' ) : '',
				[ 'name' => 'override[flags][' . $flag . ']' ]
			);
		}
		$rewrite  = is_array( $registration->rewrite ) ? (string) ( $registration->rewrite['slug'] ?? '' ) : '';
		$fields[] = BuilderEditorSchema::input(
			$prefix . 'existing-slug',
			__( 'URL slug', 'wpessential' ),
			[
				'name'        => 'override[rewrite_slug]',
				'value'       => (string) ( $override['rewrite_slug'] ?? '' ),
				'placeholder' => $rewrite,
			]
		);
		$config   = [
			'surface'     => $surface,
			/* translators: %s: registration label. */
			'title'       => sprintf( __( 'Edit %s', 'wpessential' ), (string) $registration->label ),
			'icon'        => $surface === 'cpt' ? 'file' : 'tag',
			'levelStatus' => __( 'Changes override this existing WordPress registration.', 'wpessential' ),
			'basics'      => $basics,
			'options'     => [
				[
					'title'  => __( 'Visibility & routing', 'wpessential' ),
					'fields' => $fields,
				],
				[
					'title'  => __( 'Protection', 'wpessential' ),
					'fields' => [ BuilderEditorSchema::select( $prefix . 'locked', __( 'Protection', 'wpessential' ), [ 'locked' => __( 'Managed registration', 'wpessential' ) ], 'locked', [ 'disabled' => true ] ) ],
				],
			],
			'publishing'  => [
				BuilderEditorSchema::select(
					$prefix . 'status',
					__( 'Status', 'wpessential' ),
					[
						'published' => __( 'Active', 'wpessential' ),
						'disabled'  => __( 'Inactive', 'wpessential' ),
					],
					( $override['disabled'] ?? false ) ? 'disabled' : 'published',
					[ 'disabled' => true ]
				),
			],
			'validation'  => [],
			'actions'     => [
				[
					'label'      => __( 'Save changes', 'wpessential' ),
					'style'      => 'primary',
					'attributes' => [
						'type' => 'submit',
						'id'   => $prefix . 'save',
					],
				],
			],
		];
		$html     = BuilderEditorScreen::render( $config );
		$form     = '<form id="' . $prefix . 'form">';
		$hidden   = wp_nonce_field( $action, '_wpnonce', true, false );
		foreach ( $override as $key => $value ) {
			$name    = in_array( $key, $flags, true ) ? 'override[flags][' . $key . ']' : 'override[' . $key . ']';
			$hidden .= self::hiddenValues( $name, $value );
		}
		$hidden .= '<input type="hidden" name="action" value="' . esc_attr( $action ) . '"><input type="hidden" name="' . ( $surface === 'cpt' ? 'post_type' : 'taxonomy' ) . '" value="' . esc_attr( (string) $registration->name ) . '">';
		return str_replace( $form, '<form id="' . $prefix . 'form" data-wpe-existing-editor method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">' . $hidden, $html );
	}
	private static function hiddenValues( string $name, mixed $value ): string {
		if ( is_array( $value ) ) {
			$html = '';
			foreach ( $value as $key => $item ) {
				$html .= self::hiddenValues( $name . '[' . $key . ']', $item );
			}
			return $html;
		}
		return '<input type="hidden" name="' . esc_attr( $name ) . '" value="' . esc_attr( is_bool( $value ) ? ( $value ? '1' : '0' ) : (string) $value ) . '">';
	}
}
