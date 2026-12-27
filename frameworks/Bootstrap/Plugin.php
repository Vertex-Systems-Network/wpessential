<?php

declare(strict_types=1);

namespace WPEssential\Bootstrap;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use LogicException;
use Throwable;
use WPEssential\Contracts\DefinitionRepositoryInterface;
use WPEssential\Contracts\ModuleActivationPolicyInterface;
use WPEssential\Contracts\ModuleInterface;
use WPEssential\Kernel\Kernel;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeModule;
use WPEssential\Modules\CustomCode\Persistence\Migrations\CreateCustomCodeTablesMigration;
use WPEssential\Modules\CustomTables\CustomTablesAdminController;
use WPEssential\Modules\CustomTables\CustomTablesModule;
use WPEssential\Modules\CustomTables\Migration\Precondition\Probe\WordPressMetadataPreconditionFactsProvider;
use WPEssential\Modules\CustomTables\Migration\Readiness\Composition\CustomTablesRuntimeCompositionFactory;
use WPEssential\Modules\CustomTables\Migration\Readiness\Composition\Persistence\CreateMigrationExecutionConfirmationStoreMigration;
use WPEssential\Modules\CustomTables\Migration\Readiness\Composition\Persistence\WpdbMigrationExecutionConfirmationProvider;
use WPEssential\Modules\CustomTables\Migration\Readiness\Composition\Persistence\WpdbMigrationExecutionConfirmationIssuer;
use WPEssential\Modules\CustomTables\Migration\Recovery\Provider\FailClosedRecoveryVerificationProvider;
use WPEssential\Modules\CustomTables\Migration\Recovery\Provider\LocalBackupRecoveryVerificationProvider;
use WPEssential\Modules\Backup\Verification\LocalBackupManifestVerifier;
use WPEssential\Modules\CustomTables\Migration\Review\Persistence\CreateMigrationReviewSnapshotStoreMigration;
use WPEssential\Modules\CustomTables\Migration\Review\WordPressProviderCapabilityProfileResolver;
use WPEssential\Modules\CustomTables\Migration\Run\Persistence\CreateMigrationRunStoreMigration;
use WPEssential\Modules\CustomTables\Schema\WordPressCt1SchemaIntrospector;
use WPEssential\Modules\Taxonomies\TaxonomyModule;
use WPEssential\Platform\Abilities\AbilityRegistry;
use WPEssential\Platform\Assets\AssetRegistry;
use WPEssential\Platform\Assets\AssetServices;
use WPEssential\Platform\Assets\NativeWordPressAssetEnvironment;
use WPEssential\Platform\Assets\TrustedAssetBuildEntryRegistry;
use WPEssential\Platform\Assets\WordPressAssetLoader;
use WPEssential\Platform\Admin\AdminAssetManifest;
use WPEssential\Platform\Admin\Connect\Account;
use WPEssential\Platform\Admin\Connect\AiConnect;
use WPEssential\Platform\Admin\Connect\AiActivityLog;
use WPEssential\Platform\Admin\Connect\AiConnectScreen;
use WPEssential\Platform\Admin\Connect\AiOAuth;
use WPEssential\Platform\Admin\Connect\Mcp\SettingsAbilities;
use WPEssential\Platform\Admin\Connect\McpServer;
use WPEssential\Platform\Admin\Connect\LicenseScreen;
use WPEssential\Platform\Admin\Connect\LicenseService;
use WPEssential\Platform\Admin\Connect\SiteProof;
use WPEssential\Platform\Admin\Core\CoreAdminController;
use WPEssential\Platform\Admin\Core\CoreAjaxRoutes;
use WPEssential\Platform\Admin\Demos\DemoCatalog;
use WPEssential\Platform\Admin\Demos\DemosScreen;
use WPEssential\Platform\Admin\Docs\DocsScreen;
use WPEssential\Platform\Admin\Elements\ElementRegistry;
use WPEssential\Platform\Admin\Elements\ElementsScreen;
use WPEssential\Platform\Admin\Core\ModuleToggleStore;
use WPEssential\Platform\Admin\Core\OptionContractReader;
use WPEssential\Platform\Admin\PlatformAdminController;
use WPEssential\Platform\Admin\Ui\Shell;
use WPEssential\Platform\Admin\RuntimeDiagnosticsSnapshot;
use WPEssential\Platform\Audit\AuditServices;
use WPEssential\Platform\Audit\InMemoryAuditLogger;
use WPEssential\Platform\Audit\Migrations\CreateAuditEventsTableMigration;
use WPEssential\Platform\Audit\PersistentAuditLogger;
use WPEssential\Platform\Auth\ExecutionChannel;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Auth\PolicyEngine;
use WPEssential\Platform\Auth\Principal;
use WPEssential\Platform\Demos\Import\Importer;
use WPEssential\Platform\Tools\ImportExport;
use WPEssential\Platform\Tools\Reset;
use WPEssential\Platform\Tools\RestAuth;
use WPEssential\Platform\Tools\ComingSoon;
use WPEssential\Platform\Tools\RestControl;
use WPEssential\Platform\Tools\ToolScreen;
use WPEssential\Platform\Cache\RequestLocalCache;
use WPEssential\Platform\Database\Migrations\MigrationCoordinator;
use WPEssential\Platform\Database\Migrations\MigrationRegistry;
use WPEssential\Platform\Database\Migrations\MigrationRunner;
use WPEssential\Platform\Database\Migrations\WpdbMigrationStateStore;
use WPEssential\Platform\Database\NativeWpdbAdapter;
use WPEssential\Platform\DataSources\DataSourceRegistry;
use WPEssential\Platform\Definitions\DefinitionScope;
use WPEssential\Platform\Definitions\InMemoryDefinitionRepository;
use WPEssential\Platform\Definitions\Migrations\CreateDefinitionTablesMigration;
use WPEssential\Platform\Definitions\Migrations\CreateDefinitionRevisionsMigration;
use WPEssential\Platform\Definitions\PersistentDefinitionRepository;
use WPEssential\Platform\Definitions\WpdbDefinitionTableGateway;
use WPEssential\Platform\Events\EventBus;
use WPEssential\Platform\Events\EventServices;
use WPEssential\Platform\Modules\DefaultModuleActivationPolicy;
use WPEssential\Platform\Modules\ModuleManifest;
use WPEssential\Platform\Demos\Import\Demos as ImportDemos;
use WPEssential\Platform\Demos\Import\Rest as ImportRest;
use WPEssential\Platform\Kit\Kit;
use WPEssential\Platform\SiteTools\SiteTools;
use WPEssential\Platform\Observability\BoundedInMemoryTraceRecorder;
use WPEssential\Platform\Observability\NullTraceRecorder;
use WPEssential\Platform\Rendering\RenderingServiceRegistrar;
use WPEssential\Platform\WordPress\Abilities\NativeWordPressAbilityEnvironment;
use WPEssential\Platform\WordPress\Abilities\WordPressAbilityBridge;
use WPEssential\Platform\WordPress\Abilities\WordPressCapabilityChecker;
use WPEssential\Platform\WordPress\Abilities\WordPressExecutionContextFactory;
use WPEssential\Platform\WordPress\Ajax\AjaxDispatcher;
use WPEssential\Platform\WordPress\Ajax\AjaxRouteRegistry;
use WPEssential\Platform\WordPress\Ajax\NativeWordPressAjaxEnvironment;
use WPEssential\Platform\WordPress\Ajax\WordPressAjaxGateway;
use WPEssential\Platform\WordPress\Auth\WordPressAuthorizationServices;
use WPEssential\Platform\WordPress\Auth\WordPressPostResourceAuthorizer;
use WPEssential\Platform\WordPress\Registrations\AtomicCompiledRegistrationStore;
use WPEssential\Platform\WordPress\Registrations\CompiledRegistrationScope;
use WPEssential\Platform\WordPress\Registrations\CompiledRegistrationStoreInterface;
use WPEssential\Platform\WordPress\Registrations\InMemoryCompiledRegistrationStore;
use WPEssential\Platform\WordPress\Registrations\Migrations\CreateCompiledRegistrationTablesMigration;
use WPEssential\Platform\WordPress\Registrations\PermalinkRuntime;
use WPEssential\Platform\WordPress\Registrations\PostTypeRuntimeRegistrar;
use WPEssential\Platform\WordPress\Registrations\PostTypeRuntimeProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\RegistrationCompilationStatus;
use WPEssential\Platform\WordPress\Registrations\RegistrationCompiler;
use WPEssential\Platform\WordPress\Registrations\RegistrationDefinitionProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\RegistrationRuntimeLoader;
use WPEssential\Platform\WordPress\Registrations\TaxonomyRuntimeRegistrar;
use WPEssential\Platform\WordPress\Registrations\TaxonomyRuntimeProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\WpdbCompiledRegistrationPersistenceGateway;
use WPEssential\Platform\WordPress\Security\NativeWordPressNonceEnvironment;
use WPEssential\Platform\WordPress\Security\NonceManager;

final class Plugin {

	public const VERSION           = '0.1.0-dev';
	public const MINIMUM_WORDPRESS = '6.9';
	public const MINIMUM_PHP       = '8.2';

	private static ?Kernel $kernel = null;
	private static ?ModuleActivationPolicyInterface $moduleActivationPolicy = null;

	/** @var list<ModuleInterface> */
	private static array $contributedModules = [];

	public static function setModuleActivationPolicy( ModuleActivationPolicyInterface $policy ): void {
		self::assertPreBootConfigurationOpen();
		self::$moduleActivationPolicy = $policy;
	}

	public static function registerModule( ModuleInterface $module ): void {
		self::assertPreBootConfigurationOpen();
		self::$contributedModules[] = $module;
	}

	public static function boot(): ?Kernel {
		if ( self::$kernel instanceof Kernel ) {
			return self::$kernel;
		}
		if ( ! self::environmentSupported() ) {
			return null;
		}

		$activationPolicy = self::$moduleActivationPolicy ?? new DefaultModuleActivationPolicy();
		self::$kernel     = new Kernel( moduleActivationPolicy: $activationPolicy );
		$services         = self::$kernel->services();

		$nonceAction = defined( 'WPE_NONCE_ACTION' ) ? (string) WPE_NONCE_ACTION : 'wpessential_request';
		$ajaxAction  = defined( 'WPE_AJAX_ACTION' ) ? (string) WPE_AJAX_ACTION : 'wpessential_dispatch';
		$debug       = defined( 'WPE_DEBUG' ) && WPE_DEBUG === true;

		$nonceManager    = new NonceManager( new NativeWordPressNonceEnvironment(), $nonceAction );
		$ajaxEnvironment = new NativeWordPressAjaxEnvironment();
		$ajaxRoutes      = new AjaxRouteRegistry();
		$ajaxDispatcher  = new AjaxDispatcher( $ajaxRoutes, $nonceManager, [ $ajaxEnvironment, 'currentUserCan' ] );
		$ajaxGateway     = new WordPressAjaxGateway( $ajaxAction, $ajaxDispatcher, $ajaxEnvironment );

		$abilityEnvironment     = new NativeWordPressAbilityEnvironment();
		$abilityContexts        = new WordPressExecutionContextFactory( $abilityEnvironment );
		$capabilityChecker      = new WordPressCapabilityChecker( $abilityEnvironment );
		$postResourceAuthorizer = new WordPressPostResourceAuthorizer();
		$abilityPolicy          = new PolicyEngine( $capabilityChecker );
		$abilities              = new AbilityRegistry( $abilityPolicy );
		$abilityBridge          = new WordPressAbilityBridge( $abilities, $abilityEnvironment, $abilityContexts );
		$dataSources            = new DataSourceRegistry();
		$cache                  = new RequestLocalCache();

		[$definitionRepository, $registrationStore, $database, $migrationCoordinator] = self::createPersistenceServices();
		$events                = new EventBus();
		$audit                 = $database instanceof NativeWpdbAdapter
			? new PersistentAuditLogger( $database )
			: new InMemoryAuditLogger();
		$registrationProviders = new RegistrationDefinitionProviderRegistry();
		$registrationCompiler  = new RegistrationCompiler( $registrationStore );
		$registrationRuntime   = new RegistrationRuntimeLoader( $registrationStore );
		$registrationStatus    = new RegistrationCompilationStatus();
		$permalinks            = new PermalinkRuntime();
		$postTypeRuntimeProviders = new PostTypeRuntimeProviderRegistry();
		if ( function_exists( 'apply_filters' ) ) {
			$registeredProviders = apply_filters( 'wpessential_post_type_runtime_providers', $postTypeRuntimeProviders );
			if ( $registeredProviders instanceof PostTypeRuntimeProviderRegistry ) {
				$postTypeRuntimeProviders->merge( $registeredProviders );
			}
		}
		$postTypeRegistrar     = new PostTypeRuntimeRegistrar( $registrationRuntime, $permalinks, $postTypeRuntimeProviders );
		$taxonomyRuntimeProviders = new TaxonomyRuntimeProviderRegistry();
		if ( function_exists( 'apply_filters' ) ) {
			$registeredTaxonomyProviders = apply_filters( 'wpessential_taxonomy_runtime_providers', $taxonomyRuntimeProviders );
			if ( $registeredTaxonomyProviders instanceof TaxonomyRuntimeProviderRegistry ) {
				$taxonomyRuntimeProviders->merge( $registeredTaxonomyProviders );
			}
		}
		$taxonomyRegistrar     = new TaxonomyRuntimeRegistrar( $registrationRuntime, $taxonomyRuntimeProviders, $permalinks );
		$traces                = $debug ? new BoundedInMemoryTraceRecorder() : new NullTraceRecorder();

		$pluginRoot         = dirname( __DIR__, 2 );
		$pluginFile         = $pluginRoot . '/wpessential.php';
		$pluginUrl          = function_exists( 'plugin_dir_url' ) ? (string) plugin_dir_url( $pluginFile ) : '';
		$runtimeDiagnostics = new RuntimeDiagnosticsSnapshot( self::$kernel, $traces, $debug );
		$adminAssets        = new AdminAssetManifest( $pluginRoot, $pluginUrl );
		$adminController    = new PlatformAdminController( $runtimeDiagnostics, $adminAssets );
		$moduleToggles      = new ModuleToggleStore();
		$license            = new LicenseService();
		$license->schedule();
		$siteProof = new SiteProof();
		$siteProof->register();
		$account = new Account( $license, $siteProof );
		$elements  = new ElementRegistry();
		// Free, as in the Hi WPEssential theme it replaces: every site can connect its own AI assistant.
		$aiConnect = new AiConnect( static fn (): bool => $moduleToggles->isEnabled( 'ai-connect' ) );
		ImportDemos::useLicense( $license, static fn (): bool => Shell::premiumAvailable() );
		ImportRest::boot();
		SiteTools::boot( $pluginUrl, defined( 'WPE_VERSION' ) ? (string) WPE_VERSION : '0' );
		Kit::boot( $pluginRoot, $pluginUrl, defined( 'WPE_VERSION' ) ? (string) WPE_VERSION : '0', $elements );
		( new SettingsAbilities( $moduleToggles, $elements, $license ) )->register( $abilities );
		( new McpServer( $abilities, $aiConnect, $audit ) )->register();
		( new AiOAuth( $aiConnect ) )->register();
		( new CoreAjaxRoutes( $ajaxRoutes, $ajaxDispatcher, $abilities, $abilityContexts, $aiConnect, $ajaxAction ) )->register();
		$toolRun      = static function ( string $ability, array $input ) use ( $abilities ): mixed {
			return $abilities->execute(
				$ability,
				$input,
				new ExecutionContext(
					principal: new Principal( function_exists( 'get_current_user_id' ) ? (int) get_current_user_id() : null ),
					siteId: function_exists( 'get_current_blog_id' ) ? max( 1, (int) get_current_blog_id() ) : 1,
					channel: ExecutionChannel::Ui,
				)
			);
		};
		$toolOn       = static fn ( string $module ): bool => $moduleToggles->isEnabled( $module );
		$importExport = static fn (): ImportExport => new ImportExport(
			$toolRun,
			static fn ( string $option ): mixed => get_option( $option, [] ),
			static function ( string $option, mixed $value ): void {
			update_option( $option, $value, false );
			}
		);
		$reset        = static fn (): Reset => new Reset(
			$toolRun,
			static function ( string $option ): void {
				delete_option( $option );
			},
			static function (): int {
				$record = Importer::imported();
				return count( (array) ( $record['posts'] ?? [] ) ) + count( (array) ( $record['terms'] ?? [] ) );
			},
			static fn (): int => (int) Importer::remove(),
		);
		( new RestControl( static fn (): bool => $moduleToggles->isEnabled( 'rest-api' ) ) )->register();
		( new ComingSoon( static fn (): bool => $moduleToggles->isEnabled( 'coming-soon' ) ) )->register();
		if ( function_exists( 'add_filter' ) ) {
			// API keys and JWT: only while REST API Control is on and the switches are on.
			( new RestAuth( static fn (): array => $moduleToggles->isEnabled( 'rest-api' ) ? RestControl::settings() : [] ) )->register();
		}
		$coreAdmin    = new CoreAdminController(
			self::$kernel,
			$moduleToggles,
			new OptionContractReader( $pluginRoot ),
			$adminAssets,
			[
				new DemosScreen( new DemoCatalog() ),
				new ElementsScreen( $elements ),
				new AiConnectScreen( $aiConnect, new AiActivityLog( $database instanceof NativeWpdbAdapter ? $database : null ) ),
				new LicenseScreen( $license, $account ),
				new DocsScreen(),
				new ToolScreen( ToolScreen::IMPORT_EXPORT, $importExport, $reset, $toolOn ),
				new ToolScreen( ToolScreen::RESET, $importExport, $reset, $toolOn ),
				new ToolScreen( ToolScreen::REST_API, $importExport, $reset, $toolOn ),
				new ToolScreen( ToolScreen::COMING_SOON, $importExport, $reset, $toolOn ),
			],
			$account,
		);
		Shell::configure( $activationPolicy->allows( new ModuleManifest( id: 'premium-probe', name: 'Premium probe', version: '0.0.0', edition: 'pro' ) ) );

		$services->set( 'platform.nonce', $nonceManager );
		$services->set( 'platform.ajax.routes', $ajaxRoutes );
		$services->set( 'platform.ajax.dispatcher', $ajaxDispatcher );
		$services->set( 'platform.ajax.gateway', $ajaxGateway );
		$services->set( 'platform.abilities', $abilities );
		$services->set( 'platform.abilities.policy', $abilityPolicy );
		$services->set( 'platform.abilities.contexts', $abilityContexts );
		$services->set( 'platform.abilities.wordpress', $abilityBridge );
		$services->set( WordPressAuthorizationServices::CAPABILITY_CHECKER, $capabilityChecker );
		$services->set( WordPressAuthorizationServices::POST_RESOURCES, $postResourceAuthorizer );
		$services->set( EventServices::BUS, $events );
		$services->set( AuditServices::LOGGER, $audit );
		$services->set( 'platform.data-sources', $dataSources );
		$services->set( 'platform.cache', $cache );
		( new RenderingServiceRegistrar() )->register( $services );

		$assetRegistry = $services->get( AssetServices::REGISTRY );
		if ( ! $assetRegistry instanceof AssetRegistry ) {
			throw new LogicException( 'Canonical platform.assets service must be an AssetRegistry.' );
		}
		$assetBuildEntries = new TrustedAssetBuildEntryRegistry( $assetRegistry );
		$assetLoader       = new WordPressAssetLoader(
			$assetRegistry,
			$assetBuildEntries,
			$adminAssets,
			new NativeWordPressAssetEnvironment(),
		);
		$services->set( AssetServices::BUILD_ENTRIES, $assetBuildEntries );
		$services->set( AssetServices::MANIFEST, $adminAssets );
		$services->set( AssetServices::WORDPRESS, $assetLoader );
		$customTablesModule = null;
		if ( $database instanceof NativeWpdbAdapter ) {
			$services->set( 'platform.database', $database );
			$networkId = function_exists( 'get_current_network_id' ) ? max( 1, (int) get_current_network_id() ) : 1;
			$siteId    = function_exists( 'get_current_blog_id' ) ? max( 1, (int) get_current_blog_id() ) : 1;
			$wpdb      = $GLOBALS['wpdb'] ?? null;
			if ( is_object( $wpdb ) && self::proCustomTablesRuntimeAvailable() ) {
				$schemaIntrospector = new WordPressCt1SchemaIntrospector( $wpdb );
				$metadataFacts      = new WordPressMetadataPreconditionFactsProvider( $schemaIntrospector );
				$confirmations      = new WpdbMigrationExecutionConfirmationProvider( $database, $siteId );
				$services->set(
					'custom-tables.runtime-composition.factory',
					CustomTablesRuntimeCompositionFactory::production(
						database: $database,
						policy: $abilityPolicy,
						metadataFacts: $metadataFacts,
						recoveryVerification: defined( 'WP_CONTENT_DIR' )
							? new LocalBackupRecoveryVerificationProvider(
								new LocalBackupManifestVerifier( WP_CONTENT_DIR . '/wpessential-backups', $siteId ),
							)
							: new FailClosedRecoveryVerificationProvider(),
						confirmations: $confirmations,
						networkId: $networkId,
						siteId: $siteId,
					),
				);
				$services->set(
					'custom-tables.execution-confirmation.issuer',
					new WpdbMigrationExecutionConfirmationIssuer( $database, $confirmations, $abilityPolicy, $siteId ),
				);
				$customTablesModule = new CustomTablesModule(
					$schemaIntrospector,
					new WordPressProviderCapabilityProfileResolver( $wpdb ),
					property_exists( $wpdb, 'prefix' ) ? (string) $wpdb->prefix : '',
				);
			}
		}
		if ( $migrationCoordinator instanceof MigrationCoordinator ) {
			$services->set( 'platform.database.migrations', $migrationCoordinator );
		}
		$services->set( 'platform.definitions', $definitionRepository );
		$services->set( 'platform.registrations.store', $registrationStore );
		$services->set( 'platform.registrations.providers', $registrationProviders );
		$services->set( 'platform.registrations.compiler', $registrationCompiler );
		$services->set( 'platform.registrations.runtime', $registrationRuntime );
		$services->set( 'platform.registrations.compilation-status', $registrationStatus );
		$services->set( 'platform.registrations.post-types', $postTypeRegistrar );
		$services->set( 'platform.registrations.post-type-runtime-providers', $postTypeRuntimeProviders );
		$services->set( 'platform.registrations.taxonomies', $taxonomyRegistrar );
		$services->set( 'platform.traces', $traces );
		$services->set( 'platform.admin.diagnostics', $runtimeDiagnostics );
		$services->set( 'platform.admin.assets', $adminAssets );
		$services->set( 'platform.admin.controller', $adminController );
		$services->set( 'platform.admin.core', $coreAdmin );
		$services->set( 'platform.modules.toggles', $moduleToggles );

		$modules = [ new CustomPostTypeModule(), new TaxonomyModule() ];
		$modules[] = new \WPEssential\Modules\CustomCode\CustomCodeModule();
		// Pro builds before ADR-0239 still register Site Kit themselves; avoid a duplicate module id.
		if ( ! defined( 'WPE_PRO_FILE' ) || ! is_file( dirname( (string) WPE_PRO_FILE ) . '/frameworks/Modules/SiteKit/SiteKitModule.php' ) ) {
			$modules[] = new \WPEssential\Modules\SiteKit\SiteKitModule();
		}
		if ( $customTablesModule instanceof CustomTablesModule ) {
			$modules[] = $customTablesModule;
		}
		foreach ( array_merge( $modules, self::$contributedModules ) as $module ) {
			// Modules switched off in WPEssential Core are never registered with the kernel.
			if ( $moduleToggles->isEnabled( $module->manifest()->id ) ) {
				self::$kernel->registerModule( $module );
			}
		}

		if ( function_exists( 'add_action' ) ) {
			$ajaxGateway->register();
			$assetLoader->register();
			$coreAdmin->register();
			$adminController->register();
			add_action( 'wp_abilities_api_categories_init', [ $abilityBridge, 'registerCategory' ] );
			add_action( 'wp_abilities_api_init', [ $abilityBridge, 'registerAbilities' ] );
		}

		self::$kernel->boot();

		$compile = static function () use ( $registrationCompiler, $registrationProviders, $registrationStatus ): void {
			try {
				$manifest = $registrationCompiler->compileAndPublishIfChanged( $registrationProviders->definitions() );
				$registrationStatus->markSuccess( $manifest );
			} catch ( Throwable $exception ) {
				$registrationStatus->markFailure( $exception );
			}
		};
		// Generated labels are translated, so compile on init (before the registrars at 20/21), not plugins_loaded.
		if ( function_exists( 'add_action' ) ) {
			add_action( 'init', $compile, 0 );
		} else {
			$compile();
		}
		$postTypeRegistrar->register();
		$taxonomyRegistrar->register();
		$permalinks->register();

		return self::$kernel;
	}

	public static function kernel(): ?Kernel {
		return self::$kernel;
	}

	/**
	 * @return array{
	 *   DefinitionRepositoryInterface,
	 *   CompiledRegistrationStoreInterface,
	 *   NativeWpdbAdapter|null,
	 *   MigrationCoordinator|null
	 * }
	 */
	private static function createPersistenceServices(): array {
		$wpdb = $GLOBALS['wpdb'] ?? null;
		if ( ! is_object( $wpdb ) || ! self::supportsMysqlPersistence( $wpdb ) ) {
			return [ new InMemoryDefinitionRepository(), new InMemoryCompiledRegistrationStore(), null, null ];
		}

		$database             = new NativeWpdbAdapter( $wpdb );
		$migrationRegistry    = new MigrationRegistry();
		$migrationRunner      = new MigrationRunner( $migrationRegistry, new WpdbMigrationStateStore( $database ) );
		$migrationCoordinator = new MigrationCoordinator( $migrationRegistry, $migrationRunner );
		$migrationCoordinator->register( new CreateCompiledRegistrationTablesMigration( $database ) );
		$migrationCoordinator->register( new CreateDefinitionTablesMigration( $database ) );
		$migrationCoordinator->register( new CreateDefinitionRevisionsMigration( $database ) );
		$migrationCoordinator->register( new CreateAuditEventsTableMigration( $database ) );
		$migrationCoordinator->register( new CreateCustomCodeTablesMigration( $database ) );
		if ( self::proCustomTablesMigrationsAllowed() ) {
			$migrationCoordinator->register( new CreateMigrationRunStoreMigration( $database ) );
			$migrationCoordinator->register( new CreateMigrationExecutionConfirmationStoreMigration( $database ) );
			$migrationCoordinator->register( new CreateMigrationReviewSnapshotStoreMigration( $database ) );
		}
		$migrationCoordinator->runPending();

		$networkId         = function_exists( 'get_current_network_id' ) ? max( 1, (int) get_current_network_id() ) : 1;
		$siteId            = function_exists( 'get_current_blog_id' ) ? max( 1, (int) get_current_blog_id() ) : 1;
		$definitionScope   = DefinitionScope::site( $networkId, $siteId );
		$registrationScope = CompiledRegistrationScope::site( $networkId, $siteId );

		$definitions   = new PersistentDefinitionRepository( new WpdbDefinitionTableGateway( $database, $definitionScope, trackRevisions: true ) );
		$registrations = new AtomicCompiledRegistrationStore(
			new WpdbCompiledRegistrationPersistenceGateway( $database ),
			$registrationScope,
		);
		return [ $definitions, $registrations, $database, $migrationCoordinator ];
	}

	private static function proCustomTablesRuntimeAvailable(): bool {
		$compatibility = $GLOBALS['wpe_pro_compatibility_result'] ?? null;
		if (
			! defined( 'WPE_PRO_PACKAGE_ACTIVE' )
			|| WPE_PRO_PACKAGE_ACTIVE !== true
			|| ! is_array( $compatibility )
			|| ( $compatibility['state'] ?? '' ) !== 'compatible'
			|| ( $compatibility['premium_boot_allowed'] ?? false ) !== true
		) {
			return false;
		}

		foreach ( [
			WordPressMetadataPreconditionFactsProvider::class,
			CustomTablesRuntimeCompositionFactory::class,
			CreateMigrationExecutionConfirmationStoreMigration::class,
			WpdbMigrationExecutionConfirmationProvider::class,
			WpdbMigrationExecutionConfirmationIssuer::class,
			FailClosedRecoveryVerificationProvider::class,
			LocalBackupRecoveryVerificationProvider::class,
			LocalBackupManifestVerifier::class,
			CreateMigrationRunStoreMigration::class,
			CreateMigrationReviewSnapshotStoreMigration::class,
			WordPressProviderCapabilityProfileResolver::class,
			CustomTablesModule::class,
			CustomTablesAdminController::class,
			WordPressCt1SchemaIntrospector::class,
		] as $class ) {
			if ( ! class_exists( $class ) ) {
				return false;
			}
		}

		return true;
	}

	private static function proCustomTablesMigrationsAllowed(): bool {
		$compatibility = $GLOBALS['wpe_pro_compatibility_result'] ?? null;

		return self::proCustomTablesRuntimeAvailable()
			&& is_array( $compatibility )
			&& ( $compatibility['premium_migrations_allowed'] ?? false ) === true;
	}

	private static function supportsMysqlPersistence( object $wpdb ): bool {
		$class = strtolower( $wpdb::class );
		if ( str_contains( $class, 'sqlite' ) ) {
			return false;
		}
		foreach ( [ 'SQLITE_DB_DROPIN_VERSION', 'WP_SQLITE_AST_DRIVER_VERSION' ] as $constant ) {
			if ( defined( $constant ) ) {
				return false;
			}
		}
		foreach ( [ 'prepare', 'get_row', 'get_results', 'get_var', 'query', 'insert' ] as $method ) {
			if ( ! method_exists( $wpdb, $method ) ) {
				return false;
			}
		}
		return true;
	}

	private static function environmentSupported(): bool {
		if ( PHP_VERSION_ID < 80200 ) {
			return false;
		}
		if ( function_exists( 'get_bloginfo' ) ) {
			$version = (string) get_bloginfo( 'version' );
			if ( $version !== '' && version_compare( $version, self::MINIMUM_WORDPRESS, '<' ) ) {
				return false;
			}
		}
		return true;
	}

	private static function assertPreBootConfigurationOpen(): void {
		if ( self::$kernel instanceof Kernel ) {
			throw new LogicException( 'Module activation policy and module contributions must be configured before WPEssential boot begins.' );
		}
	}
}
