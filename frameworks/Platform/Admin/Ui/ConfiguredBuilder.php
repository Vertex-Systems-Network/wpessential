<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Render a trusted module definition against authorized records and a WordPress save route. */
final class ConfiguredBuilder {
	private static function identifier( mixed $value ): string {
		if ( ! is_string( $value ) || ! preg_match( '/^[a-z][a-z0-9_-]{0,63}$/D', $value ) || in_array( $value, [ 'constructor', 'prototype' ], true ) ) {
			throw new \InvalidArgumentException( 'Invalid builder identifier.' );
		}
		return $value;
	}

	/**
	 * @param array<string,mixed> $schema Trusted presentation configuration, never submitted form data.
	 * @param list<array{id:string,revision:int,editable?:bool,payload:array<string,mixed>}> $records Authorized editor projections.
	 * @param array{ajaxAction:string,type:string,nonce:string} $route Server must enforce capabilities, nonce, validation and revisions.
	 */
	public static function render( array $schema, array $records, array $route ): string {
		$id      = self::identifier( $schema['id'] ?? null );
		$title   = $schema['title'];
		$prefix  = 'wpessential-' . $id . '-';
		$columns = [];
		$headers = [];
		$basics  = [];
		$known   = [];
		$options = $schema['sections'] ?? [];
		foreach ( $options as &$section ) {
			$section['fields'] = [];
		}
		unset( $section );
		foreach ( $schema['fields'] as $field ) {
			$key  = self::identifier( $field['key'] ?? null );
			$type = $field['type'] ?? 'text';
			if ( isset( $known[ $key ] ) || in_array( $key, [ 'id', 'revision', 'save', 'cancel', 'form', 'table' ], true ) ) {
				throw new \InvalidArgumentException( 'Duplicate or reserved builder key.' );
			}
			$known[ $key ] = true;
			if ( $type === 'multiselect' ) {
				$field['attributes']['multiple'] = true;
				$field['type']                   = 'select';
			} elseif ( $type === 'toggle' ) {
				$field['type']   = 'checkbox';
				$field['switch'] = true;
			} elseif ( $type === 'code' ) {
				$field['type']                       = 'textarea';
				$field['attributes']['spellcheck']   = 'false';
				$field['attributes']['class']        = 'wpe-ui-input code large-text';
				$field['attributes']['rows']         = 10;
			}
			$type = $field['type'] ?? 'text';
			if ( ! in_array( BuilderFieldRegistry::component( $type ), [ 'input', 'textarea', 'select', 'checkbox', 'extension' ], true ) || $type === 'file' ) {
				throw new \InvalidArgumentException( 'Unsupported record field.' );
			}
			$field['id'] = $prefix . 'field-' . $key;
			if ( isset( $field['column'] ) ) {
				$headers[ $key ] = $field['label'];
				$columns[]       = [
					'key'      => $key,
					'label'    => $field['label'],
					'visible'  => count( $headers ) === 1 || ( $field['column']['visible'] ?? true ),
					'required' => count( $headers ) === 1,
				] + $field['column'];
			}
			if ( ! isset( $field['section'] ) ) {
				$basics[] = $field;
			} elseif ( isset( $options[ $field['section'] ] ) ) {
				$options[ $field['section'] ]['fields'][] = $field;
			} else {
				throw new \InvalidArgumentException( 'Unknown builder section.' );
			}
		}
		if ( $columns === [] || $basics === [] ) {
			throw new \InvalidArgumentException( 'A builder requires basic fields and a list column.' );
		}
		$canCreate = ! array_key_exists( 'permissions', $schema ) || ( $schema['permissions']['create'] ?? false ) === true;
		$canEdit   = ! array_key_exists( 'permissions', $schema ) || ( $schema['permissions']['edit'] ?? false ) === true;
		$rows      = [];
		foreach ( $records as $record ) {
			$editable = $canEdit && ( ! array_key_exists( 'editable', $record ) || $record['editable'] === true );
			$rows[]   = [
				'id'       => $record['id'],
				'revision' => $record['revision'],
				'editable' => $editable,
				'payload'  => array_intersect_key( $record['payload'], $editable ? $known : $headers ),
			];
		}
		$config = [
			'listing' => [
				'schemaVersion' => 1,
				'type'          => 'listing',
				'id'            => $id,
				'itemsLabel'    => $title,
				'perPage'       => $schema['perPage'] ?? 20,
				'columns'       => $columns,
				'filters'       => $schema['filters'] ?? [],
			],
			'basics'  => $schema['description'] ?? '',
			'records' => $rows,
			'route'   => [ 'ajaxUrl' => admin_url( 'admin-ajax.php' ) ] + $route,
		];
		if ( array_key_exists( 'permissions', $schema ) ) {
			$config['permissions'] = [
				'create' => $canCreate,
				'edit'   => $canEdit,
			];
		}
		$editor = BuilderEditorScreen::render(
			[
				'surface'     => $id,
				'title'       => $title,
				'icon'        => $schema['icon'] ?? 'edit',
				'levelStatus' => '',
				'basics'      => $basics,
				'options'     => array_values( $options ),
				'publishing'  => [],
				'validation'  => [],
				'actions'     => [
					[
						'label'      => __( 'Save', 'wpessential' ),
						'style'      => 'primary',
						'attributes' => [ 'type' => 'submit' ],
					],
					[
						'label'      => __( 'Cancel', 'wpessential' ),
						'attributes' => [
							'type'            => 'button',
							'data-wpe-return' => true,
						],
					],
				],
			]
		);
		$html  = '<section class="wpe-ui-builder" data-wpe-configured-builder="' . esc_attr( (string) wp_json_encode( $config ) ) . '">';
		$html .= '<p role="status" data-wpe-feedback></p><div data-wpe-list><h2>' . esc_html( $title ) . '</h2>';
		$html .= BuilderListActions::render( $id, $canCreate ? null : false );
		$html .= '<table class="widefat striped" id="' . esc_attr( $prefix . 'table' ) . '">' . BuilderListHeader::render( $headers ) . '<tbody></tbody></table></div>';
		return $html . '<div data-wpe-editor hidden>' . $editor . '</div></section>';
	}
}
