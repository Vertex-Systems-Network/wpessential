<?php
/**
 * Network and optional site a definition belongs to.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/**
 * Scopes a definition to one site, or to a whole network when no site is given.
 */
final readonly class DefinitionScope {

	/**
	 * Creates the scope.
	 *
	 * @param int      $networkId Network ID, at least 1.
	 * @param int|null $siteId    Site ID, at least 1, or null for a network scope.
	 * @return void
	 * @throws InvalidArgumentException When an ID is not positive.
	 */
	private function __construct(
		public int $networkId,
		public ?int $siteId,
	) {
		if ( $this->networkId < 1 ) {
			throw new InvalidArgumentException( 'Definition network scope must be positive.' );
		}
		if ( $this->siteId !== null && $this->siteId < 1 ) {
			throw new InvalidArgumentException( 'Definition site scope must be positive when provided.' );
		}
	}

	/**
	 * Creates a site scope.
	 *
	 * @param int $networkId Network ID.
	 * @param int $siteId    Site ID.
	 * @return self The scope.
	 */
	public static function site( int $networkId, int $siteId ): self {
		return new self( $networkId, $siteId );
	}

	/**
	 * Creates a network scope.
	 *
	 * @param int $networkId Network ID.
	 * @return self The scope.
	 */
	public static function network( int $networkId ): self {
		return new self( $networkId, null );
	}

	/**
	 * Returns the site ID as stored in the database.
	 *
	 * @return int The site ID, or 0 for a network scope.
	 */
	public function databaseSiteId(): int {
		return $this->siteId ?? 0;
	}
}
