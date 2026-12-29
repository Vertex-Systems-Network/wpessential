<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Core;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Presentation catalog of every WPEssential module surface.
 *
 * Editions mirror the runtime `ModuleManifest` editions. `runtime` marks surfaces that ship a
 * kernel module; the others are contract-complete surfaces without a runtime module yet.
 */
final class ModuleCatalog {

	/**
	 * Modules that are not finished for a user yet (docs/AUDIT-2026-11-16-FREE-PRO-MARKET.md):
	 * "development" has code but is not user-complete (no edit-screen UI or no front-end output yet),
	 * "soon" has no implementation baseline (Backup, Protector, Media, Connections). Anything not listed is ready.
	 */
	public const STAGES = [
		'custom-fields'     => 'development',
		'relations'         => 'development',
		'custom-tables'     => 'development',
		'status'            => 'development',
		'query'             => 'development',
		'dashboard-widgets' => 'development',
		'listings'          => 'development',
		'admin-menu'        => 'development',
		'settings'          => 'development',
		'roles'             => 'development',
		'profiles'          => 'development',
		'membership'        => 'development',
		'dashboard'         => 'development',
		'builder-widgets'   => 'development',
		'forms-workflows'   => 'development',
		'notifications'     => 'development',
		'emails'            => 'development',
		'chat'              => 'development',
		'cron'              => 'development',
		'backup'            => 'soon',
		'media'             => 'soon',
		'protector'         => 'soon',
		'connections'       => 'soon',
	];

	/** Stage of a module: ready, development or soon. */
	public static function stage( string $id ): string {
		return self::STAGES[ $id ] ?? 'ready';
	}

	/** @return array<string,string> */
	public static function categories(): array {
		return [
			'content'    => 'Content modeling',
			'admin'      => 'Admin experience',
			'users'      => 'Users & access',
			'frontend'   => 'Frontend & builders',
			'automation' => 'Automation & messaging',
			'tools'      => 'Site tools',
			'ai'         => 'Developer & AI',
		];
	}

	/**
	 * @return array<string,array{id:string,name:string,edition:string,category:string,contract:string,icon:string,runtime:bool,builder:?string,description:string}>
	 */
	public static function all(): array {
		$modules = [];
		foreach ( self::definitions() as [ $id, $name, $edition, $category, $contract, $icon, $runtime, $builder, $description ] ) {
			$modules[ $id ] = [
				'id'          => $id,
				'name'        => $name,
				'edition'     => $edition,
				'category'    => $category,
				'contract'    => $contract,
				'icon'        => $icon,
				'runtime'     => $runtime,
				'builder'     => $builder,
				'description' => $description,
			];
		}

		return $modules;
	}

	/** @return array{id:string,name:string,edition:string,category:string,contract:string,icon:string,runtime:bool,builder:?string,description:string}|null */
	public static function find( string $id ): ?array {
		return self::all()[ $id ] ?? null;
	}

	/** @return list<array{0:string,1:string,2:string,3:string,4:string,5:string,6:bool,7:?string,8:string}> */
	private static function definitions(): array {
		return [
			[ 'custom-post-types', 'Custom Post Types', 'free', 'content', 'cpt', 'file', true, 'wpessential-post-types', 'Register and manage custom post types with labels, supports, rewrites and REST.' ],
			[ 'taxonomies', 'Taxonomies', 'free', 'content', 'taxonomy', 'tag', true, 'wpessential-taxonomies', 'Hierarchical and flat taxonomies with object types and CPT UI import.' ],
			[ 'custom-fields', 'Custom Fields', 'pro', 'content', 'fields', 'form', true, 'wpessential-fields', 'Field groups, field types, location rules and typed storage.' ],
			[ 'relations', 'Relations', 'pro', 'content', 'relations', 'link', true, 'wpessential-relations', 'Many-to-many relationships between posts, terms and users.' ],
			[ 'custom-tables', 'Custom Tables', 'pro', 'content', 'tables', 'database', true, 'wpessential-custom-tables', 'Dedicated database tables with migrations, indexes and admin views.' ],
			[ 'status', 'Status Manager', 'pro', 'content', 'status', 'flag', true, null, 'Custom post statuses with transition policies and audit.' ],
			[ 'query', 'Query Builder', 'pro', 'content', 'query', 'filter', true, 'wpessential-query', 'Reusable cached queries powering listings, columns and dynamic data.' ],
			[ 'admin-columns', 'Admin Columns', 'pro', 'admin', 'columns', 'columns', true, 'wpessential-admin-columns', 'List-table columns with inline edit, filters, sorting and export.' ],
			[ 'admin-menu', 'Admin Menu', 'pro', 'admin', 'admin-menu', 'menu', true, null, 'Reorder, rename and hide admin menu items per role.' ],
			[ 'dashboard-widgets', 'Dashboard Widgets', 'pro', 'admin', 'dashboard-widgets', 'monitor', true, 'wpessential-dashboard-widgets', 'Create and control WordPress dashboard widgets per role.' ],
			[ 'settings', 'Settings Pages', 'pro', 'admin', 'settings', 'cog', true, null, 'Options pages with fields, sections and validated storage.' ],
			[ 'roles', 'Roles & Capabilities', 'pro', 'users', 'roles', 'users', true, 'wpessential-roles', 'Roles, capability maps and safe permission-impact preview.' ],
			[ 'profiles', 'User Profiles', 'pro', 'users', 'profiles', 'user', true, null, 'Frontend user profiles with custom fields and privacy controls.' ],
			[ 'membership', 'Membership', 'pro', 'users', 'membership', 'star', true, null, 'Restrict content by plan, role or rule with access audit.' ],
			[ 'dashboard', 'Frontend Dashboard', 'pro', 'frontend', 'dashboard', 'home', true, null, 'Account dashboards for members and customers.' ],
			[ 'listings', 'Dynamic Listings', 'pro', 'frontend', 'listings', 'grid', true, 'wpessential-listings', 'Grids, lists and maps of dynamic content with filters.' ],
			[ 'site-kit', 'Site Tools Kit', 'free', 'frontend', 'admin-theme', 'brush', true, 'wpessential-site-kit', 'Site-wide colours, fonts, buttons, forms, layout, dark mode and SEO basics for any theme.' ],
			[ 'custom-code', 'Custom Code', 'free', 'tools', '', 'code', true, 'wpessential-custom-code', 'Manage scoped CSS, SCSS-lite, HTML and JavaScript snippets independently of Site Tools Kit.' ],
			[ 'builder-widgets', 'Builder Widgets', 'pro', 'frontend', 'builder-widgets', 'brush', true, null, 'Blocks and page-builder widgets bound to WPEssential data.' ],
			[ 'pro-elements', 'Pro elements', 'pro', 'frontend', 'builder-widgets', 'layers', true, null, 'Countdown, flip box, modal, pricing table, chart, forms, products and 10 more kit elements for Gutenberg and Elementor.' ],
			[ 'forms-workflows', 'Forms & Workflows', 'pro', 'automation', 'forms-workflows', 'form', true, null, 'Forms with conditional logic and post-submit workflows.' ],
			[ 'notifications', 'Notifications', 'pro', 'automation', 'notifications', 'bell', true, null, 'Event-driven notifications across email, admin and webhooks.' ],
			[ 'emails', 'Emails', 'pro', 'automation', 'emails', 'mail', true, null, 'Email templates, delivery log and transport diagnostics.' ],
			[ 'chat', 'Chat', 'pro', 'automation', 'chat', 'chat', true, null, 'Live chat and conversation inbox for site visitors.' ],
			[ 'cron', 'Cron Manager', 'pro', 'automation', 'cron', 'clock', true, null, 'Inspect, run and audit scheduled WordPress events.' ],
			[ 'import-export', 'Import / Export', 'free', 'tools', 'import-export', 'download', true, 'wpessential-import-export', 'Portable export and import of definitions and content.' ],
			[ 'reset', 'Reset Tools', 'free', 'tools', 'reset', 'refresh', true, 'wpessential-reset', 'Guarded, previewable reset of selected site data.' ],
			[ 'rest-api', 'REST API Control', 'free', 'tools', 'rest-api', 'code', true, 'wpessential-rest-api', 'REST route exposure, authentication and rate limits.' ],
			[ 'coming-soon', 'Coming Soon & Maintenance', 'free', 'tools', '', 'clock', true, 'wpessential-coming-soon', 'Show visitors a coming soon or maintenance page; staff keep the real site.' ],
			[ 'backup', 'Backup', 'pro', 'tools', 'backup', 'shield', false, null, 'Scheduled backups with remote destinations and verified restore.' ],
			[ 'media', 'Media Manager', 'pro', 'tools', 'media', 'image', false, null, 'Folders, optimisation, replacement and usage tracking.' ],
			[ 'protector', 'Site Protector', 'pro', 'tools', 'protector', 'shield', false, null, 'Login hardening, firewall rules and security monitoring.' ],
			[ 'connections', 'Connections', 'pro', 'tools', 'connections', 'plug', false, null, 'External services and APIs with secure credentials.' ],
			[ 'ai-connect', 'AI Connect', 'free', 'ai', 'ai', 'spark', true, 'wpessential-ai', 'Let Claude, Cursor and other MCP clients read and, if you allow it, change WPEssential settings.' ],
		];
	}
}
