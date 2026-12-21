<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomCode\Persistence;

use InvalidArgumentException;
use WPEssential\Modules\SiteKit\SiteKitSnippets;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Build portable source from a saved revision. Never evaluate it on the exporting site. */
final class SnippetPhpExport {
	/** @param array<string,mixed> $record */
	public static function build( array $record ): string {
		$source = (string) ( $record['source_code'] ?? '' );
		if ( ( $record['language'] ?? '' ) === 'php' ) {
			$result = CustomCodePhpCheck::inspect( $source );
			if ( ! $result['valid'] ) {
				throw new InvalidArgumentException( esc_html( $result['message'] ) );
			}
			$source = (string) preg_replace( '/^\s*<\?php\s/i', '', $source );
			// A closing tag can act as the final statement terminator.
			if ( preg_match( '/\?>\s*$/D', $source ) ) {
				$source = (string) preg_replace( '/\?>\s*$/D', '', $source );
				if ( ! CustomCodePhpCheck::inspect( $source )['valid'] ) {
					$source .= ';';
				}
			}
			if ( ! CustomCodePhpCheck::inspect( $source )['valid'] ) {
				throw new InvalidArgumentException( 'Check PHP syntax before exporting.' );
			}
			return $source;
		}
		$rules = $record['display_rules'] ?? [];
		unset( $rules['source'] );
		$record['display_rules'] = $rules;
		$row = CustomCodeRuntime::convert( $record );
		if ( ! $row ) {
			throw new InvalidArgumentException( 'PHP export requires PHP, HTML, JavaScript, CSS or supported SCSS and valid targeting.' );
		}
		$type = $row['type'];
		$code = $row['code'];
		if ( $type === 'scss' ) {
			$code = SiteKitSnippets::compileScssLite( $code );
			if ( $code === null ) {
				throw new InvalidArgumentException( 'Unsupported SCSS syntax.' );
			}
		}
		if ( $type === 'css' || $type === 'scss' ) {
			if ( $row['managed_media'] !== '' ) {
				$code = '@media ' . $row['managed_media'] . ' {' . $code . '}';
			}
			$code = '<style>' . $code . '</style>';
		} elseif ( $type === 'js' ) {
			$code = "<script>\n" . $code . "\n</script>";
		}
		$hook = match ( $row['location'] ) {
			'head' => 'wp_head',
			'admin' => 'admin_head',
			'login' => 'login_head',
			'body_open' => 'wp_body_open',
			'before_content', 'after_content' => 'the_content',
			default => 'wp_footer',
		};
		$filter = $hook === 'the_content';
		$checks = [];
		if ( isset( $rules['groups'] ) ) {
			$guard = SnippetConditions::exportGuard( $rules['groups'] );
			if ( $guard !== '' ) {
				$checks[] = $guard;
			}
		}
		if ( $filter ) {
			$checks[] = 'is_main_query() && in_the_loop()';
		}
		if ( $row['condition'] === 'front' ) {
			$checks[] = 'is_front_page()';
		} elseif ( $row['condition'] === 'pages' ) {
			$checks[] = 'is_page( ' . wp_json_encode( $row['page_ids'] ) . ' )';
		}
		$bounds = [
			'starts' => '>=',
			'ends'   => '<',
		];
		foreach ( $bounds as $key => $operator ) {
			if ( ! empty( $rules[ $key ] ) ) {
				$checks[] = 'time() ' . $operator . ' ' . (int) $rules[ $key ];
			}
		}
		if ( ( $rules['audience'] ?? 'all' ) !== 'all' ) {
			$checks[] = $rules['audience'] === 'in' ? 'is_user_logged_in()' : '! is_user_logged_in()';
		}
		if ( ! empty( $rules['roles'] ) ) {
			$checks[] = 'array_intersect( wp_get_current_user()->roles, ' . var_export( $rules['roles'], true ) . ' )';
		}
		if ( ! empty( $rules['post_types'] ) ) {
			$checks[] = 'is_singular( ' . var_export( $rules['post_types'], true ) . ' )';
		}
		if ( ! empty( $rules['exclude_ids'] ) ) {
			$checks[] = '! ( is_singular() && in_array( get_queried_object_id(), ' . var_export( $rules['exclude_ids'], true ) . ', true ) )';
		}
		if ( $row['location'] === 'shortcode' ) {
			$tag = (string) ( $row['shortcode_key'] ?? '' );
			if ( ! preg_match( '/^wpecc_[a-z0-9]{1,32}$/D', $tag ) ) {
				throw new InvalidArgumentException( 'Save a valid shortcode key before exporting.' );
			}
			$checks[] = "! is_admin() && ! is_feed() && did_action( 'wp' )";
			$guard = implode( ' && ', $checks );
			$html = var_export( $code, true );
			return implode(
				"\n",
				[
					"// Place [{$tag}] in a Shortcode block. Optional attributes include class and label.",
					"if ( ! shortcode_exists( '{$tag}' ) ) {",
					"\tadd_shortcode( '{$tag}', static function ( \$attributes ) {",
					"\t\tif ( ! ( {$guard} ) ) {",
					"\t\t\treturn '';",
					"\t\t}",
					"\t\t\$class = \$attributes['class'] ?? '';",
					"\t\tif ( ! is_string( \$class ) || ! preg_match( '/^[a-zA-Z0-9_-]{0,64}$/D', \$class ) ) {",
					"\t\t\treturn '';",
					"\t\t}",
					"\t\t\$label = \$attributes['label'] ?? '';",
					"\t\tif ( ! is_string( \$label ) || strlen( \$label ) > 240 ) {",
					"\t\t\treturn '';",
					"\t\t}",
					"\t\t\$values = [",
					"\t\t\t'{{label}}' => esc_html( sanitize_text_field( \$label ) ),",
					"\t\t\t'{{site_name}}' => esc_html( get_bloginfo( 'name' ) ),",
					"\t\t\t'{{year}}' => esc_html( wp_date( 'Y' ) ),",
					"\t\t];",
					"\t\t\$parts = wp_html_split( {$html} );",
					"\t\tforeach ( \$parts as \$index => \$part ) {",
					"\t\t\tif ( \$index % 2 === 0 ) {",
					"\t\t\t\t\$parts[ \$index ] = strtr( \$part, \$values );",
					"\t\t\t}",
					"\t\t}",
					"\t\t\$html = wp_kses_post( implode( '', \$parts ) );",
					"\t\treturn \$class === '' ? \$html : '<div class=\"' . esc_attr( \$class ) . '\">' . \$html . '</div>';",
					"\t} );",
					'}',
				]
			);
		}
		$output = ( $filter ? 'add_filter' : 'add_action' ) . "( '" . $hook . "', static function (" . ( $filter ? ' $content ' : '' ) . ") {\n";
		if ( $checks !== [] ) {
			$output .= "\tif ( ! ( " . implode( ' && ', $checks ) . " ) ) {\n\t\t" . ( $filter ? 'return $content;' : 'return;' ) . "\n\t}\n";
		}
		$literal = var_export( $code, true );
		$body = $filter ? 'return ' . ( $row['location'] === 'before_content' ? $literal . ' . $content' : '$content . ' . $literal ) : 'echo ' . $literal;
		return $output . "\t" . $body . ";\n}, " . (int) $row['priority'] . ' );';
	}
}
