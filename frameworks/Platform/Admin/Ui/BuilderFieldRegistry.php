<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Schemas select a component by name. Only application code can register renderers. */
final class BuilderFieldRegistry {
	private const COMPONENTS = [
		'text'             => 'input',
		'number'           => 'input',
		'date'             => 'input',
		'datetime-local'   => 'input',
		'time'             => 'input',
		'email'            => 'input',
		'url'              => 'input',
		'tel'              => 'input',
		'password'         => 'input',
		'search'           => 'input',
		'range'            => 'input',
		'color'            => 'input',
		'file'             => 'input',
		'checkbox'         => 'checkbox',
		'select'           => 'select',
		'textarea'         => 'textarea',
		'hidden'           => 'hidden',
		'button'           => 'button',
		'message'          => 'message',
		'group'            => 'group',
		'editor-supports'  => 'widget',
		'icon-picker'      => 'widget',
		'assignments'      => 'widget',
	];

	/** @var array<string, callable(array<string,mixed>, string):string> */
	private static array $renderers = [];

	/** @param callable(array<string,mixed>, string):string $renderer Trusted renderer responsible for escaping its HTML. */
	public static function register( string $name, callable $renderer ): void {
		if ( ! preg_match( '/^[a-z][a-z0-9-]*$/D', $name ) || isset( self::COMPONENTS[ $name ] ) || isset( self::$renderers[ $name ] ) ) {
			throw new \InvalidArgumentException( 'Invalid or duplicate builder field type.' );
		}
		self::$renderers[ $name ] = $renderer;
	}

	public static function component( string $name ): string {
		return self::COMPONENTS[ $name ] ?? ( isset( self::$renderers[ $name ] ) ? 'extension' : '' );
	}

	/** @param array<string,mixed> $field */
	public static function extension( string $name, array $field, string $surface ): string {
		return ( self::$renderers[ $name ] )( $field, $surface );
	}
}
