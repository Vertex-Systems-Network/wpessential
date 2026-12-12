import { bindExistingEditor } from './core/existing-editor';
import './taxonomy';
import { revealBuilderReport } from './core/builder-polish';
import { bindBuilderWorkspace } from './core/builder-workspace';
import { icon } from './core/controls';
import { bindCounters } from './core/counter';
import { bindDependencies } from './core/dependencies';
import { bindKeyFromName, bindLevels, refreshLevel } from './core/levels';
import { BULK_ACTIONS, LIFECYCLE_VIEWS, lifecycleActionApplies, type LifecycleAction, markRow, rowActions, runLifecycle } from './core/lifecycle';
import { statusCell } from './core/status-pill';
import { enhanceTable } from './core/table';
import { bindWizard } from './core/wizard';
import { bindCptDefaults } from './cpt-defaults';
import {
	ADVANCED_KEYS,
	CPT_DEPENDENCIES,
	bindCptCapabilityFields,
	collectAdvanced,
	collectTaxonomies,
	fillAdvanced,
} from './cpt-options';
import { collectSupportArguments, fillSupportArguments, renderSupportArgumentSchemas, type SupportArgumentSchema } from './cpt-support-arguments';
import { bindCptUiImport } from './cptui-import';
import { duplicatePayload } from './core/duplicate';
import './admin.scss';

type BootstrapRecord = Record< string, unknown >;
type CptPayload = Record< string, unknown >;

type CptDefinition = {
	id: string;
	status: string;
	revision: number;
	payload: CptPayload;
};

type CptRoute = {
	type: string;
	nonce: string;
};

type CptValidationIssue = {
	id: string;
	severity: string;
	field: string;
	message: string;
};

type CptValidationReport = {
	valid: boolean;
	issues: CptValidationIssue[];
	candidate: {
		post_type_key: string | null;
	};
	effective_args: Record< string, unknown > | null;
};

type CptBootstrap = {
	surface: 'custom-post-types';
	ajaxUrl: string;
	ajaxAction: string;
	routes: {
		list: CptRoute;
		validate: CptRoute;
		save: CptRoute;
		status: CptRoute;
		delete?: CptRoute;
		trash?: CptRoute;
		restore?: CptRoute;
		lock?: CptRoute;
		importPreview?: CptRoute;
		importCommit?: CptRoute;
	};
	definitions: CptDefinition[];
	registeredPostTypeKeys?: string[];
	supportArgumentSchemas: SupportArgumentSchema[];
	/** Which page this is: the list or the Add/Edit editor. */
	view: 'list' | 'editor';
	listUrl: string;
	editorUrl: string;
};

type AjaxEnvelope = {
	success: boolean;
	data?: unknown;
	error?: {
		code?: string;
		message?: string;
	};
};

type CptEditorRequest = {
	id: string;
	revision: number;
	payload: CptPayload;
	status: string;
};

function isBootstrapRecord( value: unknown ): value is BootstrapRecord {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

function isStringValue( value: unknown ): value is string {
	return typeof value === 'string';
}

function isCptDefinition( value: unknown ): value is CptDefinition {
	if ( ! isBootstrapRecord( value ) ) {
		return false;
	}

	return (
		typeof value.id === 'string' &&
		typeof value.status === 'string' &&
		typeof value.revision === 'number' &&
		Number.isInteger( value.revision ) &&
		isBootstrapRecord( value.payload )
	);
}

function isCptRoute( value: unknown ): value is CptRoute {
	return (
		isBootstrapRecord( value ) &&
		typeof value.type === 'string' &&
		typeof value.nonce === 'string'
	);
}

function isCptValidationIssue( value: unknown ): value is CptValidationIssue {
	return (
		isBootstrapRecord( value ) &&
		typeof value.id === 'string' &&
		typeof value.severity === 'string' &&
		typeof value.field === 'string' &&
		typeof value.message === 'string'
	);
}

function parseCptValidationReport(
	value: unknown
): CptValidationReport | null {
	if (
		! isBootstrapRecord( value ) ||
		typeof value.valid !== 'boolean' ||
		! Array.isArray( value.issues ) ||
		! value.issues.every( isCptValidationIssue ) ||
		! isBootstrapRecord( value.candidate )
	) {
		return null;
	}

	const key = value.candidate.post_type_key;
	if ( key !== null && typeof key !== 'string' ) {
		return null;
	}

	return {
		valid: value.valid,
		issues: value.issues,
		candidate: { post_type_key: key },
		effective_args: isBootstrapRecord( value.effective_args )
			? value.effective_args
			: null,
	};
}

function parseCptBootstrap( value: unknown ): CptBootstrap | null {
	if (
		! isBootstrapRecord( value ) ||
		value.surface !== 'custom-post-types'
	) {
		return null;
	}
	if (
		typeof value.ajaxUrl !== 'string' ||
		typeof value.ajaxAction !== 'string' ||
		! isBootstrapRecord( value.routes ) ||
		! isCptRoute( value.routes.list ) ||
		! isCptRoute( value.routes.validate ) ||
		! isCptRoute( value.routes.save ) ||
		! isCptRoute( value.routes.status ) ||
		! Array.isArray( value.definitions ) ||
		! value.definitions.every( isCptDefinition )
	) {
		return null;
	}

	return {
		surface: 'custom-post-types',
		ajaxUrl: value.ajaxUrl,
		ajaxAction: value.ajaxAction,
		routes: {
			list: value.routes.list,
			validate: value.routes.validate,
			save: value.routes.save,
			status: value.routes.status,
			...( isCptRoute( value.routes.delete ) ? { delete: value.routes.delete } : {} ),
			...( isCptRoute( value.routes.trash ) ? { trash: value.routes.trash } : {} ),
			...( isCptRoute( value.routes.restore ) ? { restore: value.routes.restore } : {} ),
			...( isCptRoute( value.routes.lock ) ? { lock: value.routes.lock } : {} ),
			...( isCptRoute( value.routes.importPreview ) ? { importPreview: value.routes.importPreview } : {} ),
			...( isCptRoute( value.routes.importCommit ) ? { importCommit: value.routes.importCommit } : {} ),
		},
		definitions: value.definitions,
		supportArgumentSchemas: Array.isArray( value.supportArgumentSchemas )
			? value.supportArgumentSchemas as SupportArgumentSchema[]
			: [],
		view: value.view === 'list' ? 'list' : 'editor',
		listUrl: typeof value.listUrl === 'string' ? value.listUrl : '',
		editorUrl: typeof value.editorUrl === 'string' ? value.editorUrl : '',
	};
}

/** Editor URL for one definition (the list's Edit links). */
function cptEditorUrl( bootstrap: CptBootstrap, id: string ): string {
	const url = new URL( bootstrap.editorUrl || window.location.href, window.location.href );
	url.searchParams.set( 'definition', id );
	return url.toString();
}

/** Keeps the address bar on the definition being edited, so a reload stays on it. */
function rememberEditedDefinition( id: string ): void {
	const url = new URL( window.location.href );
	if ( id === '' ) {
		url.searchParams.delete( 'definition' );
	} else {
		url.searchParams.set( 'definition', id );
	}
	window.history.replaceState( null, '', url );
}

function bootRuntimeObservatory(
	root: HTMLElement,
	payload: BootstrapRecord
): void {
	root.dataset.wpessentialEnhanced = 'ready';
	window.dispatchEvent(
		new CustomEvent( 'wpessential:admin-ready', {
			detail: {
				surface:
					root.dataset.wpessentialSurface ?? 'runtime-observatory',
				payload,
			},
		} )
	);
}

function textInput( id: string ): HTMLInputElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLInputElement ? element : null;
}

function selectInput( id: string ): HTMLSelectElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLSelectElement ? element : null;
}

function buttonInput( id: string ): HTMLButtonElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLButtonElement ? element : null;
}

function cptFieldValue( field: string ): string {
	const input = document.querySelector< HTMLInputElement | HTMLTextAreaElement >(
		`[data-wpessential-cpt-field="${ field }"]`
	);
	return input?.value.trim() ?? '';
}

function setCptFieldValue( field: string, value: unknown ): void {
	const input = document.querySelector< HTMLInputElement | HTMLTextAreaElement >(
		`[data-wpessential-cpt-field="${ field }"]`
	);
	if ( input ) {
		input.value = typeof value === 'string' ? value : '';
	}
}

function boolInput( id: string ): boolean {
	return textInput( id )?.checked ?? false;
}

function setBoolInput( id: string, value: unknown, fallback = false ): void {
	const input = textInput( id );
	if ( input ) {
		input.checked = typeof value === 'boolean' ? value : fallback;
	}
}

function supportInputs(): HTMLInputElement[] {
	return Array.from(
		document.querySelectorAll< HTMLInputElement >(
			'[data-wpessential-cpt-support]'
		)
	);
}

function visibleSupportKeys(): string[] {
	return supportInputs()
		.map( ( input ) => input.dataset.wpessentialCptSupport ?? '' )
		.filter( ( value ) => value !== '' );
}

function supportValues(): string[] {
	return supportInputs()
		.filter( ( input ) => input.checked )
		.map( ( input ) => input.dataset.wpessentialCptSupport ?? '' )
		.filter( ( value ) => value !== '' );
}

function editorNotesEnabled(): boolean {
	return document.querySelector<HTMLInputElement>( '[data-wpessential-cpt-editor-notes]' )?.checked ?? false;
}

function refreshEditorNotesVisibility(): void {
	const editor = document.querySelector<HTMLInputElement>( '[data-wpessential-cpt-support="editor"]' );
	const notes = document.querySelector<HTMLElement>( '[data-wpessential-cpt-editor-notes-wrap]' );
	if ( notes ) notes.hidden = ! ( editor?.checked ?? false );
}

function customSupportValues(): string[] {
	return Array.from( document.querySelectorAll<HTMLInputElement>( '[data-wpe-custom-support]' ) ).filter( ( input ) => input.checked ).map( ( input ) => input.dataset.wpeCustomSupport ?? '' ).filter( Boolean );
}

function renderCustomSupports( values: string[], descriptions: unknown = {} ): void {
	const list = document.querySelector<HTMLElement>( '[data-wpessential-cpt-custom-support-list]' );
	if ( ! list ) return;
	list.replaceChildren();
	const notes = descriptions && typeof descriptions === 'object' ? descriptions as Record<string, unknown> : {};
	for ( const feature of values ) {
		const description = Object.hasOwn( notes, feature ) ? notes[ feature ] : undefined;
		appendCustomSupport( list, feature, typeof description === 'string' ? description : '' );
	}
}

function appendCustomSupport( list: HTMLElement, feature: string, description: string ): void {
	const row = document.createElement( 'div' );
	row.className = 'wpessential-cpt-custom-support__entry';
	const label = feature.replace( /[-_]+/g, ' ' ).replace( /\b\w/g, ( character ) => character.toUpperCase() );
	const copy = document.createElement( 'div' );
	const check = document.createElement( 'label' );
	check.className = 'wpe-ui-check';
	const checkbox = document.createElement( 'input' );
	checkbox.type = 'checkbox';
	checkbox.checked = true;
	checkbox.dataset.wpeCustomSupport = feature;
	checkbox.setAttribute( 'aria-label', label );
	const name = document.createElement( 'span' );
	name.textContent = label;
	check.append( checkbox, name );
	copy.append( check );
	if ( description ) {
		const note = document.createElement( 'p' );
		note.id = `wpessential-cpt-support-description-${ feature }`;
		note.className = 'wpe-ui-builder-option-description';
		note.textContent = description;
		checkbox.setAttribute( 'aria-describedby', note.id );
		checkbox.dataset.wpeSupportDescription = description;
		copy.append( note );
	}
	const remove = document.createElement( 'button' );
	remove.type = 'button';
	remove.className = 'wpe-ui-button wpe-ui-button--danger wpe-ui-button--sm';
	remove.textContent = 'Remove';
	remove.setAttribute( 'aria-label', `Remove ${ label } support` );
	remove.addEventListener( 'click', () => {
		row.remove();
		list.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		buttonInput( 'wpessential-cpt-custom-support-add' )?.focus();
	} );
	row.append( copy, remove );
	list.append( row );
}

function bindCustomSupports(): void {
	const input = textInput( 'wpessential-cpt-custom-support-name' );
	const description = textInput( 'wpessential-cpt-custom-support-description' );
	const list = document.querySelector<HTMLElement>( '[data-wpessential-cpt-custom-support-list]' );
	const button = buttonInput( 'wpessential-cpt-custom-support-add' );
	button?.addEventListener( 'click', () => {
		const value = input?.value.trim().toLowerCase().replace( /[^a-z0-9_-]+/g, '_' ).replace( /^[^a-z]+/, '' );
		if ( ! input || ! value || ! list || list.querySelector( `[data-wpe-custom-support="${ CSS.escape( value ) }"]` ) ) return;
		appendCustomSupport( list, value, description?.value.trim() ?? '' );
		input.value = '';
		if ( description ) description.value = '';
		list.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	} );
	for ( const input of supportInputs() ) input.addEventListener( 'change', refreshEditorNotesVisibility );
	refreshEditorNotesVisibility();
}

function setSupportValues( value: unknown ): void {
	const supports = Array.isArray( value )
		? value.filter( ( item ): item is string => typeof item === 'string' )
		: [ 'title', 'editor' ];
	for ( const input of supportInputs() ) {
		input.checked = supports.includes(
			input.dataset.wpessentialCptSupport ?? ''
		);
	}
	refreshEditorNotesVisibility();
}

function setNotice( message: string, error = false ): void {
	const notice = document.getElementById( 'wpessential-cpt-notice' );
	if ( ! ( notice instanceof HTMLElement ) ) {
		return;
	}
	const paragraph = notice.querySelector( 'p' );
	if ( paragraph ) {
		paragraph.textContent = message;
	}
	notice.hidden = message === '';
	notice.classList.toggle( 'notice-error', error );
	notice.classList.toggle( 'notice-success', ! error && message !== '' );
}

function clearValidationReport(): void {
	const report = document.getElementById( 'wpessential-cpt-validation' );
	if ( report instanceof HTMLElement ) {
		report.hidden = true;
		report.classList.remove(
			'notice',
			'notice-error',
			'notice-warning',
			'notice-success'
		);
	}
}

function renderValidationReport( report: CptValidationReport ): void {
	const container = document.getElementById( 'wpessential-cpt-validation' );
	if ( ! ( container instanceof HTMLElement ) ) {
		return;
	}
	const summary = container.querySelector(
		'[data-wpessential-cpt-validation-summary]'
	);
	const issues = container.querySelector(
		'[data-wpessential-cpt-validation-issues]'
	);
	if (
		! ( summary instanceof HTMLElement ) ||
		! ( issues instanceof HTMLElement )
	) {
		return;
	}

	issues.replaceChildren();
	for ( const issue of report.issues ) {
		const item = document.createElement( 'li' );
		const severity = issue.severity.replaceAll( '_', ' ' );
		item.textContent = `${ severity }: ${ issue.message }`;
		item.dataset.wpessentialCptValidationSeverity = issue.severity;
		issues.append( item );
	}

	const warningCount = report.issues.filter(
		( issue ) => issue.severity !== 'blocked'
	).length;
	if ( report.valid ) {
		summary.textContent =
			warningCount === 0
				? 'Validation passed. No blocking issues found.'
				: `Validation passed with ${ warningCount } warning or informational item(s).`;
	} else {
		const blockedCount = report.issues.filter(
			( issue ) => issue.severity === 'blocked'
		).length;
		summary.textContent = `Validation blocked by ${ blockedCount } issue(s). Resolve them before saving.`;
	}

	const argsWrap = container.querySelector< HTMLElement >(
		'[data-wpessential-cpt-effective-args-wrap]'
	);
	const args = container.querySelector< HTMLElement >(
		'[data-wpessential-cpt-effective-args]'
	);
	if ( argsWrap && args ) {
		argsWrap.hidden = report.effective_args === null;
		args.textContent =
			report.effective_args === null
				? ''
				: JSON.stringify( report.effective_args, null, 2 );
	}

	container.hidden = false;
	container.classList.add( 'notice' );
	container.classList.toggle( 'notice-error', ! report.valid );
	container.classList.toggle(
		'notice-warning',
		report.valid && report.issues.length > 0
	);
	container.classList.toggle(
		'notice-success',
		report.valid && report.issues.length === 0
	);
}

async function postCptRoute(
	bootstrap: CptBootstrap,
	route: CptRoute,
	payload: CptPayload
): Promise< unknown > {
	const body = new URLSearchParams();
	body.set( 'action', bootstrap.ajaxAction );
	body.set( 'type', route.type );
	body.set( 'nonce', route.nonce );
	body.set( 'payload_json', JSON.stringify( payload ) );

	const response = await fetch( bootstrap.ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
		},
		body: body.toString(),
	} );
	const value: unknown = await response.json();
	if ( ! isBootstrapRecord( value ) || typeof value.success !== 'boolean' ) {
		throw new Error( 'WPEssential returned an invalid AJAX response.' );
	}
	const envelope = value as AjaxEnvelope;
	if ( ! response.ok || ! envelope.success ) {
		throw new Error(
			envelope.error?.message ??
				'The requested change could not be completed.'
		);
	}
	return envelope.data;
}

function createCell( text: string ): HTMLTableCellElement {
	const cell = document.createElement( 'td' );
	cell.textContent = text;
	return cell;
}

function listingCell( text: string, column: string ): HTMLTableCellElement {
	const cell = createCell(text);
	cell.dataset.wpeColumn = column;
	return cell;
}

/** Post type key => attached taxonomy labels, printed by the PHP list. */
function cptTaxonomyLabels(): Record< string, string > {
	const raw = document.getElementById( 'wpessential-cpt-table' )?.dataset
		.wpessentialCptTaxonomies;
	try {
		const parsed: unknown = raw ? JSON.parse( raw ) : {};
		return parsed && typeof parsed === 'object' && ! Array.isArray( parsed )
			? ( parsed as Record< string, string > )
			: {};
	} catch {
		return {};
	}
}

function cptTaxonomyLinkMap(): Record<string, Array<{label:string;url:string;count:number}>> {
	const raw = document.getElementById( 'wpessential-cpt-table' )?.dataset.wpessentialCptTaxonomyLinks;
	try { const value: unknown = raw ? JSON.parse( raw ) : {}; return value && typeof value === 'object' ? value as Record<string, Array<{label:string;url:string;count:number}>> : {}; } catch { return {}; }
}

function taxonomyCell( key: string ): HTMLTableCellElement {
	const cell = listingCell( '', 'taxonomies' );
	const links = cptTaxonomyLinkMap()[ key ] ?? [];
	for ( const [ index, item ] of links.entries() ) {
		if ( index ) cell.append( document.createTextNode( ', ' ) );
		const wrapper = document.createElement( 'span' ); wrapper.className = 'wpe-ui-link-tooltip';
		const anchor = document.createElement( 'a' ); anchor.href = item.url; anchor.textContent = item.label; anchor.setAttribute( 'aria-describedby', `wpe-taxonomy-count-${key}-${index}` );
		const tip = document.createElement( 'span' ); tip.id = `wpe-taxonomy-count-${key}-${index}`; tip.setAttribute( 'role', 'tooltip' ); tip.textContent = `${ item.count } ${ item.count === 1 ? 'term' : 'terms' }`;
		wrapper.append( anchor, tip ); cell.append( wrapper );
	}
	if ( ! links.length ) cell.textContent = cptTaxonomyLabels()[ key ] ?? '';
	return cell;
}

function renderCptRows( definitions: CptDefinition[] ): void {
	const rows = document.getElementById( 'wpessential-cpt-rows' );
	if ( ! ( rows instanceof HTMLTableSectionElement ) ) {
		return;
	}
	// WordPress, theme and plugin rows come from the server; keep them after ours on every re-render.
	const existing = Array.from( rows.querySelectorAll< HTMLTableRowElement >( '[data-wpe-existing]' ) );
	rows.replaceChildren();
	queueMicrotask( () => rows.append( ...existing ) );

	if ( definitions.length === 0 && existing.length === 0 ) {
		const row = document.createElement( 'tr' );
		row.dataset.wpessentialCptEmpty = '';
		const cell = createCell(
			'No custom post types have been created yet.'
		);
		cell.colSpan = 11;
		row.append( cell );
		rows.append( row );
		return;
	}

	for ( const definition of definitions ) {
		const row = document.createElement( 'tr' );
		row.dataset.wpessentialCptRow = definition.id;
		const name =
			typeof definition.payload.name === 'string'
				? definition.payload.name
				: '';
		const key =
			typeof definition.payload.post_type_key === 'string'
				? definition.payload.post_type_key
				: '';

		const locked = definition.payload.locked === true;
		const nameCell = listingCell( name, 'name' );
		nameCell.tabIndex = 0;
		const title = document.createElement('strong');
		title.textContent = name;
		nameCell.replaceChildren(title);
		if ( definition.status === 'disabled' ) {
			const inactive = document.createElement('span');
			inactive.className = 'wpe-ui-inactive-badge';
			inactive.innerHTML = icon('eye-off',16);
			inactive.append(document.createTextNode('Inactive'));
			nameCell.append(document.createElement('br'),inactive);
		}
		if ( locked ) {
			const badge = document.createElement( 'span' );
			badge.className = 'wpe-ui-lock-badge';
			badge.textContent = 'Locked';
			nameCell.append( ' ', badge );
		}
		nameCell.append(rowActions(definition));
		const countsRaw = document.getElementById('wpessential-cpt-table')?.dataset.wpessentialCptCounts;
		let counts: Record<string, number> = {};
		try { counts = countsRaw ? JSON.parse(countsRaw) as Record<string, number> : {}; } catch {}
		const status = statusCell(definition.status);
		status.dataset.wpeColumn='status';
		row.append(
			nameCell,
			listingCell(typeof definition.payload.description === 'string' ? definition.payload.description : '', 'description'),
			listingCell(key, 'key'),
			taxonomyCell( key ),
			listingCell('—', 'fields'),
			listingCell(String(counts[key] ?? 0), 'posts'),
			listingCell(String(definition.revision), 'revision'),
			listingCell(typeof (definition as unknown as {created_by?: unknown}).created_by === 'string' ? (definition as unknown as {created_by:string}).created_by : '—', 'by'),
			status,
			listingCell(typeof (definition as unknown as {updated_at?: unknown}).updated_at === 'string' ? (definition as unknown as {updated_at:string}).updated_at : '—', 'date'),
			listingCell(typeof (definition as unknown as {created_at?: unknown}).created_at === 'string' ? (definition as unknown as {created_at:string}).created_at : '—', 'created')
		);
		markRow( row, definition );
		rows.append( row );
	}
}

function resetCptForm(): void {
	const form = document.getElementById( 'wpessential-cpt-form' );
	if ( form instanceof HTMLFormElement ) {
		form.reset();
	}
	const id = textInput( 'wpessential-cpt-id' );
	const revision = textInput( 'wpessential-cpt-revision' );
	const key = textInput( 'wpessential-cpt-key' );
	if ( id ) {
		id.value = '';
		id.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}
	if ( revision ) {
		revision.value = '';
	}
	if ( key ) {
		key.readOnly = false;
		key.removeAttribute( 'aria-description' );
	}
	setSupportValues( [ 'title', 'editor' ] );
	renderCustomSupports( [] );
	const notes = document.querySelector<HTMLInputElement>( '[data-wpessential-cpt-editor-notes]' ); if ( notes ) notes.checked = false;
	fillAdvanced( {} );
	refreshLevel( 'cpt' );
	// Values filled in by script: re-check dependencies.
	document
		.getElementById( 'wpessential-cpt-form' )
		?.dispatchEvent( new Event( 'change' ) );
	const status = selectInput( 'wpessential-cpt-status' );
	if ( status ) {
		status.value = 'published';
	}
	const title = document.getElementById( 'wpessential-cpt-editor-title' );
	if ( title ) {
		title.textContent = 'Add custom post type';
	}
	const cancel = buttonInput( 'wpessential-cpt-cancel' );
	if ( cancel ) {
		cancel.hidden = true;
	}
	clearValidationReport();
}

function editCptDefinition( definition: CptDefinition, supportSchemas: SupportArgumentSchema[] ): void {
	const id = textInput( 'wpessential-cpt-id' );
	const revision = textInput( 'wpessential-cpt-revision' );
	const key = textInput( 'wpessential-cpt-key' );
	if ( id ) {
		id.value = definition.id;
		id.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}
	if ( revision ) {
		revision.value = String( definition.revision );
	}
	setCptFieldValue( 'post_type_key', definition.payload.post_type_key );
	setCptFieldValue( 'name', definition.payload.name );
	setCptFieldValue( 'singular_name', definition.payload.singular_name );
	setCptFieldValue( 'description', definition.payload.description );
	setBoolInput( 'wpessential-cpt-public', definition.payload.public, true );
	setBoolInput(
		'wpessential-cpt-rest',
		definition.payload.show_in_rest,
		true
	);
	setBoolInput(
		'wpessential-cpt-hierarchical',
		definition.payload.hierarchical
	);
	const archiveValue = definition.payload.has_archive;
	setBoolInput(
		'wpessential-cpt-archive',
		typeof archiveValue === 'string' ? true : archiveValue
	);
	setSupportValues( definition.payload.supports );
	renderCustomSupports( Array.isArray( definition.payload.custom_supports ) ? definition.payload.custom_supports.filter( isStringValue ) : [], definition.payload.custom_support_descriptions );
	const notes = document.querySelector<HTMLInputElement>( '[data-wpessential-cpt-editor-notes]' );
	const supportArgs = definition.payload.support_arguments;
	if ( notes ) notes.checked = isBootstrapRecord( supportArgs ) && supportArgs.editor_notes === true || ( definition.payload.supports as unknown[] | undefined )?.some( ( support ) => typeof support === 'object' && support !== null && 'editor' in support && (support as {editor?:{notes?:boolean}}).editor?.notes === true ) === true;
	fillSupportArguments( definition.payload.support_arguments, supportSchemas );
	const protection = selectInput( 'wpessential-cpt-locked' );
	if ( protection ) protection.value = definition.payload.locked === true ? 'locked' : '';
	fillAdvanced( definition.payload );
	refreshLevel( 'cpt' );
	// Values filled in by script: re-check dependencies.
	document
		.getElementById( 'wpessential-cpt-form' )
		?.dispatchEvent( new Event( 'change' ) );
	const status = selectInput( 'wpessential-cpt-status' );
	if ( status ) {
		status.value = definition.status;
	}
	if ( key ) {
		key.readOnly = true;
		key.setAttribute( 'aria-description', 'The post type key cannot be changed after this definition is created.' );
	}
	const title = document.getElementById( 'wpessential-cpt-editor-title' );
	if ( title ) {
		title.textContent = 'Edit custom post type';
	}
	const cancel = buttonInput( 'wpessential-cpt-cancel' );
	if ( cancel ) {
		cancel.hidden = false;
	}
	clearValidationReport();
	textInput( 'wpessential-cpt-name' )?.focus();
}

function collectCptEditorRequest(
	bootstrap: CptBootstrap,
	definitions: CptDefinition[]
): CptEditorRequest {
	const id = textInput( 'wpessential-cpt-id' )?.value ?? '';
	const revision = Number(
		textInput( 'wpessential-cpt-revision' )?.value ?? 0
	);
	const existing = definitions.find( ( definition ) => definition.id === id );
	const selectedSupports = supportValues();
	const customSupports = customSupportValues();
	const supportDescriptions = Object.fromEntries(
		Array.from( document.querySelectorAll<HTMLInputElement>( '[data-wpe-custom-support]:checked[data-wpe-support-description]' ), ( input ) => [
			input.dataset.wpeCustomSupport,
			input.dataset.wpeSupportDescription,
		] )
	);
	const supportArguments = collectSupportArguments( existing?.payload.support_arguments, bootstrap.supportArgumentSchemas ?? [] ) ?? {};
	if ( editorNotesEnabled() ) supportArguments.editor_notes = true;
	else delete supportArguments.editor_notes;
	for ( const feature of Object.keys( supportArguments ?? {} ) ) {
		if ( ! selectedSupports.includes( feature ) ) selectedSupports.push( feature );
	}
	const editableSupports = visibleSupportKeys();
	const existingSupports = Array.isArray( existing?.payload.supports )
		? existing.payload.supports.filter( isStringValue )
		: [];
	const preservedSupports = existingSupports.filter(
		( support ) => ! editableSupports.includes( support )
	);
	const archiveEnabled = boolInput( 'wpessential-cpt-archive' );
	const existingArchive = existing?.payload.has_archive;
	const archiveSlug = textInput( 'wpessential-cpt-archive-slug' )?.value.trim() ?? '';
	const archiveValue =
		archiveEnabled && archiveSlug !== ''
			? archiveSlug
			: archiveEnabled && typeof existingArchive === 'string'
			? existingArchive
			: archiveEnabled;

	// Advanced keys are rebuilt from the form; anything else stored is kept as it was.
	const base: CptPayload = { ...( existing?.payload ?? {} ) };
	for ( const key of ADVANCED_KEYS ) {
		if ( key === 'capability_assignments' && ! document.querySelector( '[data-wpe-cpt-assignments]' ) ) continue;
		delete base[ key ];
	}
	delete base.locked;
	const taxonomies = collectTaxonomies( existing?.payload.taxonomies );

	return {
		id,
		revision,
		status: selectInput( 'wpessential-cpt-status' )?.value ?? 'draft',
		payload: {
			...base,
			...collectAdvanced(),
			...( supportArguments ? { support_arguments: supportArguments } : {} ),
			...( customSupports.length ? { custom_supports: customSupports } : {} ),
			...( Object.keys( supportDescriptions ).length ? { custom_support_descriptions: supportDescriptions } : {} ),
			...( taxonomies ? { taxonomies } : {} ),
			post_type_key: cptFieldValue( 'post_type_key' ),
			name: cptFieldValue( 'name' ),
			singular_name: cptFieldValue( 'singular_name' ),
			description: cptFieldValue( 'description' ),
			public: boolInput( 'wpessential-cpt-public' ),
			show_in_rest: boolInput( 'wpessential-cpt-rest' ),
			hierarchical: boolInput( 'wpessential-cpt-hierarchical' ),
			...( selectInput( 'wpessential-cpt-locked' )?.value === 'locked' ? { locked: true } : {} ),
			has_archive: archiveValue,
			supports: [ ...preservedSupports, ...selectedSupports ],
		},
	};
}

function validationRequest( editor: CptEditorRequest ): CptPayload {
	const request: CptPayload = { payload: editor.payload };
	if ( editor.id !== '' ) {
		request.id = editor.id;
	}
	return request;
}

function saveRequest( editor: CptEditorRequest ): CptPayload {
	const request: CptPayload = {
		payload: editor.payload,
		status: editor.status,
	};
	if ( editor.id !== '' ) {
		request.id = editor.id;
		request.expected_revision = editor.revision;
	}
	return request;
}

function bootCptAdmin( root: HTMLElement, bootstrap: CptBootstrap ): void {
	if ( bindExistingEditor( root, 'cpt' ) ) return;
	bindLevels( 'cpt' );
	renderSupportArgumentSchemas( bootstrap.supportArgumentSchemas ?? [] );
	const keyInput = textInput( 'wpessential-cpt-key' );
	const singularInput = textInput( 'wpessential-cpt-singular' );
	if ( keyInput && singularInput ) {
		const reserved = [ 'post', 'page', 'attachment', 'revision', 'nav_menu_item', 'custom_css', 'customize_changeset', 'oembed_cache', 'user_request', 'wp_block', 'wp_template', 'wp_template_part', 'wp_global_styles', 'wp_navigation', 'wp_font_family', 'wp_font_face' ];
		bindKeyFromName( keyInput, singularInput, 20, {
			separator: '-',
			uniqueValues: () => {
				const editingId = textInput( 'wpessential-cpt-id' )?.value;
				const current = bootstrap.definitions.find( ( definition ) => definition.id === editingId )?.payload.post_type_key;
				return [ ...reserved, ...( bootstrap.registeredPostTypeKeys ?? [] ).filter( ( value ) => value !== current ), ...bootstrap.definitions.map( ( definition ) => definition.payload.post_type_key ).filter( ( value ): value is string => typeof value === 'string' && value !== current ) ];
			},
		} );
	}
	const cptForm = document.getElementById( 'wpessential-cpt-form' );

	if ( cptForm instanceof HTMLFormElement ) {
		bindCustomSupports();
		bindCptCapabilityFields( cptForm );
		bindDependencies( cptForm, CPT_DEPENDENCIES, 'cpt' );
		bindCounters( cptForm );
		bindCptDefaults( cptForm );
		bindBuilderWorkspace( cptForm, 'cpt' );
		bindWizard( cptForm, { prefix: 'cpt' } );
	}
	const previewRoute = bootstrap.routes.importPreview;
	const commitRoute = bootstrap.routes.importCommit;
	const importButton = root.querySelector< HTMLButtonElement >( '[data-wpe-cptui-import]' );
	if ( importButton && previewRoute && commitRoute ) {
		bindCptUiImport( importButton, ( commit, payload ) => postCptRoute( bootstrap, commit ? commitRoute : previewRoute, payload ), ( id ) => {
			window.location.assign( cptEditorUrl( bootstrap, id ) );
		} );
	}
	let definitions = [ ...bootstrap.definitions ];
	let busy = false;

	const refresh = async (): Promise< void > => {
		const data = await postCptRoute( bootstrap, bootstrap.routes.list, {} );
		if (
			! isBootstrapRecord( data ) ||
			! Array.isArray( data.definitions )
		) {
			throw new Error(
				'The Custom Post Type list response was invalid.'
			);
		}
		const next = data.definitions.filter( isCptDefinition );
		if ( next.length !== data.definitions.length ) {
			throw new Error(
				'The Custom Post Type list contained invalid records.'
			);
		}
		definitions = next;
		renderCptRows( definitions );
	};

	const validate = async (
		editor: CptEditorRequest
	): Promise< CptValidationReport > => {
		const data = await postCptRoute(
			bootstrap,
			bootstrap.routes.validate,
			validationRequest( editor )
		);
		const report = parseCptValidationReport( data );
		if ( ! report ) {
			throw new Error(
				'The Custom Post Type validation response was invalid.'
			);
		}
		renderValidationReport( report );
		return report;
	};

	const run = async ( operation: () => Promise< void > ): Promise< void > => {
		if ( busy ) {
			return;
		}
		busy = true;
		root.setAttribute( 'aria-busy', 'true' );
		setNotice( '' );
		try {
			await operation();
		} catch ( error ) {
			setNotice(
				error instanceof Error
					? error.message
					: 'The requested change could not be completed.',
				true
			);
		} finally {
			busy = false;
			root.removeAttribute( 'aria-busy' );
		}
	};

	const form = document.getElementById( 'wpessential-cpt-form' );
	if ( form instanceof HTMLFormElement ) {
		form.addEventListener( 'input', clearValidationReport );
		form.addEventListener( 'change', clearValidationReport );
		form.addEventListener( 'submit', ( event ) => {
			event.preventDefault();
			void run( async () => {
				const editor = collectCptEditorRequest( bootstrap, definitions );
				const report = await validate( editor );
				if ( ! report.valid ) {
					revealBuilderReport( 'cpt' );
					setNotice(
						'Custom post type was not saved because validation found blocking issues.',
						true
					);
					return;
				}

				await postCptRoute(
					bootstrap,
					bootstrap.routes.save,
					saveRequest( editor )
				);
				if ( editor.id === '' && bootstrap.listUrl ) { window.location.assign( bootstrap.listUrl ); return; }
				await refresh();
				// Stay on the saved definition (WordPress-style editor page).
				const saved = definitions.find(
					( candidate ) =>
						candidate.id === editor.id ||
						( editor.id === '' &&
							candidate.payload.post_type_key ===
								editor.payload.post_type_key )
				);
				if ( saved ) {
					editCptDefinition( saved, bootstrap.supportArgumentSchemas ?? [] );
					rememberEditedDefinition( saved.id );
				} else {
					resetCptForm();
				}
				setNotice(
					editor.id === ''
						? 'Custom post type created.'
						: 'Custom post type updated.'
				);
			} );
		} );
	}

	buttonInput( 'wpessential-cpt-validate' )?.addEventListener(
		'click',
		() => {
			void run( async () => {
				await validate( collectCptEditorRequest( bootstrap, definitions ) );
				revealBuilderReport( 'cpt' );
			} );
		}
	);
	buttonInput( 'wpessential-cpt-cancel' )?.addEventListener( 'click', () => {
		resetCptForm();
		rememberEditedDefinition( '' );
		setNotice( '' );
	} );
	buttonInput( 'wpessential-cpt-refresh' )?.addEventListener( 'click', () => {
		void run( async () => {
			await refresh();
			setNotice( 'Custom post types refreshed.' );
		} );
	} );

	// Row and bulk actions: Activate / Deactivate, Lock / Unlock, Trash, Restore, Delete permanently.
	const send = async ( action: LifecycleAction, definition: CptDefinition ): Promise< void > => {
		const base = { id: definition.id, expected_revision: definition.revision };
		const routes = bootstrap.routes;
		if ( action === 'duplicate' ) throw new Error( 'Duplicate uses the draft-copy workflow.' );
		const route =
			action === 'publish' || action === 'disable'
				? routes.status
				: action === 'unlock'
					? routes.lock
					: routes[ action ];
		if ( ! route ) {
			throw new Error( 'This action is not available.' );
		}
		const extra =
			action === 'publish'
				? { status: 'published' }
				: action === 'disable'
					? { status: 'disabled' }
					: action === 'lock' || action === 'unlock'
						? { locked: action === 'lock' }
						: {};
		await postCptRoute( bootstrap, route, { ...base, ...extra } );
	};
	const duplicateCpt = async ( source: CptDefinition ): Promise<void> => {
		const usedKeys = new Set( definitions.map( item => String( item.payload.post_type_key ?? '' ) ) );
		const usedNames = new Set( definitions.map( item => String( item.payload.name ?? '' ).toLocaleLowerCase() ) );
		const payload = duplicatePayload( source.payload, 'post_type_key', usedKeys, usedNames, 20 );
		const report = parseCptValidationReport( await postCptRoute( bootstrap, bootstrap.routes.validate, { payload } ) );
		if ( ! report?.valid ) throw new Error( 'The copied post type did not pass validation.' );
		await postCptRoute( bootstrap, bootstrap.routes.save, { payload, status: 'draft' } );
	};
	const DONE: Record< LifecycleAction, string > = {
		trash: 'moved to the Trash',
		restore: 'restored',
		delete: 'deleted permanently',
		lock: 'locked',
		unlock: 'unlocked',
		publish: 'published',
		disable: 'disabled',
		duplicate: 'duplicated',
	};
	const lifecycle = async ( action: LifecycleAction, ids: string[] ): Promise< void > => {
		const chosen = definitions.filter( ( definition ) => ids.includes( definition.id ) );
		if ( chosen.length === 0 ) {
			setNotice( 'The selected custom post type is no longer available.', true );
			return;
		}
		await run( async () => {
			const changed = await runLifecycle( action, chosen, {
				noun: { one: 'custom post type', many: 'custom post types' },
				send,
				duplicate: duplicateCpt,
			} );
			if ( changed === 0 ) {
				return;
			}
			await refresh();
			if ( action === 'trash' && bootstrap.view === 'editor' && bootstrap.listUrl ) { window.location.assign( bootstrap.listUrl ); return; }
			setNotice( `${ changed } custom post type${ changed === 1 ? '' : 's' } ${ DONE[ action ] }.` );
		} );
	};

	const editorForm = document.getElementById( 'wpessential-cpt-form' );
	if ( editorForm ) {
		const trash = document.createElement( 'button' );
		trash.type = 'button'; trash.className = 'wpe-ui-button wpe-ui-button--danger'; trash.innerHTML = icon( 'trash', 14 );
		trash.setAttribute( 'aria-label', 'Move to Trash' ); trash.title = 'Move to Trash';
		const syncTrash = (): void => {
			trash.hidden = ! textInput( 'wpessential-cpt-id' )?.value;
			trash.disabled = selectInput( 'wpessential-cpt-locked' )?.value === 'locked';
		};
		editorForm.addEventListener( 'change', syncTrash );
		new MutationObserver( syncTrash ).observe( editorForm, { attributes: true, subtree: true, attributeFilter: [ 'value' ] } );
		trash.addEventListener( 'click', () => { const id = textInput( 'wpessential-cpt-id' )?.value; if ( id ) void lifecycle( 'trash', [ id ] ); } );
		editorForm.querySelector( '[data-wpe-builder-publishing-header-actions]' )?.append( trash ); syncTrash();
	}

	root.addEventListener( 'click', ( event ) => {
		const target = event.target instanceof Element ? event.target.closest( 'button' ) : null;
		if ( ! ( target instanceof HTMLButtonElement ) ) {
			return;
		}
		if ( target.dataset.wpeDuplicate ) {
			const source = definitions.find( ( candidate ) => candidate.id === target.dataset.wpeDuplicate );
			if ( source ) void run( async () => {
				const usedKeys = new Set( Array.from( document.querySelectorAll<HTMLElement>( '#wpessential-cpt-table [data-wpe-column="key"]' ), ( cell ) => cell.textContent?.trim() ?? '' ) );
				const usedNames = new Set( Array.from( document.querySelectorAll<HTMLElement>( '#wpessential-cpt-table [data-wpe-column="name"] strong' ), ( cell ) => cell.textContent?.trim().toLocaleLowerCase() ?? '' ) );
				const payload = duplicatePayload( source.payload, 'post_type_key', usedKeys, usedNames, 20 );
				const report = parseCptValidationReport( await postCptRoute( bootstrap, bootstrap.routes.validate, { payload } ) );
				if ( ! report?.valid ) throw new Error( 'The copied post type did not pass validation.' );
				await postCptRoute( bootstrap, bootstrap.routes.save, { payload, status: 'draft' } );
				await refresh();
				const saved = definitions.find( ( item ) => item.payload.post_type_key === payload.post_type_key );
				if ( ! saved ) throw new Error( 'The copied post type could not be saved.' );
				window.location.assign( cptEditorUrl( bootstrap, saved.id ) );
			} );
			return;
		}

		const action = target.dataset.wpeRowAction;
		const id = target.dataset.wpeRowId ?? '';
		if ( action === 'edit' && bootstrap.view === 'list' ) {
			window.location.assign( cptEditorUrl( bootstrap, id ) );
			return;
		}
		if ( action === 'edit' ) {
			const definition = definitions.find( ( candidate ) => candidate.id === id );
			if ( definition ) {
				editCptDefinition( definition, bootstrap.supportArgumentSchemas ?? [] );
			}
			return;
		}
		if ( action ) {
			void lifecycle( action as LifecycleAction, [ id ] );
		}
	} );

	renderCptRows( definitions );
	const cptTable = document.getElementById( 'wpessential-cpt-table' );
	if ( bootstrap.view === 'list' && cptTable instanceof HTMLTableElement ) {
		enhanceTable( cptTable, {
			rowSelector: '[data-wpessential-cpt-row]',
			itemsLabel: 'Post Types',
			views: LIFECYCLE_VIEWS,
			bulk: {
				actions: BULK_ACTIONS,
				run: ( action, ids ) => lifecycle( action as LifecycleAction, ids ),
				idOf: ( row ) => row.dataset.wpeRowId ?? '',
				eligible: ( row ) => row.dataset.wpeExisting !== '1',
				canApply: lifecycleActionApplies,
			},
			filters: [
				{ column: 3, label: 'Taxonomies', split: true, visible: true },
				{ column: 4, label: 'Field Group', visible: false },
				{ column: 5, label: 'Posts Count', visible: false },
				{ column: 8, label: 'Status', visible: true },
				{ column: 9, label: 'Date', visible: false },
			],
			dateFilter: { column: 9, label: 'On date', visible: false },
			dateRange: { column: 9, label: 'Date range', visible: false },
			sortable: [
				{ column: 0 },
				{ column: 2 },
				{ column: 5, numeric: true },
				{ column: 6, numeric: true },
			],
			columns: [
				{key:'name',label:'Name',visible:true},{key:'description',label:'Description',visible:true},{key:'key',label:'Key',visible:false},
				{key:'taxonomies',label:'Taxonomies',visible:true},{key:'fields',label:'Field Group',visible:true},{key:'posts',label:'Posts',visible:true},
				{key:'revision',label:'Revision',visible:false},{key:'by',label:'By',visible:false},{key:'status',label:'Status',visible:true},
				{key:'date',label:'Date',visible:false},{key:'created',label:'Created At',visible:false},
			],
			settingsButton: document.getElementById('wpessential-cpt-table-settings'),
			settingsPanel: document.getElementById('wpessential-cpt-table-settings-panel'),
			defaultRowsToggle: document.getElementById( 'wpessential-cpt-show-default' ) as HTMLInputElement | null,
		} );
	}

	// Editor page opened for one definition (?definition=<id>): load it, from the list if needed.
	const requested =
		bootstrap.view === 'editor'
			? new URL( window.location.href ).searchParams.get( 'definition' ) ?? ''
			: '';
	if ( requested !== '' ) {
		const open = ( list: CptDefinition[] ): boolean => {
			const found = list.find( ( candidate ) => candidate.id === requested );
			if ( found ) {
				editCptDefinition( found, bootstrap.supportArgumentSchemas ?? [] );
			}
			return found !== undefined;
		};
		if ( ! open( definitions ) ) {
			void run( async () => {
				await refresh();
				if ( ! open( definitions ) ) {
					setNotice( 'That custom post type no longer exists.', true );
				}
			} );
		}
	}
	root.dataset.wpessentialEnhanced = 'ready';
	window.dispatchEvent(
		new CustomEvent( 'wpessential:admin-ready', {
			detail: { surface: 'custom-post-types', payload: bootstrap },
		} )
	);
}

type DashboardFormActionConfirmationState = 'accepted' | 'cancelled';

type DashboardFormActionResponse = {
	state: string;
	notice: string;
	resultCode?: string;
	retryMode?: 'none';
};

const dashboardFormActionPreflightStates = new Set( [
	'confirmation_ready',
	'confirmation_cancelled',
	'authorization_denied',
	'confirmation_invalid',
	'stale_definition',
	'lifecycle_inactive',
	'runtime_failure',
] );

const dashboardFormActionExecutionStates = new Set( [
	'execution_succeeded',
	'execution_succeeded_audit_degraded',
	'execution_outcome_unknown',
	'authorization_denied',
	'confirmation_invalid',
	'stale_definition',
	'lifecycle_inactive',
	'runtime_failure',
] );

function dashboardFormActionResponse(
	value: unknown,
	allowedStates: Set< string >,
	requireExecutionMetadata = false
): DashboardFormActionResponse | null {
	if (
		! isBootstrapRecord( value ) ||
		typeof value.state !== 'string' ||
		! allowedStates.has( value.state ) ||
		typeof value.notice !== 'string'
	) {
		return null;
	}

	if ( ! requireExecutionMetadata ) {
		return { state: value.state, notice: value.notice };
	}

	if (
		typeof value.result_code !== 'string' ||
		value.result_code.length < 1 ||
		value.result_code.length > 80 ||
		! /^[a-z0-9][a-z0-9_:-]*$/.test( value.result_code ) ||
		value.retry_mode !== 'none'
	) {
		return null;
	}

	return {
		state: value.state,
		notice: value.notice,
		resultCode: value.result_code,
		retryMode: 'none',
	};
}

async function postDashboardFormActionRoute(
	root: HTMLElement,
	routeType: string,
	nonce: string,
	confirmationState: DashboardFormActionConfirmationState,
	allowedStates: Set< string >,
	requireExecutionMetadata = false
): Promise< DashboardFormActionResponse > {
	const ajaxUrl = root.dataset.ajaxUrl ?? '';
	const ajaxAction = root.dataset.ajaxAction ?? '';
	const definitionId = root.dataset.definitionId ?? '';
	const revision = Number( root.dataset.definitionRevision ?? 0 );

	if (
		ajaxUrl === '' ||
		ajaxAction === '' ||
		routeType === '' ||
		nonce === '' ||
		definitionId === '' ||
		! Number.isInteger( revision ) ||
		revision < 1
	) {
		throw new Error( 'invalid-dashboard-form-action-bootstrap' );
	}

	const body = new URLSearchParams();
	body.set( 'action', ajaxAction );
	body.set( 'type', routeType );
	body.set( 'nonce', nonce );
	body.set(
		'payload_json',
		JSON.stringify( {
			definition_id: definitionId,
			definition_revision: revision,
			confirmation_state: confirmationState,
		} )
	);

	const response = await fetch( ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
		},
		body: body.toString(),
	} );
	const value: unknown = await response.json();
	if ( ! isBootstrapRecord( value ) || typeof value.success !== 'boolean' ) {
		throw new Error( 'invalid-dashboard-form-action-response' );
	}
	const envelope = value as AjaxEnvelope;
	if ( ! response.ok || ! envelope.success ) {
		throw new Error( 'dashboard-form-action-request-failed' );
	}
	const result = dashboardFormActionResponse(
		envelope.data,
		allowedStates,
		requireExecutionMetadata
	);
	if ( ! result ) {
		throw new Error( 'invalid-dashboard-form-action-result' );
	}

	return result;
}

async function postDashboardFormActionPreflight(
	root: HTMLElement,
	confirmationState: DashboardFormActionConfirmationState
): Promise< DashboardFormActionResponse > {
	const routeType = root.dataset.routeType ?? '';
	const nonce = root.dataset.nonce ?? '';
	if ( routeType !== 'dashboard-widgets.form-action.confirm' ) {
		throw new Error( 'invalid-dashboard-form-action-preflight-route' );
	}

	return postDashboardFormActionRoute(
		root,
		routeType,
		nonce,
		confirmationState,
		dashboardFormActionPreflightStates
	);
}

async function postDashboardFormActionExecution(
	root: HTMLElement
): Promise< DashboardFormActionResponse > {
	const routeType = root.dataset.executeRouteType ?? '';
	const nonce = root.dataset.executeNonce ?? '';
	if ( routeType !== 'dashboard-widgets.form-action.execute' ) {
		throw new Error( 'invalid-dashboard-form-action-execution-route' );
	}

	return postDashboardFormActionRoute(
		root,
		routeType,
		nonce,
		'accepted',
		dashboardFormActionExecutionStates,
		true
	);
}

function bootDashboardFormActions(): void {
	const roots = document.querySelectorAll< HTMLElement >(
		'[data-wpessential-dashboard-form-action="1"]'
	);

	for ( const root of roots ) {
		if ( root.dataset.wpessentialFormActionEnhanced === 'ready' ) {
			continue;
		}

		const open = root.querySelector< HTMLButtonElement >(
			'[data-wpessential-form-action-open="1"]'
		);
		const panel = root.querySelector< HTMLElement >(
			'[data-wpessential-form-action-confirmation="1"]'
		);
		const confirm = root.querySelector< HTMLButtonElement >(
			'[data-wpessential-form-action-confirm="1"]'
		);
		const cancel = root.querySelector< HTMLButtonElement >(
			'[data-wpessential-form-action-cancel="1"]'
		);
		const status = root.querySelector< HTMLElement >(
			'[data-wpessential-form-action-status="1"]'
		);
		if ( ! open || ! panel || ! confirm || ! cancel || ! status ) {
			continue;
		}

		let busy = false;
		let executionLocked = false;
		const setBusy = ( value: boolean ): void => {
			busy = value;
			open.disabled = value;
			confirm.disabled = value;
			cancel.disabled = value;
			root.setAttribute( 'aria-busy', value ? 'true' : 'false' );
		};
		const lockAfterExecutionAttempt = (): void => {
			executionLocked = true;
			busy = true;
			open.disabled = true;
			confirm.disabled = true;
			cancel.disabled = true;
			root.setAttribute(
				'data-wpessential-form-action-execution-locked',
				'1'
			);
			root.setAttribute( 'aria-busy', 'false' );
		};

		const submit = async (
			confirmationState: DashboardFormActionConfirmationState
		): Promise< void > => {
			if ( busy || executionLocked ) {
				return;
			}
			setBusy( true );
			status.textContent = 'Checking current action state…';
			try {
				const preflight = await postDashboardFormActionPreflight(
					root,
					confirmationState
				);
				status.textContent = preflight.notice;

				if ( preflight.state === 'confirmation_cancelled' ) {
					panel.hidden = true;
					return;
				}
				if ( preflight.state !== 'confirmation_ready' ) {
					return;
				}

				panel.hidden = true;
				status.textContent = 'Executing confirmed action…';
				try {
					const execution = await postDashboardFormActionExecution(
						root
					);
					status.textContent = execution.notice;
				} catch {
					status.textContent =
						'The execution outcome could not be confirmed. Refresh before taking any further action.';
				}
				lockAfterExecutionAttempt();
			} catch {
				status.textContent =
					'The action could not be prepared. Refresh and try again.';
			} finally {
				if ( ! executionLocked ) {
					setBusy( false );
				}
			}
		};

		open.addEventListener( 'click', () => {
			if ( busy || executionLocked ) {
				return;
			}
			panel.hidden = false;
			status.textContent = '';
			confirm.focus();
		} );
		confirm.addEventListener( 'click', () => {
			void submit( 'accepted' );
		} );
		cancel.addEventListener( 'click', () => {
			void submit( 'cancelled' );
		} );

		root.dataset.wpessentialFormActionEnhanced = 'ready';
	}
}

type DashboardManualRefreshResponse = {
	state: string;
	notice: string;
	html?: string;
};

const dashboardManualRefreshStates = new Set( [
	'rendered',
	'rendered_error',
	'unavailable',
	'stale_definition',
	'invalid_definition',
	'runtime_failure',
] );

function dashboardManualRefreshResponse(
	value: unknown
): DashboardManualRefreshResponse | null {
	if (
		! isBootstrapRecord( value ) ||
		typeof value.state !== 'string' ||
		! dashboardManualRefreshStates.has( value.state ) ||
		typeof value.notice !== 'string' ||
		value.notice.length < 1 ||
		value.notice.length > 300
	) {
		return null;
	}

	if ( value.state === 'rendered' || value.state === 'rendered_error' ) {
		if (
			typeof value.html !== 'string' ||
			value.html.length < 1 ||
			value.html.length > 65536
		) {
			return null;
		}
		return { state: value.state, notice: value.notice, html: value.html };
	}

	if ( Object.hasOwn( value, 'html' ) ) {
		return null;
	}

	return { state: value.state, notice: value.notice };
}

function trustedDashboardFragment( html: string ): DocumentFragment {
	const parsed = new DOMParser().parseFromString( html, 'text/html' );
	if (
		parsed.querySelector(
			'script, iframe, object, embed, base, meta[http-equiv], link[rel="import"]'
		)
	) {
		throw new Error( 'unsafe-dashboard-refresh-html' );
	}

	for ( const element of parsed.body.querySelectorAll< HTMLElement >( '*' ) ) {
		for ( const attribute of Array.from( element.attributes ) ) {
			const name = attribute.name.toLowerCase();
			const value = attribute.value.trim().toLowerCase();
			if (
				name.startsWith( 'on' ) ||
				( ( name === 'href' || name === 'src' ) &&
					value.startsWith( 'javascript:' ) )
			) {
				throw new Error( 'unsafe-dashboard-refresh-html' );
			}
		}
	}

	const fragment = document.createDocumentFragment();
	for ( const node of Array.from( parsed.body.childNodes ) ) {
		fragment.append( document.importNode( node, true ) );
	}
	if ( ! fragment.hasChildNodes() ) {
		throw new Error( 'empty-dashboard-refresh-html' );
	}

	return fragment;
}

async function postDashboardManualRefresh(
	root: HTMLElement
): Promise< DashboardManualRefreshResponse > {
	const ajaxUrl = root.dataset.ajaxUrl ?? '';
	const ajaxAction = root.dataset.ajaxAction ?? '';
	const routeType = root.dataset.routeType ?? '';
	const nonce = root.dataset.nonce ?? '';
	const definitionId = root.dataset.definitionId ?? '';
	const revision = Number( root.dataset.definitionRevision ?? 0 );
	const screen = root.dataset.screen ?? '';

	if (
		ajaxUrl === '' ||
		ajaxAction === '' ||
		routeType !== 'dashboard-widgets.refresh.manual' ||
		nonce === '' ||
		definitionId === '' ||
		! Number.isInteger( revision ) ||
		revision < 1 ||
		! [ 'site', 'network' ].includes( screen )
	) {
		throw new Error( 'invalid-dashboard-manual-refresh-bootstrap' );
	}

	const body = new URLSearchParams();
	body.set( 'action', ajaxAction );
	body.set( 'type', routeType );
	body.set( 'nonce', nonce );
	body.set(
		'payload_json',
		JSON.stringify( {
			definition_id: definitionId,
			definition_revision: revision,
			screen,
		} )
	);

	const response = await fetch( ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
		},
		body: body.toString(),
	} );
	const value: unknown = await response.json();
	if ( ! isBootstrapRecord( value ) || typeof value.success !== 'boolean' ) {
		throw new Error( 'invalid-dashboard-manual-refresh-response' );
	}
	const envelope = value as AjaxEnvelope;
	if ( ! response.ok || ! envelope.success ) {
		throw new Error( 'dashboard-manual-refresh-request-failed' );
	}

	const result = dashboardManualRefreshResponse( envelope.data );
	if ( ! result ) {
		throw new Error( 'invalid-dashboard-manual-refresh-result' );
	}

	return result;
}

function bootDashboardManualRefresh(): void {
	const roots = document.querySelectorAll< HTMLElement >(
		'[data-wpessential-dashboard-manual-refresh="1"]'
	);

	for ( const root of roots ) {
		if ( root.dataset.wpessentialManualRefreshEnhanced === 'ready' ) {
			continue;
		}

		const content = root.querySelector< HTMLElement >(
			'[data-wpessential-dashboard-refresh-content="1"]'
		);
		const button = root.querySelector< HTMLButtonElement >(
			'[data-wpessential-dashboard-refresh-button="1"]'
		);
		const loading = root.querySelector< HTMLTemplateElement >(
			'template[data-wpessential-dashboard-refresh-loading="1"]'
		);
		const status = root.querySelector< HTMLElement >(
			'[data-wpessential-dashboard-refresh-status="1"]'
		);
		if ( ! content || ! button || ! loading || ! status ) {
			continue;
		}

		let busy = false;
		button.addEventListener( 'click', () => {
			if ( busy ) {
				return;
			}
			busy = true;
			button.disabled = true;
			root.setAttribute( 'aria-busy', 'true' );

			const previousNodes = Array.from( content.childNodes ).map( ( node ) =>
				node.cloneNode( true )
			);
			content.replaceChildren( loading.content.cloneNode( true ) );
			status.textContent = 'Refreshing widget…';

			void postDashboardManualRefresh( root )
				.then( ( result ) => {
					if (
						( result.state === 'rendered' ||
							result.state === 'rendered_error' ) &&
						result.html
					) {
						content.replaceChildren(
							trustedDashboardFragment( result.html )
						);
						status.textContent = result.notice;
						return;
					}

					content.replaceChildren( ...previousNodes );
					status.textContent = result.notice;
				} )
				.catch( () => {
					content.replaceChildren( ...previousNodes );
					status.textContent =
						'The widget could not be refreshed. Reload the dashboard and try again.';
				} )
				.finally( () => {
					busy = false;
					button.disabled = false;
					root.setAttribute( 'aria-busy', 'false' );
				} );
		} );

		root.dataset.wpessentialManualRefreshEnhanced = 'ready';
	}
}

function bootAdmin(): void {
	const root = document.getElementById( 'wpessential-admin-root' );
	const bootstrap = document.getElementById( 'wpessential-admin-bootstrap' );
	if (
		! ( root instanceof HTMLElement ) ||
		! ( bootstrap instanceof HTMLScriptElement )
	) {
		return;
	}

	try {
		const payload: unknown = JSON.parse( bootstrap.textContent ?? '{}' );
		if ( ! isBootstrapRecord( payload ) ) {
			root.dataset.wpessentialEnhanced = 'invalid-bootstrap';
			return;
		}

		if ( root.dataset.wpessentialSurface === 'custom-post-types' ) {
			const cptBootstrap = parseCptBootstrap( payload );
			if ( ! cptBootstrap ) {
				root.dataset.wpessentialEnhanced = 'invalid-bootstrap';
				return;
			}
			bootCptAdmin( root, cptBootstrap );
			return;
		}

		bootRuntimeObservatory( root, payload );
	} catch {
		root.dataset.wpessentialEnhanced = 'invalid-bootstrap';
	}
}

function bootWPEssentialAdmin(): void {
	bootAdmin();
	bootDashboardFormActions();
	bootDashboardManualRefresh();
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', bootWPEssentialAdmin, {
		once: true,
	} );
} else {
	bootWPEssentialAdmin();
}
