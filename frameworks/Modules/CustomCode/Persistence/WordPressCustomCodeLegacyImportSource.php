<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use RuntimeException;
use WPEssential\Modules\SiteKit\SiteKitSnippets;

final class WordPressCustomCodeLegacyImportSource implements CustomCodeLegacyImportSourceInterface {
	public function read(): mixed {
		if ( ! function_exists( 'get_option' ) ) {
			throw new RuntimeException( 'Legacy Custom Code storage is unavailable.' );
		}

		return get_option( SiteKitSnippets::OPTION, [] );
	}
}
