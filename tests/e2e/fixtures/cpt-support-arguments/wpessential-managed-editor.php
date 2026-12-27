<?php
/**
 * Render production editor markup in the SQLite-only Playground browser suite.
 * No database adapter, capability override, or server route is installed here.
 */
declare(strict_types=1);

use WPEssential\Modules\CustomCode\CustomCodeEditorConfig;
use WPEssential\Platform\Admin\Ui\BuilderEditorScreen;

add_action(
	'admin_footer',
	static function (): void {
		if ( ! current_user_can( 'unfiltered_html' ) || ! class_exists( BuilderEditorScreen::class ) ) {
			return;
		}
		if ( ! str_ends_with( (string) get_current_screen()->id, 'wpessential-custom-code' ) ) {
			return;
		}
		?>
		<template id="wpe-browser-draft">
			<button type="button" data-wpe-managed-add>Add managed draft</button>
			<div data-wpe-managed-editor hidden>
				<?php echo BuilderEditorScreen::render( CustomCodeEditorConfig::make() ); ?>
				<p data-wpe-managed-editor-feedback role="status"></p>
			</div>
		</template>
		<?php
	},
	1
);
