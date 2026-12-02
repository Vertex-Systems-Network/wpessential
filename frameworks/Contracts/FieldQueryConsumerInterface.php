<?php
/**
 * Contract for querying posts by a Fields-owned field.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Auth\ExecutionContext;

/**
 * Lets Query ask the Fields module which posts match a field filter.
 */
interface FieldQueryConsumerInterface {

	public const CONTRACT_VERSION  = 1;
	public const MAX_CANDIDATE_IDS = 100;
	public const MAX_RESULT_IDS    = 100;

	/**
	 * Describes what a field supports for querying.
	 *
	 * @param string           $fieldReference Field reference.
	 * @param ExecutionContext $context        Who asks.
	 * @return array{
	 *     contract_version:int,
	 *     field_ref:string,
	 *     group_revision:int,
	 *     field_uuid:string,
	 *     logical_type:string,
	 *     operators:list<string>,
	 *     max_candidate_ids:int,
	 *     max_result_ids:int,
	 *     storage_owner:string
	 * }
	 */
	public function describe( string $fieldReference, ExecutionContext $context ): array;

	/**
	 * Finds which of the candidate posts match a filter on the field.
	 *
	 * @param string           $fieldReference   Field reference.
	 * @param string           $operator         Filter operator.
	 * @param mixed            $value            Value to compare with.
	 * @param list<int>        $candidatePostIds Posts to check.
	 * @param int              $limit            Most IDs to return.
	 * @param ExecutionContext $context          Who asks.
	 * @return list<int> Matching post IDs.
	 */
	public function matchingPostIds(
		string $fieldReference,
		string $operator,
		mixed $value,
		array $candidatePostIds,
		int $limit,
		ExecutionContext $context,
	): array;
}
