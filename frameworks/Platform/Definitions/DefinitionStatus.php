<?php
/**
 * Lifecycle status of a definition.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Whether a definition is a draft, published, disabled or archived.
 */
enum DefinitionStatus: string {

	case Draft     = 'draft';
	case Published = 'published';
	case Disabled  = 'disabled';
	case Archived  = 'archived';
}
