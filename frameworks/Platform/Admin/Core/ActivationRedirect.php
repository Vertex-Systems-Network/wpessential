<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Core;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Admin\PlatformAdminController;
use WPEssential\Platform\Admin\Ui\AdminUrl;
use WPEssential\Platform\Admin\Ui\Shell;

/** Sends the activating administrator to the WPEssential dashboard. */
final class ActivationRedirect {

	private const REDIRECT_TRANSIENT = 'wpessential_activation_redirect_';
	private static string $pluginBasename = '';

	public static function register( string $pluginFile ): void {
		self::$pluginBasename = function_exists( 'plugin_basename' ) ? plugin_basename( $pluginFile ) : basename( $pluginFile );

		if ( function_exists( 'add_action' ) ) {
			add_action( 'activated_plugin', [ self::class, 'activated' ], 10, 2 );
			add_action( 'admin_init', [ self::class, 'maybeRedirect' ], 1 );
		}
	}

	/** The action only saves presentation state; plugin boot and migrations stay on their request lifecycle. */
	public static function activated( string $plugin, bool $networkWide = false ): void {
		if ( $plugin !== self::$pluginBasename ) {
			return;
		}

		$userId = function_exists( 'get_current_user_id' ) ? (int) get_current_user_id() : 0;
		if ( $userId < 1 ) {
			return;
		}

		if ( function_exists( 'set_transient' ) ) {
			set_transient( self::REDIRECT_TRANSIENT . $userId, true, 5 * MINUTE_IN_SECONDS );
		}
	}

	public static function maybeRedirect(): void {
		if (
			! function_exists( 'is_admin' )
			|| ! is_admin()
			|| ( function_exists( 'is_network_admin' ) && is_network_admin() )
			|| ( function_exists( 'wp_doing_ajax' ) && wp_doing_ajax() )
			|| ! function_exists( 'get_current_user_id' )
			|| ! function_exists( 'get_transient' )
			|| ! function_exists( 'delete_transient' )
		) {
			return;
		}

		$userId = (int) get_current_user_id();
		if ( $userId < 1 || ! get_transient( self::REDIRECT_TRANSIENT . $userId ) ) {
			return;
		}
		if ( ! function_exists( 'current_user_can' ) || ! current_user_can( PlatformAdminController::CAPABILITY ) ) {
			return;
		}

		delete_transient( self::REDIRECT_TRANSIENT . $userId );
		$url = AdminUrl::page( Shell::DASHBOARD_SLUG );
		if ( function_exists( 'wp_safe_redirect' ) ) {
			wp_safe_redirect( $url );
			exit;
		}
	}
}
