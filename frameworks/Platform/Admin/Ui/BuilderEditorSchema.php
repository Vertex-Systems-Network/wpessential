<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Data constructors only. Both editor configurations use the same field vocabulary. */
final class BuilderEditorSchema {
	/** @return array<string,mixed> */
	public static function protection( string $surface ): array {
		return [
			'title'  => __( 'Protection', 'wpessential' ),
			'class'  => 'wpessential-cpt-options wpe-ui-checks',
			'fields' => [
				[
					'type'    => 'select',
					'id'      => 'wpessential-' . $surface . '-locked',
					'label'   => __( 'Protection', 'wpessential' ),
					'choices' => [
						''       => __( 'Unlocked', 'wpessential' ),
						'locked' => __( 'Locked', 'wpessential' ),
					],
					'help'    => __( 'Locked entries cannot be deleted or moved to the Trash until they are unlocked.', 'wpessential' ),
				],
			],
		];
	}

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
	/**
	 * Canonical option vocabulary; legacy aliases are accepted only at this boundary.
	 *
	 * @param array<string,mixed> $field @return array<string,mixed>
	 */
	public static function field( array $field ): array {
		$field['type']        = $field['type'] ?? 'text';
		$field['label']       = $field['label'] ?? '';
		$field['description'] = $field['description'] ?? $field['help'] ?? '';
		$field['options']     = $field['options'] ?? $field['choices'] ?? [];
		unset( $field['help'], $field['choices'] );
		if ( isset( $field['visibility'] ) ) {
			$field['attributes']['data-wpe-visibility'] = (string) wp_json_encode( $field['visibility'] );
		}
		if ( isset( $field['enabledWhen'] ) ) {
			$field['attributes']['data-wpe-enabled-when'] = (string) wp_json_encode( $field['enabledWhen'] );
		}
		if ( isset( $field['disabledWhen'] ) ) {
			$field['attributes']['data-wpe-disabled-when'] = (string) wp_json_encode( $field['disabledWhen'] );
		}
		if ( isset( $field['requiredWhen'] ) ) {
			$field['attributes']['data-wpe-required-when'] = (string) wp_json_encode( $field['requiredWhen'] );
		}
		if ( isset( $field['fields'] ) ) {
			$field['fields'] = self::fields( $field['fields'] );
		}
		return $field;
	}

	/** @param list<array<string,mixed>> $fields @return list<array<string,mixed>> */
	public static function fields( array $fields ): array {
		$result = [];
		foreach ( $fields as $field ) {
			if ( array_is_list( $field ) ) {
				array_push( $result, ...self::fields( $field ) );
			} else {
				$result[] = self::field( $field );
			}
		}
		return $result;
	}

	/** @param array<string,mixed> $config @return array<string,mixed> */
	public static function screen( array $config ): array {
		foreach ( [ 'basics', 'auxiliary', 'publishing' ] as $key ) {
			if ( isset( $config[ $key ] ) ) {
				$config[ $key ] = self::fields( $config[ $key ] );
			}
		}
		foreach ( $config['options'] as &$section ) {
			$section['fields'] = self::fields( $section['fields'] );
			if ( isset( $section['visibility'] ) ) {
				$section['attributes']['data-wpe-visibility'] = (string) wp_json_encode( $section['visibility'] );
			}
		}
		unset( $section );
		return $config;
	}

	/**
	 * Same label controls and metadata for both modules; IDs/keys remain adapter data.
	 *
	 * @param array<string,mixed> $config @param list<array<string,mixed>> $labels
	 * @return list<array<string,mixed>>
	 */
	public static function labels( array $config, array $labels ): array {
		$fields = [
			self::select(
				$config['automatic'],
				__( 'Generate missing labels automatically', 'wpessential' ),
				[
					''      => __( 'Default: Yes', 'wpessential' ),
					'true'  => __( 'Yes', 'wpessential' ),
					'false' => __( 'No', 'wpessential' ),
				],
				'',
				$config['automaticAttributes'] ?? [],
				__( 'On: fill empty labels from the names. Off: let WordPress supply missing labels. Your custom text is retained either way.', 'wpessential' )
			),
		];
		foreach ( $labels as $label ) {
			$fields[] = self::input(
				$label['id'],
				$label['label'],
				[
					'data-wpe-counter-target'   => '30',
					'data-wpe-label-key'        => $label['key'],
					'data-wpe-label-generation' => $label['generation'] ?? 'common',
				] + ( $label['attributes'] ?? [] ),
				$label['description'] ?? ''
			) + [ 'wrapperAttributes' => $label['wrapperAttributes'] ?? [] ];
		}
		return self::fields( $fields );
	}
}
