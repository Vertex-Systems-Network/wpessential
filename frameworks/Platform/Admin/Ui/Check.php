<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Figma: UI/Check chip with an optional switch semantic or a native checkbox.
 */
final class Check {

	/** @param array<string,string|int|bool|null> $attrs Attributes of the checkbox input. */
	public static function render( string $label, array $attrs = [], bool $checked = false, bool $switch = true ): string {
		$for = isset( $attrs['id'] ) ? ' for="' . esc_attr( (string) $attrs['id'] ) . '"' : '';
		$input = [ 'type' => 'checkbox' ];
		if ( $switch ) {
			$input['role'] = 'switch';
		}

		return '<label class="wpe-ui-check"' . $for . '><input' . Attributes::render(
			$input + $attrs + [ 'checked' => $checked ]
		) . '> ' . esc_html( $label ) . '</label>';
	}
}
