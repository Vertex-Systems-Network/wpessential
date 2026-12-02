<?php
/**
 * Contract for the product entitlement provider.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Entitlements\ProductEntitlementSnapshot;

/**
 * Reports which product features the site is entitled to.
 */
interface ProductEntitlementProviderInterface {

	/**
	 * Returns the current entitlements.
	 *
	 * @return ProductEntitlementSnapshot The entitlement snapshot.
	 */
	public function snapshot(): ProductEntitlementSnapshot;
}
