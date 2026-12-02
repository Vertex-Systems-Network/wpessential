<?php
/**
 * Contract for tracking the module edition being registered.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A service that records which module edition ("free" or "pro") registers into it.
 * The kernel enters the edition before a module's register()/boot() and leaves after.
 */
interface ModuleEditionScopeInterface {

	/**
	 * Starts recording registrations for an edition.
	 *
	 * @param string $edition Edition name: free or pro.
	 * @return void
	 */
	public function enterEdition( string $edition ): void;

	/**
	 * Stops recording registrations for the current edition.
	 *
	 * @return void
	 */
	public function leaveEdition(): void;
}
