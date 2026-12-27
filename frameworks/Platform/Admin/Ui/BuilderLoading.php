<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class BuilderLoading {
	public static function render(): string {
		$html  = '<div class="wpe-ui-builder-loading" role="status"><span class="screen-reader-text">';
		$html .= esc_html__( 'Loading screen', 'wpessential' ) . '</span><div class="wpe-ui-builder-loading__main">';
		$html .= str_repeat( '<div class="wpe-ui-builder-loading__row"><span></span><span></span></div>', 6 );
		return $html . '</div><div class="wpe-ui-builder-loading__sidebar"><span></span><span></span><span></span></div></div>';
	}
}
