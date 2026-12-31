<?php

declare(strict_types=1);

namespace WPEssential\Tests\Unit\Platform\Admin\Core;

use PHPUnit\Framework\TestCase;
use WPEssential\Platform\Admin\Core\ModuleCatalog;
use WPEssential\Platform\Admin\Core\OptionContractReader;

final class OptionContractReaderTest extends TestCase
{
    public function testEveryCatalogContractNormalizesWithMatchingOptionCount(): void
    {
        $reader = new OptionContractReader(dirname(__DIR__, 5));

        foreach (ModuleCatalog::all() as $module) {
            if ($module['contract'] === '') {
                continue;
            }
            $contract = $reader->read($module['contract']);
            self::assertIsArray($contract, $module['contract']);
            self::assertNotSame([], $contract['groups'], $module['contract']);

            $total = 0;
            $seen = [];
            foreach ($contract['groups'] as $group) {
                self::assertNotSame('', $group['label']);
                foreach ($group['options'] as $option) {
                    self::assertContains($option['tier'], OptionContractReader::TIERS);
                    self::assertNotSame('', trim($option['id']));
                    self::assertArrayNotHasKey($option['id'], $seen, $module['contract']);
                    $seen[$option['id']] = true;
                    ++$total;
                }
            }

            self::assertSame($contract['coverage']['atomic_options'] ?? null, $total, $module['contract']);
        }
    }

    public function testRejectsDuplicateAndEmptyOptionIdentitiesAcrossGroups(): void
    {
        $root = sys_get_temp_dir() . '/wpe-option-' . bin2hex(random_bytes(8));
        mkdir($root . '/config/product/option-contracts', 0700, true);
        $path = $root . '/config/product/option-contracts/example.json';
        try {
            foreach ([
                ['feature_groups' => [null]],
                ['feature_groups' => [['options' => [false]]]],
                ['coverage_summary' => ['atomic_options' => 2], 'feature_groups' => [['options' => [['id' => 'one']]]]],
            ] as $contract) {
                file_put_contents($path, json_encode($contract, JSON_THROW_ON_ERROR));
                self::assertNull((new OptionContractReader($root))->read('example'));
            }
            foreach (['example.first', ' example.first ', '', null] as $invalid) {
                file_put_contents($path, json_encode(['feature_groups' => [
                    ['label' => 'First', 'options' => [['id' => 'example.first', 'label' => 'First']]],
                    ['label' => 'Second', 'options' => [['id' => $invalid, 'label' => 'Second']]],
                ]], JSON_THROW_ON_ERROR));
                self::assertNull((new OptionContractReader($root))->read('example'));
            }
            file_put_contents($path, json_encode(['feature_groups' => [
                ['label' => 'First', 'options' => [['id' => 'example.first', 'label' => 'First']]],
                ['label' => 'Second', 'options' => [['id' => 'example.second', 'label' => 'Second']]],
            ]], JSON_THROW_ON_ERROR));
            self::assertIsArray((new OptionContractReader($root))->read('example'));
        } finally {
            if (is_file($path)) {
                unlink($path);
            }
            rmdir(dirname($path));
            rmdir($root . '/config/product');
            rmdir($root . '/config');
            rmdir($root);
        }
    }

    public function testRejectsPathTraversalAndUnknownContracts(): void
    {
        $reader = new OptionContractReader(dirname(__DIR__, 5));

        self::assertNull($reader->read('../composer'));
        self::assertNull($reader->read('does-not-exist'));
    }
}
