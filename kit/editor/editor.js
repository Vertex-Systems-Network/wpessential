/**
 * Block editor side of the WPEssential kit. Every kit element is registered from its
 * element.json (passed in window.wpessentialKit): the sidebar panels and controls are built from
 * the options, responsive options get a breakpoint picker, and the preview is the same PHP
 * render the front end and Elementor use. No build step, no JSX.
 */
( function ( wp ) {
	'use strict';

	var el = wp.element.createElement;
	var Fragment = wp.element.Fragment;
	var useState = wp.element.useState;
	var __ = wp.i18n.__;
	var be = wp.blockEditor;
	var c = wp.components;
	var ServerSideRender = wp.serverSideRender;
	var kit = window.wpessentialKit || { elements: {}, breakpoints: [ 'base' ], palette: {} };

	var BP_LABEL = {};
	( kit.breakpoints || [] ).forEach( function ( breakpoint ) {
		if ( breakpoint && 'object' === typeof breakpoint ) {
			BP_LABEL[ breakpoint.key ] = breakpoint.label + ( breakpoint.dir ? ' · ' + ( 'min' === breakpoint.dir ? '≥ ' : '≤ ' ) + breakpoint.width + 'px' : '' );
		}
	} );
	if ( ! BP_LABEL.base ) {
		BP_LABEL = { base: '1440 · desktop', 1920: '1920+', 1280: '1280', 1024: '1024', 768: '768', 560: '560', 480: '480', 360: '360', 320: '320' };
	}

	function options( map ) {
		return Object.keys( map || {} ).map( function ( k ) {
			return { value: k, label: map[ k ] };
		} );
	}

	function viewportIcon( breakpoint ) {
		if ( breakpoint && breakpoint.icon && breakpoint.icon.url ) {
			return el( 'img', { className: 'wpek-breakpoint-picker__icon-image', src: breakpoint.icon.url, alt: '' } );
		}
		var key = breakpoint && breakpoint.key ? breakpoint.key : 'base';
		var mobile = /mobile|phone/.test( key );
		var tablet = /tablet/.test( key );
		return el( 'svg', { className: 'wpek-breakpoint-picker__icon', viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': 'true', focusable: 'false' }, mobile ? [
			el( 'rect', { key: 'frame', x: 7, y: 2, width: 10, height: 20, rx: 2 } ),
			el( 'path', { key: 'home', d: 'M11 18h2' } ),
		] : tablet ? [
			el( 'rect', { key: 'frame', x: 4, y: 2, width: 16, height: 20, rx: 2 } ),
			el( 'path', { key: 'home', d: 'M11 18h2' } ),
		] : [
			el( 'rect', { key: 'screen', x: 2, y: 3, width: 20, height: 14, rx: 2 } ),
			el( 'path', { key: 'stand', d: 'M8 21h8M12 17v4' } ),
		] );
	}

	function breakpointPicker( selected, onChange, values, defaults, compact ) {
		var breakpoints = ( kit.breakpoints || [] ).map( function ( item ) {
			if ( 'object' === typeof item ) {
				return item;
			}
			return { key: item, label: BP_LABEL[ item ] || item, width: Number( item ) || 0, dir: '', icon: null };
		} );
		var current = breakpoints.find( function ( item ) { return item.key === selected; } ) || breakpoints[ 0 ] || { key: 'base', label: BP_LABEL.base, icon: null };
		var hasValue = function ( value ) {
			if ( undefined === value || null === value || '' === value ) return false;
			if ( Array.isArray( value ) ) return value.length > 0;
			if ( 'object' === typeof value ) {
				if ( Object.prototype.hasOwnProperty.call( value, 'size' ) ) return hasValue( value.size );
				return Object.keys( value ).some( function ( key ) { return 'unit' !== key && hasValue( value[ key ] ); } );
			}
			return true;
		};
		var sameValue = function ( left, right ) {
			if ( left === right ) return true;
			if ( null === left || null === right || 'object' !== typeof left || 'object' !== typeof right ) return false;
			if ( Array.isArray( left ) || Array.isArray( right ) ) {
				return Array.isArray( left ) && Array.isArray( right ) && left.length === right.length && left.every( function ( value, index ) { return sameValue( value, right[ index ] ); } );
			}
			var leftKeys = Object.keys( left ).sort();
			var rightKeys = Object.keys( right ).sort();
			return leftKeys.length === rightKeys.length && leftKeys.every( function ( key, index ) { return key === rightKeys[ index ] && sameValue( left[ key ], right[ key ] ); } );
		};
		var isCustomized = function ( key ) {
			var value = values && values[ key ];
			var fallback = defaults && defaults[ key ];
			if ( 'base' === key ) {
				if ( undefined === value && values ) value = values.desktop;
				if ( undefined === fallback && defaults ) fallback = defaults.desktop;
			}
			return hasValue( value ) && ! sameValue( value, fallback );
		};
		var customizedCount = breakpoints.filter( function ( item ) { return isCustomized( item.key ); } ).length;
		var positionMenu = function ( details ) {
			if ( ! details || ! details.open ) return;
			var trigger = details.querySelector( 'summary' );
			var menu = details.querySelector( '.wpek-breakpoint-picker__menu' );
			if ( ! trigger || ! menu ) return;
			var anchor = trigger.getBoundingClientRect();
			var bounds = menu.getBoundingClientRect();
			var below = window.innerHeight - anchor.bottom;
			var above = anchor.top;
			menu.classList.toggle( 'is-above', bounds.height > below && above > below );
			menu.style.maxHeight = Math.max( 96, Math.min( 260, Math.max( below, above ) - 12 ) ) + 'px';
		};
		var resizeHandler = null;
		var outsideHandler = null;
		return el( 'details', {
			className: 'wpek-breakpoint-picker' + ( compact ? ' wpek-breakpoint-picker--compact' : '' ),
			onToggle: function ( event ) {
				var details = event.currentTarget;
				if ( details.open ) {
					positionMenu( details );
					if ( ! resizeHandler ) {
						resizeHandler = function () {
							if ( details.open ) {
								positionMenu( details );
							} else {
								window.removeEventListener( 'resize', resizeHandler );
								window.removeEventListener( 'scroll', resizeHandler, true );
								resizeHandler = null;
							}
						};
						window.addEventListener( 'resize', resizeHandler );
						window.addEventListener( 'scroll', resizeHandler, true );
					}
					if ( ! outsideHandler ) {
						outsideHandler = function ( clickEvent ) {
							if ( ! details.contains( clickEvent.target ) ) details.open = false;
						};
						document.addEventListener( 'click', outsideHandler, true );
					}
				} else if ( resizeHandler ) {
					window.removeEventListener( 'resize', resizeHandler );
					window.removeEventListener( 'scroll', resizeHandler, true );
					resizeHandler = null;
				}
				if ( ! details.open && outsideHandler ) {
					document.removeEventListener( 'click', outsideHandler, true );
					outsideHandler = null;
				}
			},
		},
			el( 'summary', { className: 'wpek-breakpoint-picker__trigger', 'aria-label': __( 'Editing breakpoint', 'wpessential' ) + ': ' + ( BP_LABEL[ current.key ] || current.label || current.key ), title: BP_LABEL[ current.key ] || current.label || current.key },
				viewportIcon( current ),
				el( 'span', { className: 'wpek-breakpoint-picker__current' }, BP_LABEL[ current.key ] || current.label || current.key ),
				customizedCount ? el( 'span', { className: 'wpek-breakpoint-picker__total', 'aria-label': customizedCount + ' ' + __( 'customized sizes', 'wpessential' ) }, String( customizedCount ) ) : null,
				el( 'span', { className: 'wpek-breakpoint-picker__chevron', 'aria-hidden': 'true' }, '⌄' )
			),
			el( 'div', { className: 'wpek-breakpoint-picker__menu', role: 'group', 'aria-label': __( 'Screen sizes', 'wpessential' ) }, breakpoints.map( function ( item ) {
				var changed = isCustomized( item.key );
				return el( 'button', {
					type: 'button',
					key: item.key,
					className: 'wpek-breakpoint-picker__option' + ( item.key === selected ? ' is-active' : '' ),
					'aria-pressed': item.key === selected,
					'aria-label': ( BP_LABEL[ item.key ] || item.label || item.key ) + ( changed ? ', 1 ' + __( 'customized value', 'wpessential' ) : '' ),
					onClick: function ( event ) {
						onChange( item.key );
						var details = event.currentTarget.closest( 'details' );
						if ( details ) details.open = false;
					},
				}, viewportIcon( item ), el( 'span', null, BP_LABEL[ item.key ] || item.label || item.key ), changed ? el( 'span', { className: 'wpek-breakpoint-picker__count', 'aria-hidden': 'true' }, '1' ) : null );
			} ) )
		);
	}

	var LENGTH = kit.lengthUnits || [ 'px', 'em', 'rem', '%', 'vw', 'vh' ];

	function unitPicker( units, selected, onChange ) {
		if ( ! units.length || ( 1 === units.length && ! units[ 0 ] ) ) return null;
		if ( 1 === units.length ) return el( 'span', { className: 'wpek-unit-picker__fixed', title: __( 'Fixed unit', 'wpessential' ) }, selected || units[ 0 ] );
		return el( 'details', { className: 'wpek-unit-picker' },
			el( 'summary', { className: 'wpek-unit-picker__trigger', 'aria-label': __( 'Unit', 'wpessential' ) + ': ' + ( selected || __( 'None', 'wpessential' ) ), title: __( 'Choose unit', 'wpessential' ) }, selected || '–', '⌄' ),
			el( 'div', { className: 'wpek-unit-picker__menu', role: 'group', 'aria-label': __( 'Units', 'wpessential' ) }, units.map( function ( unit ) {
				return el( 'button', { key: unit, type: 'button', className: 'wpek-unit-picker__option' + ( unit === selected ? ' is-active' : '' ), 'aria-pressed': unit === selected, onClick: function ( event ) {
					onChange( unit );
					event.currentTarget.closest( 'details' ).open = false;
				} }, unit || '–' );
			} ) )
		);
	}

	// Units an option offers; mirrors Kit::units() in PHP.
	function unitsOf( opt ) {
		var u = undefined === opt.unit ? 'px' : opt.unit;
		if ( opt.units ) {
			return opt.units;
		}
		if ( opt.fluid || ( LENGTH.indexOf( u ) < 0 && 'ch' !== u ) ) {
			return [ u ];
		}
		return [ u ].concat( LENGTH.filter( function ( x ) {
			return x !== u;
		} ) );
	}

	// "24px" -> { n: 24, u: 'px' }; plain numbers use the option's own unit.
	function parseLen( value, own ) {
		if ( '' === value || undefined === value || null === value ) {
			return { n: undefined, u: own };
		}
		var m = String( value ).match( /^(-?[\d.]+)\s*([a-z%]*)$/i );
		return m ? { n: Number( m[ 1 ] ), u: m[ 2 ] || own } : { n: undefined, u: own };
	}

	function RangeField( p ) {
		var opt = p.opt;
		var own = undefined === opt.unit ? 'px' : opt.unit;
		var units = unitsOf( opt );
		var cur = parseLen( p.value, own );
		var unitState = useState( cur.u );
		var unit = units.indexOf( cur.u ) >= 0 && undefined !== cur.n ? cur.u : unitState[ 0 ];
		var max = opt.max;
		var step = opt.step || 1;
		var min = opt.min;
		if ( unit !== own ) {
			if ( 'em' === unit || 'rem' === unit ) {
				max = Math.max( 1, Math.round( ( opt.max || 200 ) / 1.6 ) / 10 );
				step = 0.1;
				min = 0;
			} else {
				max = 100;
				step = 1;
				min = 0;
			}
		}
		var emit = function ( n, u ) {
			if ( undefined === n || '' === n || null === n ) {
				p.onChange( '' );
				return;
			}
			p.onChange( u === own ? n : n + u );
		};
		return el( 'div', { className: 'wpek-range' },
			el( 'div', { className: 'wpek-range__head' },
				p.label ? el( 'span', { className: 'wpek-label' }, p.label ) : null,
				el( 'span', { className: 'wpek-range__actions' }, p.breakpointControl || null, unitPicker( units, unit, function ( nextUnit ) {
					unitState[ 1 ]( nextUnit );
					if ( undefined !== cur.n ) emit( cur.n, nextUnit );
				} ) )
			),
			el( c.RangeControl, { value: cur.n, min: min, max: max, step: step, allowReset: true, withInputField: true, onChange: function ( v ) {
				emit( v, unit );
			}, __nextHasNoMarginBottom: true } ),
			el( c.TextControl, { className: 'wpek-range__custom', value: undefined === cur.n && p.value ? String( p.value ) : '', placeholder: __( 'Or type any value: 2.5rem, clamp(…), calc(…)', 'wpessential' ), onChange: function ( v ) {
				p.onChange( v );
			}, __nextHasNoMarginBottom: true } )
		);
	}

	function svgIcon( name, size ) {
		var body = ( kit.icons || {} )[ name ];
		return body ? el( 'svg', { width: size || 20, height: size || 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: body } } ) : null;
	}

	function IconField( p ) {
		var open = useState( false );
		var q = useState( '' );
		var legacy = { arrow: 'arrow-up-right', right: 'arrow-right' };
		var v = p.value && 'object' === typeof p.value ? p.value : {};
		if ( 'string' === typeof p.value && p.value && 'none' !== p.value ) {
			v = { library: 'wpessential', value: legacy[ p.value ] || p.value };
		}
		var preview = null;
		if ( 'svg' === v.library && v.value && v.value.url ) {
			preview = el( 'img', { src: v.value.url, alt: '', width: 24, height: 24 } );
		} else if ( v.value && 'string' === typeof v.value ) {
			preview = svgIcon( v.value.replace( /^wpei\s+wpei-/, '' ), 24 ) || el( 'span', { className: 'wpek-icon-lib' }, v.value );
		}
		var names = Object.keys( kit.icons || {} ).filter( function ( n ) {
			return ! q[ 0 ] || n.indexOf( q[ 0 ].toLowerCase().trim() ) >= 0;
		} );
		return el( 'div', { className: 'wpek-icon-field' },
			el( 'span', { className: 'wpek-label' }, p.label ),
			el( 'div', { className: 'wpek-icon-field__row' },
				el( 'button', { type: 'button', className: 'wpek-icon-field__preview', onClick: function () {
					open[ 1 ]( true );
				}, 'aria-label': __( 'Choose icon', 'wpessential' ) }, preview || el( 'span', { className: 'wpek-muted' }, __( 'None', 'wpessential' ) ) ),
				el( 'div', { className: 'wpek-icon-field__actions' },
					el( c.Button, { variant: 'secondary', onClick: function () {
						open[ 1 ]( true );
					} }, __( 'Choose from library', 'wpessential' ) ),
					el( be.MediaUploadCheck, null, el( be.MediaUpload, {
						allowedTypes: [ 'image' ],
						onSelect: function ( m ) {
							p.onChange( { library: 'svg', value: { id: m.id, url: m.url } } );
						},
						render: function ( o ) {
							return el( c.Button, { variant: 'tertiary', onClick: o.open }, __( 'Upload SVG / image', 'wpessential' ) );
						},
					} ) ),
					v.value ? el( c.Button, { variant: 'link', isDestructive: true, onClick: function () {
						p.onChange( {} );
					} }, __( 'Remove icon', 'wpessential' ) ) : null
				)
			),
			open[ 0 ] ? el( c.Modal, { title: __( 'Choose an icon', 'wpessential' ), onRequestClose: function () {
				open[ 1 ]( false );
			}, className: 'wpek-icon-modal', size: 'medium' },
				el( c.SearchControl, { value: q[ 0 ], onChange: q[ 1 ], placeholder: __( 'Search icons…', 'wpessential' ), __nextHasNoMarginBottom: true } ),
				el( 'div', { className: 'wpek-icon-grid' }, names.map( function ( n ) {
					var on = v.library === 'wpessential' && v.value === n;
					return el( 'button', { key: n, type: 'button', className: 'wpek-icon-grid__item' + ( on ? ' is-active' : '' ), title: n, onClick: function () {
						p.onChange( { library: 'wpessential', value: n } );
						open[ 1 ]( false );
					} }, svgIcon( n, 22 ), el( 'span', null, n.replace( /-/g, ' ' ) ) );
				} ) ),
				names.length ? null : el( 'p', null, __( 'No icon found.', 'wpessential' ) )
			) : null
		);
	}

	function ImageField( p ) {
		var img = p.value && 'object' === typeof p.value ? p.value : {};
		// Saved with only an id (e.g. imported content): read the URL from the media library.
		var media = wp.data.useSelect( function ( select ) {
			return img.id && ! img.url ? select( 'core' ).getMedia( img.id ) : null;
		}, [ img.id, img.url ] );
		if ( media && media.source_url ) {
			img = { id: img.id, url: media.source_url };
		}
		return el( 'div', { className: 'wpek-image-field' },
			el( 'span', { className: 'wpek-label' }, p.label ),
			el( be.MediaUploadCheck, { fallback: el( 'p', null, __( 'You need permission to upload images.', 'wpessential' ) ) }, el( be.MediaUpload, {
				allowedTypes: [ 'image' ],
				value: img.id,
				onSelect: function ( m ) {
					p.onChange( { id: m.id, url: m.url } );
				},
				render: function ( o ) {
					return img.url ? el( 'div', { className: 'wpek-image-field__has' },
						el( 'button', { type: 'button', className: 'wpek-image-field__thumb', onClick: o.open, 'aria-label': __( 'Replace image', 'wpessential' ) }, el( 'img', { src: img.url, alt: '' } ) ),
						el( 'div', { className: 'wpek-image-field__actions' },
							el( c.Button, { variant: 'secondary', onClick: o.open }, __( 'Replace', 'wpessential' ) ),
							el( c.Button, { variant: 'link', isDestructive: true, onClick: function () {
								p.onChange( {} );
							} }, __( 'Remove', 'wpessential' ) )
						)
					) : el( 'button', { type: 'button', className: 'wpek-image-field__drop', onClick: o.open },
						svgIcon( 'upload', 26 ),
						el( 'strong', null, __( 'Upload or choose an image', 'wpessential' ) ),
						el( 'span', null, __( 'Opens the Media Library: drag a file in, or pick one you uploaded before.', 'wpessential' ) )
					);
				},
			} ) ),
			el( c.TextControl, { className: 'wpek-image-field__url', label: __( 'Or paste an image URL', 'wpessential' ), value: img.id ? '' : img.url || '', type: 'url', onChange: function ( u ) {
				p.onChange( u ? { id: 0, url: u } : {} );
			}, __nextHasNoMarginBottom: true } )
		);
	}

	function RepeaterField( p ) {
		var items = Array.isArray( p.value ) ? p.value : [];
		var openState = useState( -1 );
		var fields = p.opt.fields || {};
		var titleKey = p.opt.title_field || 'text';
		var update = function ( next ) {
			p.onChange( next );
		};
		var blank = function () {
			var item = {};
			Object.keys( fields ).forEach( function ( k ) {
				if ( undefined !== fields[ k ][ 'default' ] ) {
					item[ k ] = fields[ k ][ 'default' ];
				}
			} );
			return item;
		};
		var move = function ( i, d ) {
			var next = items.slice();
			var t = next[ i ];
			next[ i ] = next[ i + d ];
			next[ i + d ] = t;
			update( next );
			openState[ 1 ]( i + d );
		};
		return el( 'div', { className: 'wpek-repeater' },
			el( 'span', { className: 'wpek-label' }, p.label + ' (' + items.length + ')' ),
			items.map( function ( item, i ) {
				var open = openState[ 0 ] === i;
				var title = item[ titleKey ] ? String( item[ titleKey ] ).replace( /<[^>]+>/g, '' ) : __( 'Item', 'wpessential' ) + ' ' + ( i + 1 );
				return el( 'div', { key: i, className: 'wpek-repeater__item' + ( open ? ' is-open' : '' ) },
					el( 'div', { className: 'wpek-repeater__head' },
						el( 'button', { type: 'button', className: 'wpek-repeater__title', 'aria-expanded': open, onClick: function () {
							openState[ 1 ]( open ? -1 : i );
						} }, title ),
						el( c.Button, { icon: 'arrow-up-alt2', label: __( 'Move up', 'wpessential' ), size: 'small', disabled: 0 === i, onClick: function () {
							move( i, -1 );
						} } ),
						el( c.Button, { icon: 'arrow-down-alt2', label: __( 'Move down', 'wpessential' ), size: 'small', disabled: i === items.length - 1, onClick: function () {
							move( i, 1 );
						} } ),
						el( c.Button, { icon: 'admin-page', label: __( 'Duplicate', 'wpessential' ), size: 'small', onClick: function () {
							var next = items.slice();
							next.splice( i + 1, 0, Object.assign( {}, item ) );
							update( next );
						} } ),
						el( c.Button, { icon: 'trash', label: __( 'Remove', 'wpessential' ), size: 'small', isDestructive: true, onClick: function () {
							update( items.filter( function ( x, j ) {
								return j !== i;
							} ) );
						} } )
					),
					open ? el( 'div', { className: 'wpek-repeater__body' }, Object.keys( fields ).map( function ( k ) {
						return el( 'div', { key: k, style: { marginBottom: 12 } }, control( k, fields[ k ], item[ k ], function ( v ) {
							var next = items.slice();
							next[ i ] = Object.assign( {}, item );
							next[ i ][ k ] = v;
							update( next );
						} ) );
					} ) ) : null
				);
			} ),
			el( c.Button, { variant: 'secondary', icon: 'plus', className: 'wpek-repeater__add', onClick: function () {
				update( items.concat( [ blank() ] ) );
				openState[ 1 ]( items.length );
			} }, __( 'Add item', 'wpessential' ) )
		);
	}

	function control( key, opt, value, onChange, hideLabel ) {
		var label = hideLabel ? '' : ( opt.label || key );
		switch ( opt.type ) {
			case 'image':
				return el( ImageField, { label: label, value: value, onChange: onChange } );
			case 'icon':
				return el( IconField, { label: label, value: value, onChange: onChange } );
			case 'repeater':
				return el( RepeaterField, { label: label, opt: opt, value: value, onChange: onChange } );
			case 'html':
			case 'textarea':
				return el( c.TextareaControl, { label: label, value: value || '', onChange: onChange, rows: opt.code ? 6 : 3, className: opt.code ? 'wpek-code' : undefined, help: opt.code ? __( 'Example: selector { border-radius: 20px; } selector:hover { opacity: .8; }', 'wpessential' ) : undefined, __nextHasNoMarginBottom: true } );
			case 'select':
				return el( c.SelectControl, { label: label, value: value, options: options( opt.options ), onChange: onChange, __nextHasNoMarginBottom: true } );
			case 'color':
				return el( c.SelectControl, { label: label, value: value || '', options: [ { value: '', label: __( 'Default', 'wpessential' ) } ].concat( options( kit.palette ) ), onChange: onChange, __nextHasNoMarginBottom: true } );
			case 'toggle':
				return el( c.ToggleControl, { label: label, checked: !! value, onChange: onChange, __nextHasNoMarginBottom: true } );
			case 'range':
				return el( RangeField, { label: label, opt: opt, value: value, onChange: onChange } );
			default:
				return el( c.TextControl, { label: label, value: value || '', type: 'url' === opt.type ? 'url' : 'text', onChange: onChange, __nextHasNoMarginBottom: true } );
		}
	}

	function InspectorTabs( p ) {
		return el( c.TabPanel, { className: 'wpek-inspector-tabs', activeClass: 'is-active', tabs: p.tabs }, function ( tab ) {
			return el( Fragment, null, p.sections[ tab.name ], p.sections[ tab.name ].length ? null : el( 'p', { className: 'wpek-inspector-tabs__empty' }, __( 'No settings in this tab.', 'wpessential' ) ) );
		} );
	}

	function advancedCategory( key ) {
		if ( 'customCss' === key ) return 'Custom CSS';
		if ( 'anchor' === key || 'cssClass' === key || 'attributes' === key ) return 'Attributes';
		if ( /^rootAria|^rootRole|^focusRing/.test( key ) ) return 'Accessibility';
		if ( /^condition|^hide|^containerQuery/.test( key ) ) return 'Responsive & visibility';
		if ( 'advBackground' === key ) return 'Background';
		if ( 'advBorder' === key || 'advShadow' === key ) return 'Border & shadow';
		if ( /^animation|^anim|^stagger|^hover|^transition|^parallax|^effect|^glass|^grain|^elevation|^rotate|^scale|^move|^opacity/i.test( key ) ) return 'Motion & effects';
		return 'Layout & positioning';
	}

	Object.keys( kit.elements ).forEach( function ( name ) {
		var def = kit.elements[ name ];
		var panels = def.panels || { content: __( 'Content', 'wpessential' ) };
		var isContainer = 'container' === name;
		var hasInner = isContainer || !! def.innerBlocks;
		var blockSettings = {
			apiVersion: 3,
			supports: { anchor: false, customClassName: false, html: false },
			title: def.title,
			icon: def.icon || 'star-filled',
			category: 'wpessential',
			edit: function ( props ) {
				var bp = useState( 'base' );
				var device = bp[ 0 ];
				var setDevice = bp[ 1 ];
				var fieldBpsState = useState( {} );
				var fieldBps = fieldBpsState[ 0 ];
				var setFieldBps = fieldBpsState[ 1 ];
				var a = props.attributes;
				var blockProps = be.useBlockProps( isContainer ? {
					className: 'wpe-container is-' + ( a.layout === 'grid' ? 'grid' : 'flex' ) + ( a.equalChildren ? ' is-equal' : '' ) + ( a.contentWidth === 'full' ? ' is-content-full' : '' )
				} : {} );
				var set = function ( key, v ) {
					var change = {};
					change[ key ] = v;
					props.setAttributes( change );
				};
				// One field (plain or responsive) read from / written to `obj[ field ]`.
				var field = function ( key, opt, value, onChange ) {
					if ( 'breakpoints' === opt.type ) {
						var cur = value || {};
						return el( 'fieldset', { key: key, style: { marginBottom: 16 } },
							el( 'legend', { style: { fontWeight: 600, marginBottom: 8 } }, opt.label || key ),
							kit.breakpoints.map( function ( item ) {
								var b = 'object' === typeof item ? item.key : item;
								return el( c.CheckboxControl, { key: b, label: BP_LABEL[ b ] || b, checked: !! cur[ b ], onChange: function ( on ) {
									var next = Object.assign( {}, cur );
									next[ b ] = on;
									onChange( next );
								}, __nextHasNoMarginBottom: true } );
							} )
						);
					}
					if ( opt.responsive ) {
						var fieldDevice = Object.prototype.hasOwnProperty.call( fieldBps, key ) ? fieldBps[ key ] : 'base';
						var obj = value && 'object' === typeof value ? value : {};
						// Older Elementor and imported block values may still use `desktop`;
						// the shared picker calls that same base viewport `base`.
						var fieldValue = Object.prototype.hasOwnProperty.call( obj, fieldDevice ) ? obj[ fieldDevice ] : ( 'base' === fieldDevice ? obj.desktop : undefined );
						var chooseBreakpoint = function ( nextDevice ) {
							var nextBps = Object.assign( {}, fieldBps );
							nextBps[ key ] = nextDevice;
							setFieldBps( nextBps );
							setDevice( nextDevice );
						};
						var updateField = function ( v ) {
							var next = Object.assign( {}, obj );
							next[ fieldDevice ] = v;
							onChange( next );
						};
						var picker = breakpointPicker( fieldDevice, chooseBreakpoint, obj, def.defaults && def.defaults[ key ], true );
						if ( 'range' === opt.type ) {
							return el( 'div', { key: key, className: 'wpek-responsive-field', role: 'group', 'aria-label': opt.label || key },
								el( RangeField, { label: opt.label || key, opt: opt, value: fieldValue, onChange: updateField, breakpointControl: picker } )
							);
						}
						return el( 'div', { key: key, className: 'wpek-responsive-field', role: 'group', 'aria-label': opt.label || key },
							el( 'div', { className: 'wpek-responsive-field__head' },
								el( 'span', { className: 'wpek-label' }, opt.label || key ),
								picker
							),
							control( key, opt, fieldValue, updateField, true )
						);
					}
					return el( 'div', { key: key, style: { marginBottom: 16 } }, control( key, opt, value, onChange ) );
				};
				var spacingBox = function ( key, group, values ) {
					var BoxControl = c.BoxControl || c.__experimentalBoxControl;
					if ( ! BoxControl ) return null;
					var sides = [ 'top', 'right', 'bottom', 'left' ];
					var selected = Object.prototype.hasOwnProperty.call( fieldBps, key ) ? fieldBps[ key ] : 'base';
					var current = {};
					var perDevice = {};
					sides.forEach( function ( side ) {
						var saved = values[ side ];
						var responsive = saved && 'object' === typeof saved ? saved : { base: saved };
						Object.keys( responsive ).forEach( function ( breakpoint ) {
							if ( ! perDevice[ breakpoint ] ) perDevice[ breakpoint ] = {};
							perDevice[ breakpoint ][ side ] = responsive[ breakpoint ];
						} );
						var raw = Object.prototype.hasOwnProperty.call( responsive, selected ) ? responsive[ selected ] : ( 'base' === selected ? responsive.desktop : undefined );
						current[ side ] = '' === raw || undefined === raw ? undefined : ( 'number' === typeof raw || /^-?[\d.]+$/.test( String( raw ) ) ? raw + 'px' : String( raw ) );
					} );
					var units = ( kit.lengthUnits || [ 'px' ] ).map( function ( unit ) { return { value: unit, label: unit }; } );
					return el( 'div', { className: 'wpek-responsive-field wpek-spacing-box', role: 'group', 'aria-label': group.label || key },
						el( 'div', { className: 'wpek-responsive-field__head' },
							el( 'span', { className: 'wpek-label' }, group.label || key ),
							breakpointPicker( selected, function ( nextDevice ) {
								var nextBps = Object.assign( {}, fieldBps );
								nextBps[ key ] = nextDevice;
								setFieldBps( nextBps );
								setDevice( nextDevice );
							}, perDevice, {}, true )
						),
						el( BoxControl, { label: '', values: current, units: units, inputProps: { min: -200 }, allowReset: true, onChange: function ( nextValues ) {
							var next = Object.assign( {}, values );
							nextValues = nextValues || {};
							sides.forEach( function ( side ) {
								var saved = next[ side ];
								var responsive = saved && 'object' === typeof saved ? Object.assign( {}, saved ) : { base: saved };
								var value = nextValues[ side ];
								if ( undefined === value || null === value || '' === value ) delete responsive[ selected ];
								else responsive[ selected ] = value;
								next[ side ] = responsive;
							} );
							set( key, next );
						} } )
					);
				};
				var sections = { content: [], style: [], advanced: [] };
				var advancedRows = {};
				var addAdvanced = function ( key, row ) {
					var category = advancedCategory( key );
					if ( ! advancedRows[ category ] ) advancedRows[ category ] = [];
					advancedRows[ category ].push( row );
				};
				Object.keys( panels ).forEach( function ( panel ) {
					var tab = 'content' === panel ? 'content' : ( 'advanced' === panel ? 'advanced' : 'style' );
					var rows = [];
					Object.keys( def.attributes ).forEach( function ( key ) {
						var opt = def.attributes[ key ];
						if ( ( opt.panel || 'content' ) !== panel || ( isContainer && 'content' === key ) ) {
							return;
						}
						var row = field( key, opt, a[ key ], function ( v ) {
							set( key, v );
						} );
						if ( 'advanced' === tab ) addAdvanced( key, row );
						else rows.push( row );
					} );
					if ( rows.length ) {
						sections[ tab ].push( el( c.PanelBody, { key: panel, title: panels[ panel ], initialOpen: 0 === sections[ tab ].length }, rows ) );
					}
					// Each group of this panel gets its own collapsible panel.
					Object.keys( def.groups || {} ).forEach( function ( gkey ) {
						var g = def.groups[ gkey ];
						if ( ( g.panel || 'style' ) !== panel ) {
							return;
						}
						var fields = kit.groupFields[ g.type ] || {};
						var val = a[ gkey ] && 'object' === typeof a[ gkey ] && ! Array.isArray( a[ gkey ] ) ? a[ gkey ] : {};
						var groupPanel = el( c.PanelBody, { key: gkey, title: g.label || gkey, initialOpen: false },
							'spacing' === g.type && ( c.BoxControl || c.__experimentalBoxControl ) ? spacingBox( gkey, g, val ) : Object.keys( fields ).map( function ( f ) {
								return field( gkey + '.' + f, fields[ f ], val[ f ], function ( v ) {
									var next = Object.assign( {}, val );
									next[ f ] = v;
									set( gkey, next );
								} );
							} )
						);
						if ( 'advanced' === tab ) addAdvanced( gkey, groupPanel );
						else sections[ tab ].push( groupPanel );
					} );
				} );
				[ 'Layout & positioning', 'Motion & effects', 'Background', 'Border & shadow', 'Responsive & visibility', 'Accessibility', 'Attributes', 'Custom CSS' ].forEach( function ( category ) {
					if ( advancedRows[ category ] && advancedRows[ category ].length ) {
						sections.advanced.push( el( c.PanelBody, { key: 'advanced-' + category, title: __( category, 'wpessential' ), initialOpen: 'Layout & positioning' === category }, advancedRows[ category ] ) );
					}
				} );
				var getLayoutValue = function ( key, fallback ) {
					var value = a[ key ];
					if ( value && 'object' === typeof value && ! Array.isArray( value ) ) {
						return value[ device ] || value.base || fallback;
					}
					return value || fallback;
				};
				var containerPreview = {
					'--wpek-direction': getLayoutValue( 'direction', 'row' ),
					'--wpek-wrap': getLayoutValue( 'wrap', 'wrap' ),
					'--wpek-cols': getLayoutValue( 'columns', 3 ),
					'--wpek-gap': getLayoutValue( 'gap', 24 ) + ( 'number' === typeof getLayoutValue( 'gap', 24 ) ? 'px' : '' ),
					'--wpek-row-gap': getLayoutValue( 'rowGap', 24 ) + ( 'number' === typeof getLayoutValue( 'rowGap', 24 ) ? 'px' : '' )
				};
				var inspectorTabs = [
					{ name: 'content', title: __( 'Content', 'wpessential' ) },
					{ name: 'style', title: __( 'Style', 'wpessential' ) },
					{ name: 'advanced', title: __( 'Advanced', 'wpessential' ) },
				];
				return el( Fragment, null,
					el( be.BlockControls, null,
						el( c.ToolbarGroup, null,
							el( c.ToolbarButton, {
								icon: 'image-rotate',
								label: __( 'Reset to default', 'wpessential' ),
								showTooltip: true,
								onClick: function () {
									props.setAttributes( def.defaults || {} );
								},
							} )
						)
					),
					el( be.InspectorControls, null,
						el( InspectorTabs, { tabs: inspectorTabs, sections: sections } )
					),
					isContainer ?
						el( 'div', blockProps,
							el( 'div', { className: 'wpe-container__inner', style: containerPreview },
								el( be.InnerBlocks, { renderAppender: be.InnerBlocks.ButtonBlockAppender } )
							)
						) :
						def.innerBlocks ?
						el( 'div', blockProps, el( 'p', { className: 'wpe-inner-label' }, def.title ), el( be.InnerBlocks, { renderAppender: be.InnerBlocks.ButtonBlockAppender } ) ) :
						el( 'div', blockProps, el( ServerSideRender, { block: 'wpessential/' + name, attributes: a, skipBlockSupportAttributes: true } ) )
				);
			},
			save: function () {
				return hasInner ? el( be.InnerBlocks.Content ) : null;
			},
		};
		if ( def.example ) {
			blockSettings.example = def.example;
		}
		wp.blocks.registerBlockType( 'wpessential/' + name, blockSettings );
	} );
}( window.wp ) );
