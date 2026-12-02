<?php
/**
 * Classes of job failure.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * How a job failed, which decides whether it is retried or needs reconciliation.
 */
enum JobFailureClass: string {

	case TransientLocal         = 'transient_local';
	case ProviderRateLimited    = 'provider_rate_limited';
	case ProviderTransient      = 'provider_transient';
	case DependencyUnavailable  = 'dependency_unavailable';
	case ConcurrencyConflict    = 'concurrency_conflict';
	case ValidationPermanent    = 'validation_permanent';
	case AuthorizationRevoked   = 'authorization_revoked';
	case UnknownExternalOutcome = 'unknown_external_outcome';
	case Poison                 = 'poison';

	/**
	 * Tells whether a failure of this class may be retried.
	 *
	 * @return bool True for transient local, provider, dependency and concurrency failures.
	 */
	public function isRetryable(): bool {
		return in_array(
			$this,
			[
				self::TransientLocal,
				self::ProviderRateLimited,
				self::ProviderTransient,
				self::DependencyUnavailable,
				self::ConcurrencyConflict,
			],
			true
		);
	}

	/**
	 * Tells whether the outcome must be checked against the external system before retrying.
	 *
	 * @return bool True when the external outcome is unknown.
	 */
	public function requiresReconciliation(): bool {
		return $this === self::UnknownExternalOutcome;
	}
}
