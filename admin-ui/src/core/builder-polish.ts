// Shared presentation only; no changes to the save or validation contracts.
export function revealBuilderReport( prefix: 'cpt' | 'taxonomy' ): void {
	const report = document.getElementById( 'wpessential-' + prefix + '-validation' );
	if ( ! report || report.hidden ) return;
	report.focus( { preventScroll: true } );
	report.scrollIntoView( { block: 'start', behavior: window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ? 'auto' : 'smooth' } );
}

export function bindBuilderReport( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy' ): void {
	const report = form.querySelector<HTMLElement>( '#wpessential-' + prefix + '-validation' );
	if ( ! report ) return;
	report.tabIndex = -1;
	const close = document.createElement( 'button' );
	close.type = 'button';
	close.className = 'wpe-ui-builder-report__close';
	close.setAttribute( 'aria-label', 'Dismiss validation report' );
	const svg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
	svg.setAttribute( 'viewBox', '0 0 24 24' );
	svg.setAttribute( 'aria-hidden', 'true' );
	const path = document.createElementNS( 'http://www.w3.org/2000/svg', 'path' );
	path.setAttribute( 'd', 'M6 6L18 18M18 6L6 18' );
	path.setAttribute( 'fill', 'none' );
	path.setAttribute( 'stroke', 'currentColor' );
	path.setAttribute( 'stroke-width', '2' );
	path.setAttribute( 'stroke-linecap', 'round' );
	svg.append( path );
	close.append( svg );
	close.addEventListener( 'click', () => {
		report.hidden = true;
		const diagnostics = form.querySelector<HTMLElement>( '#wpessential-taxonomy-diagnostics' );
		if ( diagnostics ) diagnostics.hidden = true;
		form.querySelector<HTMLElement>( '#wpessential-' + prefix + '-validate' )?.focus();
	} );
	report.prepend( close );
}

export function bindBuilderHelp( form: HTMLFormElement ): void {
	for ( const help of form.querySelectorAll<HTMLElement>( '.wpe-ui-builder-help' ) ) {
		const icon = help.querySelector<HTMLButtonElement>( 'button' );
		const tip = help.querySelector<HTMLElement>( '[role="tooltip"]' );
		if ( ! icon || ! tip ) continue;
		const position = (): void => {
			const rect = icon.getBoundingClientRect();
			const width = tip.offsetWidth;
			const height = tip.offsetHeight;
			const center = rect.left + rect.width / 2;
			const left = Math.max( 8, Math.min( window.innerWidth - width - 8, center - width / 2 ) );
			const above = rect.bottom + height + 12 > window.innerHeight && rect.top > height + 12;
			tip.style.setProperty( '--wpe-tip-left', left + 'px' );
			tip.style.setProperty( '--wpe-tip-top', ( above ? rect.top - height - 8 : rect.bottom + 8 ) + 'px' );
			tip.style.setProperty( '--wpe-tip-arrow', Math.max( 9, Math.min( width - 9, center - left ) ) + 'px' );
			tip.toggleAttribute( 'data-above', above );
		};
		const open = (): void => { help.dataset.wpeTipOpen = ''; position(); };
		const close = (): void => { delete help.dataset.wpeTipOpen; };
		help.addEventListener( 'mouseenter', open );
		help.addEventListener( 'mouseleave', () => { if ( document.activeElement !== icon ) close(); } );
		icon.addEventListener( 'focus', open );
		icon.addEventListener( 'blur', close );
		icon.addEventListener( 'click', open );
		icon.addEventListener( 'keydown', ( event ) => { if ( event.key === 'Escape' ) close(); } );
		window.addEventListener( 'scroll', () => { if ( help.hasAttribute( 'data-wpe-tip-open' ) ) position(); }, true );
		window.addEventListener( 'resize', () => { if ( help.hasAttribute( 'data-wpe-tip-open' ) ) position(); } );
	}
}

const descriptions: Record<string, string> = {
	rewrite: 'Enable human-readable permalink rules or customize the URL base.',
	query_var: 'Allow WordPress query-string requests for this type; use a custom key when needed.',
	'show_in_menu-custom': 'Enter the existing admin menu slug under which this type appears.',
	'query_var-custom': 'Specify the query-string key used instead of the post type key.',
	rest_namespace: 'REST API namespace, for example wp/v2.',
	rest_base: 'URL segment identifying this collection within the REST namespace.',
	menu_icon: 'Choose the symbol shown beside this post type in the WordPress dashboard menu.',
	menu_position: 'Set the menu order. Lower numbers appear higher; selecting a parent menu nests this type beneath an existing dashboard menu.',
	show_in_menu: 'Choose whether this type has a dashboard menu and where it appears. Hiding it does not remove its content.',
	automatic_labels: 'When enabled, missing labels are filled from the post type names. When disabled, WordPress supplies missing labels.',
	rest_controller: 'Select the registered controller for the post or term collection endpoint.',
	rest_autosave_controller: 'Select the registered controller for autosave endpoints.',
	rest_revisions_controller: 'Select the registered controller for revision endpoints.',
	late_route_registration: 'Register the main controller routes after the autosave and revision controllers.',
	capability_type: 'Base singular capability name used to derive editing permissions.',
	'capability-plural': 'Optional plural capability base for collection-level permissions.',
	map_meta_cap: 'Map item-specific permissions to the primitive capabilities required for the current item.',
	template: 'Comma-separated block names used for new posts.',
	template_lock: 'Limit how editors can add, remove or move template blocks.',
	meta_box: 'Select a trusted provider for the term editing meta box.',
	meta_box_sanitize: 'Select a trusted provider that sanitizes term selection from the meta box.',
	term_count: 'Select the registered callback responsible for updating term usage counts.',
	'object-types-extra': 'Comma-separated external post type keys not in the discovered list.',
	'cptui-source': 'Paste CPT UI taxonomy JSON to review its supported fields before mapping and saving it.',
	'archive-slug': 'Custom archive path; leave empty to use the post type key.',
	'permalink-pattern': 'Custom single-item path ending in the post name placeholder.',
	permalink: 'Select the default, base-free or custom single-item URL structure.',
	slug: 'URL path segment used for custom rewrite rules.',
};
export function bindBuilderDescriptions( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy' ): void {
	let sequence = 0;
	const apply = (): void => {
		for ( const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>( 'input:not([type="hidden"]):not([type="radio"]),select,textarea' ) ) {
			if ( control.dataset.wpeDescriptionBound || control.id === 'wpessential-' + prefix + '-locked' ) continue;
			if ( control.closest( '.wpessential-cpt-taxonomy-grid' ) ) {
				control.dataset.wpeDescriptionBound = '1';
				continue;
			}
			const key = control.getAttribute( 'data-wpessential-cpt-opt' ) ?? control.getAttribute( 'data-wpessential-taxonomy-optional-bool' ) ?? control.getAttribute( 'data-wpessential-taxonomy-runtime-provider' ) ?? control.getAttribute( 'data-wpessential-cpt-rewrite' ) ?? control.id.replace( 'wpessential-' + prefix + '-', '' ).replace( /^opt-/, '' );
			const text = descriptions[key] ?? descriptions[key.replaceAll( '-', '_' )];
			const wrapper = control.closest( '.wpe-ui-field, .wpe-ui-check, .wpessential-taxonomy-object-type-option, p' );
			if ( ! wrapper ) continue;
			// Existing authored field help is authoritative and must not be duplicated.
			const help = Array.from( wrapper.querySelectorAll<HTMLElement>( '.description, .wpe-ui-field__help' ) ).find( ( el ) => el.textContent?.trim() && ! el.matches( '[role="status"], [data-wpessential-taxonomy-inheritance-state], [data-wpessential-taxonomy-label-state], [data-wpessential-taxonomy-provider-state]' ) );
			if ( help && ! wrapper.matches( 'label' ) ) {
				if ( ! help.id ) help.id = 'wpe-' + prefix + '-option-description-' + ++sequence;
				const ids = new Set( ( control.getAttribute( 'aria-describedby' ) ?? '' ).split( /\s+/ ).filter( Boolean ) );
				ids.add( help.id );
				control.setAttribute( 'aria-describedby', Array.from( ids ).join( ' ' ) );
				control.dataset.wpeDescriptionBound = '1';
				continue;
			}
			const fieldLabel = control.labels?.[ 0 ]?.textContent?.replace( /\s+/g, ' ' ).trim() || control.getAttribute( 'aria-label' ) || 'This setting';
			const fallback = prefix === 'cpt'
				? `WordPress uses this value for ${ fieldLabel.toLowerCase() } on this post type.`
				: `WordPress uses this value for ${ fieldLabel.toLowerCase() } on this taxonomy.`;
			const note = document.createElement( 'span' );
			note.className = 'wpe-ui-builder-option-description';
			note.id = 'wpe-' + prefix + '-option-description-' + ++sequence;
			note.textContent = text ?? fallback;
			control.setAttribute( 'aria-describedby', [ control.getAttribute( 'aria-describedby' ), note.id ].filter( Boolean ).join( ' ' ) );
			if ( wrapper.matches( 'label' ) && prefix === 'cpt' && wrapper.closest( '.wpessential-cpt-options--supports' ) ) {
				const item = document.createElement( 'div' );
				item.className = 'wpe-ui-builder-support-option';
				wrapper.before( item );
				item.append( wrapper, note );
			} else if ( wrapper.matches( 'label' ) && prefix === 'cpt' && wrapper.closest( '.wpessential-cpt-options--behavior' ) ) {
				const row = document.createElement( 'div' );
				row.className = 'wpessential-cpt-behavior-row';
				const copy = document.createElement( 'div' );
				copy.className = 'wpessential-cpt-behavior-copy';
				const toggle = control;
				const toggleLabel = document.createElement( 'label' );
				toggleLabel.className = 'wpe-ui-check wpessential-cpt-behavior-switch';
				wrapper.before( row );
				copy.append( wrapper, note );
				toggleLabel.append( toggle );
				row.append( copy, toggleLabel );
			} else if ( wrapper.matches( 'label' ) ) wrapper.after( note ); else wrapper.append( note );
			control.dataset.wpeDescriptionBound = '1';
		}
	};
	apply();
	new MutationObserver( ( records ) => {
		if ( records.some( ( record ) => Array.from( record.addedNodes ).some( ( node ) => node instanceof Element && ( node.matches( 'input,select,textarea' ) || node.querySelector( 'input,select,textarea' ) ) ) ) ) apply();
	} ).observe( form, { childList: true, subtree: true } );
}
