<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Shared, configuration-driven New/Edit screen for managed modules.
 * Surface-specific fields and option groups are supplied as data. No render callbacks.
 */
final class BuilderEditorScreen {

	/**
	 * Render an editor from a shared layout configuration.
	 *
	 * @param array{
	 *     surface:'cpt'|'taxonomy'|'custom-code',
	 *     title:string,
	 *     icon:string,
	 *     levelStatus:string,
	 *     basics:list<array<string,mixed>>,
	 *     options:list<array<string,mixed>>,
	 *     publishing:list<array<string,mixed>>,
	 *     validation:array<string,mixed>,
	 *     actions:list<array<string,mixed>>
	 * } $config Screen configuration. Module adapters own serialization, never markup.
	 */
	public static function render( array $config ): string {
		$config  = BuilderEditorSchema::screen( $config );
		$surface = $config['surface'];
		$html    = self::start( $surface, $config['title'], $config['icon'], $config['levelStatus'] );
		if ( isset( $config['labelEditor'] ) ) {
			$html = str_replace( '<form id=', '<form data-wpe-label-config="' . esc_attr( (string) wp_json_encode( $config['labelEditor'] ) ) . '" id=', $html );
		}
		$html   .= self::renderFields( $config['basics'], $surface );
		$html   .= self::endBasics();

		foreach ( $config['options'] as $option ) {
			$html .= self::renderFieldset( $option, $surface );
		}

		$html .= self::renderFields( $config['auxiliary'] ?? [], $surface );
		$html .= self::renderFields( $config['publishing'], $surface );
		$html .= self::renderValidation( $config['validation'], $surface );
		$html .= self::renderActions( $config['actions'] );

		return $html . self::finish();
	}

	/** @param list<array<string,mixed>> $fields @param 'cpt'|'taxonomy'|'custom-code' $surface */
	private static function renderFields( array $fields, string $surface ): string {
		$html = '';
		foreach ( $fields as $field ) {
			if ( array_is_list( $field ) ) {
				$html .= self::renderFields( $field, $surface );
				continue;
			}

			$type  = is_string( $field['type'] ?? null ) ? $field['type'] : '';
			$id    = is_string( $field['id'] ?? null ) ? $field['id'] : '';
			$label = is_string( $field['label'] ?? null ) ? $field['label'] : '';
			$key   = is_string( $field['key'] ?? null ) ? $field['key'] : '';
			$help  = is_string( $field['description'] ?? null ) ? $field['description'] : '';

			$attributes = self::htmlAttributes( $field['attributes'] ?? null );
			$component  = BuilderFieldRegistry::component( $type );
			if ( $component === '' ) {
				continue;
			}
			if ( $component === 'extension' ) {
				$html .= BuilderFieldRegistry::extension( $type, $field, $surface );
			} elseif ( $component === 'group' ) {
				$html .= '<div' . Attributes::render( $attributes + [ 'class' => $field['class'] ?? 'wpe-ui-field-grid' ] ) . '>' . self::renderFields( $field['fields'], $surface ) . '</div>';
			} elseif ( $component === 'message' ) {
				$html .= '<p' . Attributes::render( $attributes + [ 'class' => 'description wpe-ui-muted' ] ) . '>' . esc_html( $label ) . '</p>';
			} elseif ( $component === 'widget' ) {
				$html .= BuilderEditorWidgets::render( $field );
			} elseif ( $component === 'button' ) {
				$html .= Button::button( $label, $field['style'] ?? 'secondary', $attributes + [ 'id' => $id ] );
			} elseif ( $component === 'hidden' ) {
				$html .= '<input' . Attributes::render(
					$attributes + [
						'type'  => 'hidden',
						'id'    => $id,
						'value' => '',
					]
				) . '>';
			} elseif ( $id !== '' && $label !== '' ) {
				$attributes += [
					'class' => $component === 'checkbox' ? '' : 'regular-text wpe-ui-input',
					'id'    => $id,
				];
				if ( $key !== '' ) {
					$attributes[ 'data-wpessential-' . $surface . '-field' ] = $key;
				}
				if ( isset( $field['placeholder'] ) ) {
					$attributes['placeholder'] = $field['placeholder'];
				}
				if ( isset( $field['required'] ) ) {
					$attributes['required'] = $field['required'];
				}
				if ( $component === 'checkbox' ) {
					$html .= Check::render( $label, $attributes, ( $field['checked'] ?? false ) === true, ( $field['switch'] ?? true ) === true );
					continue;
				}
				if ( $component === 'select' ) {
					$control = '<select' . Attributes::render( $attributes ) . '>';
					foreach ( $field['options'] as $value => $choice ) {
						$text              = is_array( $choice ) ? $choice['label'] : $choice;
						$optionAttributes  = is_array( $choice ) ? self::htmlAttributes( $choice['attributes'] ?? null ) : [];
						$optionAttributes += [
							'value'    => (string) $value,
							'selected' => (string) $value === ( $field['selected'] ?? '' ),
						];
						$control          .= '<option' . Attributes::render( $optionAttributes ) . '>' . esc_html( $text ) . '</option>';
					}
					$control .= '</select>';
				} elseif ( $component === 'textarea' ) {
					$control = '<textarea' . Attributes::render( $attributes + [ 'rows' => 3 ] ) . '>' . esc_html( (string) ( $field['value'] ?? '' ) ) . '</textarea>';
				} else {
					$control = '<input' . Attributes::render( $attributes + [ 'type' => $type ] ) . '>';
				}
				if ( isset( $field['state'] ) ) {
					$control .= '<span' . Attributes::render(
						self::htmlAttributes( $field['state'] ) + [
							'class'     => 'description',
							'aria-live' => 'polite',
						]
					) . '></span>';
				}
				if ( isset( $field['reset'] ) ) {
					$control .= Button::button( __( 'Reset', 'wpessential' ), 'danger', self::htmlAttributes( $field['reset'] ) );
				}
				$html .= Field::wrap( $id, $label, $control, $help, self::htmlAttributes( $field['wrapperAttributes'] ?? null ) );
			}
		}

		return $html;
	}

	/** @return array<string,string|int|bool|null> */
	private static function htmlAttributes( mixed $attributes ): array {
		if ( ! is_array( $attributes ) ) {
			return [];
		}

		$result = [];
		foreach ( $attributes as $name => $value ) {
			if ( is_string( $name ) && ( is_string( $value ) || is_int( $value ) || is_bool( $value ) || $value === null ) ) {
				$result[ $name ] = $value;
			}
		}

		return $result;
	}

	/** @param array<string,mixed> $option @param 'cpt'|'taxonomy'|'custom-code' $surface */
	private static function renderFieldset( array $option, string $surface ): string {
		$id        = is_string( $option['id'] ?? null ) ? $option['id'] : '';
		$title     = is_string( $option['title'] ?? null ) ? $option['title'] : '';
		$class     = is_string( $option['class'] ?? null ) ? $option['class'] : 'wpessential-cpt-options';
		$tierValue = is_string( $option['tier'] ?? null ) ? $option['tier'] : '';
		$tier      = in_array( $tierValue, [ 'advanced', 'expert' ], true ) ? $tierValue : '';
		$html      = '<fieldset';
		if ( $id !== '' ) {
			$html .= ' id="' . esc_attr( $id ) . '"';
		}
		$html .= ' class="' . esc_attr( $class ) . '"';
		if ( $tier !== '' ) {
			$html .= ' data-wpessential-' . esc_attr( $surface ) . '-tier-min="' . esc_attr( $tier ) . '" hidden';
		}
		$html .= Attributes::render( self::htmlAttributes( $option['attributes'] ?? null ) );
		$html .= ' data-wpe-editor-section data-wpe-editor-description="' . esc_attr( $option['description'] ?? '' ) . '">';
		$html .= '<legend class="wpe-ui-builder__section">' . esc_html( $title ) . '</legend>';
		if ( isset( $option['description'] ) ) {
			$html .= '<p class="wpe-ui-muted">' . esc_html( $option['description'] ) . '</p>';
		}
		$html .= '<div class="wpe-ui-field-grid">' . self::renderFields( $option['fields'], $surface ) . '</div>';

		return $html . '</fieldset>';
	}

	/** @param list<array<string,mixed>> $actions */
	private static function renderActions( array $actions ): string {
		$html = '<div class="wpe-ui-builder__actions">';
		foreach ( $actions as $action ) {
			$label = is_string( $action['label'] ?? null ) ? $action['label'] : '';
			$style = is_string( $action['style'] ?? null ) ? $action['style'] : 'secondary';
			$attrs = self::htmlAttributes( $action['attributes'] ?? null );
			if ( $label !== '' ) {
				$html .= Button::button( $label, $style, $attrs );
			}
		}

		return $html . '</div>';
	}

	/** @param 'cpt'|'taxonomy'|'custom-code' $surface */
	private static function start( string $surface, string $title, string $icon, string $levelStatus ): string {
		$editorTitleId = 'wpessential-' . $surface . '-editor-title';
		$html          = '<section class="wpessential-cpt-panel wpe-ui-panel wpe-ui-builder__editor" aria-labelledby="'
			. esc_attr( $editorTitleId ) . '">';
		$html         .= '<form id="wpessential-' . esc_attr( $surface ) . '-form">';
		$html         .= '<div class="wpe-ui-panel__head"><span class="wpe-ui-icon">' . Icon::render( $icon, 20 )
			. '</span><h2 id="' . esc_attr( $editorTitleId ) . '">' . esc_html( $title ) . '</h2></div>';
		$html         .= '<input type="hidden" id="wpessential-' . esc_attr( $surface ) . '-id" value="">';
		$html         .= '<input type="hidden" id="wpessential-' . esc_attr( $surface ) . '-revision" value="">';
		$html         .= Levels::render( $surface, $levelStatus );
		$html         .= '<h3 class="wpe-ui-builder__section">' . esc_html__( 'Basics', 'wpessential' ) . '</h3>';
		$html         .= '<div class="wpessential-cpt-grid wpe-ui-field-grid">';

		return $html;
	}

	private static function endBasics(): string {
		return '</div>';
	}

	private static function finish(): string {
		return '</form></section>';
	}

	/** @param array<string,mixed> $config @param 'cpt'|'taxonomy'|'custom-code' $surface */
	private static function renderValidation( array $config, string $surface ): string {
		$id    = 'wpessential-' . $surface . '-validation';
		$html  = '<div id="' . esc_attr( $id ) . '" class="wpessential-cpt-validation" role="status" aria-live="polite" aria-labelledby="' . esc_attr( $id . '-title' ) . '" hidden>';
		$html .= '<h3 id="' . esc_attr( $id . '-title' ) . '">' . esc_html__( 'Validation report', 'wpessential' ) . '</h3>';
		$html .= '<p data-wpessential-' . esc_attr( $surface ) . '-validation-summary></p><ul data-wpessential-' . esc_attr( $surface ) . '-validation-issues></ul>';
		if ( isset( $config['effectiveArgs'] ) ) {
			$html .= '<details data-wpessential-' . esc_attr( $surface ) . '-effective-args-wrap hidden><summary>' . esc_html( $config['effectiveArgs'] ) . '</summary><pre data-wpessential-' . esc_attr( $surface ) . '-effective-args></pre></details>';
		}
		return $html . '</div>';
	}
}
