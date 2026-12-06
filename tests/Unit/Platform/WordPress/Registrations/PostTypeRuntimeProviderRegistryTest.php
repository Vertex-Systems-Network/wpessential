<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Platform\WordPress\Registrations;

use PHPUnit\Framework\TestCase;
use WPEssential\Platform\WordPress\Registrations\PostTypeRuntimeProviderRegistry;

final class PostTypeRuntimeProviderRegistryTest extends TestCase {

	public function testFilterMayReturnTheRegistryItRegisteredOn(): void {
		$registry = new PostTypeRuntimeProviderRegistry();
		$registry->registerSupportArgumentSchema(
			'editor',
			'tests.editor-options',
			'Editor options',
			[
				'format_mode' => [
					'label'   => 'Format mode',
					'type'    => 'enum',
					'options' => [ 'rich', 'plain' ],
				],
			]
		);

		$registry->merge( $registry );

		self::assertSame( [ 'tests.editor-options' ], array_column( $registry->supportArgumentCatalog(), 'id' ) );
	}
}
