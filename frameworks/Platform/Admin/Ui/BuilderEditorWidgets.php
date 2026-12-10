<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Compound controls rendered only here; configurations provide their data. */
final class BuilderEditorWidgets {
	/** @param array<string,mixed> $field */
	public static function render( array $field ): string {
		return match ( $field['type'] ) {
			'editor-supports' => self::supports( $field ),
			'icon-picker' => self::icon( $field ),
			'assignments' => self::assignmentGroup( $field['key'], $field['title'], $field['label'], $field['subjects'], $field['capabilities'] ),
			default => '',
		};
	}

	/** @param array<string,mixed> $field */
	private static function supports( array $field ): string {
		ob_start();
		foreach ( $field['options']  as $support => $label ) {
			$checked = in_array( $support, [ 'title', 'editor' ], true );
			if ( $support === 'custom-fields' ) {
				echo '<span class="wpe-ui-checks__more" data-wpessential-cpt-tier-min="advanced" hidden>';
			}
			echo Check::render( $label, [ 'data-wpessential-cpt-support' => $support ], $checked, false ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
			if ( $support === 'editor' ) {
				echo '<span class="wpessential-cpt-support-child" data-wpessential-cpt-editor-notes-wrap hidden>' . Check::render( __( 'Notes', 'wpessential' ), [ 'data-wpessential-cpt-editor-notes' => '1' ], false, false ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- toolkit components escape their own output.
			}
		}
		echo '</span><div class="wpessential-cpt-custom-support__list" data-wpessential-cpt-custom-support-list></div><div class="wpe-ui-field wpessential-cpt-custom-support"><label for="wpessential-cpt-custom-support-name">' . esc_html__( 'Add custom editor support', 'wpessential' ) . '</label>';
		echo '<p class="wpe-ui-field__help">' . esc_html__( 'Add a theme or plugin feature to the editor. It will appear here as a checked option and be sent to WordPress using its support key.', 'wpessential' ) . '</p>';
		echo '<div class="wpessential-cpt-custom-support__controls"><input type="text" id="wpessential-cpt-custom-support-name" class="wpe-ui-input" placeholder="custom-feature" maxlength="64" data-wpe-counter="off">';
		$supportDescription = Field::input(
			'wpessential-cpt-custom-support-description',
			__( 'Support description (optional)', 'wpessential' ),
			[
				'maxlength'        => '240',
				'data-wpe-counter' => 'off',
			],
			__( 'Explain what this support option does. The description appears under its checkbox.', 'wpessential' )
		);
		echo $supportDescription; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Toolkit escapes the field.

		$addSupportButton = Button::button(
			__( 'Add support', 'wpessential' ),
			'secondary',
			[
				'type' => 'button',
				'id'   => 'wpessential-cpt-custom-support-add',
			]
		);
		echo $addSupportButton . '</div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Button component escapes its output.
		return (string) ob_get_clean();
	}


	/** @param array<string,mixed> $field */
	private static function icon( array $field ): string {
		$chooseIconButton = Button::button(
			__( 'Choose from Media Library', 'wpessential' ),
			'secondary',
			[
				'type' => 'button',
				'id'   => 'wpessential-cpt-menu-icon-choose',
			]
		); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Button component escapes its output.
		$dashiconButtons  = implode(
			'',
			array_map(
				static function ( string $icon ): string {
					$label = ucwords( str_replace( '-', ' ', $icon ) );
					$class = 'dashicons-' . esc_attr( $icon );
					return '<button type="button" class="wpessential-cpt-dashicon" data-wpessential-dashicon="' . $class . '" aria-label="' . esc_attr( $label ) . '" title="' . esc_attr( $label ) . '">'
						. '<span class="dashicons ' . $class . '" aria-hidden="true"></span></button>';
				},
				$field['options'],
			)
		);
		$iconPicker       = '<div class="wpessential-cpt-menu-icon-picker">'
			. '<p class="wpe-ui-field__label">' . esc_html__( 'Menu icon', 'wpessential' ) . '</p>'
			. '<p class="wpe-ui-field__help">' . esc_html__( 'Choose a WordPress Dashicon or use an image/SVG from your Media Library for this post type’s admin menu item.', 'wpessential' ) . '</p>'
			. '<fieldset><legend>' . esc_html__( 'Choose icon type', 'wpessential' ) . '</legend>'
			. '<label><input type="radio" name="wpessential-cpt-menu-icon-source" value="dashicon" checked> '
			. esc_html__( 'Dashicon', 'wpessential' ) . '</label>'
			. '<label><input type="radio" name="wpessential-cpt-menu-icon-source" value="media"> '
			. esc_html__( 'Image or SVG', 'wpessential' ) . '</label></fieldset>'
			. '<div class="wpessential-cpt-menu-icon-picker__dashicons">'
			. $dashiconButtons . '</div><div class="wpessential-cpt-menu-icon-picker__media" hidden>';
		$iconPicker      .= Field::input(
			'wpessential-cpt-menu-icon-media',
			__( 'Custom menu icon image', 'wpessential' ),
			[
				'type'                             => 'url',
				'data-wpessential-menu-icon-media' => '1',
				'placeholder'                      => __( 'Select an SVG or image', 'wpessential' ),
			],
			__( 'Use a square image or SVG from your Media Library as the dashboard menu icon.', 'wpessential' )
		) . $chooseIconButton . '<div class="wpessential-cpt-menu-icon-picker__media-preview" hidden><img alt="" hidden><span>' . esc_html__( 'No image selected', 'wpessential' ) . '</span></div></div></div>';

		return $iconPicker;
	}

	/** @param array<string|int,string> $subjects @param array<string,string> $capabilities */
	private static function assignmentGroup( string $key, string $title, string $label, array $subjects, array $capabilities ): string {
		$options = static function ( array $values ): string {
			$html = '';
			foreach ( $values as $value => $name ) {
				$html .= '<option value="' . esc_attr( (string) $value ) . '">' . esc_html( $name ) . '</option>';
			}
			return $html;
		};
		return '<fieldset class="wpe-cpt-assignment-group" data-wpe-cpt-assignments="' . esc_attr( $key ) . '"><legend>' . esc_html( $title ) . '</legend>'
			. '<div data-wpe-cpt-assignment-list></div><template><div class="wpe-cpt-assignment-row">'
			. '<div><span>' . esc_html( $label ) . '</span><select data-wpe-cpt-assignment-subject aria-label="' . esc_attr( $label ) . '">' . $options(
				[
					'' => __( 'Choose…', 'wpessential' ),
				] + $subjects
			) . '</select></div>'
			. '<div><span>' . esc_html__( 'Mapped capabilities', 'wpessential' ) . '</span><select data-wpe-cpt-assignment-capabilities data-wpe-multiselect aria-label="' . esc_attr__( 'Mapped capabilities', 'wpessential' ) . '" multiple>' . $options(
				$capabilities
			) . '</select></div>'
			. Button::button(
				__( 'Remove', 'wpessential' ),
				'danger',
				[
					'type'                           => 'button',
					'data-wpe-cpt-assignment-remove' => '1',
				]
			)
			. '</div></template>' . Button::button(
				$key === 'roles' ? __( 'Add role', 'wpessential' ) : __( 'Add user', 'wpessential' ),
				'secondary',
				[
					'type'                        => 'button',
					'data-wpe-cpt-assignment-add' => '1',
				]
			)
			. '</fieldset>';
	}
}
