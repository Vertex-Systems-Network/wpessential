<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Contracts\ModuleInterface;
use WPEssential\Contracts\ServiceRegistryInterface;
use WPEssential\Modules\SiteKit\SiteKitAbilities;
use WPEssential\Modules\SiteKit\SiteKitAdmin;
use WPEssential\Modules\SiteKit\SiteKitAjaxHandler;
use WPEssential\Modules\SiteKit\SiteKitSnippets;
use WPEssential\Modules\SiteKit\SiteKitStore;
use WPEssential\Platform\Modules\ModuleManifest;
use WPEssential\Platform\WordPress\Ajax\AjaxRoute;
use WPEssential\Platform\WordPress\Ajax\AjaxRouteRegistry;
use WPEssential\Platform\WordPress\Security\NonceOperation;

/** Independent Custom Code module, retaining the existing snippet storage and safeguards. */
final class CustomCodeModule implements ModuleInterface {
	public const ID = 'custom-code';

	public function manifest(): ModuleManifest {
		return new ModuleManifest( id: self::ID, name: 'Custom Code', version: '0.1.0', edition: 'free' );
	}

	public function register( ServiceRegistryInterface $services ): void {
		$snippets = new SiteKitSnippets();
		$routes = $services->has( 'platform.ajax.routes' ) ? $services->get( 'platform.ajax.routes' ) : null;
		if ( $routes instanceof AjaxRouteRegistry ) {
			$routes->register( new AjaxRoute( SiteKitAdmin::AJAX_SNIPPETS, new SiteKitAjaxHandler( SiteKitAdmin::AJAX_SNIPPETS, new SiteKitStore(), $snippets ), NonceOperation::Update, SiteKitAbilities::CAPABILITY ) );
		}
		if ( function_exists( 'add_action' ) && function_exists( 'add_filter' ) ) {
			$snippets->register();
			( new SiteKitAdmin( new SiteKitStore(), $snippets ) )->registerCustomCode();
		}
	}

	public function boot( ServiceRegistryInterface $services ): void {}
}
