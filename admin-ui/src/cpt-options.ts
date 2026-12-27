import type { Dependency } from './core/dependencies';

// Advanced Custom Post Type options (CustomPostTypeDefinitionProjector keys beyond the basics).
// Each control declares its payload key and shape; "Default" leaves the key out of the payload
// so the projector's WordPress default applies.
type Payload = Record< string, unknown >;

/** Payload keys owned by this module: they are rebuilt from the form on every save. */
export const ADVANCED_KEYS = [
	'show_ui',
	'show_in_menu',
	'menu_icon',
	'show_in_nav_menus',
	'show_in_admin_bar',
	'exclude_from_search',
	'publicly_queryable',
	'rewrite',
	'permalink',
	'query_var',
	'can_export',
	'rest_base',
	'rest_namespace',
	'rest_controller',
	'rest_route_callback',
	'rest_autosave_controller',
	'rest_revisions_controller',
	'late_route_registration',
	'meta_box_provider',
	'capability_type',
	'support_arguments',
	'custom_supports',
	'custom_support_descriptions',
	'capabilities',
	'capability_assignments',
	'map_meta_cap',
	'delete_with_user',
	'template',
	'template_lock',
	'taxonomies',
	'automatic_labels',
	'labels',
] as const;

function all< T extends Element >( selector: string ): T[] {
	return Array.from( document.querySelectorAll< T >( selector ) );
}

function field< T extends HTMLInputElement | HTMLSelectElement >(
	selector: string
): T | null {
	return document.querySelector< T >( selector );
}

function triValue( value: string ): boolean | undefined {
	return value === 'true' ? true : value === 'false' ? false : undefined;
}

function triString( value: unknown ): string {
	return value === true ? 'true' : value === false ? 'false' : '';
}

function customInput( key: string ): HTMLInputElement | null {
	return field< HTMLInputElement >(
		`[data-wpessential-cpt-opt-custom="${ key }"]`
	);
}

function rewriteValue(): unknown {
	const mode = field( '[data-wpessential-cpt-opt="rewrite"]' )?.value ?? '';
	if ( mode === 'false' ) {
		return false;
	}
	if ( mode !== 'custom' ) {
		return undefined;
	}
	const map: Payload = {};
	const slug =
		field( '[data-wpessential-cpt-rewrite="slug"]' )?.value.trim() ?? '';
	if ( slug !== '' ) {
		map.slug = slug;
	}
	for ( const key of [ 'with_front', 'feeds', 'pages' ] ) {
		const value = triValue(
			field( `[data-wpessential-cpt-rewrite="${ key }"]` )?.value ?? ''
		);
		if ( value !== undefined ) {
			map[ key ] = value;
		}
	}
	return Object.keys( map ).length ? map : true;
}

/** Reads every advanced control into payload keys (absent = default). */
export function collectAdvanced(): Payload {
	const out: Payload = {};
	for ( const el of all< HTMLInputElement | HTMLSelectElement >(
		'[data-wpessential-cpt-opt]'
	) ) {
		const key = el.dataset.wpessentialCptOpt ?? '';
		const value = el.value.trim();
		let result: unknown;
		switch ( el.dataset.kind ) {
			case 'tri':
				result = triValue( value );
				break;
			case 'int':
				result = value === '' ? undefined : Number.parseInt( value, 10 );
				break;
			case 'rest-provider': {
				const symbol = customInput( key )?.value.trim() ?? '';
				result = value === '_custom' ? ( symbol ? `php:${ symbol }` : undefined ) : value || undefined;
				break;
			}
			case 'text':
				result = value === '' ? undefined : value;
				break;
			case 'menu-parent':
				result = value === '' ? undefined : value === 'false' ? false : value;
				break;
			case 'capability-type': {
				const custom = field<HTMLInputElement>( '#wpessential-cpt-capability-custom' )?.value.trim() ?? '';
				const plural = field<HTMLInputElement>( '#wpessential-cpt-capability-plural' )?.value.trim() ?? '';
				result = value === '' ? undefined : value === 'custom' ? ( custom ? ( plural ? [custom, plural] : custom ) : undefined ) : value;
				break;
			}
			case 'list': {
				const items = value
					.split( ',' )
					.map( ( item ) => item.trim() )
					.filter( ( item ) => item !== '' );
				result = items.length ? items : undefined;
				break;
			}
			case 'bool-text':
				result =
					value === 'custom'
						? customInput( key )?.value.trim() || undefined
						: triValue( value );
				break;
			case 'pair': {
				const plural =
					field< HTMLInputElement >(
						'#wpessential-cpt-capability-plural'
					)?.value.trim() ?? '';
				result =
					value === ''
						? undefined
						: plural === ''
						? value
						: [ value, plural ];
				break;
			}
			case 'rewrite':
				result = rewriteValue();
				break;
			case 'permalink':
				// URL format: default is left out; a custom pattern travels with its mode.
				result =
					value === 'hide_base'
						? { mode: 'hide_base' }
						: value === 'custom'
						? {
								mode: 'custom',
								pattern: field< HTMLInputElement >( '#wpessential-cpt-permalink-pattern' )?.value.trim() ?? '',
						  }
						: undefined;
				break;
		}
		if ( key !== '' && result !== undefined ) {
			out[ key ] = result;
		}
	}
	const iconMedia = field<HTMLInputElement>( '[data-wpessential-menu-icon-media]' );
	const iconSource = field<HTMLInputElement>( '[name="wpessential-cpt-menu-icon-source"]:checked' );
	const icon = field<HTMLInputElement>( '[data-wpessential-cpt-opt="menu_icon"]' );
	if ( iconSource?.value === 'media' && iconMedia?.value.trim() ) out.menu_icon = iconMedia.value.trim();
	else if ( iconSource?.value === 'media' ) { /* No selected media means WordPress default. */ }
	else if ( icon?.value === 'none' ) out.menu_icon = 'none';
	else if ( icon?.value.trim() ) out.menu_icon = icon.value.trim();

	const caps: Record< string, string > = {};
	for ( const el of all< HTMLInputElement >( '[data-wpessential-cpt-cap]' ) ) {
		if ( ! el.disabled && el.value.trim() !== '' ) {
			caps[ el.dataset.wpessentialCptCap ?? '' ] = el.value.trim();
		}
	}
	if ( Object.keys( caps ).length ) {
		out.capabilities = caps;
	}
	const assignments: Record<string, { roles: string[]; users: number[] }> = {};
	for ( const row of all<HTMLElement>( '[data-wpe-cpt-assignment-list] > div' ) ) {
		const principal = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-subject]' )?.value;
		const capabilities = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-capabilities]' );
		if ( ! principal || ! capabilities ) continue;
		for ( const option of capabilities.selectedOptions ) {
			const mapped = assignments[ option.value ] ?? { roles: [], users: [] };
			assignments[ option.value ] = mapped;
			if ( row.closest( '[data-wpe-cpt-assignments="roles"]' ) ) mapped.roles.push( principal );
			else mapped.users.push( Number( principal ) );
		}
	}
	if ( Object.keys( assignments ).length ) out.capability_assignments = assignments;

	const labels: Record< string, string > = {};
	for ( const el of all< HTMLInputElement >(
		'[data-wpessential-cpt-label]'
	) ) {
		// Generated labels are not overrides: the canonical server policy compiles them.
		if ( el.value.trim() !== '' && el.dataset.wpeAuto !== '1' ) {
			labels[ el.dataset.wpessentialCptLabel ?? '' ] = el.value.trim();
		}
	}
	if ( Object.keys( labels ).length ) {
		out.labels = labels;
	}
	return out;
}

/** Taxonomies: checked boxes plus stored keys that have no box on this site. */
export function collectTaxonomies( existing: unknown ): string[] | undefined {
	const boxes = all< HTMLInputElement >( '[data-wpessential-cpt-taxonomy]' );
	const shown = boxes.map( ( b ) => b.dataset.wpessentialCptTaxonomy ?? '' );
	const kept = Array.isArray( existing )
		? existing.filter(
				( t ): t is string =>
					typeof t === 'string' && ! shown.includes( t )
		  )
		: [];
	const picked = boxes
		.filter( ( b ) => b.checked )
		.map( ( b ) => b.dataset.wpessentialCptTaxonomy ?? '' );
	const list = [ ...kept, ...picked ];
	return list.length ? list : undefined;
}

function setSelect( el: HTMLSelectElement, value: string ): void {
	if ( value !== '' && ! Array.from( el.options ).some( ( o ) => o.value === value ) ) {
		el.add( new Option( value, value ) ); // Keep stored values the list does not offer.
	}
	el.value = value;
}

function setValue( el: HTMLInputElement | HTMLSelectElement, value: string ): void {
	if ( el instanceof HTMLSelectElement ) {
		setSelect( el, value );
	} else {
		el.value = value;
	}
}

/** Fills every advanced control from a stored payload (missing keys = Default). */
export function fillAdvanced( payload: Payload ): void {
	for ( const el of all< HTMLInputElement | HTMLSelectElement >(
		'[data-wpessential-cpt-opt]'
	) ) {
		const key = el.dataset.wpessentialCptOpt ?? '';
		const value = payload[ key ];
		switch ( el.dataset.kind ) {
			case 'tri':
				setValue( el, triString( value ) );
				break;
			case 'list':
				setValue(
					el,
					Array.isArray( value )
						? value
								.map( ( item ) =>
									Array.isArray( item ) ? item[ 0 ] : item
								)
								.filter( ( item ) => typeof item === 'string' )
								.join( ', ' )
						: ''
				);
				break;
			case 'rest-provider': {
				const stored = typeof value === 'string' ? value : '';
				const bySymbol = stored.startsWith( 'php:' );
				const custom = customInput( key );
				setValue( el, bySymbol ? '_custom' : stored );
				if ( custom ) custom.value = bySymbol ? stored.slice( 4 ) : '';
				break;
			}
			case 'int':
			case 'text':
				setValue(
					el,
					typeof value === 'number' || typeof value === 'string'
						? String( value )
						: ''
				);
				break;
			case 'bool-text': {
				const custom = customInput( key );
				if ( typeof value === 'string' ) {
					setValue( el, 'custom' );
					if ( custom ) {
						custom.value = value;
					}
				} else {
					setValue( el, triString( value ) );
					if ( custom ) {
						custom.value = '';
					}
				}
				break;
			}
			case 'menu-parent':
				setValue( el, typeof value === 'string' ? value : value === false ? 'false' : '' );
				break;
			case 'capability-type': {
				const pair = Array.isArray( value ) ? value : [ value ];
				const base = typeof pair[0] === 'string' ? pair[0] : '';
				setValue( el, ['post','page','attachment'].includes(base) ? base : base ? 'custom' : 'post' );
				const custom = field<HTMLInputElement>( '#wpessential-cpt-capability-custom' );
				if ( custom ) custom.value = base && !['post','page','attachment'].includes(base) ? base : '';
				const plural = field<HTMLInputElement>( '#wpessential-cpt-capability-plural' );
				if ( plural ) plural.value = typeof pair[1] === 'string' ? pair[1] : '';
				break;
			}
			case 'pair': {
				const plural = field< HTMLInputElement >(
					'#wpessential-cpt-capability-plural'
				);
				const pair = Array.isArray( value ) ? value : [ value ];
				setValue( el, typeof pair[ 0 ] === 'string' ? pair[ 0 ] : '' );
				if ( plural ) {
					plural.value = typeof pair[ 1 ] === 'string' ? pair[ 1 ] : '';
				}
				break;
			}
			case 'permalink': {
				const map = value && typeof value === 'object' ? ( value as Payload ) : {};
				setValue( el, typeof map.mode === 'string' && map.mode !== 'default' ? map.mode : '' );
				const pattern = field< HTMLInputElement >( '#wpessential-cpt-permalink-pattern' );
				if ( pattern ) {
					pattern.value = typeof map.pattern === 'string' ? map.pattern : '';
				}
				break;
			}
			case 'rewrite': {
				const map =
					value && typeof value === 'object' ? ( value as Payload ) : {};
				setValue(
					el,
					value === false ? 'false' : value && typeof value === 'object' ? 'custom' : ''
				);
				const slug = field< HTMLInputElement >(
					'[data-wpessential-cpt-rewrite="slug"]'
				);
				if ( slug ) {
					slug.value = typeof map.slug === 'string' ? map.slug : '';
				}
				for ( const part of [ 'with_front', 'feeds', 'pages' ] ) {
					const sel = field< HTMLSelectElement >(
						`[data-wpessential-cpt-rewrite="${ part }"]`
					);
					if ( sel ) {
						sel.value = triString( map[ part ] );
					}
				}
				break;
			}
		}
	}
	const iconMedia = field<HTMLInputElement>( '[data-wpessential-menu-icon-media]' );
	const iconValue = payload.menu_icon;
	if ( iconMedia ) iconMedia.value = typeof iconValue === 'string' && !iconValue.startsWith( 'dashicons-' ) && iconValue !== 'none' ? iconValue : '';
	const icon = field<HTMLInputElement>( '[data-wpessential-cpt-opt="menu_icon"]' );
	if ( icon ) setValue( icon, typeof iconValue === 'string' && ( iconValue.startsWith( 'dashicons-' ) || iconValue === 'none' ) ? iconValue : '' );
	const mediaSource = field<HTMLInputElement>( '[name="wpessential-cpt-menu-icon-source"][value="media"]' );
	if ( mediaSource ) mediaSource.checked = typeof iconValue === 'string' && iconValue !== '' && !iconValue.startsWith( 'dashicons-' ) && iconValue !== 'none';
	const dashiconSource = field<HTMLInputElement>( '[name="wpessential-cpt-menu-icon-source"][value="dashicon"]' );
	if ( dashiconSource ) dashiconSource.checked = !mediaSource?.checked;
	for ( const button of all<HTMLButtonElement>( '[data-wpessential-dashicon]' ) ) button.setAttribute( 'aria-pressed', String( button.dataset.wpessentialDashicon === ( icon?.value ?? '' ) ) );
	const caps =
		payload.capabilities && typeof payload.capabilities === 'object'
			? ( payload.capabilities as Payload )
			: {};
	for ( const el of all< HTMLInputElement >( '[data-wpessential-cpt-cap]' ) ) {
		const cap = caps[ el.dataset.wpessentialCptCap ?? '' ];
		el.value = typeof cap === 'string' ? cap : '';
	}
	fillCapabilityAssignments( payload.capability_assignments );

	const labels =
		payload.labels && typeof payload.labels === 'object'
			? ( payload.labels as Payload )
			: {};
	for ( const el of all< HTMLInputElement >(
		'[data-wpessential-cpt-label]'
	) ) {
		const label = labels[ el.dataset.wpessentialCptLabel ?? '' ];
		el.value = typeof label === 'string' ? label : '';
	}
	const taxonomies = Array.isArray( payload.taxonomies )
		? payload.taxonomies
		: [];
	for ( const el of all< HTMLInputElement >(
		'[data-wpessential-cpt-taxonomy]'
	) ) {
		el.checked = taxonomies.includes( el.dataset.wpessentialCptTaxonomy );
	}
	const archive = field< HTMLInputElement >( '#wpessential-cpt-archive-slug' );
	if ( archive ) {
		archive.value =
			typeof payload.has_archive === 'string' ? payload.has_archive : '';
	}
}

const isOn = ( el: HTMLInputElement | HTMLSelectElement ): boolean =>
	el instanceof HTMLInputElement && el.checked;
const is =
	( value: string ) =>
	( el: HTMLInputElement | HTMLSelectElement ): boolean =>
		el.value === value;
const isNot =
	( value: string ) =>
	( el: HTMLInputElement | HTMLSelectElement ): boolean =>
		el.value !== value;
const filled = ( el: HTMLInputElement | HTMLSelectElement ): boolean =>
	el.value.trim() !== '';

/** Which CPT setting needs which other setting (see core/dependencies.ts). */
export const CPT_DEPENDENCIES: Dependency[] = [
	{ field: 'wpessential-cpt-archive-slug', on: 'wpessential-cpt-archive', when: isOn, need: 'is on' },
	{ field: 'wpessential-cpt-rewrite-slug', on: 'wpessential-cpt-opt-rewrite', when: is( 'custom' ), need: 'is set to Custom' },
	{ field: 'wpessential-cpt-rewrite-with_front', on: 'wpessential-cpt-opt-rewrite', when: is( 'custom' ), need: 'is set to Custom' },
	{ field: 'wpessential-cpt-rewrite-feeds', on: 'wpessential-cpt-opt-rewrite', when: is( 'custom' ), need: 'is set to Custom' },
	{ field: 'wpessential-cpt-rewrite-pages', on: 'wpessential-cpt-opt-rewrite', when: is( 'custom' ), need: 'is set to Custom' },
	{ field: 'wpessential-cpt-permalink-pattern', on: 'wpessential-cpt-opt-permalink', when: is( 'custom' ), need: 'is set to “Custom pattern”' },
	{ field: 'wpessential-cpt-opt-permalink', on: 'wpessential-cpt-opt-rewrite', when: isNot( 'false' ), need: 'is not Off' },
	{ field: 'wpessential-cpt-opt-query_var-custom', on: 'wpessential-cpt-opt-query_var', when: is( 'custom' ), need: 'is set to “Custom query variable”' },
	{ field: 'wpessential-cpt-opt-menu_icon', on: 'wpessential-cpt-opt-show_in_menu', when: isNot( 'false' ), need: 'is not No' },
	{ field: 'wpessential-cpt-opt-show_in_menu', on: 'wpessential-cpt-opt-show_ui', when: isNot( 'false' ), need: 'is not No' },
	{ field: 'wpessential-cpt-opt-rest_base', on: 'wpessential-cpt-rest', when: isOn, need: 'is on' },
	{ field: 'wpessential-cpt-opt-rest_namespace', on: 'wpessential-cpt-rest', when: isOn, need: 'is on' },
	{ field: 'wpessential-cpt-opt-rest_route_callback', on: 'wpessential-cpt-rest', when: isOn, need: 'is on', soft: true },
	{ field: 'wpessential-cpt-opt-rest_controller', on: 'wpessential-cpt-rest', when: isOn, need: 'is on', soft: true },
	{ field: 'wpessential-cpt-opt-rest_autosave_controller', on: 'wpessential-cpt-rest', when: isOn, need: 'is on', soft: true },
	{ field: 'wpessential-cpt-opt-rest_revisions_controller', on: 'wpessential-cpt-rest', when: isOn, need: 'is on', soft: true },
	{ field: 'wpessential-cpt-opt-late_route_registration', on: 'wpessential-cpt-rest', when: isOn, need: 'is on', soft: true },
	{ field: 'wpessential-cpt-capability-plural', on: 'wpessential-cpt-opt-capability_type', when: filled, need: 'is filled in' },
];

function appendAssignment( group: HTMLElement, principal = '', selected: string[] = [], focus = false ): void {
	const template = group.querySelector<HTMLTemplateElement>( 'template' );
	const list = group.querySelector( '[data-wpe-cpt-assignment-list]' );
	const source = template?.content.firstElementChild;
	if ( ! source || ! list ) return;
	const row = source.cloneNode( true ) as HTMLElement;
	const subject = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-subject]' );
	const capabilities = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-capabilities]' );
	if ( ! subject || ! capabilities ) return;
	setSelect( subject, principal );
	for ( const option of capabilities.options ) option.selected = selected.includes( option.value );
	const sync = (): void => {
		const started = subject.value !== '' || capabilities.selectedOptions.length > 0;
		subject.required = started;
		capabilities.required = started;
	};
	row.addEventListener( 'change', sync );
	sync();
	row.querySelector( '[data-wpe-cpt-assignment-remove]' )?.addEventListener( 'click', () => {
		row.remove();
		group.querySelector<HTMLButtonElement>( '[data-wpe-cpt-assignment-add]' )?.focus();
	} );
	list.append( row );
	if ( focus ) subject.focus();
}

function fillCapabilityAssignments( stored: unknown ): void {
	const assignments = stored && typeof stored === 'object' ? stored as Record<string, { roles?: string[]; users?: number[] }> : {};
	for ( const group of all<HTMLElement>( '[data-wpe-cpt-assignments]' ) ) {
		group.querySelector( '[data-wpe-cpt-assignment-list]' )?.replaceChildren();
		const bySubject = new Map<string, string[]>();
		for ( const [ capability, rule ] of Object.entries( assignments ) ) {
			for ( const subject of ( group.dataset.wpeCptAssignments === 'roles' ? rule.roles : rule.users ) ?? [] ) {
				const principal = String( subject );
				const capabilities = bySubject.get( principal ) ?? [];
				capabilities.push( capability );
				bySubject.set( principal, capabilities );
			}
		}
		for ( const [ principal, capabilities ] of bySubject ) appendAssignment( group, principal, capabilities );
		if ( bySubject.size === 0 ) appendAssignment( group );
	}
}

export function bindCptCapabilityFields( form: HTMLFormElement ): void {
	const defaults = (): void => {
		const type = form.querySelector<HTMLSelectElement>( '[data-wpessential-cpt-opt="capability_type"]' )?.value || 'post';
		const singular = type === 'custom' ? form.querySelector<HTMLInputElement>( '#wpessential-cpt-capability-custom' )?.value.trim() || 'post' : type;
		const plural = type === 'custom' ? form.querySelector<HTMLInputElement>( '#wpessential-cpt-capability-plural' )?.value.trim() || singular + 's' : singular + 's';
		const map = form.querySelector<HTMLSelectElement>( '[data-wpessential-cpt-opt="map_meta_cap"]' )?.value ?? '';
		const hasOverrides = Array.from( form.querySelectorAll<HTMLInputElement>( '[data-wpessential-cpt-cap]' ) ).some( ( input ) => input.value.trim() !== '' );
		const mapping = map === 'true' || ( map === '' && ! hasOverrides && ( type === 'post' || type === 'page' ) );
		const additional = new Set( [ 'read', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts', 'edit_private_posts', 'edit_published_posts' ] );
		for ( const input of form.querySelectorAll<HTMLInputElement>( '[data-wpessential-cpt-cap]' ) ) {
			const key = input.dataset.wpessentialCptCap ?? '';
			const base = key === 'read' ? 'read' : key === 'create_posts'
				? form.querySelector<HTMLInputElement>( '[data-wpessential-cpt-cap="edit_posts"]' )?.value.trim() || 'edit_' + plural
				: key.endsWith( '_posts' ) ? key.slice( 0, -5 ) + plural : key.endsWith( '_post' ) ? key.slice( 0, -4 ) + singular : key;
			input.placeholder = additional.has( key ) && ! mapping ? 'Requires meta capability mapping' : base;
		}
	};
	form.addEventListener( 'input', defaults );
	form.addEventListener( 'change', defaults );
	defaults();

	for ( const input of form.querySelectorAll<HTMLInputElement>( '[data-wpessential-cpt-cap]' ) ) {
		input.addEventListener( 'input', () => {
			const normalized = input.value.toLowerCase().replace( /\s+/g, '_' );
			if ( normalized !== input.value ) {
				const caret = input.value.slice( 0, input.selectionEnd ?? input.value.length ).toLowerCase().replace( /\s+/g, '_' ).length;
				input.value = normalized;
				input.setSelectionRange( caret, caret );
			}
		} );
	}
	for ( const group of form.querySelectorAll<HTMLElement>( '[data-wpe-cpt-assignments]' ) ) {
		group.querySelector( '[data-wpe-cpt-assignment-add]' )?.addEventListener( 'click', () => appendAssignment( group, '', [], true ) );
		appendAssignment( group );
	}
	for ( const select of form.querySelectorAll<HTMLSelectElement>( '[data-kind="rest-provider"]' ) ) {
		const input = customInput( select.dataset.wpessentialCptOpt ?? '' );
		const wrapper = input?.closest<HTMLElement>( '.wpe-ui-field' );
		if ( ! input || ! wrapper ) continue;
		const sync = (): void => {
			wrapper.hidden = select.value !== '_custom';
			input.disabled = wrapper.hidden;
			input.required = ! wrapper.hidden && Boolean( form.querySelector<HTMLInputElement>( '#wpessential-cpt-rest' )?.checked );
		};
		select.addEventListener( 'change', sync );
		form.addEventListener( 'change', sync );
		sync();
	}
}
