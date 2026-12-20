<?php

declare(strict_types=1);

namespace WPEssential\Platform\Admin\Ui;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Column headings for server-rendered and remotely populated builder tables. */
final class BuilderListHeader {
	/** @param array<string, string> $columns Column keys and translated labels. */
	public static function render( array $columns ): string {
		$html = '<thead><tr>';
		foreach ( $columns as $key => $label ) {
			$html .= '<th data-wpe-column="' . esc_attr( $key ) . '" scope="col">' . esc_html( $label ) . '</th>';
		}
		return $html . '</tr></thead>';
	}

	public static function registration( string $relatedKey, string $relatedLabel, string $countKey, string $countLabel ): string {
		return self::render(
			[
				'name'        => __( 'Name', 'wpessential' ),
				'description' => __( 'Description', 'wpessential' ),
				'key'         => __( 'Key', 'wpessential' ),
				$relatedKey   => $relatedLabel,
				'fields'      => __( 'Field Group', 'wpessential' ),
				$countKey     => $countLabel,
				'revision'    => __( 'Revision', 'wpessential' ),
				'by'          => __( 'By', 'wpessential' ),
				'status'      => __( 'Status', 'wpessential' ),
				'date'        => __( 'Date', 'wpessential' ),
				'created'     => __( 'Created At', 'wpessential' ),
			]
		);
	}
}
