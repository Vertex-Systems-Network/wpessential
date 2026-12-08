<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Shared, configuration-driven New/Edit screen for post types and taxonomies.
 * Surface-specific fields and option groups are supplied as data or render callbacks.
 */
final class BuilderEditorScreen {

	/**
	 * Render an editor from a shared layout configuration.
	 *
	 * @param array{
	 *     surface:'cpt'|'taxonomy',
	 *     title:string,
	 *     icon:string,
	 *     levelStatus:string,
	 *     basics:list<array<string,mixed>>,
	 *     options:list<array<string,mixed>>,
	 *     publishing:list<array<string,mixed>>,
	 *     validation:callable,
	 *     actions:list<array<string,mixed>>
	 * } $config Screen configuration; custom callbacks preserve module-specific control behavior.
	 */
	public static function render( array $config ): string {
		$surface = $config['surface'];
		$html    = self::start( $surface, $config['title'], $config['icon'], $config['levelStatus'] );
		$html   .= self::renderFields( $config['basics'], $surface );
		$html   .= self::endBasics();

		foreach ( $config['options'] as $option ) {
			if ( ! isset( $option['title'] ) && is_callable( $option['render'] ?? null ) ) {
				$html .= self::capture( $option['render'] );
				continue;
			}

			$html .= self::renderFieldset( $option, $surface );
		}

		$html .= self::renderFields( $config['publishing'], $surface );
		$html .= self::capture( $config['validation'] );
		$html .= self::renderActions( $config['actions'] );

		return $html . self::finish();
	}

	/** @param list<array<string,mixed>> $fields @param 'cpt'|'taxonomy' $surface */
	private static function renderFields( array $fields, string $surface ): string {
		$html = '';
		foreach ( $fields as $field ) {
			if ( is_callable( $field['render'] ?? null ) ) {
				$html .= self::capture( $field['render'] );
				continue;
			}

			$type  = is_string( $field['type'] ?? null ) ? $field['type'] : '';
			$id    = is_string( $field['id'] ?? null ) ? $field['id'] : '';
			$label = is_string( $field['label'] ?? null ) ? $field['label'] : '';
			$key   = is_string( $field['key'] ?? null ) ? $field['key'] : '';
			$help  = is_string( $field['help'] ?? null ) ? $field['help'] : '';

			if ( $id === '' || $label === '' ) {
				continue;
			}

			if ( $type === 'text' ) {
				$attributes = [
					'class' => 'regular-text',
					'data-wpessential-' . $surface . '-field' => $key,
					'placeholder' => is_string( $field['placeholder'] ?? null ) ? $field['placeholder'] : '',
					'required'    => ( $field['required'] ?? false ) === true,
				];
				$attributes = array_merge( $attributes, self::htmlAttributes( $field['attributes'] ?? null ) );
				$html .= Field::input( $id, $label, $attributes, $help );
			} elseif ( $type === 'textarea' ) {
				$control = '<textarea id="' . esc_attr( $id ) . '" class="regular-text" rows="3" data-wpessential-'
					. esc_attr( $surface ) . '-field="' . esc_attr( $key ) . '"></textarea>';
				$html   .= Field::wrap( $id, $label, $control, $help );
			} elseif ( $type === 'select' && is_array( $field['choices'] ?? null ) ) {
				$choices    = self::stringChoices( $field['choices'] );
				$selected   = is_string( $field['selected'] ?? null ) ? $field['selected'] : '';
				$attributes = self::htmlAttributes( $field['attributes'] ?? null );
				$html .= Field::select( $id, $label, $choices, $selected, $attributes, $help );
			} elseif ( $type === 'checkbox' ) {
				$attributes = [ 'id' => $id ];
				$attributes = array_merge( $attributes, self::htmlAttributes( $field['attributes'] ?? null ) );
				$html .= Check::render(
					$label,
					$attributes,
					( $field['checked'] ?? false ) === true,
					( $field['switch'] ?? true ) === true
				);
			}
		}

		return $html;
	}

	/** @return array<string,string> */
	private static function stringChoices( mixed $choices ): array {
		if ( ! is_array( $choices ) ) {
			return [];
		}

		$result = [];
		foreach ( $choices as $value => $label ) {
			if ( is_string( $label ) ) {
				$result[ (string) $value ] = $label;
			}
		}

		return $result;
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

	/** @param array<string,mixed> $option @param 'cpt'|'taxonomy' $surface */
	private static function renderFieldset( array $option, string $surface ): string {
		$id    = is_string( $option['id'] ?? null ) ? $option['id'] : '';
		$title = is_string( $option['title'] ?? null ) ? $option['title'] : '';
		$class = is_string( $option['class'] ?? null ) ? $option['class'] : 'wpessential-cpt-options';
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
		$html .= '>';
		$html .= '<legend class="wpe-ui-builder__section">' . esc_html( $title ) . '</legend>';
		$html .= self::renderFields( is_array( $option['fields'] ?? null ) ? $option['fields'] : [], $surface );
		if ( is_callable( $option['render'] ?? null ) ) {
			$html .= self::capture( $option['render'] );
		}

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

	/** @param 'cpt'|'taxonomy' $surface */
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

	private static function capture( callable $render ): string {
		ob_start();
		$result = $render();
		$output = ob_get_clean();

		return ( is_string( $output ) ? $output : '' ) . ( is_string( $result ) ? $result : '' );
	}
}
