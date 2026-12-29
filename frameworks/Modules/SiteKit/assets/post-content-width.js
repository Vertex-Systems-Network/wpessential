( function ( wp ) {
	'use strict';

	var el = wp.element.createElement;
	var Fragment = wp.element.Fragment;
	var __ = wp.i18n.__;
	var components = wp.components;
	var metaKey = window.wpessentialContentWidth.metaKey;
	var units = window.wpessentialContentWidth.units.map( function ( unit ) {
		return { value: unit, label: unit };
	} );
	var UnitControl = components.UnitControl || components.__experimentalUnitControl;

	function parseLength( value ) {
		var match = String( value || '' ).trim().match( /^([0-9]+(?:\.[0-9]+)?)([a-z%]+)$/i );
		return match ? { value: Number( match[ 1 ] ), unit: match[ 2 ].toLowerCase() } : null;
	}

	function ContentWidthPanel() {
		var postType = wp.data.useSelect( function ( select ) {
			return select( 'core/editor' ).getCurrentPostType();
		}, [] );
		var entity = wp.coreData.useEntityProp( 'postType', postType || 'post', 'meta' );
		var meta = entity[ 0 ] || {};
		var setMeta = entity[ 1 ];
		// Do not offer editable controls until the entity meta has hydrated; an
		// early click otherwise risks writing against an empty meta snapshot.
		if ( ( postType !== 'post' && postType !== 'page' ) || ! entity[ 0 ] ) {
			return null;
		}

		var saved = meta[ metaKey ] && 'object' === typeof meta[ metaKey ] ? meta[ metaKey ] : {};
		var custom = saved.mode === 'custom';
		var defaultWidth = parseLength( window.wpessentialContentWidth.defaultWidth );
		var currentValue = Number( saved.value ) > 0 ? Number( saved.value ) : ( defaultWidth ? defaultWidth.value : '' );
		var defaultUnit = defaultWidth && units.some( function ( unit ) { return unit.value === defaultWidth.unit; } ) ? defaultWidth.unit : ( units[ 0 ] ? units[ 0 ].value : 'px' );
		var currentUnit = units.some( function ( unit ) { return unit.value === saved.unit; } ) ? saved.unit : defaultUnit;
		var update = function ( next ) {
			setMeta( Object.assign( {}, meta, { [ metaKey ]: next } ) );
		};

		return el(
			wp.editPost.PluginDocumentSettingPanel,
			{ name: 'wpessential-content-width', title: __( 'Content width', 'wpessential' ), className: 'wpessential-content-width-panel' },
			el( components.RadioControl, {
				label: __( 'Width source', 'wpessential' ),
				selected: custom ? 'custom' : 'default',
				options: [
					{ label: __( 'Default (Kit)', 'wpessential' ), value: 'default' },
					{ label: __( 'Custom', 'wpessential' ), value: 'custom' },
				],
				onChange: function ( mode ) {
					if ( mode === 'custom' ) {
					update( currentValue > 0 ? { mode: 'custom', value: currentValue, unit: currentUnit } : { mode: 'custom' } );
					} else {
						update( { mode: 'default' } );
					}
				},
				__nextHasNoMarginBottom: true,
			} ),
		custom && UnitControl ? el( UnitControl, {
				label: __( 'Custom content width', 'wpessential' ),
				value: currentValue > 0 ? String( currentValue ) + currentUnit : '',
				units: units,
				min: 1,
				max: 10000,
				step: 1,
				onChange: function ( value ) {
					var next = parseLength( value );
					if ( next && units.some( function ( unit ) { return unit.value === next.unit; } ) && next.value >= 1 && next.value <= 10000 ) {
						update( { mode: 'custom', value: next.value, unit: next.unit } );
					}
				},
				__next40pxDefaultSize: true,
			} ) : null,
			custom && ! UnitControl ? el( Fragment, null,
				el( components.__experimentalNumberControl || components.NumberControl, {
					label: __( 'Custom content width', 'wpessential' ),
					value: currentValue,
					min: 1,
					max: 10000,
					onChange: function ( value ) {
						var next = Number( value );
						if ( Number.isFinite( next ) && next >= 1 && next <= 10000 ) {
							update( { mode: 'custom', value: next, unit: currentUnit } );
						}
					},
				} ),
				el( components.ComboboxControl, {
					label: __( 'Unit', 'wpessential' ),
					value: currentUnit,
					options: units,
					onChange: function ( unit ) {
						if ( units.some( function ( option ) { return option.value === unit; } ) ) {
							update( { mode: 'custom', value: currentValue, unit: unit } );
						}
					},
				} )
			) : null,
			! custom ? el( 'p', { className: 'description' }, __( 'This page uses the current Site Tools Kit content width.', 'wpessential' ) ) : null
		);
	}

	wp.plugins.registerPlugin( 'wpessential-content-width', { render: ContentWidthPanel } );
} )( window.wp );
