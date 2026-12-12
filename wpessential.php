<?php
/**
 * Plugin Name: WPEssential
 * Plugin URI: https://wpessential.org/plugins/wpessential
 * Description: Create custom post types and taxonomies without code. Visual builder for labels, permalinks, REST API, archives, block templates and more.
 * Version: 3.3.4
 * Requires at least: 6.9
 * Requires PHP: 8.2
 * Author: WPEssential
 * Author URI: https://wpessential.org
 * License: GPL-3.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-3.0.html
 * Text Domain: wpessential
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'WPE_VERSION' ) ) {
	define( 'WPE_VERSION', '3.3.4' );
}

if ( ! defined( 'WPE_PLATFORM_API_VERSION' ) ) {
	define( 'WPE_PLATFORM_API_VERSION', '0.1.0' );
}

if ( ! defined( 'WPE_PLATFORM_SCHEMA_GENERATION' ) ) {
	define( 'WPE_PLATFORM_SCHEMA_GENERATION', 1 );
}

if ( ! defined( 'WPE_AJAX_ACTION' ) ) {
	define( 'WPE_AJAX_ACTION', 'wpessential_dispatch' );
}

if ( ! defined( 'WPE_NONCE_ACTION' ) ) {
	define( 'WPE_NONCE_ACTION', 'wpessential_request' );
}

if ( ! defined( 'WPE_DEBUG' ) ) {
	define( 'WPE_DEBUG', false );
}

$wpessential_compatibility_notice = static function ( string $message ): void {
	if ( ! function_exists( 'add_action' ) ) {
		return;
	}

	add_action(
		'admin_notices',
		static function () use ( $message ): void {
			printf(
				'<div class="notice notice-error"><p>%s</p></div>',
				esc_html( $message )
			);
		}
	);
};

if ( PHP_VERSION_ID < 80200 ) {
	$wpessential_compatibility_notice( 'WPEssential requires PHP 8.2 or newer.' );
	return;
}

if ( function_exists( 'get_bloginfo' ) ) {
	$wpessential_wordpress_version = (string) get_bloginfo( 'version' );
	if ( $wpessential_wordpress_version !== '' && version_compare( $wpessential_wordpress_version, '6.9', '<' ) ) {
		$wpessential_compatibility_notice( 'WPEssential requires WordPress 6.9 or newer.' );
		return;
	}
}

$wpessential_autoload = __DIR__ . '/vendor/autoload.php';
if ( ! is_readable( $wpessential_autoload ) ) {
	$wpessential_compatibility_notice( 'WPEssential could not load its Composer autoloader. Reinstall the plugin package.' );
	return;
}

require_once $wpessential_autoload;

\WPEssential\Platform\Admin\Core\ActivationRedirect::register( __FILE__ );

if ( ! defined( 'WPE_FREE_BOOTSTRAP_READY' ) ) {
	define( 'WPE_FREE_BOOTSTRAP_READY', true );
}

add_action(
	'plugins_loaded',
	static function (): void {
		\WPEssential\Bootstrap\Plugin::boot();
	},
	-100
);
