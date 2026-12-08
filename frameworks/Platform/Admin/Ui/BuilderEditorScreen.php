<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Shared New/Edit screen frame used by the CPT and Taxonomy editors.
 * Surface-specific controls are rendered into the common Basics/options/action slots.
 */
final class BuilderEditorScreen {

	/**
	 * Open the shared editor frame and its Basics field grid.
	 *
	 * @param 'cpt'|'taxonomy' $surface
	 */
	public static function start( string $surface, string $title, string $icon, string $levelStatus ): string {
		if ( ! in_array( $surface, [ 'cpt', 'taxonomy' ], true ) ) {
			return '';
		}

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

	/** Close the common Basics field grid. */
	public static function endBasics(): string {
		return '</div>';
	}

	/** Close the common editor form and panel. */
	public static function finish(): string {
		return '</form></section>';
	}
}
