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

    public function testConditionalRequirementReachesBothEditors(): void
    {
        $rule = ['field' => 'enabled', 'values' => [true]];
        foreach ($this->configurations() as $config) {
            $config['basics'][0]['enabledWhen'] = $rule;
            $config['basics'][0]['disabledWhen'] = ['field' => 'locked', 'values' => [true]];
            $config['basics'][0]['requiredWhen'] = $rule;
            $html = BuilderEditorScreen::render($config);
            self::assertStringContainsString('data-wpe-enabled-when=', $html);
            self::assertStringContainsString('data-wpe-disabled-when=', $html);
            self::assertStringContainsString('data-wpe-required-when=', $html);
            self::assertStringContainsString(json_encode($rule, JSON_THROW_ON_ERROR), html_entity_decode($html, ENT_QUOTES));
        }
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

    public function testBothLabelSectionsUseTheSameCanonicalSchemaAndControls(): void
    {
        foreach ($this->configurations() as $config) {
            $document = new DOMDocument();
            @$document->loadHTML(BuilderEditorScreen::render($config));
            $xpath = new DOMXPath($document);
            $metadata = json_decode($xpath->query('//form')->item(0)->getAttribute('data-wpe-label-config'), true, 512, JSON_THROW_ON_ERROR);
            self::assertSame($config['surface'], $metadata['templates']);
            $automatic = $xpath->query('//select[@id="' . $metadata['automatic'] . '"]');
            self::assertSame(1, $automatic->length);
            self::assertSame(3, $xpath->query('./option', $automatic->item(0))->length);
            self::assertSame('', $xpath->query('./option[@selected]', $automatic->item(0))->item(0)->getAttribute('value'));
            $labels = $xpath->query('//input[@data-wpe-label-key]');
            self::assertGreaterThan(20, $labels->length);
            foreach ($labels as $input) {
                self::assertSame('30', $input->getAttribute('data-wpe-counter-target'));
                self::assertTrue($input->hasAttribute('data-wpe-label-generation'));
                self::assertStringContainsString('wpe-ui-field', $input->parentNode->getAttribute('class'));
            }
            self::assertSame(0, $xpath->query('//*[@data-wpessential-taxonomy-label-reset or @data-wpessential-taxonomy-label-generation-state]')->length);
            $walk = function (array $fields) use (&$walk): void {
                foreach ($fields as $field) {
                    foreach (['type', 'label', 'description', 'options'] as $key) self::assertArrayHasKey($key, $field);
                    self::assertArrayNotHasKey('help', $field);
                    self::assertArrayNotHasKey('choices', $field);
                    if (isset($field['fields'])) $walk($field['fields']);
                }
            };
            $walk($config['basics']);
            foreach ($config['options'] as $section) $walk($section['fields']);
        }
    }

    public function testSchemaAcceptsCanonicalDescriptionsOptionsAndVisibilityWithoutLosingIds(): void
    {
        $field = \WPEssential\Platform\Admin\Ui\BuilderEditorSchema::field([
            'type' => 'select', 'id' => 'kept-control', 'label' => 'Choice',
            'description' => 'Canonical description', 'help' => 'Legacy description',
            'options' => ['' => 'Default', 'yes' => 'Yes'], 'choices' => ['wrong' => 'Wrong'],
            'visibility' => ['field' => 'controller', 'values' => [true]],
        ]);
        self::assertSame('kept-control', $field['id']);
        self::assertSame('Canonical description', $field['description']);
        self::assertSame(['' => 'Default', 'yes' => 'Yes'], $field['options']);
        self::assertSame(['field' => 'controller', 'values' => [true]], json_decode($field['attributes']['data-wpe-visibility'], true));
        self::assertArrayNotHasKey('choices', $field);
    }

    public function testCapabilitySchemaUsesWordPressKeysAndExplainsMetaCapabilities(): void
    {
        $document = new DOMDocument();
        @$document->loadHTML(BuilderEditorScreen::render($this->configurations()[0]));
        $xpath = new DOMXPath($document);
        self::assertSame(15, $xpath->query('//input[@data-wpessential-cpt-cap]')->length);
        self::assertSame(1, $xpath->query('//input[@data-wpessential-cpt-cap="read"]')->length);
        self::assertStringContainsString('edit_post', $xpath->query('//label[@for="wpessential-cpt-cap-edit_post"]')->item(0)->textContent);
        self::assertStringContainsString('Meta capability', $xpath->query('//input[@id="wpessential-cpt-cap-edit_post"]/..')->item(0)->textContent);
        self::assertStringContainsString('resolved edit_posts', $xpath->query('//input[@id="wpessential-cpt-cap-create_posts"]/..')->item(0)->textContent);
    }

}
