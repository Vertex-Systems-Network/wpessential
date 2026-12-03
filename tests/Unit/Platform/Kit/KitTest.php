<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Platform\Kit;

use PHPUnit\Framework\TestCase;
use WPEssential\Platform\Admin\Elements\ElementRegistry;
use WPEssential\Platform\Kit\Kit;

/**
 * The kit moved from the Hi WPEssential theme (ADR-0238): Free ships the engine and the basic
 * elements, WPEssential Pro adds the advanced ones through `wpessential_kit_roots`.
 */
final class KitTest extends TestCase
{
    private const ROOT = __DIR__ . '/../../../..';

    protected function setUp(): void
    {
        Kit::boot( self::ROOT, 'https://example.test/wp-content/plugins/wpessential/', '3.0.0', new ElementRegistry() );
    }

    public function testFreeShipsTheBasicElementsWithAWidgetEach(): void
    {
        $defs = Kit::defs();
        self::assertCount( 52, $defs );
        foreach ( $defs as $name => $def ) {
            self::assertSame( 'free', $def['edition'], $name );
            self::assertFileExists( $def['dir'] . '/render.php', $name );
            self::assertFileExists( $def['dir'] . '/style.css', $name );
            self::assertSame( 'https://example.test/wp-content/plugins/wpessential/kit/' . $name, $def['url'] );
            $class = $def['namespace'] . '\\' . str_replace( ' ', '', ucwords( str_replace( '-', ' ', $name ) ) );
            self::assertFileExists( self::ROOT . '/frameworks/Platform/Kit/Elements/' . substr( strrchr( $class, '\\' ), 1 ) . '.php', $name );
        }
    }

    public function testProElementsAreListedAsProButNotShippedInFree(): void
    {
        $catalog = json_decode( (string) file_get_contents( self::ROOT . '/kit/pro-catalog.json' ), true );
        self::assertIsArray( $catalog );
        self::assertCount( 17, $catalog );
        foreach ( array_keys( $catalog ) as $name ) {
            self::assertDirectoryDoesNotExist( self::ROOT . '/kit/' . $name, 'Pro element shipped in Free: ' . $name );
            self::assertArrayNotHasKey( $name, Kit::defs() );
        }

        $byKey = [];
        foreach ( Kit::elements( [] ) as $element ) {
            $byKey[ $element['type'] . ':' . $element['id'] ] = $element['edition'];
        }
        self::assertCount( 2 * ( 52 + 17 ), $byKey, 'One Gutenberg block and one Elementor widget per element.' );
        self::assertSame( 'free', $byKey['gutenberg:accordion'] );
        self::assertSame( 'pro', $byKey['elementor:countdown'] );
    }

    public function testGlobalTypographyPresetUsesOnlyKnownCssVariables(): void
    {
        $registry = [
            ['slug' => 'wpe-custom-display', 'name' => 'Display', 'properties' => ['font-size', 'font-weight', 'background-image']],
        ];
        self::assertSame([
            'font-size:var(--wpe-typography-wpe-custom-display-font-size,inherit)',
            'font-weight:var(--wpe-typography-wpe-custom-display-font-weight,inherit)',
        ], \WPEssential\Platform\Kit\Groups::preset_declarations('wpe-custom-display', $registry));
        self::assertSame([], \WPEssential\Platform\Kit\Groups::preset_declarations('wpe-custom-missing', $registry));
        self::assertSame([], \WPEssential\Platform\Kit\Groups::preset_declarations('x;}body{', $registry));
    }

    public function testGroupCssPreservesLegacyDesktopAndCanonicalResponsiveValues(): void
    {
        $rules = [];
        \WPEssential\Platform\Kit\Groups::css(
            ['type' => 'spacing', 'prop' => 'padding', 'selector' => ''],
            ['top' => ['desktop' => '12px', 'mobile' => '8px'], 'left' => ['desktop' => 3, 'base' => 0]],
            '#fixture',
            $rules
        );
        self::assertSame(['padding-top:12px', 'padding-left:0px'], $rules['base']['#fixture']);
        self::assertSame(['padding-top:8px'], $rules['mobile']['#fixture']);
        self::assertArrayNotHasKey('desktop', $rules);
        // Elementor continues to target the inner widget markup.
        self::assertSame('.wpe-container', Kit::defs()['container']['groups']['outerPadding']['selector']);
        self::assertSame('.wpe-container', Kit::defs()['container']['groups']['outerBorder']['selector']);
    }

    public function testEveryElementDefinitionIsValid(): void
    {
        foreach ( Kit::defs() as $name => $def ) {
            self::assertSame( $name, basename( $def['dir'] ) );
            self::assertNotSame( '', (string) $def['title'] );
            self::assertIsArray( $def['attributes'] );
        }
    }

    public function testEditorDefaultsMatchRegisteredKitAttributeShapesForEveryBlock(): void
    {
        foreach ( Kit::enabled_defs( 'gutenberg' ) as $name => $def ) {
            $defaults = Kit::editor_defaults( $def );
            foreach ( Kit::groups( $def ) as $key => $group ) {
                self::assertIsObject( $defaults[ $key ], $name . '.' . $key . ' is an object attribute.' );
            }
            foreach ( Kit::attributes( $def ) as $key => $attribute ) {
                if ( ! empty( $attribute['responsive'] ) || in_array( $attribute['type'], array( 'breakpoints', 'image', 'icon' ), true ) ) {
                    self::assertIsObject( $defaults[ $key ], $name . '.' . $key . ' is an object attribute.' );
                }
                if ( 'repeater' === $attribute['type'] ) {
                    self::assertIsArray( $defaults[ $key ], $name . '.' . $key . ' is an array attribute.' );
                }
            }
        }
    }

    public function testEveryEnabledFreeBlockHasAValidInserterExample(): void
    {
        foreach ( Kit::enabled_defs( 'gutenberg' ) as $name => $def ) {
            $example = Kit::editor_example( $def );
            self::assertArrayHasKey( 'attributes', $example, $name );
            self::assertNotEmpty( $example['attributes'], $name . ' has preview attributes.' );
            self::assertSame(
                [],
                array_diff( array_keys( $example['attributes'] ), array_keys( Kit::attributes( $def ) + Kit::groups( $def ) ) ),
                $name . ' preview uses registered attributes.'
            );
        }

        self::assertCount( 2, Kit::editor_example( Kit::defs()['container'] )['innerBlocks'] );
        self::assertCount( 2, Kit::editor_example( Kit::defs()['off-canvas'] )['innerBlocks'] );

        $definition                       = Kit::defs()['heading'];
        $definition['example']            = array( 'attributes' => array( 'text' => 'Curated preview', 'unsupported' => 'ignored' ) );
        $curated                          = Kit::editor_example( $definition );
        self::assertSame( 'Curated preview', $curated['attributes']['text'] );
        self::assertArrayNotHasKey( 'unsupported', $curated['attributes'] );
    }
}
