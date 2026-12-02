<?php
/**
 * Mutable record of one job and its lifecycle transitions.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

// phpcs:disable WordPress.Security.EscapeOutput.ExceptionNotEscaped -- Exception messages are internal and never echoed raw: they reach admins as JSON validation issues (shown with textContent) or through escaped notices.

namespace WPEssential\Platform\Jobs;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use DateTimeImmutable;
use LogicException;

/**
 * A job with its state, attempt count and last failure, and the rules for moving between states.
 */
final class JobRecord {

	/**
	 * Current lifecycle state.
	 *
	 * @var JobState
	 */
	public JobState $state = JobState::Available;
	/**
	 * Number of attempts started.
	 *
	 * @var int
	 */
	public int $attempts = 0;
	/**
	 * Class of the most recent failure.
	 *
	 * @var JobFailureClass|null
	 */
	public ?JobFailureClass $lastFailure = null;
	/**
	 * Earliest time of the next attempt while waiting to retry.
	 *
	 * @var DateTimeImmutable|null
	 */
	public ?DateTimeImmutable $retryAfter = null;

	/**
	 * Creates a job record in the available state.
	 *
	 * @param string               $id             Job UUID.
	 * @param string               $typeKey        Job type key.
	 * @param int                  $siteId         Site ID.
	 * @param int|null             $networkId      Network ID, if any.
	 * @param array<string, mixed> $payload        Job input.
	 * @param string|null          $idempotencyKey Key used to deduplicate the job.
	 * @param DateTimeImmutable    $createdAt      Creation time.
	 */
	public function __construct(
		public readonly string $id,
		public readonly string $typeKey,
		public readonly int $siteId,
		public readonly ?int $networkId,
		public readonly array $payload,
		public readonly ?string $idempotencyKey,
		public readonly DateTimeImmutable $createdAt = new DateTimeImmutable(),
	) {}

	/**
	 * Starts an attempt. Allowed from available or retry wait.
	 *
	 * @return void
	 * @throws LogicException When the job is in another state.
	 */
	public function start(): void {
		if ( ! in_array( $this->state, [ JobState::Available, JobState::RetryWait ], true ) ) {
			throw new LogicException( sprintf( 'Job cannot start from state "%s".', $this->state->value ) );
		}
		++$this->attempts;
		$this->retryAfter = null;
		$this->state      = JobState::Running;
	}

	/**
	 * Marks a running job as succeeded.
	 *
	 * @return void
	 * @throws LogicException When the job is not running.
	 */
	public function succeed(): void {
		if ( $this->state !== JobState::Running ) {
			throw new LogicException( 'Only a running job can succeed.' );
		}
		$this->state = JobState::Succeeded;
	}

	/**
	 * Records a failure of a running job. Unknown external outcomes block the job, retryable failures wait for a retry while attempts remain, and everything else is final.
	 *
	 * @param JobFailureClass        $failure     Class of the failure.
	 * @param RetryPolicy            $retryPolicy Retry settings of the job type.
	 * @param DateTimeImmutable|null $now         Current time, for tests.
	 * @return void
	 * @throws LogicException When the job is not running.
	 */
	public function fail( JobFailureClass $failure, RetryPolicy $retryPolicy, ?DateTimeImmutable $now = null ): void {
		if ( $this->state !== JobState::Running ) {
			throw new LogicException( 'Only a running job can fail.' );
		}
		$this->lastFailure = $failure;

		if ( $failure->requiresReconciliation() ) {
			$this->state = JobState::Blocked;
			return;
		}

		if ( $failure->isRetryable() && $this->attempts < $retryPolicy->maxAttempts ) {
			$now            ??= new DateTimeImmutable();
			$this->retryAfter = $now->modify( sprintf( '+%d seconds', $retryPolicy->delayAfterAttempt( $this->attempts ) ) );
			$this->state      = JobState::RetryWait;
			return;
		}

		$this->state = JobState::FailedFinal;
	}

	/**
	 * Asks to cancel the job. A running job waits for confirmation; others are cancelled at once; finished jobs are left alone.
	 *
	 * @param bool $supportsCancellation Whether the job type supports cancellation.
	 * @return void
	 * @throws LogicException When the job type does not support cancellation.
	 */
	public function requestCancellation( bool $supportsCancellation ): void {
		if ( ! $supportsCancellation ) {
			throw new LogicException( 'Job type does not support cancellation.' );
		}
		if ( $this->state->isTerminal() ) {
			return;
		}
		if ( $this->state === JobState::Running ) {
			$this->state = JobState::CancelRequested;
			return;
		}
		$this->state = JobState::Cancelled;
	}

	/**
	 * Completes a requested cancellation.
	 *
	 * @return void
	 * @throws LogicException When cancellation was not requested.
	 */
	public function confirmCancellation(): void {
		if ( $this->state !== JobState::CancelRequested ) {
			throw new LogicException( 'Cooperative cancellation can only complete after cancel_requested.' );
		}
		$this->state = JobState::Cancelled;
	}
}
