( function ( wp ) {
	'use strict';
	const el = wp.element.createElement;
	const __ = wp.i18n.__;
	wp.blocks.registerBlockType( 'wpessential/snippet', {
		apiVersion: 3,
		title: __( 'WPEssential HTML snippet', 'wpessential' ),
		icon: 'editor-code',
		category: 'widgets',
		attributes: {
			snippetKey: { type: 'string', default: '' },
			label: { type: 'string', default: '' },
			wrapperClass: { type: 'string', default: '' },
		},
		supports: { html: false, customClassName: false },
		edit: function ( props ) {
			const fields = props.attributes;
			const input = ( name, title, help ) => el( wp.components.TextControl, {
				label: title, help: help, value: fields[ name ],
				onChange: value => props.setAttributes( { [ name ]: value } ),
				__next40pxDefaultSize: true, __nextHasNoMarginBottom: true,
			} );
			return el( 'div', wp.blockEditor.useBlockProps(),
				el( 'strong', null, __( 'WPEssential HTML snippet', 'wpessential' ) ),
				input( 'snippetKey', __( 'Snippet key', 'wpessential' ), __( 'Paste the wpecc_ key or copied shortcode. Only eligible active HTML renders on the site.', 'wpessential' ) ),
				input( 'label', __( 'Label', 'wpessential' ), __( 'Replaces {{label}} in snippet text.', 'wpessential' ) ),
				input( 'wrapperClass', __( 'Wrapper class', 'wpessential' ), __( 'Optional single CSS class.', 'wpessential' ) )
			);
		},
		save: () => null,
	} );
} )( window.wp );
