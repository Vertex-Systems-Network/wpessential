<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode;

use WPEssential\Platform\Admin\Core\BuilderPermissions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Modules\CustomCode\Persistence\CustomCodeRuntime;
use WPEssential\Contracts\ModuleInterface;
use WPEssential\Contracts\ServiceRegistryInterface;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportAjaxHandler;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportBatchService;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportCheckpointStoreInterface;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportMapper;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportPreview;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLegacyImportSourceInterface;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeListAjaxHandler;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleService;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditor;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditorAjaxHandler;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleAjaxHandler;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeListReadModel;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeRepositoryInterface;
use WPEssential\Modules\CustomCode\Persistence\WpdbCustomCodeRepository;
use WPEssential\Modules\CustomCode\Persistence\WordPressCustomCodeLegacyImportCheckpointStore;
use WPEssential\Modules\CustomCode\Persistence\WordPressCustomCodeLegacyImportSource;
use WPEssential\Modules\SiteKit\SiteKitAbilities;
use WPEssential\Modules\SiteKit\SiteKitAdmin;
use WPEssential\Modules\SiteKit\SiteKitAjaxHandler;
use WPEssential\Modules\SiteKit\SiteKitSnippets;
use WPEssential\Modules\SiteKit\SiteKitStore;
use WPEssential\Platform\Database\DatabaseAdapterInterface;
use WPEssential\Platform\Admin\Core\CoreAjaxRoutes;
use WPEssential\Platform\Modules\ModuleManifest;
use WPEssential\Platform\WordPress\Ajax\AjaxRoute;
use WPEssential\Platform\WordPress\Ajax\AjaxRouteRegistry;
use WPEssential\Platform\WordPress\Security\NonceOperation;

/** Independent Custom Code module, retaining the existing snippet storage and safeguards. */
final class CustomCodeModule implements ModuleInterface {
	public const ID = 'custom-code';
	public const AJAX_LEGACY_IMPORT = CustomCodeLegacyImportAjaxHandler::TYPE;

	public function manifest(): ModuleManifest {
		return new ModuleManifest( id: self::ID, name: 'Custom Code', version: '0.1.0', edition: 'free' );
	}

	public function register( ServiceRegistryInterface $services ): void {
		$networkId = function_exists( 'get_current_network_id' ) ? max( 1, (int) get_current_network_id() ) : 1;
		$siteId    = function_exists( 'get_current_blog_id' ) ? max( 1, (int) get_current_blog_id() ) : 1;
		$services->set( 'custom-code.legacy-import-preview', new CustomCodeLegacyImportPreview( $networkId, $siteId ) );
		$source      = new WordPressCustomCodeLegacyImportSource();
		$checkpoints = new WordPressCustomCodeLegacyImportCheckpointStore();
		$importer    = null;
		$uiImporter  = null;
		$services->set( CustomCodeLegacyImportSourceInterface::class, $source );
		$services->set( CustomCodeLegacyImportCheckpointStoreInterface::class, $checkpoints );
		$database = $services->has( 'platform.database' ) ? $services->get( 'platform.database' ) : null;
		if ( $database instanceof DatabaseAdapterInterface ) {
			$repository = new WpdbCustomCodeRepository( $database, $networkId, $siteId );
			$services->set( 'custom-code.repository', $repository );
			$services->set( CustomCodeRepositoryInterface::class, $repository );
			$lifecycle = new CustomCodeLifecycleService( $repository );
			$services->set( 'custom-code.lifecycle', $lifecycle );
			$editor = new CustomCodeDraftEditor( $repository );
			$services->set( 'custom-code.editor', $editor );
			$list = new CustomCodeListReadModel( $repository );
			$services->set( 'custom-code.list', $list );
			$importer = new CustomCodeLegacyImportBatchService(
				$source,
				new CustomCodeLegacyImportPreview( $networkId, $siteId ),
				$checkpoints,
				$repository,
				new CustomCodeLegacyImportMapper(),
			);
			$services->set( 'custom-code.legacy-import', $importer );
			$routes = $services->has( 'platform.ajax.routes' ) ? $services->get( 'platform.ajax.routes' ) : null;
			if ( $routes instanceof AjaxRouteRegistry ) {
				$routes->register(
					new AjaxRoute(
						CustomCodeListAjaxHandler::TYPE,
						new CustomCodeListAjaxHandler( $list ),
						NonceOperation::Apply,
						SiteKitAbilities::CAPABILITY,
					)
				);
				CoreAjaxRoutes::expose( CustomCodeListAjaxHandler::TYPE );
				$routes->register(
					new AjaxRoute(
						CustomCodeLifecycleAjaxHandler::TYPE,
						new CustomCodeLifecycleAjaxHandler( $lifecycle ),
						NonceOperation::Update,
						BuilderPermissions::EDIT_SOURCE,
					)
				);
				if ( BuilderPermissions::canEditSource() ) {
					CoreAjaxRoutes::expose( CustomCodeLifecycleAjaxHandler::TYPE );
				}
				$routes->register(
					new AjaxRoute(
						CustomCodeDraftEditorAjaxHandler::TYPE,
						new CustomCodeDraftEditorAjaxHandler( $editor ),
						NonceOperation::Update,
						BuilderPermissions::EDIT_SOURCE,
					)
				);
				if ( BuilderPermissions::canEditSource() ) {
					CoreAjaxRoutes::expose( CustomCodeDraftEditorAjaxHandler::TYPE );
				}
				$routes->register(
					new AjaxRoute(
						self::AJAX_LEGACY_IMPORT,
						new CustomCodeLegacyImportAjaxHandler( $importer ),
						NonceOperation::Apply,
						BuilderPermissions::EDIT_SOURCE,
					)
				);
				CoreAjaxRoutes::expose( self::AJAX_LEGACY_IMPORT );
				$uiImporter = $importer;
			}
		}
		$runtime = isset( $repository ) && $importer !== null ? new CustomCodeRuntime( $repository, $importer, $siteId ) : null;
		$snippets = new SiteKitSnippets( $runtime );
		$routes = $services->has( 'platform.ajax.routes' ) ? $services->get( 'platform.ajax.routes' ) : null;
		if ( $routes instanceof AjaxRouteRegistry ) {
			$routes->register( new AjaxRoute( SiteKitAdmin::AJAX_SNIPPETS, new SiteKitAjaxHandler( SiteKitAdmin::AJAX_SNIPPETS, new SiteKitStore(), $snippets ), NonceOperation::Update, SiteKitAbilities::CAPABILITY ) );
		}
		if ( function_exists( 'add_action' ) && function_exists( 'add_filter' ) ) {
			$snippets->register();
			( new SiteKitAdmin( new SiteKitStore(), $snippets, $uiImporter ) )->registerCustomCode();
		}
	}

	public function boot( ServiceRegistryInterface $services ): void {}
}
