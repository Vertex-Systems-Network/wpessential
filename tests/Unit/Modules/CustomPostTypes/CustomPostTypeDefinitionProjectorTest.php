<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Modules\CustomPostTypes;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeDefinitionProjector;
use WPEssential\Modules\CustomPostTypes\CustomPostTypeRegistrationProvider;
use WPEssential\Platform\Definitions\Definition;
use WPEssential\Platform\Definitions\DefinitionStatus;
use WPEssential\Platform\Definitions\InMemoryDefinitionRepository;
use WPEssential\Platform\WordPress\Registrations\PermalinkRuntime;
use WPEssential\Platform\WordPress\Registrations\PostTypeRestProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\PostTypeCapabilityAssignments;
use WPEssential\Platform\WordPress\Registrations\PostTypeRuntimeProviderRegistry;
use WPEssential\Platform\WordPress\Registrations\RegistrationPhpExport;
use WPEssential\Platform\WordPress\Registrations\RegistrationKind;

final class CustomPostTypeDefinitionProjectorTest extends TestCase
{
    public function testProjectsPublishedSurfaceOneDefinitionToTypedPostTypeRegistration(): void
    {
        $definition = $this->definition(DefinitionStatus::Published, [
            'post_type_key' => 'library_book',
            'name' => 'Books',
            'singular_name' => 'Book',
            'labels' => ['add_new_item' => 'Add Book', 'not_found' => ''],
            'publicly_queryable' => null,
            'supports' => ['title', 'editor', 'thumbnail', 'title'],
            'has_archive' => 'books',
            'rewrite' => ['slug' => 'library/books', 'with_front' => false, 'pages' => true],
            'taxonomies' => ['category'],
        ]);

        $registration = (new CustomPostTypeDefinitionProjector())->project($definition);

        self::assertSame(RegistrationKind::PostType, $registration->kind);
        self::assertSame('library_book', $registration->key);
        self::assertTrue($registration->payload['public']);
        self::assertTrue($registration->payload['show_in_rest']);
        self::assertSame(['title', 'editor', 'thumbnail'], $registration->payload['supports']);
        self::assertSame('Books', $registration->payload['labels']['name']);
        self::assertSame('Add Book', $registration->payload['labels']['add_new_item']);
        self::assertSame('No books found.', $registration->payload['labels']['not_found']);
        self::assertArrayNotHasKey('publicly_queryable', $registration->payload);
        self::assertSame('books', $registration->payload['has_archive']);
        self::assertSame('library/books', $registration->payload['rewrite']['slug']);
    }

    public function testUrlFormatHideBaseAndCustomPattern(): void
    {
        $base = ['post_type_key' => 'book', 'name' => 'Books', 'singular_name' => 'Book'];
        $projector = new CustomPostTypeDefinitionProjector();

        $hidden = $projector->project($this->definition(DefinitionStatus::Published, $base + ['permalink' => ['mode' => 'hide_base']]));
        self::assertSame(['mode' => 'hide_base', 'tokens' => []], $hidden->payload[PermalinkRuntime::ARG]);

        $custom = $projector->project($this->definition(DefinitionStatus::Published, $base + ['permalink' => ['mode' => 'custom', 'pattern' => '/Books/%book_genre%/%year%/%postname%/']]));
        self::assertSame('books/%book_genre%/%year%', $custom->payload['rewrite']['slug']);
        self::assertSame(['book_genre', 'year'], $custom->payload[PermalinkRuntime::ARG]['tokens']);

        $args = $custom->payload;
        $config = PermalinkRuntime::extract($args);
        self::assertSame('custom', $config['mode']);
        self::assertArrayNotHasKey(PermalinkRuntime::ARG, $args);

        foreach ([
            ['mode' => 'custom', 'pattern' => 'books/%postname%/extra'],
            ['mode' => 'custom', 'pattern' => '%postname%'],
            ['mode' => 'custom', 'pattern' => 'bo oks/%postname%'],
            ['mode' => 'custom', 'pattern' => '%post_id%/%postname%'],
            ['mode' => 'sideways'],
            ['mode' => 'hide_base', 'slug' => 'x'],
        ] as $bad) {
            try {
                $projector->project($this->definition(DefinitionStatus::Published, $base + ['permalink' => $bad]));
                self::fail('Accepted invalid permalink ' . json_encode($bad));
            } catch (InvalidArgumentException) {
                self::addToAssertionCount(1);
            }
        }

        $this->expectException(InvalidArgumentException::class);
        $projector->project($this->definition(DefinitionStatus::Published, $base + ['rewrite' => false, 'permalink' => ['mode' => 'hide_base']]));
    }

    public function testRestProviderIdsProjectAndExportOnlyNativeClasses(): void
    {
        $base = ['post_type_key' => 'library_book', 'name' => 'Books', 'singular_name' => 'Book'];
        $projector = new CustomPostTypeDefinitionProjector();
        $selections = [
            'rest_controller' => 'wordpress.posts',
            'rest_autosave_controller' => 'wordpress.autosaves',
            'rest_revisions_controller' => 'wordpress.revisions',
        ];
        $registration = $projector->project($this->definition(DefinitionStatus::Published, $base + $selections + ['late_route_registration' => true]));
        self::assertSame($selections, $registration->payload[PostTypeRestProviderRegistry::ARG]);
        self::assertArrayNotHasKey('rest_controller_class', $registration->payload);
        $args = PostTypeRestProviderRegistry::resolve($registration->payload);
        self::assertSame('WP_REST_Posts_Controller', $args['rest_controller_class']);
        self::assertSame('WP_REST_Autosaves_Controller', $args['autosave_rest_controller_class']);
        self::assertSame('WP_REST_Revisions_Controller', $args['revisions_rest_controller_class']);
        self::assertTrue($args['late_route_registration']);
        self::assertArrayNotHasKey(PostTypeRestProviderRegistry::ARG, $args);
        $export = RegistrationPhpExport::build($registration)['code'];
        self::assertStringContainsString('WP_REST_Posts_Controller', $export);
        self::assertStringNotContainsString(PostTypeRestProviderRegistry::ARG, $export);
        $default = $projector->project($this->definition(DefinitionStatus::Published, $base))->payload;
        self::assertArrayNotHasKey(PostTypeRestProviderRegistry::ARG, $default);
        self::assertArrayNotHasKey('late_route_registration', $default);
        $dormant = $projector->project($this->definition(DefinitionStatus::Published, $base + $selections + ['show_in_rest' => false]))->payload;
        self::assertFalse($dormant['show_in_rest']);
        self::assertSame($selections, $dormant[PostTypeRestProviderRegistry::ARG]);

        foreach ([
            ['rest_controller' => 'WP_REST_Posts_Controller'],
            ['rest_controller' => 'wordpress.revisions'],
            ['rest_autosave_controller' => ['wordpress.autosaves']],
            ['rest_revisions_controller' => 'unknown.provider'],
            ['rest_route_callback' => 'phpinfo'],
            ['late_route_registration' => 'true'],
            ['rest_controller_class' => 'WP_REST_Posts_Controller'],
            ['register_meta_box_cb' => 'arbitrary_callback'],
        ] as $invalid) {
            try {
                $projector->project($this->definition(DefinitionStatus::Published, $base + $invalid));
                self::fail('Accepted invalid REST input');
            } catch (InvalidArgumentException) {
                self::addToAssertionCount(1);
            }
        }
    }

    public function testCapabilityAssignmentsRemainSeparateFromNativeMappings(): void
    {
        $base = ['post_type_key' => 'library_book', 'name' => 'Books', 'singular_name' => 'Book'];
        $rule = ['publish_posts' => ['roles' => ['editor'], 'users' => [23]]];
        $projector = new CustomPostTypeDefinitionProjector();
        $registration = $projector->project($this->definition(DefinitionStatus::Published, $base + [
            'capabilities' => ['publish_posts' => 'publish_books'],
            'capability_assignments' => $rule,
        ]));
        self::assertSame(['publish_posts' => 'publish_books'], $registration->payload['capabilities']);
        self::assertSame($rule, $registration->payload[PostTypeCapabilityAssignments::ARG]);

        foreach ([
            ['capability_assignments' => ['manage_options' => ['roles' => ['editor']]]],
            ['capability_assignments' => ['publish_posts' => ['users' => [0]]]],
            ['capability_assignments' => $rule, 'map_meta_cap' => false],
        ] as $invalid) {
            try {
                $projector->project($this->definition(DefinitionStatus::Published, $base + $invalid));
                self::fail('Accepted an invalid CPT capability assignment');
            } catch (InvalidArgumentException) {
                self::addToAssertionCount(1);
            }
        }
        $this->expectException(InvalidArgumentException::class);
        RegistrationPhpExport::build($registration);
    }

    public function testMetaBoxProviderUsesTrustedRegisteredIdsAndPreservesRestProviderSelection(): void
    {
        $base = ['post_type_key' => 'library_book', 'name' => 'Books', 'singular_name' => 'Book'];
        $providers = new PostTypeRuntimeProviderRegistry();
        $callback = static function (): void {};
        $providers->registerMetaBoxProvider('vendor.editor', 'Vendor editor', $callback);
        $projector = new CustomPostTypeDefinitionProjector($providers);
        $registration = $projector->project($this->definition(DefinitionStatus::Published, $base + [
            'rest_controller' => 'wordpress.posts',
            'meta_box_provider' => 'vendor.editor',
        ]));

        self::assertSame(
            ['rest_controller' => 'wordpress.posts'],
            $registration->payload[PostTypeRestProviderRegistry::ARG],
        );
        self::assertSame(
            ['meta_box' => 'vendor.editor'],
            $registration->payload[PostTypeRuntimeProviderRegistry::ARG],
        );
        $args = $providers->apply($registration->payload);
        self::assertSame($callback, $args['register_meta_box_cb']);
        self::assertArrayNotHasKey(PostTypeRuntimeProviderRegistry::ARG, $args);
        $export = RegistrationPhpExport::build($registration);
        self::assertStringNotContainsString('vendor.editor', $export['code']);
        self::assertStringContainsString('meta-box provider', $export['warnings'][0]);
    }

    public function testMetaBoxProviderRejectsUnregisteredIdsAndExportsExplicitDisabledValue(): void
    {
        $base = ['post_type_key' => 'library_book', 'name' => 'Books', 'singular_name' => 'Book'];
        $projector = new CustomPostTypeDefinitionProjector();
        try {
            $projector->project($this->definition(DefinitionStatus::Published, $base + ['meta_box_provider' => 'vendor.missing']));
            self::fail('Accepted an unregistered provider ID.');
        } catch (InvalidArgumentException) {
            self::addToAssertionCount(1);
        }

        $registration = $projector->project($this->definition(DefinitionStatus::Published, $base + ['meta_box_provider' => 'wordpress.disabled']));
        self::assertSame('wordpress.disabled', $registration->payload[PostTypeRuntimeProviderRegistry::ARG]['meta_box']);
        $export = RegistrationPhpExport::build($registration);
        self::assertStringContainsString("'register_meta_box_cb' => false", $export['code']);
        self::assertSame([], $export['warnings']);
    }

    public function testTypedSupportArgumentsRequireARegisteredSchemaAndProjectAsNativeWordPressFeatureArguments(): void
    {
        $providers = new PostTypeRuntimeProviderRegistry();
        $providers->registerSupportArgumentSchema('editor', 'vendor.editor-options', 'Vendor editor options', [
            'format_mode' => ['label' => 'Format mode', 'type' => 'enum', 'options' => ['rich', 'plain'], 'required' => true],
            'max_words' => ['label' => 'Maximum words', 'type' => 'integer', 'min' => 0, 'max' => 1000],
            'media_buttons' => ['label' => 'Media buttons', 'type' => 'boolean'],
        ]);
        $projector = new CustomPostTypeDefinitionProjector($providers);
        $base = ['post_type_key' => 'library_book', 'name' => 'Books', 'singular_name' => 'Book'];
        $registration = $projector->project($this->definition(DefinitionStatus::Published, $base + [
            'supports' => ['title', 'editor'],
            'support_arguments' => [
                'editor' => [
                    'provider_id' => 'vendor.editor-options',
                    'values' => ['format_mode' => 'plain', 'max_words' => 240, 'media_buttons' => false],
                ],
            ],
        ]));

        self::assertSame([0 => 'title', 'editor' => ['format_mode' => 'plain', 'max_words' => 240, 'media_buttons' => false]], $registration->payload['supports']);
        self::assertStringContainsString("'format_mode' => 'plain'", RegistrationPhpExport::build($registration)['code']);

        foreach ([
            ['editor' => ['provider_id' => 'vendor.missing', 'values' => ['format_mode' => 'plain']]],
            ['editor' => ['provider_id' => 'vendor.editor-options', 'values' => ['format_mode' => 'php', 'extra' => 'unsafe']]],
        ] as $arguments) {
            try {
                $projector->project($this->definition(DefinitionStatus::Published, $base + ['supports' => ['editor'], 'support_arguments' => $arguments]));
                self::fail('Accepted unregistered or out-of-schema support arguments.');
            } catch (InvalidArgumentException) {
                self::addToAssertionCount(1);
            }
        }

        try {
            $projector->project($this->definition(DefinitionStatus::Published, $base + [
                'supports' => ['title'],
                'support_arguments' => ['editor' => ['provider_id' => 'vendor.editor-options', 'values' => ['format_mode' => 'plain']]],
            ]));
            self::fail('Accepted arguments for a disabled support feature.');
        } catch (InvalidArgumentException) {
            self::addToAssertionCount(1);
        }
    }

    public function testAdaptiveLabelsHonorOptOutHierarchyAndOverrides(): void
    {
        $base = ['post_type_key' => 'book', 'name' => 'Books', 'singular_name' => 'Book'];
        $projector = new CustomPostTypeDefinitionProjector();
        $flat = $projector->project($this->definition(DefinitionStatus::Published, $base))->payload['labels'];
        self::assertSame('Add New Book', $flat['add_new_item']);
        self::assertSame('No books found.', $flat['not_found']);
        self::assertArrayNotHasKey('parent_item_colon', $flat);
        $hierarchical = $projector->project($this->definition(DefinitionStatus::Published, $base + ['hierarchical' => true, 'labels' => ['add_new_item' => 'Create Volume']]))->payload['labels'];
        self::assertSame('Parent Book:', $hierarchical['parent_item_colon']);
        self::assertSame('Create Volume', $hierarchical['add_new_item']);
        $off = $projector->project($this->definition(DefinitionStatus::Published, $base + ['automatic_labels' => false, 'labels' => ['add_new_item' => 'Create Volume']]))->payload['labels'];
        self::assertSame(['name' => 'Books', 'singular_name' => 'Book', 'add_new_item' => 'Create Volume'], $off);
        $this->expectException(InvalidArgumentException::class);
        $projector->project($this->definition(DefinitionStatus::Published, $base + ['automatic_labels' => 'false']));
    }

    public function testTemplateLockIsAllowlisted(): void
    {
        $base = ['post_type_key' => 'library_book', 'name' => 'Books', 'singular_name' => 'Book'];
        $projector = new CustomPostTypeDefinitionProjector();

        $locked = $base + ['template' => ['core/heading', 'core/paragraph']];
        $registration = $projector->project($this->definition(DefinitionStatus::Published, $locked + ['template_lock' => 'contentOnly']));
        self::assertSame('contentOnly', $registration->payload['template_lock']);
        self::assertSame([['core/heading'], ['core/paragraph']], $registration->payload['template']);
        self::assertArrayNotHasKey('template_lock', $projector->project($this->definition(DefinitionStatus::Published, $base))->payload);

        // A lock saved without a template (older definitions) is dropped instead of breaking compilation.
        self::assertArrayNotHasKey('template_lock', $projector->project($this->definition(DefinitionStatus::Published, $base + ['template_lock' => 'all']))->payload);

        foreach ([$locked + ['template_lock' => 'everything'], $base + ['template' => ['Not a block']]] as $invalid) {
            try {
                $projector->project($this->definition(DefinitionStatus::Published, $invalid));
                self::fail('Expected the template settings to be rejected.');
            } catch (InvalidArgumentException) {
                self::addToAssertionCount(1);
            }
        }
    }

    public function testRejectsReservedCorePostTypeKey(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new CustomPostTypeDefinitionProjector())->project($this->definition(DefinitionStatus::Published, [
            'post_type_key' => 'post',
            'name' => 'Posts',
            'singular_name' => 'Post',
        ]));
    }

    public function testRejectsExecutableOrUnplannedRegistrationField(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new CustomPostTypeDefinitionProjector())->project($this->definition(DefinitionStatus::Published, [
            'post_type_key' => 'book',
            'name' => 'Books',
            'singular_name' => 'Book',
            'register_meta_box_cb' => 'dangerous_callback',
        ]));
    }

    public function testProviderOnlyEmitsPublishedDefinitions(): void
    {
        $repository = new InMemoryDefinitionRepository();
        $repository->save($this->definition(DefinitionStatus::Published, [
            'post_type_key' => 'book', 'name' => 'Books', 'singular_name' => 'Book',
        ]));
        $repository->save(new Definition(
            id: '22222222-2222-4222-8222-222222222222',
            slug: 'movie-definition',
            type: CustomPostTypeDefinitionProjector::DEFINITION_TYPE,
            schemaVersion: 1,
            ownerSurfaceId: 1,
            status: DefinitionStatus::Draft,
            payload: ['name' => 'Movies', 'singular_name' => 'Movie'],
        ));

        $definitions = iterator_to_array((new CustomPostTypeRegistrationProvider($repository))->definitions());

        self::assertCount(1, $definitions);
        self::assertSame('book', $definitions[0]->key);
    }

    /** @param array<string,mixed> $payload */
    public function testEditorNotesCoexistWithRegisteredFeatureArguments(): void
    {
        $providers = new PostTypeRuntimeProviderRegistry();
        $providers->registerSupportArgumentSchema('editor', 'vendor.words', 'Editor options', [
            'words' => ['label' => 'Words', 'type' => 'integer', 'min' => 1, 'max' => 1000],
        ]);
        $projector = new CustomPostTypeDefinitionProjector($providers);
        $input = [
            'post_type_key' => 'guide', 'name' => 'Guides', 'singular_name' => 'Guide',
            'supports' => ['title', 'editor'],
            'support_arguments' => ['editor_notes' => true, 'editor' => [
                'provider_id' => 'vendor.words', 'values' => ['words' => 50],
            ]],
        ];
        $result = $projector->project($this->definition(DefinitionStatus::Published, $input));
        self::assertSame(['words' => 50, 'notes' => true], $result->payload['supports']['editor']);
        unset($input['support_arguments']['editor']);
        $result = $projector->project($this->definition(DefinitionStatus::Published, $input));
        self::assertSame(['notes' => true], $result->payload['supports']['editor']);
        $input['supports'] = ['title'];
        $this->expectException(InvalidArgumentException::class);
        $projector->project($this->definition(DefinitionStatus::Published, $input));
    }

    private function definition(DefinitionStatus $status, array $payload): Definition
    {
        return new Definition(
            id: '11111111-1111-4111-8111-111111111111',
            slug: 'book-definition',
            type: CustomPostTypeDefinitionProjector::DEFINITION_TYPE,
            schemaVersion: 1,
            ownerSurfaceId: 1,
            status: $status,
            payload: $payload,
        );
    }
}
