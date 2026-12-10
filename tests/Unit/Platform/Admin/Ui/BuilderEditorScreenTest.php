<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Platform\Admin\Ui;

use DOMDocument;
use DOMXPath;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use PHPUnit\Framework\TestCase;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeEditorConfig;
use WPEssential\Modules\Taxonomies\TaxonomyEditorConfig;
use WPEssential\Platform\Admin\Ui\BuilderEditorScreen;

#[RunTestsInSeparateProcesses]
#[PreserveGlobalState(false)]
final class BuilderEditorScreenTest extends TestCase
{
    protected function setUp(): void
    {
        require __DIR__ . '/fixtures/builder-wordpress.php';
    }

    private function configurations(): array
    {
        return [
            CustomPostTypeEditorConfig::make(['' => 'Default'], [], ['book']),
            TaxonomyEditorConfig::make([
                ['key' => 'post', 'label' => 'Posts', 'source' => 'wordpress', 'runtime_registered' => true, 'status' => 'published'],
            ], [
                'rest_controller' => [
                    ['id' => 'test.available', 'available' => true],
                    ['id' => 'test.unavailable', 'available' => false],
                ],
            ], true),
        ];
    }

    public function testBothScreensUseDataOnlyAndIdenticalSectionAndFieldMarkup(): void
    {
        foreach ($this->configurations() as $config) {
            $walk = function (array $node) use (&$walk): void {
                self::assertArrayNotHasKey('render', $node, 'Module configuration must not inject HTML callbacks.');
                foreach ($node as $value) {
                    self::assertFalse($value instanceof \Closure);
                    if (is_array($value)) $walk($value);
                }
            };
            $walk($config);
            $document = new DOMDocument();
            @$document->loadHTML(BuilderEditorScreen::render($config));
            $xpath = new DOMXPath($document);
            self::assertSame(1, $xpath->query('//form')->length);
            self::assertSame(count($config['options']), $xpath->query('//form/fieldset[@data-wpe-editor-section]')->length);
            self::assertSame(0, $xpath->query('//form/fieldset[not(legend) or not(div[contains(@class,"wpe-ui-field-grid")])]')->length);
            self::assertSame(1, $xpath->query('//textarea[@id="wpessential-' . $config['surface'] . '-description"]')->length);
            if ($config['surface'] === 'cpt') {
                self::assertSame(1, $xpath->query('//form/div[@id="wpessential-cpt-support-argument-schemas"]')->length);
                self::assertSame(0, $xpath->query('//fieldset//*[@id="wpessential-cpt-support-argument-schemas"]')->length);
            }
            $ids = [];
            foreach ($xpath->query('//*[@id]') as $node) {
                $id = $node->getAttribute('id');
                self::assertNotContains($id, $ids, 'Duplicate control ID: ' . $id);
                $ids[] = $id;
            }
        }
    }

    public function testTaxonomyPoliciesExistBeforeJavascriptAndPreserveDefaults(): void
    {
        $config = $this->configurations()[1];
        $document = new DOMDocument();
        @$document->loadHTML(BuilderEditorScreen::render($config));
        $xpath = new DOMXPath($document);
        foreach (['rewrite-mode', 'query-var-mode', 'rest-base', 'rest-namespace', 'default-term-name', 'args-fields', 'capability-manage-terms', 'routing-policy-state', 'rest-policy-state'] as $key) {
            self::assertSame(1, $xpath->query('//*[@id="wpessential-taxonomy-' . $key . '"]')->length, $key);
        }
        self::assertSame(1, $xpath->query('//select[@multiple and @data-wpe-search]/option[@value="post" and @selected]')->length);
        self::assertSame(1, $xpath->query('//option[@value="test.unavailable" and @disabled]')->length);
        self::assertSame(1, $xpath->query('//option[@value="test.available" and not(@disabled)]')->length);
    }

    public function testRendererEscapesConfiguredTitlesDescriptionsChoicesAndAttributes(): void
    {
        $config = $this->configurations()[1];
        $config['title'] = '<script>title</script>';
        $config['options'][0]['description'] = '<script>description</script>';
        $config['basics'][0]['label'] = '<script>label</script>';
        $config['basics'][0]['placeholder'] = '"><script>attribute</script>';
        $html = BuilderEditorScreen::render($config);
        self::assertStringNotContainsString('<script>', $html);
        self::assertStringContainsString('&lt;script&gt;description&lt;/script&gt;', $html);
        self::assertStringContainsString('&quot;&gt;&lt;script&gt;attribute', $html);
    }
    public function testExistingRegistrationsUseSharedFieldsAndNativeOverrideSubmission(): void
    {
        $registration = (object) ['name' => 'post', 'label' => 'Posts', 'labels' => (object) ['name' => 'Posts', 'singular_name' => 'Post', 'menu_name' => 'Posts'], 'rewrite' => false];
        foreach (['cpt', 'taxonomy'] as $surface) {
            $html = \WPEssential\Platform\Admin\Ui\ExistingRegistrationEditor::render($surface, $registration, ['menu_icon' => 'dashicons-admin-post', 'public' => false], ['public'], 'fixture-action');
            $document = new DOMDocument();
            @$document->loadHTML($html);
            $xpath = new DOMXPath($document);
            self::assertSame(1, $xpath->query('//form[@data-wpe-existing-editor and @method="post"]')->length);
            self::assertSame(1, $xpath->query('//input[@name="_wpnonce"]')->length);
            self::assertSame(1, $xpath->query('//input[@name="override[menu_icon]" and @value="dashicons-admin-post"]')->length);
            self::assertSame(1, $xpath->query('//input[@id="wpessential-' . $surface . '-key" and @readonly and @value="post"]')->length);
            self::assertSame(1, $xpath->query('//select[@name="override[flags][public]"]/option[@value="0" and @selected]')->length);
            self::assertSame(2, $xpath->query('//fieldset[@data-wpe-editor-section]')->length);
        }
    }

}
