// Builder editors fill themselves in from the names, as WordPress does when it registers a post
// type or taxonomy: the singular name follows the plural, the key follows the singular, and every
// label is written from the names. A value the user types stops following; "Reset" brings the
// generated value back. Generated labels are not stored as overrides; the server compiles them.

/** Label templates: {P}/{S} are the plural/singular names, {p}/{s} the same in lower case. */
export type LabelTemplates = Record< string, string >;

export const CPT_LABEL_TEMPLATES: LabelTemplates = {
	name: '{P}',
	singular_name: '{S}',
	add_new: 'Add New {S}',
	add_new_item: 'Add New {S}',
	edit_item: 'Edit {S}',
	new_item: 'New {S}',
	view_item: 'View {S}',
	view_items: 'View {P}',
	search_items: 'Search {P}',
	not_found: 'No {p} found.',
	not_found_in_trash: 'No {p} found in Trash.',
	parent_item_colon: 'Parent {S}:',
	all_items: 'All {P}',
	archives: '{S} Archives',
	attributes: '{S} Attributes',
	insert_into_item: 'Insert into {s}',
	uploaded_to_this_item: 'Uploaded to this {s}',
	featured_image: 'Featured image',
	set_featured_image: 'Set featured image',
	remove_featured_image: 'Remove featured image',
	use_featured_image: 'Use as featured image',
	menu_name: '{P}',
	name_admin_bar: '{S}',
	filter_items_list: 'Filter {p} list',
	filter_by_date: 'Filter by date',
	items_list_navigation: '{P} list navigation',
	items_list: '{P} list',
	item_published: '{S} published.',
	item_published_privately: '{S} published privately.',
	item_reverted_to_draft: '{S} reverted to draft.',
	item_trashed: '{S} trashed.',
	item_scheduled: '{S} scheduled.',
	item_updated: '{S} updated.',
	item_link: '{S} Link',
	item_link_description: 'A link to a {s}.',
	template_name: 'Single item: {S}',
};

/** Same text as the server (TaxonomyLabelPolicy::generated()); names are used as typed. */
export const TAXONOMY_LABEL_TEMPLATES: LabelTemplates = {
	menu_name: '{P}',
	search_items: 'Search {P}',
	all_items: 'All {P}',
	edit_item: 'Edit {S}',
	view_item: 'View {S}',
	update_item: 'Update {S}',
	add_new_item: 'Add New {S}',
	new_item_name: 'New {S} Name',
	not_found: 'No {P} found',
	no_terms: 'No {P}',
	items_list_navigation: '{P} list navigation',
	items_list: '{P} list',
	back_to_items: 'Go to {P}',
	item_link: '{S} Link',
	item_link_description: 'A link to a {S}',
	parent_item: 'Parent {S}',
	parent_item_colon: 'Parent {S}:',
	popular_items: 'Popular {P}',
	separate_items_with_commas: 'Separate {P} with commas',
	add_or_remove_items: 'Add or remove {P}',
	choose_from_most_used: 'Choose from the most used {P}',
};

/** "Books" → "Book", "Categories" → "Category", "Boxes" → "Box". */
export function singularOf( plural: string ): string {
	const word = plural.trim();
	// "-ie" words keep their e: Movies → Movie, Cookies → Cookie; Series and Species do not change.
	if ( /(series|species)$/i.test( word ) ) {
		return word;
	}
	if ( /(^|\s)(movie|cookie|zombie|rookie|pie|tie|lie|calorie|selfie|hippie|smoothie|goodie|newbie|auntie|freebie)s$/i.test( word ) ) {
		return word.slice( 0, -1 );
	}
	if ( /ies$/i.test( word ) ) {
		return word.slice( 0, -3 ) + ( /IES$/.test( word ) ? 'Y' : 'y' );
	}
	if ( /(s|x|z|ch|sh)es$/i.test( word ) ) {
		return word.slice( 0, -2 );
	}
	if ( /[^s]s$/i.test( word ) ) {
		return word.slice( 0, -1 );
	}
	return word;
}

function render( template: string, plural: string, singular: string ): string {
	const tokens: Record< string, string > = { '{P}': plural, '{S}': singular, '{p}': plural.toLowerCase(), '{s}': singular.toLowerCase() };
	return template.replace( /\{[PSps]\}/g, ( token ) => tokens[ token ] ?? token );
}

export const isGenerated = ( input: HTMLInputElement ): boolean => input.dataset.wpeAuto === '1';

interface AutofillOptions {
	form: HTMLFormElement;
	plural: HTMLInputElement;
	singular: HTMLInputElement;
	/** The label inputs, each with its label key. */
	labels: () => Array< { input: HTMLInputElement; key: string } >;
	templates: LabelTemplates;
	/**
	 * "value" (default) writes generated labels into the fields; "placeholder" shows them as the
	 * fields' placeholders instead, for editors whose empty label already means "generated"
	 * (the Taxonomy label editor and its own Reset).
	 */
	mode?: 'value' | 'placeholder';
	/**
	 * Placeholder mode: whether this label is generated now (automatic labels on, and the label
	 * belongs to the current flat / hierarchical family). Defaults to every templated label.
	 */
	generates?: ( input: HTMLInputElement, key: string ) => boolean;
	/** Keep explicit overrides even when the text matches the generated label. */
	preserveExplicit?: boolean;
	/** Show per-field generated/default/override state in value mode. */
	showState?: boolean;
}

/**
 * Binds the plural → singular → labels chain. Re-syncs whenever the page script fills the form
 * (it dispatches a "change" event on the form itself after reset or loading a definition).
 */
export function bindAutofill( options: AutofillOptions ): void {
	const { form, plural, singular, templates } = options;
	const names = (): [ string, string ] => {
		const p = plural.value.trim();
		const s = singular.value.trim() || singularOf( p );
		return [ p || s, s ];
	};
	const generated = ( key: string, input?: HTMLInputElement ): string => {
		if ( input && options.generates && ! options.generates( input, key ) ) return '';
		const template = templates[ key ];
		const [ p, s ] = names();
		return template && ( p || s ) ? render( template, p, s ) : '';
	};

	if ( options.mode === 'placeholder' ) {
		const show = (): void => {
			for ( const { input, key } of options.labels() ) {
				input.placeholder = ( options.generates?.( input, key ) ?? true ) ? generated( key ) : '';
			}
		};
		let singularTyped = singular.value !== '';
		singular.addEventListener( 'input', ( event ) => {
			if ( event.isTrusted ) {
				singularTyped = singular.value !== '';
			}
			show();
		} );
		plural.addEventListener( 'input', () => {
			if ( ! singularTyped && ! singular.readOnly ) {
				singular.value = singularOf( plural.value );
				singular.dispatchEvent( new Event( 'input' ) );
				return;
			}
			show();
		} );
		form.addEventListener( 'change', ( event ) => {
			// A loaded definition keeps its own singular name.
			if ( event.target === form ) {
				singularTyped = singular.value !== '' && singular.value !== singularOf( plural.value );
			}
			show();
		} );
		show();
		return;
	}

	const stateNodes = new Map< HTMLInputElement, HTMLElement >();
	const updateState = ( input: HTMLInputElement, key: string ): void => {
		const state = stateNodes.get( input );
		if ( state ) state.textContent = ! isGenerated( input ) ? 'Explicit override' : ( options.generates?.( input, key ) ?? true ) ? 'Generated' : 'WordPress default';
	};
	const mark = ( input: HTMLInputElement, auto: boolean ): void => {
		input.dataset.wpeAuto = auto ? '1' : '0';
	};
	const syncActions = (): void => {
		const automatic = form.querySelector<HTMLSelectElement>( '[data-wpessential-cpt-opt="automatic_labels"]' );
		const show = automatic?.value !== 'false';
		for ( const generate of form.querySelectorAll<HTMLButtonElement>( '.wpe-ui-autofill-generate' ) ) generate.hidden = ! show;
	};
	const refresh = (): void => {
		for ( const { input, key } of options.labels() ) {
			if ( isGenerated( input ) ) {
				input.value = generated( key, input );
				input.dispatchEvent( new Event( 'wpe:autofill' ) );
			}
			updateState( input, key );
		}
	};

	for ( const { input, key } of options.labels() ) {
		const actions = document.createElement( 'div' );
		actions.className = 'wpe-ui-autofill-actions';
		actions.dataset.wpeLabelActions = '';
		const reset = document.createElement( 'button' );
		reset.type = 'button';
		reset.className = 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--sm wpe-ui-autofill-reset';
		if ( input.hasAttribute( 'data-wpessential-cpt-label' ) ) reset.classList.add( 'wpe-ui-autofill-reset--danger' );
		reset.textContent = 'Reset';
		reset.setAttribute( 'aria-label', options.showState ? `Reset ${ key.replaceAll( '_', ' ' ) } to default` : `Reset ${ key.replaceAll( '_', ' ' ) } to the generated text` );
		reset.addEventListener( 'click', () => {
			mark( input, true );
			input.value = generated( key, input );
			updateState( input, key );
			input.dispatchEvent( new Event( 'wpe:autofill' ) );
		} );
		const generate = document.createElement( 'button' );
		generate.type = 'button';
		generate.className = 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm wpe-ui-autofill-generate';
		generate.textContent = 'Generate';
		generate.setAttribute( 'aria-label', `Generate ${ key.replaceAll( '_', ' ' ) } from the current post type name` );
		generate.addEventListener( 'click', () => {
			mark( input, false );
			input.value = generated( key, input );
			updateState( input, key );
			input.dispatchEvent( new Event( 'wpe:autofill' ) );
		} );
		actions.append( reset, generate );
		input.after( actions );
		if ( options.showState ) {
			// State remains available to assistive technology without adding a separate
			// visible "Generated" row beneath every label field.
			const state = document.createElement( 'span' );
			state.className = 'screen-reader-text';
			state.id = `${ input.id }-label-state`;
			input.setAttribute( 'aria-describedby', [ input.getAttribute( 'aria-describedby' ), state.id ].filter( Boolean ).join( ' ' ) );
			actions.after( state );
			stateNodes.set( input, state );
		}
		// Capture on the form: runs before the field's own listeners (e.g. the taxonomy label
		// state), so they already see whether the value is typed or generated.
		form.addEventListener(
			'input',
			( event ) => {
				if ( event.target === input ) {
					mark( input, input.value.trim() === '' );
					updateState( input, key );
				}
			},
			true
		);
		input.addEventListener( 'blur', () => {
			if ( isGenerated( input ) ) {
				input.value = generated( key, input );
			}
			updateState( input, key );
		} );
	}
	form.addEventListener( 'change', syncActions );
	form.addEventListener( 'reset', () => window.setTimeout( syncActions ) );
	syncActions();

	// The singular follows the plural until it is typed in; the key then follows the singular.
	let singularTouched = false;
	singular.addEventListener( 'input', ( event ) => {
		if ( event.isTrusted ) {
			singularTouched = singular.value !== '';
		}
		refresh();
	} );
	plural.addEventListener( 'input', () => {
		if ( ! singularTouched && ! singular.readOnly ) {
			singular.value = singularOf( plural.value );
			singular.dispatchEvent( new Event( 'input' ) );
			return;
		}
		refresh();
	} );

	const sync = (): void => {
		singularTouched = singular.value !== '' && singular.value !== singularOf( plural.value );
		for ( const { input, key } of options.labels() ) {
			const value = input.value.trim();
			mark( input, value === '' || ( ! options.preserveExplicit && value === generated( key, input ) ) );
		}
		refresh();
	};
	form.addEventListener( 'change', ( event ) => {
		if ( event.target === form ) {
			sync();
		} else if ( options.generates ) {
			refresh();
		}
	} );
	sync();
}
