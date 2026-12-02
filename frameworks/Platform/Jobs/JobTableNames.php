<?php
/**
 * Names of the job database tables.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Database\DatabaseAdapterInterface;

/**
 * Holds the network-wide job and attempt table names.
 */
final readonly class JobTableNames {

	/**
	 * Jobs table name.
	 *
	 * @var string
	 */
	public string $jobs;
	/**
	 * Job attempts table name.
	 *
	 * @var string
	 */
	public string $attempts;

	/**
	 * Builds the table names from the network table prefix.
	 *
	 * @param DatabaseAdapterInterface $database Database adapter.
	 */
	public function __construct( DatabaseAdapterInterface $database ) {
		$prefix         = $database->networkTablePrefix();
		$this->jobs     = $prefix . 'wpe_jobs';
		$this->attempts = $prefix . 'wpe_job_attempts';
	}
}
