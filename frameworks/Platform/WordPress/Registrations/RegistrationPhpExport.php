<?php

declare(strict_types=1);

namespace WPEssential\Platform\WordPress\Registrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class RegistrationPhpExport {

	/** @return array{code:string,warnings:list<string>,arguments:array<mixed>} */
	public static function build( RegistrationDefinition $registration ): array {
		$taxonomy = $registration->kind === RegistrationKind::Taxonomy;
		if ( ! $taxonomy && $registration->kind !== RegistrationKind::PostType ) {
			throw new \InvalidArgumentException( 'Unsupported registration export.' );
		}
		$args     = $taxonomy ? $registration->payload['args'] : $registration->payload;
		$warnings = [];
		if ( ! $taxonomy && isset( $args[ PostTypeCapabilityAssignments::ARG ] ) ) {
			throw new \InvalidArgumentException( 'This post type uses site-local role or user assignments. Standalone PHP export would discard those permissions.' );
		}
		if ( $taxonomy && isset( $args[ TaxonomyCapabilityAssignments::ARG ] ) ) {
			throw new \InvalidArgumentException( 'This taxonomy uses site-local role or user assignments. Standalone PHP export would discard those permissions.' );
		}
		if ( ! $taxonomy && isset( $args[ PostTypeRestProviderRegistry::ROUTE_CALLBACK_ARG ] ) ) {
			throw new \InvalidArgumentException( 'This post type uses a registered REST route callback that requires the WPEssential runtime.' );
		}
		$config   = PermalinkRuntime::extract( $args );
		if ( $config['mode'] !== 'default' ) {
			$warnings[] = 'Custom WPEssential permalink behavior is not portable; native rewrite arguments are exported instead.';
		}
		if ( $taxonomy ) {
			foreach ( ( $registration->payload['provider_ids'] ?? [] ) as $slot => $id ) {
				if ( $slot === 'rest_controller' && $id === 'wordpress.terms' ) {
					$args['rest_controller_class'] = 'WP_REST_Terms_Controller';
				} elseif ( $slot === 'meta_box' && $id === 'wordpress.disabled' ) {
					$args['meta_box_cb'] = false;
				} else {
					$warnings[] = 'A custom taxonomy runtime provider requires its original plugin; it is not included.';
				}
			}
		}
		if ( ! $taxonomy ) {
			$runtimeProviders = $args[ PostTypeRuntimeProviderRegistry::ARG ] ?? [];
			unset( $args[ PostTypeRuntimeProviderRegistry::ARG ] );
			if ( is_array( $runtimeProviders ) && ( $runtimeProviders['meta_box'] ?? null ) === 'wordpress.disabled' ) {
				$args['register_meta_box_cb'] = false;
			} elseif ( is_array( $runtimeProviders ) && array_key_exists( 'meta_box', $runtimeProviders ) ) {
				$warnings[] = 'The registered post type meta-box provider requires its source plugin; callback omitted.';
			}
			$args = PostTypeRestProviderRegistry::resolve( $args );
		}
		$key  = self::literal( $registration->key );
		$code = "// WPEssential registration export. Paste inside the existing PHP block in functions.php.\n";
		$code .= "add_action( 'init', static function () {\n";
		$exists = $taxonomy ? 'taxonomy_exists' : 'post_type_exists';
		$code  .= "\tif ( {$exists}( {$key} ) ) {\n\t\treturn;\n\t}\n";
		$code  .= "\t" . ( $taxonomy ? 'register_taxonomy' : 'register_post_type' ) . '( ' . $key . ', ';
		if ( $taxonomy ) {
			$code .= self::literal( $registration->payload['object_types'] ) . ', ';
		}
		$code .= self::literal( $args, 1 ) . " );\n}, 20 );\n";

		return [
			'code'      => $code,
			'arguments' => $args,
			'warnings'  => array_values( array_unique( $warnings ) ),
		];
	}

	/** Serialize only declarative scalar/array arguments, never executable callbacks or objects. */
	private static function literal( mixed $value, int $depth = 0 ): string {
		if ( is_array( $value ) ) {
			if ( $value === [] ) {
				return '[]';
			}
			$lines = [];
			$list  = array_is_list( $value );
			foreach ( $value as $key => $item ) {
				$lines[] = str_repeat( "\t", $depth + 1 ) . ( $list ? '' : self::literal( $key ) . ' => ' ) . self::literal( $item, $depth + 1 ) . ',';
			}
			return "[\n" . implode( "\n", $lines ) . "\n" . str_repeat( "\t", $depth ) . ']';
		}
		if ( is_string( $value ) ) {
			return "'" . str_replace( [ '\\', "'" ], [ '\\\\', "\\'" ], $value ) . "'";
		}
		if ( is_bool( $value ) ) {
			return $value ? 'true' : 'false';
		}
		if ( $value === null ) {
			return 'null';
		}
		if ( is_int( $value ) || ( is_float( $value ) && is_finite( $value ) ) ) {
			return (string) $value;
		}
		throw new \InvalidArgumentException( 'Non-portable registration value.' );
	}
}
