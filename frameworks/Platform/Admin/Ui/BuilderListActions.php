<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Common list controls for local builders and remote lists. */
final class BuilderListActions {
	/** A null URL opens the in-page editor. A false value omits creation. */
	public static function render( string $surface, string|false|null $createUrl, string $importUrl = '' ): string {
		$prefix = 'wpessential-' . $surface;
		$html   = '<div class="wpe-ui-list-heading__actions wpe-ui-page-header__actions">';
		if ( $createUrl !== false ) {
			$label = __( 'Add New', 'wpessential' );
			$body  = Icon::render( 'plus', 16 ) . esc_html( $label );
			$class = 'wpe-ui-button wpe-ui-button--primary';
			if ( $createUrl === null ) {
				$html .= '<button type="button" class="' . esc_attr( $class ) . '" data-wpe-managed-add>' . $body . '</button>';
			} else {
				$html .= '<a class="' . esc_attr( $class ) . '" href="' . esc_url( $createUrl ) . '" title="' . esc_attr( $label ) . '">' . $body . '</a>';
			}
		}
		$html .= '<span class="wpe-ui-icon-tooltip">' . Button::button(
			'',
			'ghost',
			[
				'id'               => $prefix . '-refresh',
				'class'            => 'wpe-ui-button--icon',
				'aria-label'       => __( 'Refresh', 'wpessential' ),
				'aria-describedby' => $prefix . '-refresh-tip',
			],
			false,
			'refresh',
		) . '<span id="' . esc_attr( $prefix . '-refresh-tip' ) . '" role="tooltip">' . esc_html__( 'Refresh', 'wpessential' ) . '</span></span>';
		$iconClass = 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon';
		if ( $surface === 'cpt' || $importUrl !== '' ) {
			$tip     = $prefix . '-import-tip';
			$caption = $importUrl === '' ? __( 'Import CPT UI JSON', 'wpessential' ) : __( 'Import CPT UI taxonomy JSON', 'wpessential' );
			$attrs   = ' class="' . esc_attr( $iconClass ) . '" aria-label="' . esc_attr( $caption ) . '" aria-describedby="' . esc_attr( $tip ) . '"';
			$html   .= '<span class="wpe-ui-icon-tooltip">';
			$html   .= $importUrl === '' ? '<button type="button" data-wpe-cptui-import hidden' . $attrs . '>' : '<a href="' . esc_url( $importUrl ) . '"' . $attrs . '>';
			$html   .= Icon::render( 'upload', 18 ) . ( $importUrl === '' ? '</button>' : '</a>' );
			$html   .= '<span id="' . esc_attr( $tip ) . '" role="tooltip">' . esc_html( $caption ) . '</span></span>';
		}
		$settings = $prefix . '-table-settings';
		$html    .= '<span class="wpe-ui-icon-tooltip"><button type="button" class="' . esc_attr( $iconClass ) . '" id="' . esc_attr( $settings ) . '"';
		$html    .= ' aria-label="' . esc_attr__( 'Table settings', 'wpessential' ) . '" aria-describedby="' . esc_attr( $prefix . '-settings-tip' ) . '" aria-expanded="false">';
		$html    .= Icon::render( 'cog', 18 ) . '</button><span id="' . esc_attr( $prefix . '-settings-tip' ) . '" role="tooltip">' . esc_html__( 'Settings', 'wpessential' ) . '</span></span>';
		return $html . '<aside id="' . esc_attr( $settings . '-panel' ) . '" hidden></aside></div>';
	}
}
