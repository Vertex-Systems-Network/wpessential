import { preferenceSwitch, type EditorPreference } from './editor-preferences';
import { bindWizard } from './wizard';
import { bindSchemaVisibility, schemaVisible } from './builder-schema';
import { bindBuilderLabels } from './builder-labels';
import { bindBuilderExport } from './builder-export';
import { bindBuilderHistory } from './builder-history';
import { bindBuilderReport, bindBuilderHelp, bindBuilderDescriptions } from './builder-polish';
// Shared CPT/Taxonomy editor presentation. Move existing controls, never clone them:
// the canonical form, validation, revision, and save handlers retain the same elements.
type Entry = { panel: HTMLElement; accordion: HTMLDetailsElement; badge: HTMLElement };
const LEVEL_RANK: Record< string, number > = { essential: 0, advanced: 1, expert: 2 };
const OPTIONS = 'input:not([type="hidden"]):not([type="search"]):not([type="button"]):not([type="submit"]):not([type="reset"]), select, textarea';

function headingOf( node: HTMLElement ): HTMLElement | null {
	return node.querySelector< HTMLElement >( ':scope > legend, :scope > h3, :scope > h4, :scope > summary' );
}

function groupTitle( node: HTMLElement ): string {
	return headingOf( node )?.textContent?.trim() ?? '';
}

export function activityRow( label: string, timestamp?: string, author?: string ): HTMLElement {
	const row = document.createElement( 'span' );
	row.className = 'wpe-ui-builder-workspace__activity-row';
	const caption = document.createElement( 'strong' );
	caption.textContent = label;
	const date = document.createElement( 'span' );
	date.textContent = timestamp ?? '';
	const byline = document.createElement( 'span' );
	byline.className = 'wpe-ui-builder-workspace__byline';
	byline.textContent = 'By: ' + ( author ?? 'Unknown' );
	row.append( caption, date );
	if ( author !== undefined ) row.append( byline );
	return row;
}

interface WorkspaceOptions {
	showLevels?: boolean;
	wizard?: boolean;
	validation?: boolean;
	protection?: boolean;
	preferences?: readonly EditorPreference[];
	onPreference?: ( key: string, enabled: boolean ) => void;
	prefix: string;
	basics: string;
	registration?: {
		prefix: 'cpt' | 'taxonomy';
		bootstrapId: string;
		subject: string;
		save: string;
		create: string;
		beforeReset?: ( form: HTMLFormElement ) => void;
	};
}

export function bindBuilderWorkspace( form: HTMLFormElement, config: WorkspaceOptions ): void {
	const { prefix, registration } = config;
	if ( form.hasAttribute( 'data-wpe-builder-workspace' ) ) return;
	const levels = form.querySelector< HTMLElement >( ':scope > .wpe-ui-levels' );
	const heading = form.querySelector< HTMLElement >( ':scope > h3.wpe-ui-builder__section' );
	const basicsGrid = form.querySelector< HTMLElement >( ':scope > .wpe-ui-field-grid' );
	const status = form.querySelector< HTMLElement >( '#wpessential-' + prefix + '-status' )?.closest( '.wpe-ui-field' );
	const lock = form.querySelector< HTMLElement >( '#wpessential-' + prefix + '-locked' )?.closest( 'fieldset' );
	const actions = form.querySelector< HTMLElement >( ':scope > .wpe-ui-builder__actions' );
	if ( !levels || !heading || !basicsGrid || !actions ) return;
	if ( config.protection && ( !status || !lock ) ) return;

	if ( registration ) bindBuilderLabels( form );
	form.dataset.wpeBuilderWorkspace = '';
	const layout = document.createElement( 'div' );
	layout.className = 'wpe-ui-builder-workspace';
	const content = document.createElement( 'div' );
	content.className = 'wpe-ui-builder-workspace__main';
	const sidebar = document.createElement( 'aside' );
	sidebar.className = 'wpe-ui-builder-workspace__sidebar';
	sidebar.setAttribute( 'aria-label', 'Editor settings' );
	// Group by the purpose of each control, not by its original DOM order.
	const card = ( key: string, title: string ): HTMLElement => {
		const section = document.createElement( 'section' );
		section.className = 'wpe-ui-builder-workspace__card';
		section.dataset.wpeBuilderCard = key;
		const label = document.createElement( 'h3' );
		label.className = 'wpe-ui-builder__section';
		label.id = 'wpessential-' + prefix + '-card-' + key;
		label.textContent = title;
		section.setAttribute( 'aria-labelledby', label.id );
		const header = document.createElement( 'div' );
		header.className = 'wpe-ui-builder-workspace__card-header';
		header.append( label );
		if ( key === 'publishing' ) {
			const headerActions = document.createElement( 'div' );
			headerActions.className = 'wpe-ui-builder-workspace__card-header-actions';
			headerActions.dataset.wpeBuilderPublishingHeaderActions = '';
			header.append( headerActions );
		}
		section.append( header );
		return section;
	};
	const publishing = card( 'publishing', 'Publishing' );
	const preferences = card( 'preferences', 'Editor preferences' );
	const activity = card( 'activity', 'Revision & activity' );
	const tools = card( 'tools', 'Export & tools' );
	const levelHint = document.getElementById( 'wpessential-' + prefix + '-tier-status' );
	// Move the existing lock explanation into a focusable tooltip.
	const lockHint = lock?.querySelector< HTMLElement >( '.wpe-ui-checks__hint' );
	const lockLabel = lock?.querySelector< HTMLElement >( '.wpe-ui-check' );
	if ( lockLabel ) {
		const help = document.createElement( 'span' );
		help.className = 'wpe-ui-builder-help';
		const icon = document.createElement( 'button' );
		icon.type = 'button';
		icon.className = 'wpe-ui-builder-help__icon';
		icon.textContent = '?';
		icon.setAttribute( 'aria-label', 'About Lock this entry' );
		const tip = document.createElement( 'span' );
		tip.textContent = lockHint?.textContent?.trim() || 'A locked entry cannot be deleted or moved to the Trash until it is unlocked.';
		tip.id = 'wpessential-' + prefix + '-lock-help';
		tip.className = 'wpe-ui-builder-help__tooltip';
		tip.setAttribute( 'role', 'tooltip' );
		icon.setAttribute( 'aria-describedby', tip.id );
		lock?.querySelector( 'input, select' )?.setAttribute( 'aria-describedby', tip.id );
		help.append( icon, tip );
		lockLabel.after( help );
		lockHint?.remove();
	}
	const revision = document.createElement( 'p' );
	revision.className = 'wpe-ui-builder-workspace__revision';
	revision.setAttribute( 'aria-live', 'polite' );
	const refreshRevision = (): void => {
		const value = form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-revision' )?.value;
		const id = form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-id' )?.value;
		revision.textContent = id && value ? 'Revision: ' + value : 'Revisions: not saved yet';
	};
	form.addEventListener( 'change', refreshRevision );
	form.addEventListener( 'reset', () => window.setTimeout( refreshRevision ) );
	const dates = document.createElement( 'p' );
	dates.className = 'wpe-ui-builder-workspace__revision';
	dates.setAttribute( 'role', 'status' );
	dates.hidden = true;
	type RevisionBootstrap = { ajaxUrl?: string; ajaxAction?: string; routes?: { revisionInfo?: { type: string; nonce: string } } };
	let bootstrap: RevisionBootstrap = {};
	try {
		if ( registration ) bootstrap = JSON.parse( document.getElementById( registration.bootstrapId )?.textContent ?? '{}' ) as RevisionBootstrap;
	} catch { /* The existing revision number remains available. */ }
	const route = bootstrap.routes?.revisionInfo;
	const idInput = form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-id' );
	const revisionInput = form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-revision' );
	let lastKey = '';
	let requestNumber = 0;
	const refreshDates = async (): Promise< void > => {
		refreshRevision();
		const id = idInput?.value;
		const value = Number( revisionInput?.value );
		const key = id && Number.isInteger( value ) && value > 0 ? id + ':' + value : '';
		if ( key === lastKey ) return;
		lastKey = key;
		const request = ++requestNumber;
		dates.hidden = true;
		dates.textContent = '';
		if ( ! key || ! id || ! route || ! bootstrap.ajaxUrl || ! bootstrap.ajaxAction ) return;
		try {
			const body = new URLSearchParams( {
				action: bootstrap.ajaxAction,
				type: route.type,
				nonce: route.nonce,
				payload_json: JSON.stringify( { id, expected_revision: value } ),
			} );
			const response = await fetch( bootstrap.ajaxUrl, { method: 'POST', credentials: 'same-origin', body } );
			const envelope = await response.json() as { success?: boolean; data?: { created_at?: string; updated_at?: string; revision?: number; created_by?: string; updated_by?: string } };
			if ( request !== requestNumber ) return;
			const data = envelope.data;
			if ( ! response.ok || ! envelope.success || ! data?.created_at || ! data.updated_at || data.revision !== value ) throw new Error( 'Timestamps unavailable' );
			dates.replaceChildren();
			for ( const [ label, timestamp, author ] of [
				[ 'Created:', data.created_at, data.created_by ],
				[ 'Updated:', data.updated_at, data.updated_by ],
			] as const ) {
				dates.append( activityRow( label, timestamp, author ) );
			}
		} catch {
			if ( request !== requestNumber ) return;
			dates.textContent = 'Revision timestamps unavailable.';
		}
		dates.hidden = false;
	};
	const revisionObserver = new MutationObserver( () => { void refreshDates(); } );
	for ( const input of [ idInput, revisionInput ] ) {
		if ( input ) revisionObserver.observe( input, { attributes: true, attributeFilter: [ 'value' ] } );
	}
	form.addEventListener( 'change', () => { void refreshDates(); } );
	form.addEventListener( 'reset', () => window.setTimeout( () => { void refreshDates(); } ) );
	void refreshDates();
	if ( registration ) {
		const save = actions.querySelector( '#wpessential-' + prefix + '-save' );
		const refreshSaveLabel = (): void => {
			if ( save ) save.textContent = idInput?.value ? registration.save : registration.create;
		};
		form.addEventListener( 'change', refreshSaveLabel );
		idInput?.addEventListener( 'input', refreshSaveLabel );
		idInput?.addEventListener( 'change', refreshSaveLabel );
		refreshSaveLabel();
		new MutationObserver( refreshSaveLabel ).observe( form, { attributes: true, subtree: true, attributeFilter: [ 'value' ] } );
		const validate = actions.querySelector( '#wpessential-' + prefix + '-validate' );
		const cancel = actions.querySelector( '#wpessential-' + prefix + '-cancel' );
		const reset = document.createElement( 'button' );
		reset.type = 'button';
		reset.className = 'wpe-ui-button wpe-ui-button--secondary';
		reset.textContent = 'Reset to Default';
		reset.addEventListener( 'click', () => {
			registration.beforeReset?.( form );
			window.location.reload();
		} );
		// Preserve the original elements and listeners; primary action comes first.
		for ( const control of [ save, reset, validate, cancel ] ) {
			if ( control ) actions.append( control );
		}
	}
	actions.classList.add( 'wpe-ui-builder-workspace__publishing-actions' );
	const settings = document.createElement( 'div' );
	settings.className = 'wpe-ui-cpt-publishing-settings';
	const protection = lock?.querySelector( '.wpe-ui-field' );
	if ( status ) settings.append( status );
	if ( protection ) settings.append( protection );
	const note = form.querySelector( '[data-wpe-publishing-note]' );
	if ( note ) settings.append( note );
	lock?.remove();
	publishing.append( settings, actions );
	preferences.append( levels );
	if ( levelHint ) preferences.append( levelHint );
	activity.append( revision, dates );
	if ( registration ) {
		bindBuilderHistory( form, registration.prefix, activity, registration.bootstrapId );
		bindBuilderExport( form, registration.prefix, tools, registration.bootstrapId );
	} else {
		levels.hidden = !config.showLevels;
		preferences.hidden = !config.showLevels;
		form.addEventListener( 'wpe:builder-loaded', refreshRevision );
	}
	// An absent export route must not leave an empty tools card.
	tools.hidden = tools.childElementCount === 1;
	sidebar.append( preferences, publishing, activity, tools );

	const basics = document.createElement( 'section' );
	basics.dataset.wpeBuilderBasics = '';
	basics.dataset.wpeEditorDescription = config.basics;
	basics.dataset.wpeBuilderStep = heading.textContent?.trim() ?? 'Basics';
	let child: Element | null = heading;
	while ( child ) {
		const next: Element | null = child.nextElementSibling;
		basics.append( child );
		if ( child === basicsGrid ) break;
		child = next;
	}
	const editorHead = form.querySelector( ':scope > .wpe-ui-panel__head' );
	content.append( basics );
	const otherOptions = document.createElement( 'section' );
	otherOptions.className = 'wpe-ui-builder-workspace__other-options';
	const options = document.createElement( 'div' );
	options.className = 'wpe-ui-builder-workspace__options';
	const optionPanels = document.createElement( 'div' );
	optionPanels.className = 'wpe-ui-builder-workspace__option-panels';
	const navigation = document.createElement( 'section' );
	navigation.className = 'wpe-ui-builder-workspace__navigation wpe-ui-builder-workspace__card';
	navigation.dataset.wpeBuilderNav = prefix;
	navigation.dataset.wpeBuilderCard = 'navigation';
	const navigationTitle = document.createElement( 'h3' );
	navigationTitle.className = 'wpe-ui-builder__section';
	navigationTitle.textContent = 'Editor sections';
	navigation.append( navigationTitle );

	for ( const grid of form.querySelectorAll<HTMLElement>( '.wpessential-cpt-taxonomy-grid' ) ) {
		const search = document.createElement( 'input' );
		search.type = 'search'; search.className = 'wpe-ui-input wpe-ui-taxonomy-search';
		search.placeholder = 'Search taxonomies'; search.setAttribute( 'aria-label', 'Search taxonomies' );
		const choices = Array.from( grid.querySelectorAll<HTMLElement>( ':scope > .wpe-ui-check' ) );
		search.addEventListener( 'input', () => {
			const query = search.value.trim().toLocaleLowerCase();
			for ( const choice of choices ) choice.hidden = query !== '' && ! ( choice.textContent ?? '' ).toLocaleLowerCase().includes( query );
		} );
		grid.before( search );
	}

	const entries: Entry[] = [];
	const tierAttr = 'data-wpessential-' + prefix + '-tier-min';
	const workspaceAvailability = ( node: HTMLElement ): boolean => available( node );

	const addEntry = ( panel: HTMLElement, title: string ): void => {
		if ( ! title ) return;
		if ( title === 'Labels' || title === 'Customize labels' ) {
			for ( const action of panel.querySelectorAll( '[data-wpessential-taxonomy-label-reset], #wpessential-taxonomy-label-reset-all' ) ) action.remove();
			const panelHeading = headingOf( panel );
			if ( panelHeading && ! panelHeading.querySelector( '.wpessential-cpt-section-reset' ) ) {
				panelHeading.classList.add( 'wpessential-cpt-section-heading' );
				const resetSection = document.createElement( 'button' );
				resetSection.type = 'button';
				resetSection.className = 'wpe-ui-button wpe-ui-button--danger wpessential-cpt-section-reset';
				resetSection.textContent = 'Reset';
				resetSection.setAttribute( 'aria-label', 'Reset all Labels options to their defaults' );
				resetSection.addEventListener( 'click', ( event ) => {
					event.preventDefault();
					event.stopPropagation();
					for ( const select of panel.querySelectorAll< HTMLSelectElement >( 'select' ) ) select.value = Array.from( select.options ).find( ( option ) => option.defaultSelected )?.value ?? '';
					for ( const input of panel.querySelectorAll<HTMLInputElement>( 'input[type="checkbox"], input[type="radio"]' ) ) input.checked = input.defaultChecked;
					form.dispatchEvent( new Event( 'wpe:labels-reset' ) );
					panel.dispatchEvent( new Event( 'input', { bubbles: true } ) );
					panel.dispatchEvent( new Event( 'change', { bubbles: true } ) );
					form.dispatchEvent( new Event( 'change' ) );
				} );
				const regenerate = document.createElement( 'button' );
				regenerate.type = 'button';
				regenerate.className = 'wpe-ui-button wpe-ui-button--secondary wpessential-cpt-section-regenerate';
				regenerate.textContent = 'Regenerate';
				regenerate.setAttribute( 'aria-label', 'Regenerate missing labels' );
				regenerate.addEventListener( 'click', ( event ) => {
					event.preventDefault(); event.stopPropagation();
					form.dispatchEvent( new Event( 'wpe:labels-regenerate' ) );
					panel.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				} );
				panelHeading.append( regenerate, resetSection );
			}
		}
		const id = panel.id || 'wpessential-' + prefix + '-section-' + ( entries.length + 1 );
		panel.id = id;
		panel.dataset.wpeBuilderStep = title;
		panel.dataset.wpeBuilderSection = '';
		const accordion = panel instanceof HTMLDetailsElement ? panel : document.createElement( 'details' );
		if ( accordion !== panel ) {
			accordion.className = 'wpe-ui-builder-workspace__accordion';
			accordion.dataset.wpeBuilderAccordion = '';
			panel.before( accordion );
			accordion.append( panel );
			// Tier-gated fieldsets arrive hidden for the legacy layout. The shared accordion now owns tier visibility.
			panel.hidden = false;
		} else {
			accordion.classList.add( 'wpe-ui-builder-workspace__accordion' );
			accordion.dataset.wpeBuilderAccordion = '';
		}
		accordion.open = false;
		const summary = document.createElement( 'summary' );
		summary.className = 'wpe-ui-builder-workspace__summary';
		const visibleTitle = panel.dataset.wpeEditorTabTitle ?? title;
		const titleText = document.createElement( 'span' );
		titleText.className = 'wpe-ui-builder-workspace__summary-title';
		titleText.textContent = visibleTitle;
		titleText.setAttribute( 'role', 'heading' );
		titleText.setAttribute( 'aria-level', '3' );
		const chevron = document.createElement( 'span' );
		chevron.className = 'wpe-ui-builder-workspace__chevron';
		chevron.setAttribute( 'aria-hidden', 'true' );
		chevron.innerHTML = '<svg viewBox="0 0 20 20" focusable="false"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>';
		summary.append( chevron, titleText );
		const badge = document.createElement( 'span' );
		badge.className = 'wpe-ui-badge wpe-ui-badge--free wpe-ui-builder-workspace__count';
		badge.setAttribute( 'aria-hidden', 'true' );
		summary.append( badge );
		if ( accordion === panel ) {
			const existingSummary = panel.querySelector<HTMLElement>( ':scope > summary' );
			const oldDescription = panel.querySelector<HTMLElement>( ':scope > .wpe-ui-muted, :scope > p.description, :scope > p.wpe-ui-muted' );
			oldDescription?.remove();
			if ( existingSummary ) {
				const sectionActions = Array.from( existingSummary.querySelectorAll( '.wpessential-cpt-section-reset, .wpessential-cpt-section-regenerate' ) );
				const label = existingSummary.querySelector( 'strong' ) ?? existingSummary;
				label.textContent = visibleTitle;
				if ( label !== existingSummary ) {
					label.setAttribute( 'role', 'heading' );
					label.setAttribute( 'aria-level', '3' );
				}
				existingSummary.className = 'wpe-ui-builder-workspace__summary';
				existingSummary.append( badge, chevron );
				existingSummary.prepend( chevron );
				const actionGroup = document.createElement( 'span' );
				actionGroup.className = 'wpe-ui-builder-section-actions';
				actionGroup.append( ...sectionActions );
				if ( sectionActions.length ) badge.before( actionGroup );
			} else panel.prepend( summary );
		} else {
			const oldHeading = headingOf( panel );
			const oldDescription = panel.querySelector<HTMLElement>( ':scope > .wpe-ui-muted, :scope > p.description, :scope > p.wpe-ui-muted' );
			const sectionActions = Array.from( oldHeading?.querySelectorAll( '.wpessential-cpt-section-reset, .wpessential-cpt-section-regenerate' ) ?? [] );
			if ( oldHeading instanceof HTMLLegendElement ) {
				// Retain the fieldset's accessible group name after its visible
				// legend is represented by the surrounding disclosure summary.
				oldHeading.classList.add( 'screen-reader-text' );
			} else {
				oldHeading?.remove();
			}
			oldDescription?.remove();
			accordion.prepend( summary );
			const actionGroup = document.createElement( 'span' );
			actionGroup.className = 'wpe-ui-builder-section-actions';
			actionGroup.append( ...sectionActions );
			if ( sectionActions.length ) badge.before( actionGroup );
		}
		entries.push( { panel, accordion, badge } );
	};
	// Each setting group is an independent, collapsed section.

	// Both configurations emit the same flat section contract. Adapters never inject sections.
	for ( const node of Array.from( form.children ) ) {
		if ( ! ( node instanceof HTMLElement ) || node.matches( 'input[type="hidden"]' ) ) continue;
		optionPanels.append( node );
		if ( node.hasAttribute( 'data-wpe-editor-section' ) ) addEntry( node, groupTitle( node ) );
	}
	options.classList.add( 'wpe-ui-builder-workspace__accordions' );
	options.append( navigation, optionPanels );
	otherOptions.append( options );
	content.append( otherOptions );
	const rail = document.createElement( 'div' );
	rail.className = 'wpe-ui-builder-workspace__rail';
	rail.append( sidebar );
	if ( editorHead ) {
		const column = document.createElement( 'div' );
		column.className = 'wpe-ui-cpt-main-column';
		column.append( editorHead, content );
		layout.append( column, rail );
	} else layout.append( content, rail );
	form.append( layout );
	if ( config.validation ) bindBuilderReport( form, prefix );
	bindBuilderHelp( form );
	if ( registration ) bindBuilderDescriptions( form, registration.prefix, registration.subject );

	bindSchemaVisibility( form );

	const rank = (): number => {
		const active = levels.querySelector( 'input:checked' )?.getAttribute( 'data-wpessential-' + prefix + '-tier' ) ?? 'essential';
		return LEVEL_RANK[ active ] ?? 0;
	};
	const available = ( node: HTMLElement ): boolean => {
		if ( ! schemaVisible( node, form ) ) return false;
		const dependency = node.closest<HTMLElement>( '[data-wpe-editor-visible-when]' )?.dataset.wpeEditorVisibleWhen;
		if ( dependency && ! form.querySelector<HTMLInputElement>( '#' + CSS.escape( dependency ) )?.checked ) return false;
		for ( let parent: HTMLElement | null = node; parent && parent !== form; parent = parent.parentElement ) {
			const min = parent.getAttribute( tierAttr );
			if ( min && ( LEVEL_RANK[ min ] ?? 0 ) > rank() ) return false;
		}
		return true;
	};
	const count = ( entry: Entry ): number => {
		const radios = new Set< string >();
		return Array.from( entry.panel.querySelectorAll< HTMLElement >( OPTIONS ) ).filter( ( control ) => {
			if ( ! available( control ) || control.closest( '.wpessential-cpt-custom-support, [data-wpessential-cpt-editor-notes-wrap][hidden]' ) ) return false;
			if ( control instanceof HTMLInputElement && control.type === 'radio' && control.name ) {
				if ( radios.has( control.name ) ) return false;
				radios.add( control.name );
			}
			return true;
		} ).length;
	};
	const refresh = (): void => {
		for ( const entry of entries ) {
			const total = count( entry );
			const nextCount = String( total );
			if ( entry.badge.textContent !== nextCount ) entry.badge.textContent = nextCount;
			entry.accordion.hidden = ! workspaceAvailability( entry.panel );
		}
	};
	// Loading a revision assigns values without firing native input or change events.
	form.addEventListener( 'wpe:builder-loaded', () => {
		bindSchemaVisibility( form );
		refresh();
	} );
	form.addEventListener( 'wpe:builder-level', refresh );
	form.addEventListener( 'change', refresh );
	const syncMenuIconPicker = (): void => {
		const source = form.querySelector<HTMLInputElement>( '[name="wpessential-cpt-menu-icon-source"]:checked' )?.value;
		const dashicons = form.querySelector<HTMLElement>( '.wpessential-cpt-menu-icon-picker__dashicons' );
		const mediaPanel = form.querySelector<HTMLElement>( '.wpessential-cpt-menu-icon-picker__media' );
		const iconValue = form.querySelector<HTMLInputElement>( '[data-wpessential-cpt-opt="menu_icon"]' )?.value ?? '';
		const mediaValue = form.querySelector<HTMLInputElement>( '[data-wpessential-menu-icon-media]' )?.value.trim() ?? '';
		const preview = form.querySelector<HTMLElement>( '.wpessential-cpt-menu-icon-picker__media-preview' );
		const previewImage = preview?.querySelector<HTMLImageElement>( 'img' );
		const previewText = preview?.querySelector<HTMLElement>( 'span' );
		if ( dashicons ) dashicons.hidden = source !== 'dashicon';
		if ( mediaPanel ) mediaPanel.hidden = source !== 'media';
		for ( const button of form.querySelectorAll<HTMLButtonElement>( '[data-wpessential-dashicon]' ) ) {
			button.setAttribute( 'aria-pressed', String( source === 'dashicon' && button.dataset.wpessentialDashicon === ( iconValue === '' ? 'dashicons-admin-post' : iconValue ) ) );
		}
		if ( preview && previewImage ) {
			let safeUrl = '';
			try {
				const parsed = new URL( mediaValue );
				if ( parsed.protocol === 'http:' || parsed.protocol === 'https:' ) safeUrl = parsed.href;
			} catch { /* Keep the empty preview for an invalid URL. */ }
			preview.hidden = source !== 'media';
			if ( ( previewImage.getAttribute( 'src' ) ?? '' ) === safeUrl ) return;
			previewImage.hidden = true;
			if ( previewText ) previewText.textContent = safeUrl ? 'Loading preview…' : 'No image selected';
			previewImage.onload = () => {
				previewImage.hidden = false;
				if ( previewText ) previewText.textContent = '';
			};
			previewImage.onerror = () => {
				previewImage.hidden = true;
				if ( previewText ) previewText.textContent = 'Image preview unavailable';
			};
			if ( safeUrl ) previewImage.src = safeUrl;
			else previewImage.removeAttribute( 'src' );
		}
	};
	form.addEventListener( 'change', syncMenuIconPicker );
	for ( const button of form.querySelectorAll<HTMLButtonElement>( '[data-wpessential-dashicon]' ) ) {
		button.addEventListener( 'click', () => {
			const target = form.querySelector<HTMLInputElement>( '[data-wpessential-cpt-opt="menu_icon"]' );
			const mediaInput = form.querySelector<HTMLInputElement>( '[data-wpessential-menu-icon-media]' );
			const dashiconSource = form.querySelector<HTMLInputElement>( '[name="wpessential-cpt-menu-icon-source"][value="dashicon"]' );
			if ( dashiconSource ) dashiconSource.checked = true;
			if ( target ) target.value = button.dataset.wpessentialDashicon ?? '';
			if ( mediaInput ) mediaInput.value = '';
			for ( const choice of form.querySelectorAll<HTMLButtonElement>( '[data-wpessential-dashicon]' ) ) choice.setAttribute( 'aria-pressed', String( choice === button ) );
			syncMenuIconPicker();
			form.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		} );
	}
	form.querySelector<HTMLInputElement>( '[data-wpessential-menu-icon-media]' )?.addEventListener( 'input', () => {
		const mediaSource = form.querySelector<HTMLInputElement>( '[name="wpessential-cpt-menu-icon-source"][value="media"]' );
		if ( mediaSource ) mediaSource.checked = true;
		syncMenuIconPicker();
	} );
	syncMenuIconPicker();
	form.querySelector<HTMLButtonElement>( '#wpessential-cpt-menu-icon-choose' )?.addEventListener( 'click', () => {
		const media = (window as unknown as { wp?: { media?: ( options: Record<string, unknown> ) => { on: ( event: string, callback: () => void ) => void; open: () => void; state: () => { get: ( key: string ) => { first: () => { toJSON: () => { url?: string } } | undefined } } } } }).wp?.media;
		const input = form.querySelector<HTMLInputElement>( '[data-wpessential-menu-icon-media]' );
		if ( !media || !input ) return;
		const frame = media( { title: 'Choose menu icon', library: { type: [ 'image/svg+xml', 'image/png', 'image/jpeg', 'image/webp' ] }, button: { text: 'Use this icon' }, multiple: false } );
		frame.on( 'select', () => { input.value = frame.state().get( 'selection' ).first()?.toJSON().url ?? ''; input.dispatchEvent( new Event( 'input', { bubbles: true } ) ); } );
		frame.open();
	} );
	form.addEventListener( 'reset', () => window.setTimeout( refresh ) );
	refresh();
	// Native constraints and setting search must reveal a hidden panel before focusing.
	const reveal = ( control: Element ): void => {
		const entry = entries.find( ( item ) => item.panel.contains( control ) );
		if ( form.classList.contains( 'is-wizard' ) ) {
			form.querySelector< HTMLInputElement >( '.wpe-ui-wizard-switch input' )?.click();
		}
		if ( ! entry ) return;
		if ( ! available( entry.panel ) ) {
			const min = entry.panel.closest( '[' + tierAttr + ']' )?.getAttribute( tierAttr );
			if ( min ) levels.querySelector< HTMLInputElement >( '[data-wpessential-' + prefix + '-tier="' + min + '"]' )?.click();
		}
		entry.accordion.open = true;
		entry.accordion.scrollIntoView( { behavior: 'smooth', block: 'nearest' } );
	};
	form.addEventListener( 'wpe:builder-reveal', ( event ) => {
		if ( event.target instanceof Element ) reveal( event.target );
	} );
	let invalidCycle = false;
	form.addEventListener( 'invalid', ( event ) => {
		if ( invalidCycle || ! ( event.target instanceof Element ) ) return;
		invalidCycle = true;
		reveal( event.target );
		queueMicrotask( () => { invalidCycle = false; } );
	}, true );
	// Linked post-type discovery can add/remove controls after the initial render.
	new MutationObserver( ( records ) => {
		if ( records.some( ( record ) => record.type === 'childList' && ( record.addedNodes.length || record.removedNodes.length ) && record.target instanceof Element && record.target.closest( '[data-wpe-builder-section]' ) ) ) refresh();
	} ).observe( content, { childList: true, subtree: true } );
	refresh();
	for ( const setting of config.preferences ?? [] ) {
		const { label, toggle } = preferenceSwitch( prefix, setting );
		const apply = () => config.onPreference?.( setting.key, toggle.checked );
		toggle.addEventListener( 'change', apply );
		preferences.append( label );
		apply();
	}
	if ( config.wizard ) bindWizard( form, { prefix } );
}
