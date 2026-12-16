<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomCode;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleAjaxHandler;
use WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleService;

final class CustomCodeLifecycleAjaxHandlerTest extends TestCase {
	public function testMalformedPayloadsAreRejectedBeforeRepositoryAccess(): void {
		$repository = $this->createMock( \WPEssential\Modules\CustomCode\Persistence\CustomCodeRepositoryInterface::class );
		$repository->expects( self::never() )->method( 'find' );
		$handler = new CustomCodeLifecycleAjaxHandler( new CustomCodeLifecycleService( $repository ) );
		foreach ( [ [], [ 'id' => [], 'expected_revision' => 1, 'operation' => 'lock' ],
			[ 'id' => 'row01', 'expected_revision' => '1', 'operation' => 'lock' ],
			[ 'id' => 'row01', 'expected_revision' => 1, 'operation' => [] ],
			[ 'id' => 'row01', 'expected_revision' => 1, 'operation' => 'publish' ] ] as $payload ) {
			try {
				$handler->handle( $payload );
				self::fail( 'Malformed request was accepted.' );
			} catch ( InvalidArgumentException ) {
				self::assertTrue( true );
			}
		}
	}
}
