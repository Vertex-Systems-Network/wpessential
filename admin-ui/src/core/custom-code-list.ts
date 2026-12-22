import { schedule } from './schedule';
import { bindLevels } from './levels';
import { revealBuilderReport } from './builder-polish';
import { clearReport, renderReport } from './editor-report';
import { bindEditorWorkflow } from './editor-workflow';
import { exportSnippets, snippetTools } from './snippet-tools';
import { sourceTools, type CodeEditor } from './snippet-source';
import { confirmDialog } from './dialog';
import { bindBuilderWorkspace } from './builder-workspace';
import { builderListing } from './builder-listing';
import { BULK_ACTIONS, bindEditorTrash, rowActions, runLifecycle, type LifecycleContext, type LifecycleDefinition, type LifecycleAction } from './lifecycle';
import { listingOptions } from './listing-schema';
import { ajax, ajaxConfig } from './ajax';
import { snippetWorkspace } from './builder-config';
import { appendTableCells } from './table-cell';
import { customCodeListingSchema, languages, hooks, customCodeStatuses } from './custom-code-listing-schema';
import { enhanceTable, type RemoteTableRequest, type RemoteTableResult } from './table';

type CustomCodeListItem = Record< string, unknown >;

type CustomCodeListResponse = {
	items: CustomCodeListItem[];
	page: number;
	per_page: number;
	total: number;
	total_pages: number;
	views: Record< string, number >;
};

const snippetLifecycle: LifecycleContext = {
	duplicate: async record => {
		const copy = await ajax<ManagedDraft>( 'custom-code.editor', { operation: 'duplicate', id: record.id, expected_revision: record.revision } );
		if ( !copy.id || copy.id === record.id || copy.status !== 'draft' || Number( copy.revision_no ) !== 1 ) throw new Error( 'Reload to verify the new draft.' );
	},
	noun: { one: 'managed snippet', many: 'managed snippets' },
	confirmationMessage: { trash: 'This managed record moves to the Trash and can be restored as a draft.' },
	send: async ( operation, record ) => {
		const result = await ajax<{id:string;revision:number;status:string;is_locked:boolean}>( 'custom-code.lifecycle', {
			id: record.id, expected_revision: record.revision, ...( operation === 'delete' ? { confirmed: true } : {} ), operation: operation === 'publish' ? 'activate' : operation,
		} );
		if ( operation === 'delete' ) {
			if ( result?.status !== 'deleted' || result.id !== record.id || result.revision !== record.revision ) throw new Error( 'Reload to verify deletion.' );
			return;
		}
		const expectedStatus = operation === 'publish' ? 'active' : operation === 'disable' ? 'inactive' : operation === 'trash' ? 'trash' : operation === 'restore' ? 'draft' : record.status === 'published' ? 'active' : record.status;
		const expectedLock = operation === 'lock' ? true : operation === 'unlock' ? false : record.payload.locked === true;
		if ( !result || result.id !== record.id || !Number.isInteger( result.revision )
			|| result.revision !== record.revision + 1 || result.status !== expectedStatus
			|| result.is_locked !== expectedLock ) throw new Error( 'Invalid lifecycle response. Refresh and retry.' );
		record.revision = result.revision;
		record.status = result.status;
		record.payload.locked = result.is_locked;
		record.payload.trashed = result.status === 'trash';
	},
};

const route = 'custom-code.list';

const statusLabels = new Map( customCodeStatuses.map( ( entry ) => [ entry.key, entry.label ] ) );
const tableOptions = listingOptions( customCodeListingSchema );

function value( item: CustomCodeListItem, key: string ): string {
	const raw = item[ key ];
	return typeof raw === 'string' || typeof raw === 'number' ? String( raw ) : '';
}

function renderRow( item: CustomCodeListItem ): HTMLTableRowElement {
	const row = document.createElement( 'tr' );
	row.dataset.wpeCustomCodeRow = '1';
	row.dataset.wpeId = value( item, 'id' );
	const language = value( item, 'language' );
	const hook = value( item, 'hook_location' );
	const status = item.is_locked === true ? 'locked' : value( item, 'status' );
	const authorId = value( item, 'author_id' );
	const breakpoints = Number( item.breakpoint_count ?? 0 );
	const targets = Number( item.target_count ?? 0 );

	const tags = Array.isArray( item.tags ) ? item.tags.filter( ( tag ): tag is string => typeof tag === 'string' ) : [];
	const presentation: Record<string, string> = {
		name: ( item.pinned ? '★ ' : '' ) + value( item, 'name' ) + ( item.paused ? ' (output paused)' : '' ) + ( item.review_state ? ' · Review: ' + value( item, 'review_state' ) : '' ),
		shortcode_key: hook === 'shortcode' ? '[wpe_snippet key="' + value( item, 'shortcode_key' ) + '"]' : value( item, 'shortcode_key' ),
		language: languages[ language ] ?? language,
		devices: breakpoints > 0 ? `${ breakpoints } selected` : '—',
		hook_location: hooks[ hook ] ?? hook,
		display_on: targets > 0 ? `${ targets } conditions` : '—',
		tags: tags.join( ', ' ),
		by: value( item, 'author_name' ) || ( authorId !== '' ? `User #${ authorId }` : '—' ),
		status: statusLabels.get( status ) ?? status,
		date: value( item, 'activated_at' ) || value( item, 'updated_at' ) || value( item, 'created_at' ),
	};
	appendTableCells( row, customCodeListingSchema.columns, key => presentation[ key ] ?? value( item, key ) );
	return row;
}

function requestPayload( request: RemoteTableRequest ): Record< string, unknown > {
	const payload: Record< string, unknown > = {
		page: request.page,
		per_page: request.perPage,
		view: request.view,
	};
	if ( request.query !== '' ) payload.search = request.query;
	for ( const filter of tableOptions.filters ?? [] ) {
		if ( filter.key !== 'language' && filter.key !== 'hook_location' ) continue;
		const selected = request.filters[ filter.column ];
		if ( selected ) payload[ filter.key ] = selected;
	}
	const priorityRange = request.ranges.priority;
	if ( priorityRange?.min !== undefined && priorityRange.min !== '' ) payload.priority_min = Number( priorityRange.min );
	if ( priorityRange?.max !== undefined && priorityRange.max !== '' ) payload.priority_max = Number( priorityRange.max );
	if ( request.date || request.dateFrom || request.dateTo ) payload.display_date = true;
	if ( request.date !== '' ) {
		payload.activated_from = request.date;
		payload.activated_to = request.date;
	} else {
		if ( request.dateFrom !== '' ) payload.activated_from = request.dateFrom;
		if ( request.dateTo !== '' ) payload.activated_to = request.dateTo;
	}
	if ( request.sort ) {
		const key = customCodeListingSchema.columns[ request.sort.column ]?.key;
		const orderBy = key === 'date' ? 'display_date' : key === 'priority' || key === 'name' ? key : undefined;
		if ( orderBy ) {
			payload.order_by = orderBy;
			payload.order = request.sort.direction === 'descending' ? 'DESC' : 'ASC';
		}
	}
	return payload;
}

async function loadPage( request: RemoteTableRequest ): Promise< RemoteTableResult > {
	const result = await ajax< CustomCodeListResponse >( route, requestPayload( request ) );
	return {
		items: request.sort ? result.items : result.items.slice().sort( ( a, b ) => Number( !!b.pinned ) - Number( !!a.pinned ) ),
		total: result.total,
		page: result.page,
		perPage: result.per_page,
		totalPages: result.total_pages,
		views: result.views,
	};
}


type ManagedDraft = {
	review?: { state: string };
	organization?: { tags: string[]; pin: boolean; note: string };
	id: string;
	name: string;
	description: string;
	language: string;
	source_code: string;
	priority: number | string;
	hook_location: string;
	status: string;
	is_locked: boolean;
	revision_no: number | string;
	breakpoint_ids: string[];
	display_rules: { schema_version?: number; condition?: string; page_ids?: number[]; scope?: string; [key: string]: unknown };
};

/** The existing shared editor owns the markup; this adapter owns managed draft transport. */
function bindManagedEditor( table: HTMLTableElement, panel: HTMLElement | null ): ( id: string ) => Promise<void> {
	const wrapper = document.querySelector<HTMLElement>( '[data-wpe-managed-editor]' );
	const form = wrapper?.querySelector<HTMLFormElement>( '#wpessential-custom-code-form' );
	const add = panel?.querySelector<HTMLButtonElement>( '[data-wpe-managed-add]' );
	const feedback = wrapper?.querySelector<HTMLElement>( '[data-wpe-managed-editor-feedback]' );
	const title = wrapper?.querySelector<HTMLElement>( '#wpessential-custom-code-editor-title' );
	const name = form?.querySelector<HTMLInputElement>( '#wpessential-custom-code-name' );
	const description = form?.querySelector<HTMLTextAreaElement>( '#wpessential-custom-code-description' );
	const language = form?.querySelector<HTMLSelectElement>( '#wpessential-custom-code-language' );
	const source = form?.querySelector<HTMLTextAreaElement>( '#wpessential-custom-code-source' );
	const priority = form?.querySelector<HTMLInputElement>( '#wpessential-custom-code-priority' );
	const hook = form?.querySelector<HTMLSelectElement>( '#wpessential-custom-code-hook' );
	const devices = form?.querySelector<HTMLSelectElement>( '#wpessential-custom-code-devices' );
	const displayCondition = form?.querySelector<HTMLSelectElement>( '#wpessential-custom-code-display-condition' );
	const displayScope = form?.querySelector<HTMLSelectElement>( '#wpessential-custom-code-display-scope' );
	const pageIds = form?.querySelector<HTMLInputElement>( '#wpessential-custom-code-page-ids' );
	const cancel = form?.querySelector<HTMLButtonElement>( '[data-wpe-managed-cancel]' );
	if ( !panel || !wrapper || !form || !add || !feedback || !title || !name || !description || !language || !source || !priority || !hook || !devices || !displayCondition || !displayScope || !pageIds || !cancel || !ajaxConfig()?.nonces[ 'custom-code.editor' ] ) {
		return async () => {};
	}
	const back = wrapper.querySelector<HTMLButtonElement>( '[data-wpe-builder-back]' );
	const view = ( id: string | null ): void => {
		panel.hidden = id !== null;
		wrapper.hidden = id === null;
		const url = new URL( window.location.href );
		if ( id === null ) url.searchParams.delete( 'wpe-snippet' );
		else url.searchParams.set( 'wpe-snippet', id );
		window.history.replaceState( window.history.state, '', url );
	};
	const identity = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-id' );
	const revision = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-revision' );
	const editable = ( record: ManagedDraft, locked = false ): boolean => !!record && typeof record.id === 'string'
		&& /^[a-z0-9]{1,32}$/.test( record.id ) && record.is_locked === locked
		&& [ 'draft', 'inactive', 'active' ].includes( record.status )
		&& Number.isSafeInteger( record.revision_no ) && Number( record.revision_no ) > 0;
	const native = window as unknown as {
		wpeSnippetEditorSettings?: Record<string, Record<string, unknown>>;
		wp?: { CodeMirror?: { fromTextArea: ( area: HTMLTextAreaElement, settings: Record<string, unknown> ) => CodeEditor } };
	};
	let editor: CodeEditor | null = null;
	const tools = snippetTools( panel, table, text => table.dispatchEvent( new CustomEvent( 'wpe-managed-editor-feedback', { detail: text } ) ) );
	const code = sourceTools( source, language, () => editor, snippetWorkspace.checks );
	const status = form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-status' )!;
	const tags = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-tags' )!;
	const note = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-note' )!;
	const pin = form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-pin' )!;
	const protection = form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-locked' )!;
	const audience = form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-audience' )!;
	const roles = form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-roles' )!;
	const postTypes = form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-post-types' )!;
	const exclusions = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-exclude-ids' )!;
	const selectedKeys = ( field: HTMLSelectElement ) => Array.from( field.selectedOptions, option => option.value );
	const loadKeys = ( field: HTMLSelectElement, keys: unknown ) => {
		for ( const option of Array.from( field.options ) ) {
			if ( option.dataset.unavailable ) option.remove();
			else option.selected = Array.isArray( keys ) && keys.includes( option.value );
		}
		// Do not silently broaden a rule when a plugin providing a role or post type is disabled.
		if ( Array.isArray( keys ) ) for ( const key of keys ) {
			if ( typeof key !== 'string' || Array.from( field.options ).some( option => option.value === key ) ) continue;
			const missing = new Option( key + ' (unavailable)', key, false, true );
			missing.dataset.unavailable = '1';
			field.add( missing );
		}
		field.dispatchEvent( new Event( 'change' ) );
	};
	const groups = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-groups' )!;
	const starts = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-starts' )!;
	const ends = form.querySelector<HTMLInputElement>( '#wpessential-custom-code-ends' )!;
	const timing = schedule( form.querySelector<HTMLSelectElement>( '#wpessential-custom-code-timezone' )!, starts, ends, feedback );
	const stamp = timing.stamp;
	const date = ( value: unknown ) => typeof value === 'number' && value > 0 ? new Date( value * 1000 ).toISOString().slice( 0, 16 ) : '';
	const saveLabel = () => {
		const button = form.querySelector<HTMLButtonElement>( 'button[type="submit"]' );
		const labels: Record<string, string> = snippetWorkspace.statusLabels;
		if ( button ) button.textContent = status.value === 'active' && selected?.status === 'active' ? 'Save active snippet' : labels[ status.value ] ?? 'Save draft';
	};
	const syncLanguage = () => {
		const active = status.querySelector<HTMLOptionElement>( 'option[value="active"]' );
		if ( !active ) return;
		active.disabled = !!selected?.review || ![ 'css', 'scss', 'javascript', 'html' ].includes( language.value );
		if ( active.disabled && status.value === 'active' ) {
			status.value = 'draft';
			feedback.textContent = 'This language is storage only. Saving as draft will stop the currently active revision.';
		}
		saveLabel();
	};
	status.addEventListener( 'change', saveLabel );
	let selected: ManagedDraft | null = null;
	let pending = false;
	let sequence = 0;
	const setPending = ( busy: boolean ): void => {
		pending = busy;
		form.inert = busy;
		if ( busy ) form.setAttribute( 'aria-busy', 'true' );
		else form.removeAttribute( 'aria-busy' );
	};
	const announce = ( message: string ): void => {
		table.dispatchEvent( new CustomEvent( 'wpe-managed-editor-feedback', { detail: message } ) );
	};
	const closeCode = (): void => {
		if ( editor ) {
			const contents = editor.getValue();
			editor.toTextArea();
			source.value = contents;
			editor = null;
		}
	};
	const openCode = (): void => {
		code.refresh();
		const codeSection = source.closest( 'details' );
		if ( codeSection && !codeSection.open ) return;
		const key = language.value === 'javascript' ? 'js' : language.value;
		const settings = native.wpeSnippetEditorSettings?.[ key ];
		if ( settings && native.wp?.CodeMirror && !editor ) {
			// Create one instance per language. Avoid stale WordPress form listeners from earlier modes.
			const options = settings.codemirror as Record<string, unknown> | undefined;
			editor = native.wp.CodeMirror.fromTextArea( source, { ...options, readOnly: source.readOnly, lineNumbers: true, autoCloseBrackets: true, matchBrackets: true, autoCloseTags: [ 'html', 'xml' ].includes( language.value ), lint: false, gutters: [ 'CodeMirror-linenumbers' ] } );
			editor.on( 'change', instance => { if ( instance === editor ) { source.value = instance.getValue(); code.changed(); clearReport( 'custom-code' ); } } );
			editor.addKeyMap( { 'Ctrl-Space': code.suggest, 'Cmd-Space': code.suggest } );
		}
	};
	form.addEventListener( 'keydown', event => {
		if ( !( event.ctrlKey || event.metaKey ) || event.key.toLowerCase() !== 's' || event.altKey || event.shiftKey ) return;
		event.preventDefault();
		if ( !event.repeat && !pending && !wrapper.hidden ) form.requestSubmit();
	}, true );
	form.addEventListener( 'toggle', ( event ) => {
		if ( event.target instanceof HTMLDetailsElement && event.target.contains( source ) && event.target.open && !editor && !wrapper.hidden ) openCode();
	}, true );
	const defaultDevices = new Set( Array.from( devices.options, ( option ) => option.value ) );
	const deviceValues = () => Array.from( devices.selectedOptions, ( option ) => option.value ).filter( Boolean );
	const ruleValues = () => JSON.stringify( [ groups.value, displayCondition.value, displayScope.value, pageIds.value, audience.value, starts.value, ends.value, selectedKeys( roles ), selectedKeys( postTypes ), exclusions.value ] );
	let baseline = '';
	const snapshot = (): string => {
		editor?.save();
		return JSON.stringify( [
			name.value, description.value, language.value, editor?.getValue() ?? source.value,
			priority.value, hook.value, status.value, protection.value, tags.value, note.value, pin.value, deviceValues(), ruleValues(),
		] );
	};
	const dirty = (): boolean => !wrapper.hidden && baseline !== '' && snapshot() !== baseline;
	const warnOnLeave = ( event: BeforeUnloadEvent ): void => {
		if ( !dirty() ) return;
		event.preventDefault();
		event.returnValue = true;
	};
	const hide = (): void => {
		window.removeEventListener( 'beforeunload', warnOnLeave );
		view( null );
		baseline = '';
	};
	const allowReplace = async ( resetting = false ): Promise<boolean> => {
		if ( pending ) return false;
		if ( !dirty() ) return true;
		const previousFocus = document.activeElement;
		let confirmed = false;
		setPending( true );
		try {
			confirmed = await confirmDialog( {
				title: resetting ? 'Reset draft?' : 'Discard unsaved changes?',
				message: resetting
					? ( selected ? 'Restore the loaded revision and discard your edits?' : 'Restore draft defaults and discard your edits?' )
					: 'Your edits since the last save will be lost.',
				confirmLabel: resetting ? 'Reset draft' : 'Discard changes',
				cancelLabel: 'Keep editing',
				tone: 'danger',
			} );
			return confirmed;
		} finally {
			setPending( false );
			if ( !confirmed && previousFocus instanceof HTMLElement && previousFocus.isConnected ) previousFocus.focus();
		}
	};
	let originalRules = '';
	let originalDevices = '';
	const finishAction = ( message: string ) => {
		closeCode();
		hide();
		announce( message );
		table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
		add.focus();
	};
	const trashSaved = async () => {
		const record = selected;
		if ( pending || !record || record.review?.state === 'pending' || wrapper.hidden || protection.value === 'locked' ) return;
		const definition = { id: record.id, revision: Number( record.revision_no ), status: record.status, payload: { locked: record.is_locked } };
		if ( dirty() ) {
			feedback.textContent = 'Save or reset your edits before moving this snippet to Trash.';
			feedback.scrollIntoView( { block: 'nearest' } );
			return;
		}
		setPending( true );
		try {
			if ( await runLifecycle( 'trash', [ definition ], snippetLifecycle ) ) {
				finishAction( 'Snippet moved to Trash.' );
			}
		} catch ( error ) {
			feedback.textContent = error instanceof Error ? error.message : 'Action failed. Reload the snippet.';
			feedback.scrollIntoView( { block: 'nearest' } );
		} finally { setPending( false ); }
	};
	if ( ajaxConfig()?.nonces[ 'custom-code.lifecycle' ] ) {
		bindEditorTrash( snippetWorkspace.prefix, id => { if ( selected?.id === id ) void trashSaved(); } );
	} else protection.disabled = true;
	const show = ( record: ManagedDraft | null ): void => {
		closeCode();
		selected = record;
		const reviewing = record?.review?.state === 'pending';
		form.toggleAttribute( 'data-wpe-review-pending', reviewing );
		source.readOnly = reviewing;
		form.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>( '[data-wpe-review-disabled]' ).forEach( field => {
			field.disabled = false;
			field.removeAttribute( 'data-wpe-review-disabled' );
		} );
		clearReport( 'custom-code' );
		if ( identity ) identity.value = record?.id ?? '';
		if ( revision ) revision.value = record ? String( record.revision_no ) : '';
		name.value = record?.name ?? '';
		description.value = record?.description ?? '';
		language.value = record?.language ?? 'css';
		source.value = record?.source_code ?? '';
		priority.value = String( record?.priority ?? 10 );
		hook.value = record?.hook_location ?? 'header_before';
		const storedRules = record?.display_rules ?? {};
		status.value = record?.status ?? 'draft';
		tags.value = record?.organization?.tags.join( ', ' ) ?? '';
		note.value = record?.organization?.note ?? '';
		pin.value = record?.organization?.pin ? 'yes' : '';
		protection.value = record?.is_locked ? 'locked' : '';
		syncLanguage();
		audience.value = String( storedRules.audience ?? 'all' );
		loadKeys( roles, storedRules.roles );
		loadKeys( postTypes, storedRules.post_types );
		exclusions.value = Array.isArray( storedRules.exclude_ids ) ? storedRules.exclude_ids.join( ', ' ) : '';
		groups.value = String( storedRules.groups ?? '' );
		timing.reset();
		starts.value = date( storedRules.starts );
		ends.value = date( storedRules.ends );
		const storedCondition = storedRules.condition ?? 'all';
		displayCondition.value = [ 'all', 'front', 'pages' ].includes( storedCondition ) ? storedCondition : 'all';
		const storedScope = storedRules.scope ?? 'all';
		displayScope.value = [ 'all', 'public', 'admin', 'login' ].includes( storedScope ) ? storedScope : 'all';
		pageIds.value = Array.isArray( storedRules.page_ids ) ? storedRules.page_ids.join( ', ' ) : '';
		const storedDevices = Array.isArray( record?.breakpoint_ids ) ? record.breakpoint_ids : [];
		for ( const option of Array.from( devices.options ) ) option.selected = storedDevices.includes( option.value );
		devices.dispatchEvent( new Event( 'change' ) );
		originalRules = ruleValues();
		originalDevices = JSON.stringify( deviceValues() );
		title.textContent = record ? 'Edit snippet' : 'Add new snippet';
		feedback.textContent = record ? 'Saving creates a new revision.' : 'Saving creates an inactive managed draft.';
		if ( storedDevices.some( id => !defaultDevices.has( id ) ) ) feedback.textContent = 'Some saved devices are disabled. Choose enabled devices to replace the saved selection.';
		view( record ? record.id : 'new' );
		if ( !form.hasAttribute( 'data-wpe-builder-workspace' ) ) {
			bindLevels( 'custom-code' );
			bindBuilderWorkspace( form, { ...snippetWorkspace, onPreference: code.onPreference } );
		}
		tools( form, record, feedback, message => finishAction( message ?? 'Revision restored as a new draft.' ), dirty );
		if ( reviewing ) {
			feedback.textContent = 'Read only while awaiting review. Finish or withdraw the review before editing.';
			form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement>(
				'input[id^="wpessential-custom-code-"]:not([type="hidden"]), select[id^="wpessential-custom-code-"], textarea[id^="wpessential-custom-code-"], button[type="submit"], button[type="reset"]'
			).forEach( field => {
				if ( field === source || field.disabled ) return;
				field.setAttribute( 'data-wpe-review-disabled', '' );
				field.disabled = true;
			} );
		}
		form.dispatchEvent( new Event( 'wpe:builder-loaded' ) );
		openCode();
		baseline = snapshot();
		window.addEventListener( 'beforeunload', warnOnLeave );
		name.focus();
	};
	form.addEventListener( 'reset', async ( event ) => {
		event.preventDefault();
		if ( wrapper.hidden || !await allowReplace( true ) ) return;
		sequence++;
		show( selected );
		feedback.textContent = selected ? 'Loaded revision restored.' : 'Draft defaults restored.';
	} );
	add.addEventListener( 'click', async () => {
		if ( !await allowReplace() ) return;
		sequence++;
		show( null );
	} );
	back?.addEventListener( 'click', () => cancel.click() );
	cancel.addEventListener( 'click', async () => {
		if ( !await allowReplace() ) return;
		sequence++;
		closeCode();
		hide();
		add.focus();
	} );
	language.addEventListener( 'change', () => { closeCode(); syncLanguage(); openCode(); } );
	bindEditorWorkflow( form, {
		run: async operation => {
			if ( pending || wrapper.hidden || selected?.review?.state === 'pending' ) return;
			try {
				await operation();
			} catch ( error ) {
				feedback.textContent = error instanceof Error ? error.message : 'Snippet could not be saved.';
				openCode();
			} finally {
				setPending( false );
			}
		},
		prepare: () => {
			if ( !timing.valid() ) return null;
			sequence++;
			const contents = code.normalize();
			closeCode();
			source.value = contents;
			const numericPriority = Number( priority.value );
			if ( priority.value.trim() === '' || !Number.isInteger( numericPriority ) || numericPriority < 0 || numericPriority > 1000 ) {
				feedback.textContent = 'Priority must be a whole number between 0 and 1000.';
				openCode();
				return null;
			}
			const excluded = exclusions.value.trim() ? exclusions.value.split( ',' ).map( id => id.trim() ) : [];
			if ( excluded.length > 100 || excluded.some( id => !/^[1-9][0-9]*$/.test( id ) || !Number.isSafeInteger( Number( id ) ) ) ) {
				feedback.textContent = 'Enter up to 100 positive IDs to exclude.';
				openCode();
				exclusions.dispatchEvent( new Event( 'wpe:builder-reveal', { bubbles: true } ) );
				exclusions.focus();
				return null;
			}
			const rulesChanged = !selected || originalRules !== ruleValues();
			const ids = rulesChanged && displayCondition.value === 'pages' ? pageIds.value.split( ',' ).map( ( id ) => id.trim() ) : [];
			if ( ids.length > 500 || ids.some( ( id ) => !/^[1-9][0-9]*$/.test( id ) || !Number.isSafeInteger( Number( id ) ) ) ) {
				feedback.textContent = 'Enter up to 500 positive page IDs separated by commas.';
				openCode();
				pageIds.dispatchEvent( new Event( 'wpe:builder-reveal', { bubbles: true } ) );
				pageIds.focus();
				return null;
			}
			const record: Record<string, unknown> = {
				organization: { tags: tags.value.split( ',' ).map( tag => tag.trim() ).filter( Boolean ), note: note.value, pin: pin.value === 'yes' },
				lock_on_save: protection.value === 'locked', save_status: status.value, confirm_activation: status.value === 'active',
				name: name.value, description: description.value, language: language.value,
				source_code: contents, priority: numericPriority, hook_location: hook.value,
			};
			// Leave imported targeting intact when only the snippet content changes.
			const chosenDevices = deviceValues();
			if ( !selected || originalDevices !== JSON.stringify( chosenDevices ) ) {
				record.breakpoint_ids = chosenDevices;
			}
			if ( rulesChanged ) {
				record.display_rules = {
					groups: groups.value.trim(),
					condition: displayCondition.value,
					page_ids: ids.map( Number ),
					roles: selectedKeys( roles ), post_types: selectedKeys( postTypes ), exclude_ids: excluded.map( Number ),
					scope: displayScope.value, audience: audience.value, starts: stamp( starts ), ends: stamp( ends ),
				};
			}
			if ( selected ) {
				record.id = selected.id;
				record.expected_revision = Number( selected.revision_no );
			}
			return record;
		},
		clear: () => clearReport( 'custom-code' ),
		validateButton: form.querySelector( '#wpessential-custom-code-validate' ),
		validate: async ( record, saving ) => {
			if ( !form.reportValidity() ) return false;
			if ( saving ) return true;
			setPending( true );
			try {
				const result = await ajax<{valid:boolean}>( 'custom-code.editor', { operation: 'validate', record } );
				if ( !result.valid ) throw new Error( 'Validation failed.' );
				renderReport( 'custom-code', { valid: true, issues: [] } );
				return true;
			} catch ( error ) {
				renderReport( 'custom-code', { valid: false, issues: [ { severity: 'blocked', message: error instanceof Error ? error.message : 'Validation failed.' } ] } );
				return false;
			} finally { setPending( false ); openCode(); }
		},
		reveal: () => revealBuilderReport( 'custom-code' ),
		blocked: () => { if ( !editor ) openCode(); },
		save: async record => {
			setPending( true );
			if ( status.value === 'active' && !await confirmDialog( {
				title: 'Save and run this revision?', message: 'Code will run on matching requests within the selected schedule window.', confirmLabel: 'Save active', tone: 'danger',
			} ) ) { openCode(); return; }
			const saved = await ajax<ManagedDraft>( 'custom-code.editor', { operation: 'save', record } );
			if ( !editable( saved, record.lock_on_save === true ) || saved.status !== status.value || ( selected
				? saved.id !== selected.id || Number( saved.revision_no ) !== Number( selected.revision_no ) + 1
				: Number( saved.revision_no ) !== 1 ) ) {
				throw new Error( 'Unexpected editor response. Refresh and retry.' );
			}
			selected = saved;
			feedback.textContent = 'Snippet saved.';
			announce( saved.is_locked ? 'Snippet saved and locked. Unlock it from the list to edit again.' : 'Snippet saved.' );
			hide();
			add.focus();
			table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
		},
	} );
	return async ( id: string ): Promise<void> => {
		if ( !/^[a-z0-9]{1,32}$/.test( id ) || !await allowReplace() ) return;
		const request = ++sequence;
		setPending( true );
		feedback.textContent = 'Loading managed draft…';
		wrapper.hidden = false;
		panel.hidden = true;
		wrapper.dataset.loading = 'true';
		try {
			const record = await ajax<ManagedDraft>( 'custom-code.editor', { operation: 'read', id } );
			if ( request !== sequence ) return;
			if ( !editable( record ) || record.id !== id ) throw new Error( 'This managed draft is unavailable for editing.' );
			delete wrapper.dataset.loading;
			setPending( false );
			show( record );
		} catch ( error ) {
			if ( request === sequence ) {
				feedback.textContent = error instanceof Error ? error.message : 'Managed draft could not be loaded.';
				wrapper.hidden = true; panel.hidden = false;
				announce( feedback.textContent );
			}
		} finally {
			if ( request === sequence ) { delete wrapper.dataset.loading; setPending( false ); }
		}
	};
}

// The administrator's existing nonce authorizes each bounded copy. Never restart a changed snapshot.
async function syncSnippets(): Promise<boolean> {
	const endpoint = 'custom-code.legacy-import';
	if ( !ajaxConfig()?.nonces[ endpoint ] ) return false;
	type State = { source_digest: string; source_count: number; checkpoint_offset: number; checkpoint_phase: string;
		checkpoint_matches: boolean; import_ready: boolean; runtime_ready: boolean; next_offset: number; phase: string; verified: boolean };
	const state = await ajax<State>( endpoint, { operation: 'status' } );
	if ( state.runtime_ready || state.source_count === 0 ) return false;
	const failure = new Error( 'Snippet sync paused. Check the source and reload to resume.' );
	if ( !state.import_ready || ( state.checkpoint_phase && !state.checkpoint_matches ) ) throw failure;
	const source_digest = state.source_digest;
	let offset = state.checkpoint_offset;
	while ( offset < state.source_count ) {
		const batch = await ajax<State>( endpoint, { operation: 'batch', source_digest, offset } );
		if ( batch.source_digest !== source_digest || !Number.isInteger( batch.next_offset ) || batch.next_offset <= offset ) throw failure;
		offset = batch.next_offset;
	}
	const result = await ajax<State>( endpoint, { operation: 'verify', source_digest } );
	if ( !result.verified ) throw failure;
	return true;
}

/** Connects Custom Code to the shared CPT list table with true database pagination. */
export function initCustomCodeList(): void {
	for ( const table of Array.from( document.querySelectorAll< HTMLTableElement >( '[data-wpe-custom-code-list]' ) ) ) {
		if ( table.dataset.wpeCustomCodeLifecycle === 'ready' ) continue;
		table.dataset.wpeCustomCodeLifecycle = 'ready';
		const panel = table.closest< HTMLElement >( '[data-wpe-custom-code-list-panel]' );
		const records = new WeakMap<HTMLTableRowElement, LifecycleDefinition>();
		const openEditor = bindManagedEditor( table, panel );
		const feedback = document.createElement( 'p' );
		table.addEventListener( 'wpe-managed-editor-feedback', ( event ) => {
			if ( event instanceof CustomEvent && typeof event.detail === 'string' ) feedback.textContent = event.detail;
		} );
		feedback.setAttribute( 'role', 'status' );
		feedback.className = 'wpe-ui-muted';
		feedback.classList.add( 'wpe-list-feedback' );
		( table.closest( '.wpe-ui-builder__layout' ) ?? table ).before( feedback );
		let busy = false;
		const allowed = ( action: string, definition: LifecycleDefinition ): boolean =>
			action === 'export' ? !definition.payload.trashed :
			definition.payload.review === 'pending' ? false :
			action === 'publish' && definition.payload.review && definition.payload.review !== 'approved' ? false :
			action === 'delete' ? definition.payload.trashed === true && !definition.payload.locked && !definition.payload.imported :
			action === 'duplicate' ? !definition.payload.trashed && !definition.payload.locked :
			action === 'publish' ? !definition.payload.locked && [ 'draft', 'inactive' ].includes( definition.status ) && definition.payload.runnable === true :
			action === 'disable' ? !definition.payload.locked && definition.status === 'published' :
			action === 'unlock' ? definition.payload.locked === true :
			action === 'restore' ? definition.payload.trashed === true && definition.payload.locked !== true :
			( action === 'lock' || action === 'trash' ) && definition.payload.trashed !== true && definition.payload.locked !== true;
		const execute = async ( action: string, ids: string[] ): Promise<void> => {
			if ( busy || ![ 'export', 'publish', 'disable', 'lock', 'unlock', 'trash', 'restore', 'duplicate', 'delete' ].includes( action ) ) return;
			busy = true;
			table.setAttribute( 'aria-busy', 'true' );
			try {
				const selectedIds = new Set( ids );
				const selected = Array.from( table.querySelectorAll<HTMLTableRowElement>( 'tbody > tr[data-wpe-custom-code-row]' ) )
					.filter( ( row ) => ! row.hidden )
					.map( ( row ) => records.get( row ) )
					.filter( ( record ): record is LifecycleDefinition => !!record && selectedIds.has( record.id ) && allowed( action, record ) );
				if ( action === 'export' ) {
					await exportSnippets( table.parentElement?.querySelector<HTMLButtonElement>( 'button:focus' ) ?? panel!.querySelector<HTMLButtonElement>( '[data-wpe-cptui-import]' )!, selected );
					return;
				}
				if ( action === 'publish' && ( selected.length !== 1 || !await confirmDialog( {
					title: 'Activate this snippet?', message: 'The saved revision will run on matching pages. Review the code and targeting before activation.',
					confirmLabel: 'Activate', cancelLabel: 'Cancel', tone: 'danger',
				} ) ) ) return;
				const changed = await runLifecycle( action as LifecycleAction, selected, snippetLifecycle );
				feedback.textContent = changed > 0 ? `${ changed } managed records updated.` : 'No records changed.';
			} catch ( error ) {
				feedback.textContent = error instanceof Error ? error.message : 'Action failed. Refresh and retry.';
			} finally {
				busy = false;
				table.removeAttribute( 'aria-busy' );
				table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
			}
		};
		table.addEventListener( 'click', ( event ) => {
			const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>( '[data-wpe-row-action]' ) : null;
			if ( target?.dataset.wpeRowAction === 'edit' ) void openEditor( target.dataset.wpeRowId ?? '' );
			else if ( target ) void execute( target.dataset.wpeRowAction ?? '', [ target.dataset.wpeRowId ?? '' ] );
		} );
		const canMutate = !!ajaxConfig()?.nonces[ 'custom-code.lifecycle' ];
		const sync = canMutate ? syncSnippets().catch( ( error: unknown ) => {
			feedback.textContent = error instanceof Error ? error.message : 'Snippet sync failed.';
			return false;
		} ) : Promise.resolve( false );
		panel?.querySelector( '#wpessential-custom-code-refresh' )?.addEventListener( 'click', () => {
			table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
		} );
		enhanceTable( table, builderListing( { schema: customCodeListingSchema, options: {
			rowSelector: 'tbody > tr[data-wpe-custom-code-row]',
			configureStatusTabs: true,
			views: customCodeStatuses.map( ( status ) => ( { ...status, match: () => true } ) ),
			...( canMutate ? { bulk: {
				actions: ( view: string ): [string, string][] => {
					const choices: [string, string][] = BULK_ACTIONS( view ).filter( ( [ action ] ) => [ 'lock', 'unlock', 'disable', 'trash', 'restore', 'duplicate', 'delete' ].includes( action ) );
					if ( view !== 'trash' ) choices.push( [ 'export', 'Export JSON' ] );
					return choices;
				},
				run: execute,
				idOf: ( row: HTMLTableRowElement ): string => row.dataset.wpeId ?? '',
				canApply: ( action: string, row: HTMLTableRowElement ): boolean => {
					const record = records.get( row );
					return !!record && allowed( action, record );
				},
			} } : {} ),
			remote: {
				load: async ( request ) => { await sync; return loadPage( request ); },
				renderRow: ( item ) => {
					const row = renderRow( item );
					const definition: LifecycleDefinition = {
						id: value( item, 'id' ), revision: Number( item.revision_no ),
						status: item.status === 'active' ? 'published' : value( item, 'status' ),
						payload: { review: value( item, 'review_state' ), imported: item.imported === true, runnable: [ 'css', 'scss', 'javascript', 'html' ].includes( value( item, 'language' ) ), locked: item.is_locked === true, trashed: item.status === 'trash' },
					};
					records.set( row, definition );
					if ( canMutate ) {
						const actions = rowActions( definition, [ 'edit', 'publish', 'disable', 'lock', 'unlock', 'trash', 'restore', 'duplicate', 'delete' ] );
						actions.querySelectorAll<HTMLButtonElement>( 'button' ).forEach( ( button ) => {
							if ( button.dataset.wpeDuplicate ) {
								delete button.dataset.wpeDuplicate;
								button.dataset.wpeRowAction = 'duplicate';
								button.dataset.wpeRowId = definition.id;
							}
							const action = button.dataset.wpeRowAction ?? '';
							if ( action === 'publish' ) button.textContent = 'Activate';
							if ( !allowed( action, definition ) && !( action === 'edit' && panel?.querySelector( '[data-wpe-managed-add]' ) && !definition.payload.locked && [ 'draft', 'inactive', 'published' ].includes( definition.status ) ) ) button.remove();
						} );
						for ( const node of Array.from( actions.childNodes ) ) if ( node.nodeType === Node.TEXT_NODE ) node.remove();
						const cell = row.querySelector<HTMLElement>( '[data-wpe-column="name"]' );
						if ( cell ) {
							const title = document.createElement( 'strong' );
							title.textContent = cell.textContent;
							cell.tabIndex = 0;
							cell.replaceChildren( title, actions );
						}
					}
					return row;
				},
				maxPerPage: 100,
				maxSearchLength: 120,
			},
		} } ) );
		table.closest( '.wpe-ui-builder' )?.setAttribute( 'data-wpessential-enhanced', 'ready' );
		const target = new URL( window.location.href ).searchParams.get( 'wpe-snippet' );
		if ( target === 'new' ) panel?.querySelector<HTMLButtonElement>( '[data-wpe-managed-add]' )?.click();
		else if ( target ) void openEditor( target );
	}
}
