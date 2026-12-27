<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Core;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Server checks for trusted source editing and higher privilege builder operations. */
final class BuilderPermissions {
	public const MANAGE = 'manage_options';
	public const THEME = 'edit_theme_options';
	public const EDIT_SOURCE = 'unfiltered_html';

	public static function canManage(): bool {
		return function_exists( 'current_user_can' ) && current_user_can( self::MANAGE );
	}

	public static function canListUsers(): bool {
		return function_exists( 'current_user_can' ) && current_user_can( 'list_users' );
	}

	public static function canEditSource(): bool {
		return function_exists( 'current_user_can' ) && current_user_can( self::EDIT_SOURCE );
	}

	public static function canManageSource(): bool {
		return self::canEditSource() && self::canManage();
	}
}
