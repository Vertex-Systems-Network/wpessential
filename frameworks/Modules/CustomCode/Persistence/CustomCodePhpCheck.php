<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use InvalidArgumentException;
use ParseError;

/** Parse text with the installed PHP grammar. No loading, execution or temporary files. */
final class CustomCodePhpCheck {
	/** @return array{valid:bool,message:string,line:int,semicolon:bool} */
	public static function inspect( mixed $source ): array {
		if ( ! is_string( $source ) || strlen( $source ) > 262144 || trim( $source ) === '' || ! function_exists( 'token_get_all' ) ) {
			throw new InvalidArgumentException( 'Provide PHP source up to 256 KiB on a server with the tokenizer extension.' );
		}
		$code = preg_match( '/^\s*<\?php\s/i', $source ) === 1 ? $source : '<?php ' . $source;
		try {
			self::parse( $code );
		} catch ( ParseError $error ) {
			$repair = false;
			if ( preg_match( '/[)\]0-9a-z_"\x27]$/iD', $source ) === 1 ) {
				try {
					self::parse( $code . ';' );
					$repair = true;
				} catch ( ParseError ) {
					$repair = false;
				}
			}
			return [
				'valid'     => false,
				'message'   => $error->getMessage(),
				'line'      => $error->getLine(),
				'semicolon' => $repair,
			];
		}
		return [
			'valid'     => true,
			'message'   => 'PHP syntax passed. Code was not executed.',
			'line'      => 0,
			'semicolon' => false,
		];
	}

	private static function parse( string $code ): void {
		foreach ( token_get_all( $code, TOKEN_PARSE ) as $token ) {
			if ( is_array( $token ) && $token[0] === T_INLINE_HTML && trim( $token[1] ) !== '' ) {
				throw new InvalidArgumentException( 'Check one PHP block at a time. Move inline markup to an HTML snippet.' );
			}
		}
	}
}
