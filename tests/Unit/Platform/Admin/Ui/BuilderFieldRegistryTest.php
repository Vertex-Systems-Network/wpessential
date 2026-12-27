<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Platform\Admin\Ui;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use WPEssential\Platform\Admin\Ui\BuilderFieldRegistry;

final class BuilderFieldRegistryTest extends TestCase {
	public function testBuiltInsAndUnknownNames(): void {
		self::assertSame( 'input', BuilderFieldRegistry::component( 'datetime-local' ) );
		self::assertSame( 'widget', BuilderFieldRegistry::component( 'assignments' ) );
		self::assertSame( '', BuilderFieldRegistry::component( 'unregistered-field' ) );
	}

	public function testExtensionReceivesFieldAndSurface(): void {
		BuilderFieldRegistry::register( 'example-control', static fn ( array $field, string $surface ): string => $surface . '-' . $field['id'] );
		self::assertSame( 'extension', BuilderFieldRegistry::component( 'example-control' ) );
		self::assertSame( 'cpt-example', BuilderFieldRegistry::extension( 'example-control', [ 'id' => 'example' ], 'cpt' ) );
		$this->expectException( InvalidArgumentException::class );
		BuilderFieldRegistry::register( 'example-control', static fn (): string => '' );
	}

	public function testCannotReplaceBuiltIn(): void {
		$this->expectException( InvalidArgumentException::class );
		BuilderFieldRegistry::register( 'select', static fn (): string => '' );
	}
}
