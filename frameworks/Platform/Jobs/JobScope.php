<?php
/**
 * Network and site a job belongs to.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;

/**
 * Identifies the Multisite network and site that own a job.
 */
final readonly class JobScope {

	/**
	 * Creates the scope.
	 *
	 * @param int $networkId Network ID, at least 1.
	 * @param int $siteId    Site ID, at least 1.
	 */
	public function __construct(
		public int $networkId,
		public int $siteId,
	) {
		if ( $this->networkId < 1 ) {
			throw new InvalidArgumentException( 'Job network id must be positive.' );
		}
		if ( $this->siteId < 1 ) {
			throw new InvalidArgumentException( 'Job site id must be positive.' );
		}
	}
}
