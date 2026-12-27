<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Platform\WordPress\Registrations;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use WPEssential\Platform\WordPress\Registrations\TaxonomyCapabilityAssignments;

final class TaxonomyCapabilityAssignmentsTest extends TestCase {
	public function testValidatesRoleAndUserAssignmentsForEachNativeTaxonomyCapability(): void {
		$assignments = TaxonomyCapabilityAssignments::validate( [
			'manage_terms' => [ 'roles' => [ 'editor', 'editor' ], 'users' => [ 7, 9 ] ],
			'assign_terms' => [ 'roles' => [ 'author' ], 'users' => [] ],
		] );

		self::assertSame( [ 'roles' => [ 'editor' ], 'users' => [ 7, 9 ] ], $assignments['manage_terms'] );
		self::assertSame( [ 'roles' => [ 'author' ], 'users' => [] ], $assignments['assign_terms'] );
	}

	public function testRejectsUnknownCapabilitiesAndInvalidUserIds(): void {
		$this->expectException( InvalidArgumentException::class );
		TaxonomyCapabilityAssignments::validate( [ 'manage_options' => [ 'roles' => [ 'administrator' ], 'users' => [] ] ] );
	}

	public function testRejectsNonPositiveUserIds(): void {
		$this->expectException( InvalidArgumentException::class );
		TaxonomyCapabilityAssignments::validate( [ 'manage_terms' => [ 'users' => [ 0 ] ] ] );
	}
}
