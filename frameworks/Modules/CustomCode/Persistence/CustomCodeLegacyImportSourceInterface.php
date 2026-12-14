<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface CustomCodeLegacyImportSourceInterface {
	public function read(): mixed;
}
