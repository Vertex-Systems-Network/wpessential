<?php
/**
 * Contract for the cache.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Cache\CacheDependencies;
use WPEssential\Platform\Cache\CacheKey;
use WPEssential\Platform\Cache\CacheLookup;
use WPEssential\Platform\Cache\CachePolicy;

/**
 * Stores and reads cached values by key, policy and dependencies.
 */
interface CacheInterface {

	/**
	 * Looks up a cached value.
	 *
	 * @param CacheKey               $key          Cache key.
	 * @param CachePolicy            $policy       Cache policy.
	 * @param CacheDependencies|null $dependencies What the entry depends on.
	 * @return CacheLookup The lookup result.
	 */
	public function get(
		CacheKey $key,
		CachePolicy $policy,
		?CacheDependencies $dependencies = null,
	): CacheLookup;

	/**
	 * Stores a value.
	 *
	 * @param CacheKey               $key          Cache key.
	 * @param mixed                  $value        Value to store.
	 * @param CachePolicy            $policy       Cache policy.
	 * @param CacheDependencies|null $dependencies What the entry depends on.
	 * @return void
	 */
	public function put(
		CacheKey $key,
		mixed $value,
		CachePolicy $policy,
		?CacheDependencies $dependencies = null,
	): void;

	/**
	 * Removes a cached value.
	 *
	 * @param CacheKey               $key          Cache key.
	 * @param CacheDependencies|null $dependencies What the entry depends on.
	 * @return void
	 */
	public function delete( CacheKey $key, ?CacheDependencies $dependencies = null ): void;

	/**
	 * Invalidates every entry of a cache generation.
	 *
	 * @param string $generationKey Generation key.
	 * @return void
	 */
	public function invalidateGeneration( string $generationKey ): void;
}
