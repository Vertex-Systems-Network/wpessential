<?php

declare(strict_types=1);

namespace WPEssential\Modules\CustomPostTypes;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Canonical generation matches CPT_LABEL_TEMPLATES; persisted overrides win. */
final class CustomPostTypeLabelPolicy {

	private const TEMPLATES = [
		'name'                     => '{P}',
		'singular_name'            => '{S}',
		'add_new'                  => 'Add New {S}',
		'add_new_item'             => 'Add New {S}',
		'edit_item'                => 'Edit {S}',
		'new_item'                 => 'New {S}',
		'view_item'                => 'View {S}',
		'view_items'               => 'View {P}',
		'search_items'             => 'Search {P}',
		'not_found'                => 'No {p} found.',
		'not_found_in_trash'       => 'No {p} found in Trash.',
		'parent_item_colon'        => 'Parent {S}:',
		'all_items'                => 'All {P}',
		'archives'                 => '{S} Archives',
		'attributes'               => '{S} Attributes',
		'insert_into_item'         => 'Insert into {s}',
		'uploaded_to_this_item'    => 'Uploaded to this {s}',
		'featured_image'           => 'Featured image',
		'set_featured_image'       => 'Set featured image',
		'remove_featured_image'    => 'Remove featured image',
		'use_featured_image'       => 'Use as featured image',
		'menu_name'                => '{P}',
		'name_admin_bar'           => '{S}',
		'filter_items_list'        => 'Filter {p} list',
		'filter_by_date'           => 'Filter by date',
		'items_list_navigation'    => '{P} list navigation',
		'items_list'               => '{P} list',
		'item_published'           => '{S} published.',
		'item_published_privately' => '{S} published privately.',
		'item_reverted_to_draft'   => '{S} reverted to draft.',
		'item_trashed'             => '{S} trashed.',
		'item_scheduled'           => '{S} scheduled.',
		'item_updated'             => '{S} updated.',
		'item_link'                => '{S} Link',
		'item_link_description'    => 'A link to a {s}.',
		'template_name'            => 'Single item: {S}',
	];

	/** @return array<string,string> */
	public static function generated( string $plural, string $singular, bool $hierarchical ): array {
		$lowerPlural   = function_exists( 'mb_strtolower' ) ? mb_strtolower( $plural, 'UTF-8' ) : strtolower( $plural );
		$lowerSingular = function_exists( 'mb_strtolower' ) ? mb_strtolower( $singular, 'UTF-8' ) : strtolower( $singular );
		$tokens        = [
			'{P}' => $plural,
			'{S}' => $singular,
			'{p}' => $lowerPlural,
			'{s}' => $lowerSingular,
		];
		$labels        = [
			'name'          => $plural,
			'singular_name' => $singular,
		];
		foreach ( self::TEMPLATES as $key => $template ) {
			if ( $key === 'parent_item_colon' && ! $hierarchical ) {
				continue;
			}
			$labels[ $key ] = strtr( $template, $tokens );
		}
		return $labels;
	}
}
