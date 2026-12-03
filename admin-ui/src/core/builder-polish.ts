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
	key: 'Permanent machine identifier stored with the content or terms. It cannot be renamed after saving.',
	locked: 'Prevent moving this definition to Trash or deleting it until the lock is cleared.',
	'setting-search': 'Search setting names and jump to their matching controls.',
	name: 'Plural display name used in lists and navigation.',
	singular: 'Name for one item, used in edit and create actions.',
	description: 'Explain the purpose of this content type or classification.',
	public: 'Controls the default visibility of this type to site visitors.',
	rest: 'Expose this type through the WordPress REST API; needed by the block editor.',
	hierarchical: 'Allow parent and child items rather than a flat list.',
	archive: 'Register a public archive listing for this post type.',
	'admin-column': 'Add a term column to the linked post type admin list.',
	status: 'Choose whether this definition is active, draft, disabled or archived.',
	automatic_labels: 'Choose whether missing labels are generated from the singular and plural names.',
	'automatic-labels': 'Generate missing labels from the names and hierarchy; explicit overrides remain.',
	menu_icon: 'Choose the icon displayed beside this post type in the admin menu.',
	menu_position: 'Control the numeric position of the post type in the admin menu.',
	show_ui: 'Display WordPress management screens for this type.',
	show_in_menu: 'Display its management link in the admin menu; a custom parent can group it under another menu.',
	show_in_nav_menus: 'Allow items or terms to be selected in WordPress navigation menus.',
	show_in_admin_bar: 'Include this post type in the admin bar New menu.',
	exclude_from_search: 'Keep this post type out of front-end search results.',
	publicly_queryable: 'Allow front-end requests for individual items or term archives.',
	show_tagcloud: 'Include this taxonomy in the tag cloud interface.',
	show_in_quick_edit: 'Allow term assignment in the quick edit interface.',
	rewrite: 'Enable human-readable permalink rules or customize the URL base.',
	query_var: 'Allow WordPress query-string requests for this type; use a custom key when needed.',
	'show_in_menu-custom': 'Enter the existing admin menu slug under which this type appears.',
	'query_var-custom': 'Specify the query-string key used instead of the post type key.',
	rest_namespace: 'REST API namespace, for example wp/v2.',
	rest_base: 'URL segment identifying this collection within the REST namespace.',
	rest_controller: 'Select the registered controller for the post or term collection endpoint.',
	rest_autosave_controller: 'Select the registered controller for autosave endpoints.',
	rest_revisions_controller: 'Select the registered controller for revision endpoints.',
	late_route_registration: 'Register the main controller routes after the autosave and revision controllers.',
	can_export: 'Include content of this type in the WordPress Tools Export operation.',
	delete_with_user: 'Control whether posts belonging to a deleted user are deleted with that user.',
	capability_type: 'Base singular capability name used to derive editing permissions.',
	'capability-plural': 'Optional plural capability base for collection-level permissions.',
	map_meta_cap: 'Map item-specific permissions to the primitive capabilities required for the current item.',
	template: 'Comma-separated block names used for new posts.',
	template_lock: 'Limit how editors can add, remove or move template blocks.',
	with_front: 'Prefix the custom rewrite slug with the permalink front base.',
	feeds: 'Generate feed rewrite rules for this post type archive.',
	pages: 'Generate paginated archive rewrite rules.',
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
const supports: Record<string, string> = {
	title: 'Enable the title field.', editor: 'Enable the content editor.', author: 'Allow author assignment.',
	thumbnail: 'Allow a featured image.', excerpt: 'Enable a manual summary.', trackbacks: 'Enable trackback settings.',
	'custom-fields': 'Enable the native custom fields interface.', comments: 'Enable comment settings.',
	revisions: 'Store content revisions.', 'page-attributes': 'Enable supported page order and parent attributes.',
	'post-formats': 'Enable post format selection when the theme supports it.', autosave: 'Enable automatic content saves.',
};
const labels: Record<string, string> = {
	menu_name: 'Admin navigation label.', name_admin_bar: 'Name shown in the admin bar.',
	add_new: 'Text for the add-new action.', add_new_item: 'Text on the create-item screen or action.', new_item: 'Label for a newly created item.',
	edit_item: 'Title or action for editing an item.', view_item: 'Action to view one item.', view_items: 'Action to view multiple items.',
	search_items: 'Text on the list search action.', not_found: 'Message when no matching items are found.',
	not_found_in_trash: 'Message when the trash contains no matching items.', parent_item: 'Label for the parent selector.',
	parent_item_colon: 'Parent selector label with punctuation.', all_items: 'Label for the complete item list.', archives: 'Archive page label.',
	attributes: 'Label for the item attributes panel.', insert_into_item: 'Media dialog action to insert into this item.',
	uploaded_to_this_item: 'Media filter for uploads attached to this item.', featured_image: 'Title of the featured image control.',
	set_featured_image: 'Action to set an image.', remove_featured_image: 'Action to remove the image.',
	use_featured_image: 'Media dialog confirmation to use the image.', filter_items_list: 'Accessible name of list filters.',
	filter_by_date: 'Accessible label of the date filter.', items_list_navigation: 'Accessible name of list pagination.',
	items_list: 'Accessible name of the items table.', item_published: 'Notice after publishing.',
	item_published_privately: 'Notice after private publication.', item_reverted_to_draft: 'Notice after reverting to draft.',
	item_trashed: 'Notice after moving to trash.', item_scheduled: 'Notice after scheduling.', item_updated: 'Notice after saving an update.',
	item_link: 'Label of the item link block.', item_link_description: 'Description of the item link block.',
	template_name: 'Label for the corresponding single-item template.', popular_items: 'Label for frequently used terms.',
	name_field_description: 'Help below the term name field.', slug_field_description: 'Help below the term slug field.',
	parent_field_description: 'Help below the parent term selector.', desc_field_description: 'Help below the term description field.',
	update_item: 'Text for the save-term action.', new_item_name: 'Label of the name input for a new term.',
	separate_items_with_commas: 'Instructions for entering several terms.', add_or_remove_items: 'Instructions for changing term assignments.',
	choose_from_most_used: 'Action to select frequently used terms.', no_terms: 'Message when no terms are assigned.',
	filter_by_item: 'Label for the taxonomy filter.', most_used: 'Label for the frequently used terms list.',
	back_to_items: 'Link text to return to the term list.',
};
const capabilities: Record<string, string> = {
	edit_post: 'Permission to edit one item.', read_post: 'Permission to read one item.', delete_post: 'Permission to delete one item.',
	edit_posts: 'Permission to edit items.', edit_others_posts: 'Permission to edit items owned by others.',
	delete_posts: 'Permission to delete items.', publish_posts: 'Permission to publish items.', read_private_posts: 'Permission to read private items.',
	create_posts: 'Permission to create items.', delete_private_posts: 'Permission to delete private items.',
	delete_published_posts: 'Permission to delete published items.', delete_others_posts: 'Permission to delete items owned by others.',
	edit_private_posts: 'Permission to edit private items.', edit_published_posts: 'Permission to edit published items.',
};
export function bindBuilderDescriptions( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy' ): void {
	let sequence = 0;
	const apply = (): void => {
		for ( const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>( 'input:not([type="hidden"]):not([type="radio"]),select,textarea' ) ) {
			if ( control.dataset.wpeDescriptionBound || control.id === 'wpessential-' + prefix + '-locked' ) continue;
			const key = control.getAttribute( 'data-wpessential-cpt-opt' ) ?? control.getAttribute( 'data-wpessential-taxonomy-optional-bool' ) ?? control.getAttribute( 'data-wpessential-taxonomy-runtime-provider' ) ?? control.getAttribute( 'data-wpessential-cpt-rewrite' ) ?? control.id.replace( 'wpessential-' + prefix + '-', '' ).replace( /^opt-/, '' );
			const support = control.getAttribute( 'data-wpessential-cpt-support' );
			const label = control.getAttribute( 'data-wpessential-cpt-label' ) ?? control.getAttribute( 'data-wpessential-taxonomy-label-field' );
			const cap = control.getAttribute( 'data-wpessential-cpt-cap' ) ?? control.getAttribute( 'data-wpessential-taxonomy-capability' );
			const text = prefix === 'cpt' && key === 'meta_box'
				? 'Select a trusted registered provider that adds this post type’s editing meta boxes.'
				: support ? supports[support] : label ? labels[label] : cap ? capabilities[cap] : control.hasAttribute( 'data-wpessential-cpt-taxonomy' ) ? 'Attach this taxonomy to items of this type.' : control.hasAttribute( 'data-wpessential-taxonomy-object-type' ) ? 'Allow this post type to use terms from this taxonomy.' : descriptions[key] ?? descriptions[key.replaceAll( '-', '_' )];
			const wrapper = control.closest( '.wpe-ui-field, .wpe-ui-check, .wpessential-taxonomy-object-type-option, p' );
			if ( ! wrapper ) continue;
			// Existing authored field help is authoritative and must not be duplicated.
			const help = Array.from( wrapper.querySelectorAll<HTMLElement>( '.description, .wpe-ui-field__help' ) ).find( ( el ) => el.textContent?.trim() && ! el.matches( '[role="status"], [data-wpessential-taxonomy-inheritance-state], [data-wpessential-taxonomy-label-state], [data-wpessential-taxonomy-provider-state]' ) );
			if ( help && ! wrapper.matches( 'label' ) && ! label && ! support ) {
				if ( ! help.id ) help.id = 'wpe-' + prefix + '-option-description-' + ++sequence;
				const ids = new Set( ( control.getAttribute( 'aria-describedby' ) ?? '' ).split( /\s+/ ).filter( Boolean ) );
				ids.add( help.id );
				control.setAttribute( 'aria-describedby', Array.from( ids ).join( ' ' ) );
				control.dataset.wpeDescriptionBound = '1';
				if ( ! text ) continue;
			}
			if ( ! text ) continue;
			const note = document.createElement( 'span' );
			note.className = 'wpe-ui-builder-option-description';
			note.id = 'wpe-' + prefix + '-option-description-' + ++sequence;
			note.textContent = text;
			control.setAttribute( 'aria-describedby', [ control.getAttribute( 'aria-describedby' ), note.id ].filter( Boolean ).join( ' ' ) );
			if ( wrapper.matches( 'label' ) ) wrapper.after( note ); else wrapper.append( note );
			control.dataset.wpeDescriptionBound = '1';
		}
	};
	apply();
	new MutationObserver( ( records ) => {
		if ( records.some( ( record ) => Array.from( record.addedNodes ).some( ( node ) => node instanceof Element && ( node.matches( 'input,select,textarea' ) || node.querySelector( 'input,select,textarea' ) ) ) ) ) apply();
	} ).observe( form, { childList: true, subtree: true } );
}
