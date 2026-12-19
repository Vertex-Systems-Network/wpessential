<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomPostTypes;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeAbilityHandler;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeCptUiImportHandler;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeDefinitionProjector;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeValidationService;
use WPEssential\Platform\Auth\ExecutionChannel;
use WPEssential\Platform\Auth\ExecutionContext;
use WPEssential\Platform\Auth\Principal;
use WPEssential\Platform\Definitions\InMemoryDefinitionRepository;

final class CptUiImportTest extends TestCase
{
    public function testNativeRegistrationPreviewAndDraft(): void
    {
        $repository = new InMemoryDefinitionRepository();
        $projector = new CustomPostTypeDefinitionProjector();
        $validation = new CustomPostTypeValidationService($repository, $projector);
        $save = new CustomPostTypeAbilityHandler($repository, $projector, $validation, CustomPostTypeAbilityHandler::SAVE);
        $preview = new CustomPostTypeCptUiImportHandler($validation, $save);
        $commit = new CustomPostTypeCptUiImportHandler($validation, $save, true);
        $context = new ExecutionContext(new Principal(42), 1, ExecutionChannel::Ui);
        $document = [
            'schemaVersion' => 1, 'kind' => 'post_type', 'key' => 'native_book', 'revision' => 12, 'warnings' => [],
            'arguments' => [
                'labels' => ['name' => 'Books', 'singular_name' => 'Book'],
                'supports' => ['title'], 'public' => true, 'show_in_rest' => true,
                'rest_controller_class' => 'WP_REST_Posts_Controller',
                'rewrite' => ['slug' => 'library', 'with_front' => false],
            ],
        ];
        foreach ([
            ['schemaVersion' => 2], ['kind' => 'taxonomy'], ['status' => 'published'],
            ['warnings' => ['Missing provider']], ['arguments' => ['callback' => 'bad'] + $document['arguments']],
        ] as $invalid) {
            $bad = json_encode($invalid + $document, JSON_THROW_ON_ERROR);
            self::assertFalse($preview->handle(['source' => $bad], $context)['valid']);
        }
        $source = json_encode($document, JSON_THROW_ON_ERROR);
        $report = $preview->handle(['source' => $source], $context);
        self::assertTrue($report['valid'], print_r($report['issues'], true));
        self::assertSame([], $repository->byType('post_type'));
        $saved = $commit->handle(['source' => $source, 'confirmed' => true, 'source_hash' => $report['source_hash']], $context);
        self::assertSame('draft', $saved['definition']['status']);
        self::assertSame(1, $saved['definition']['revision']);
        self::assertSame('wordpress.posts', $saved['definition']['payload']['rest_controller']);
        $stored = $repository->get($saved['definition']['id']);
        self::assertNotNull($stored);
        $registration = $projector->project(new \WPEssential\Platform\Definitions\Definition(
            id: $stored->id,
            slug: $stored->slug,
            type: $stored->type,
            schemaVersion: $stored->schemaVersion,
            ownerSurfaceId: $stored->ownerSurfaceId,
            status: \WPEssential\Platform\Definitions\DefinitionStatus::Published,
            payload: $stored->payload,
            revision: $stored->revision,
            dependencies: $stored->dependencies,
        ));
        $export = \WPEssential\Platform\WordPress\Registrations\RegistrationPhpExport::build($registration);
        $portable = [
            'schemaVersion' => 1, 'kind' => $registration->kind->value,
            'key' => 'book_copy', 'revision' => $stored->revision,
            'arguments' => $export['arguments'], 'warnings' => $export['warnings'],
        ];
        $copySource = json_encode($portable, JSON_THROW_ON_ERROR);
        $copyReport = $preview->handle(['source' => $copySource], $context);
        self::assertTrue($copyReport['valid'], print_r($copyReport['issues'], true));
        $copy = $commit->handle(['source' => $copySource, 'confirmed' => true, 'source_hash' => $copyReport['source_hash']], $context);
        self::assertSame('draft', $copy['definition']['status']);
        self::assertSame($stored->payload['name'], $copy['definition']['payload']['name']);
        self::assertNotSame($stored->id, $copy['definition']['id']);
        self::assertFalse($preview->handle(['source' => $source], $context)['valid']);
    }

    public function testPreviewIsReadOnlyAndCommitCreatesOnlyCanonicalDraft(): void
    {
        $repository = new InMemoryDefinitionRepository();
        $projector = new CustomPostTypeDefinitionProjector();
        $validation = new CustomPostTypeValidationService($repository, $projector);
        $save = new CustomPostTypeAbilityHandler($repository, $projector, $validation, CustomPostTypeAbilityHandler::SAVE);
        $preview = new CustomPostTypeCptUiImportHandler($validation, $save);
        $commit = new CustomPostTypeCptUiImportHandler($validation, $save, true);
        $context = new ExecutionContext(new Principal(42), 1, ExecutionChannel::Ui);
        $source = json_encode(['import_book' => [
            'name' => 'import_book', 'label' => 'Books', 'singular_label' => 'Book',
            'public' => 'true', 'has_archive' => 'true', 'has_archive_string' => 'books',
            'rewrite' => 'true', 'rewrite_slug' => 'library/books', 'rewrite_withfront' => 'false',
            'rest_controller_class' => 'WP_REST_Posts_Controller',
            'supports' => ['title', 'editor'], 'unknown_option' => 'ignored',
        ]], JSON_THROW_ON_ERROR);
        $result = $preview->handle(['source' => $source], $context);
        self::assertTrue($result['valid']);
        self::assertSame([], $repository->byType('post_type'));
        self::assertSame(['unknown_option'], $result['unsupported_fields']);
        self::assertSame('wordpress.posts', $result['payload']['rest_controller']);
        self::assertSame(['slug' => 'library/books', 'with_front' => false], $result['payload']['rewrite']);
        self::assertSame('books', $result['payload']['has_archive']);

        foreach ([
            ['source' => $source, 'confirmed' => true, 'source_hash' => str_repeat('0', 64)],
            ['source' => $source, 'confirmed' => false, 'source_hash' => $result['source_hash']],
            ['source' => $source, 'confirmed' => true, 'source_hash' => $result['source_hash'], 'status' => 'published'],
        ] as $invalid) {
            try {
                $commit->handle($invalid, $context);
                self::fail('Import accepted without valid create-only confirmation');
            } catch (InvalidArgumentException) {
                self::assertSame([], $repository->byType('post_type'));
            }
        }
        $saved = $commit->handle(['source' => $source, 'confirmed' => true, 'source_hash' => $result['source_hash']], $context);
        self::assertSame('draft', $saved['definition']['status']);
        self::assertSame(1, $saved['definition']['revision']);
        self::assertCount(1, $repository->byType('post_type'));
        self::assertFalse($preview->handle(['source' => $source], $context)['valid']);
        $this->expectException(InvalidArgumentException::class);
        $commit->handle(['source' => $source, 'confirmed' => true, 'source_hash' => $result['source_hash']], $context);
    }

    public function testRejectsArbitraryClassesCallbacksAndMultipleDefinitions(): void
    {
        $repository = new InMemoryDefinitionRepository();
        $projector = new CustomPostTypeDefinitionProjector();
        $validation = new CustomPostTypeValidationService($repository, $projector);
        $save = new CustomPostTypeAbilityHandler($repository, $projector, $validation, CustomPostTypeAbilityHandler::SAVE);
        $preview = new CustomPostTypeCptUiImportHandler($validation, $save);
        $context = new ExecutionContext(new Principal(42), 1, ExecutionChannel::Ui);
        $base = ['name' => 'book', 'label' => 'Books', 'singular_label' => 'Book'];
        foreach ([
            $base + ['rest_controller_class' => 'My_Executable_Class'],
            $base + ['register_meta_box_cb' => 'unsafe_callback'],
            ['one' => $base, 'two' => $base],
            $base + ['public' => 'maybe'],
        ] as $invalid) {
            $result = $preview->handle(['source' => json_encode($invalid, JSON_THROW_ON_ERROR)], $context);
            self::assertFalse($result['valid']);
            self::assertNull($result['source_hash']);
            self::assertSame('blocked', $result['issues'][0]['severity']);
            self::assertSame([], $repository->byType('post_type'));
        }
    }
}
