<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Data constructors only. Both editor configurations use the same field vocabulary. */
final class BuilderEditorSchema {
	/** @param array<string,string|int|bool|null> $attributes @return array<string,mixed> */
	public static function input( string $id, string $label, array $attributes = [], string $help = '' ): array {
		return compact( 'id', 'label', 'attributes', 'help' ) + [ 'type' => $attributes['type'] ?? 'text' ];
	}

	/** @param array<string|int,string> $choices @param array<string,string|int|bool|null> $attributes @return array<string,mixed> */
	public static function select( string $id, string $label, array $choices, string $selected = '', array $attributes = [], string $help = '' ): array {
		return compact( 'id', 'label', 'choices', 'selected', 'attributes', 'help' ) + [ 'type' => 'select' ];
	}

	/** @param array<string|int,string> $subjects @param array<string,string> $capabilities @return array<string,mixed> */
	public static function assignments( string $key, string $title, string $label, array $subjects, array $capabilities ): array {
		return compact( 'key', 'title', 'label', 'subjects', 'capabilities' ) + [ 'type' => 'assignments' ];
	}
}
