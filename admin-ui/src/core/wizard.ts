// Wizard mode for builder editors: the same form, one section per step, each with a plain
// explanation and an illustration, Back / Next and a step list. Sections hidden by the settings
// level (Essential / Advanced / Expert) are skipped. Turning the wizard off shows the full form
// again; nothing is lost either way because it is one form.

export interface WizardOptions {
	/** Settings prefix ("cpt", "taxonomy"): remembers the mode per editor. */
	prefix: string;
	/** Plain-language explanations by step title; the section's own hint is used otherwise. */
	explanations?: Record< string, string >;
}

interface Step {
	title: string;
	nodes: HTMLElement[];
	explain: string;
}

const START = 'fieldset.wpe-ui-checks, section.wpe-ui-builder__group';

/** Steps in document order: fieldsets, level groups, and a top-level heading with what follows it. */
function collectSteps( form: HTMLFormElement, explanations: Record< string, string > ): Step[] {
	const workspaceSteps = Array.from( form.querySelectorAll< HTMLElement >( '[data-wpe-builder-step]' ) );
	if ( workspaceSteps.length ) {
		return workspaceSteps.map( ( node ) => {
			const title = node.dataset.wpeBuilderStep ?? '';
			const heading = node.querySelector( ':scope > legend, :scope > h3, :scope > h4' );
			const hint = node.querySelector( ':scope > p.wpe-ui-muted, :scope > p.description, :scope > .wpe-ui-checks__hint' );
			heading?.setAttribute( 'data-wpe-wizard-copy', '' );
			hint?.setAttribute( 'data-wpe-wizard-copy', '' );
			return { title, nodes: [ node ], explain: explanations[ title ] ?? hint?.textContent?.trim() ?? '' };
		} );
	}
	const steps: Step[] = [];
	const starts = Array.from( form.querySelectorAll< HTMLElement >( `${ START }, :scope > h3.wpe-ui-builder__section` ) );
	for ( const start of starts ) {
		const nodes: HTMLElement[] = [ start ];
		if ( start.matches( 'h3' ) ) {
			let next = start.nextElementSibling;
			while ( next instanceof HTMLElement && ! next.matches( `${ START }, h3.wpe-ui-builder__section` ) && next.querySelector( START ) === null ) {
				nodes.push( next );
				next = next.nextElementSibling;
			}
		}
		const heading = start.querySelector( 'legend, h3' ) ?? start;
		const title = ( start.matches( 'h3' ) ? start.textContent : heading.textContent )?.trim() ?? '';
		const hintNode = nodes
			.map( ( node ) => ( node.matches( 'p.wpe-ui-muted' ) ? node : node.querySelector( ':scope > p.wpe-ui-muted, :scope > .wpe-ui-checks__hint' ) ) )
			.find( ( found ) => found !== null );
		const hint = hintNode?.textContent?.trim();
		// The wizard shows the title and explanation itself; the section's own copies step aside.
		hintNode?.setAttribute( 'data-wpe-wizard-copy', '' );
		( start.matches( 'h3' ) ? start : start.querySelector( ':scope > legend, :scope > h3' ) )?.setAttribute( 'data-wpe-wizard-copy', '' );
		steps.push( { title, nodes, explain: explanations[ title ] ?? hint ?? '' } );
	}
	return steps;
}

/** Placeholder illustration in the toolkit style: an editor window with the step's area lit up. */
function illustration( index: number, total: number ): string {
	const rows = Math.max( 3, Math.min( 6, total ) );
	const active = index % rows;
	const lines = Array.from( { length: rows }, ( _, row ) => {
		const y = 52 + row * 22;
		const on = row === active;
		return `<rect x="34" y="${ y }" width="${ on ? 200 : 150 + ( ( row * 37 ) % 60 ) }" height="12" rx="6" fill="${ on ? 'var(--wpe-orange)' : 'var(--wpe-line)' }"${ on ? '' : ' opacity=".9"' }/>`;
	} ).join( '' );
	return `<svg viewBox="0 0 280 ${ 76 + rows * 22 }" role="img" aria-label="Step ${ index + 1 } illustration" xmlns="http://www.w3.org/2000/svg">
		<rect x="8" y="8" width="264" height="${ 60 + rows * 22 }" rx="14" fill="var(--wpe-card)" stroke="var(--wpe-line)"/>
		<rect x="8" y="8" width="264" height="28" rx="14" fill="var(--wpe-surface)"/>
		<circle cx="26" cy="22" r="4" fill="var(--wpe-danger)"/><circle cx="40" cy="22" r="4" fill="var(--wpe-orange)"/><circle cx="54" cy="22" r="4" fill="var(--wpe-success, #22c55e)"/>
		${ lines }
		<circle cx="246" cy="${ 58 + active * 22 }" r="11" fill="var(--wpe-indigo)"/>
		<text x="246" y="${ 62 + active * 22 }" text-anchor="middle" font-size="11" font-weight="700" fill="var(--wpe-on-ink, #fff)">${ index + 1 }</text>
	</svg>`;
}

function button( label: string, variant: string ): HTMLButtonElement {
	const element = document.createElement( 'button' );
	element.type = 'button';
	element.className = `wpe-ui-button wpe-ui-button--${ variant } wpe-ui-button--sm`;
	element.textContent = label;
	return element;
}

export function bindWizard( form: HTMLFormElement, options: WizardOptions ): void {
	const storageKey = `wpessential.${ options.prefix }.wizard`;
	const all = collectSteps( form, options.explanations ?? {} );
	if ( all.length < 2 ) {
		return;
	}

	// Mode switch beside the settings levels.
	const toggleWrap = document.createElement( 'label' );
	toggleWrap.className = 'wpe-ui-check wpe-ui-wizard-switch';
	const toggle = document.createElement( 'input' );
	toggle.type = 'checkbox';
	toggle.setAttribute( 'role', 'switch' );
	toggleWrap.append( toggle, document.createTextNode( ' Wizard mode' ) );
	const levels = form.querySelector( '.wpe-ui-levels' );
	const sidebar = form.querySelector( '[data-wpe-builder-card="preferences"]' ) ?? form.querySelector( '.wpe-ui-builder-workspace__sidebar' );
	const header = options.prefix === 'cpt' ? form.querySelector( '.wpe-ui-panel__head' ) : null;
	if ( header ) {
		const controls = document.createElement( 'div' );
		controls.className = 'wpe-ui-cpt-wizard-control';
		controls.append( toggleWrap );
		header.append( controls );
	} else if ( sidebar ) {
		const hint = document.createElement( 'p' );
		hint.className = 'wpe-ui-builder-option-description';
		hint.id = 'wpessential-' + options.prefix + '-wizard-help';
		hint.textContent = 'Show one section at a time with a guided step timeline.';
		toggle.setAttribute( 'aria-describedby', hint.id );
		sidebar.append( toggleWrap, hint );
	}
	else ( levels ?? form.firstElementChild )?.before( toggleWrap );

	// Step header: step list, explanation with illustration, Back / Next.
	const panel = document.createElement( 'section' );
	panel.className = 'wpe-ui-wizard';
	panel.hidden = true;
	panel.setAttribute( 'aria-label', 'Wizard' );
	const list = document.createElement( 'ol' );
	list.className = 'wpe-ui-wizard__steps';
	const body = document.createElement( 'div' );
	body.className = 'wpe-ui-wizard__body';
	const copy = document.createElement( 'div' );
	copy.className = 'wpe-ui-wizard__copy';
	const counter = document.createElement( 'p' );
	counter.className = 'wpe-ui-eyebrow';
	const title = document.createElement( 'h3' );
	title.className = 'wpe-ui-wizard__title';
	title.tabIndex = -1;
	const explain = document.createElement( 'p' );
	explain.className = 'wpe-ui-wizard__explain';
	const art = document.createElement( 'div' );
	art.className = 'wpe-ui-wizard__art';
	copy.append( counter, title, explain );
	body.append( copy, art );
	const nav = document.createElement( 'div' );
	nav.className = 'wpe-ui-wizard__nav';
	const back = button( options.prefix === 'cpt' ? '← Previous' : '← Back', 'ghost' );
	const next = button( 'Next →', 'primary' );
	nav.append( back, next );
	const navigation = form.querySelector( '.wpe-ui-builder-workspace__navigation' );
	if ( navigation ) {
		list.setAttribute( 'aria-label', 'Wizard steps' );
		navigation.append( list );
		panel.append( body );
	} else {
		panel.append( list, body );
	}
	// After the level picker and its hint: the level decides how many steps there are.
	const levelHint = levels?.nextElementSibling;
	const basics = form.querySelector( '[data-wpe-builder-basics]' );
	if ( basics ) basics.before( panel );
	else ( levelHint?.matches( 'p' ) ? levelHint : ( levels ?? toggleWrap ) ).after( panel );
	const footer = nav;
	footer.hidden = true;

	const optionsArea = navigation?.closest( '.wpe-ui-builder-workspace__other-options' );
	const navigationHome = navigation?.parentElement;
	const columns = document.createElement( 'div' );
	columns.className = 'wpe-ui-cpt-wizard-layout';
	const stage = document.createElement( 'div' );
	stage.className = 'wpe-ui-cpt-wizard-stage';
	const arrangeCptWizard = ( on: boolean ): void => {
		if ( options.prefix !== 'cpt' || ! basics || ! optionsArea || ! navigation || ! navigationHome ) return;
		if ( on && ! columns.isConnected ) {
			panel.before( columns );
			columns.append( panel, navigation, stage, footer );
			stage.append( basics, optionsArea );
		} else if ( ! on && columns.isConnected ) {
			columns.before( panel, basics, optionsArea );
			navigationHome.prepend( navigation );
			columns.remove();
		}
	};

	let index = 0;
	const completed = new Set<Step>();
	let resetHome: { control: HTMLElement; next: ChildNode | null; summary: HTMLElement } | undefined;
	const visibleSteps = (): Step[] => all.filter( ( step ) => step.nodes.every( ( node ) => ! node.closest( '[hidden]' ) ) );

	const render = ( focus = false ): void => {
		if ( resetHome ) {
			resetHome.summary.insertBefore( resetHome.control, resetHome.next );
			resetHome = undefined;
		}
		const on = toggle.checked;
		form.classList.toggle( 'is-wizard', on );
		arrangeCptWizard( on );
		panel.hidden = ! on;
		list.hidden = ! on;
		const navigationTitle = navigation?.querySelector( 'h3' );
		if ( navigationTitle ) navigationTitle.textContent = on ? 'Wizard steps' : 'Editor sections';
		footer.hidden = ! on;
		const steps = visibleSteps();
		index = Math.min( index, steps.length - 1 );
		for ( const step of all ) {
			const current = on && step === steps[ index ];
			for ( const node of step.nodes ) {
				const accordion = node.matches( 'details.wpe-ui-builder-workspace__accordion' )
					? node as HTMLDetailsElement
					: node.closest< HTMLDetailsElement >( 'details.wpe-ui-builder-workspace__accordion' );
				if ( on && accordion ) accordion.open = current;
				if ( on && ! current ) {
					node.dataset.wpeWizardOff = '';
				} else {
					delete node.dataset.wpeWizardOff;
				}
			}
		}
		if ( ! on ) {
			return;
		}
		const step = steps[ index ];
		if ( ! step ) {
			return;
		}
		for ( const node of step.nodes ) {
			if ( node instanceof HTMLDetailsElement ) node.open = true;
		}
		const last = step.nodes[ step.nodes.length - 1 ];
		if ( ! columns.isConnected ) last?.after( footer );
		if ( options.prefix === 'cpt' ) {
			const accordion = last?.closest( 'details.wpe-ui-builder-workspace__accordion' );
			const control = accordion?.querySelector<HTMLElement>( ':scope > summary > .wpessential-cpt-section-reset' );
			if ( control?.parentElement ) {
				resetHome = { control, next: control.nextSibling, summary: control.parentElement };
				nav.insertBefore( control, next );
			}
		}
		counter.textContent = `Step ${ index + 1 } of ${ steps.length }`;
		title.textContent = step.title;
		explain.textContent = step.explain;
		art.innerHTML = illustration( index, steps.length );
		list.replaceChildren(
			...steps.map( ( item, position ) => {
				const li = document.createElement( 'li' );
				const interactive = options.prefix !== 'cpt';
				const marker = interactive ? button( '', 'ghost' ) : document.createElement( 'span' );
				marker.className = 'wpe-ui-wizard__step';
				const done = interactive ? position < index : completed.has( item );
				marker.dataset.state = position === index ? 'current' : done ? 'done' : 'todo';
				if ( position === index ) marker.setAttribute( 'aria-current', 'step' );
				const dot = document.createElement( 'span' );
				dot.className = 'wpe-ui-wizard__dot';
				if ( ! interactive ) dot.setAttribute( 'aria-hidden', 'true' );
				dot.textContent = ! interactive && done ? '✓' : String( position + 1 );
				const name = document.createElement( 'span' );
				name.textContent = item.title;
				marker.append( dot, name );
				if ( interactive ) {
					marker.addEventListener( 'click', () => {
						index = position;
						render( true );
					} );
				} else if ( done ) {
					const status = document.createElement( 'span' );
					status.className = 'screen-reader-text';
					status.textContent = ' (completed)';
					marker.append( status );
				}
				li.append( marker );
				return li;
			} )
		);
		back.disabled = index === 0;
		next.hidden = index >= steps.length - 1;
		if ( focus ) {
			title.focus( { preventScroll: true } );
			if ( options.prefix === 'cpt' ) window.scrollTo( { top: 0, behavior: 'instant' } );
			else panel.scrollIntoView( { block: 'start', behavior: 'smooth' } );
		}
	};

	back.addEventListener( 'click', () => {
		index = Math.max( 0, index - 1 );
		render( true );
	} );
	next.addEventListener( 'click', () => {
		const step = visibleSteps()[ index ];
		if ( step ) completed.add( step );
		index += 1;
		render( true );
	} );
	toggle.addEventListener( 'change', () => {
		try {
			window.localStorage.setItem( storageKey, toggle.checked ? '1' : '0' );
		} catch {
			// Storage blocked: the mode lasts for this visit only.
		}
		index = 0;
		completed.clear();
		render();
	} );
	// Level changes (including search-driven changes) add or remove steps.
	form.addEventListener( 'wpe:builder-level', () => render() );
	form.addEventListener( 'reset', () => {
		index = 0;
		completed.clear();
		window.setTimeout( () => render() );
	} );

	try {
		toggle.checked = window.localStorage.getItem( storageKey ) === '1';
	} catch {
		toggle.checked = false;
	}
	render();
}

export const CPT_WIZARD_EXPLANATIONS: Record< string, string > = {
	Basics: 'Name your content type. The plural name is shown in the admin menu (Books), the singular in buttons (Add New Book). The key is the permanent ID WordPress stores with every item; it is filled in for you.',
	Behavior: 'Decide who sees it. Public shows items on your site; Show in REST API is needed for the block editor; Hierarchical lets items have parents, like Pages; Has archive adds a listing page such as /books/.',
	'Editor supports': 'Pick the boxes the edit screen shows: title, content editor, featured image, excerpt, comments and more. You can change these later without losing content.',
	Protection: 'Lock the entry so nobody deletes it by mistake. A locked item must be unlocked before it can go to the Trash.',
	'Where it appears': 'Choose the menu icon and position, and whether it shows in navigation menus, the admin bar and site search.',
	'Web address': 'Set the web address: the archive slug, pretty permalinks, hiding the base (/my-book/) or a custom pattern such as books/%genre%/%postname%.',
	Taxonomies: 'Connect categories, tags or your own taxonomies so items can be grouped and filtered.',
	Labels: 'Every word WordPress shows for this type. They are written from the names; change any of them, and Reset brings the generated text back.',
	'Permissions, export & REST': 'Who may edit, whether items are included in Tools → Export, what happens to them when their author is deleted, and the REST API address.',
	Templates: 'Configure the starting block template and its editing restrictions.',
	'Capability map': 'Rename single capabilities for custom roles. Leave them empty to use the ones made from the capability type.',
};
