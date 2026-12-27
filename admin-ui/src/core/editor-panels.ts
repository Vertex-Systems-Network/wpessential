import { bindBuilderWorkspace } from './builder-workspace';
import { bindJsonDraftImport } from './json-draft-import';
import { showJsonExport } from './export-preview';
import { confirmDialog } from './dialog';
import { readTransfer } from './transfer-json';

type Data = Record<string, unknown>;
type RecordRef = { id: string; revision: number };
interface EditorOptions {
	prefix: string;
	title: string;
	controls: Array<HTMLElement | null>;
	settings?: Array<HTMLElement | null>;
	current: () => RecordRef | null;
	read: () => Data;
	snapshot: () => string;
	history?: ( before: number ) => Promise<unknown>;
	restore?: ( payload: Data ) => void;
	transfer?: {
		preview: ( payload: Data ) => Promise<Data>;
		create: ( payload: Data ) => Promise<unknown>;
		created: ( id: string ) => void;
		copy: ( payload: Data ) => Data;
	};
	commands?: Array<{ label: string; run: () => Promise<void>; available: () => boolean; confirm?: string }>;
}

function object( value: unknown ): value is Data {
	return !!value && typeof value === 'object' && !Array.isArray( value );
}

function button( label: string ): HTMLButtonElement {
	const node = document.createElement( 'button' );
	node.type = 'button';
	node.className = 'wpe-ui-button';
	node.textContent = label;
	return node;
}

function block( className: string ): HTMLDivElement {
	const node = document.createElement( 'div' );
	node.className = className;
	return node;
}

// The host supplies existing controls and trusted handlers. No stored callback names are executed.
export function mountEditor( form: HTMLFormElement, config: EditorOptions ): void {
	if ( form.hasAttribute( 'data-wpe-builder-workspace' ) ) return;
	const { prefix, title, transfer } = config;
	if ( !/^[a-z][a-z0-9-]{0,39}$/.test( prefix ) ) throw new Error( 'Invalid editor prefix.' );
	const actions = block( 'wpe-ui-builder__actions' );
	const settings = block( 'wpe-ui-editor-settings' );
	for ( const control of config.controls ) if ( control && form.contains( control ) ) actions.append( control );
	for ( const control of config.settings ?? [] ) if ( control && form.contains( control ) ) settings.append( control );
	const levels = block( 'wpe-ui-levels' );
	const heading = document.createElement( 'h3' );
	heading.className = 'wpe-ui-builder__section';
	heading.textContent = title;
	const grid = block( 'wpe-ui-field-grid' );
	const body = block( 'wpe-ui-editor-body' );
	body.append( ...Array.from( form.childNodes ) );
	grid.append( body );
	form.append( levels, heading, grid, actions );
	bindBuilderWorkspace( form, { prefix, basics: title } );
	const panel = ( name: string ) => form.querySelector<HTMLElement>( '[data-wpe-builder-card="' + name + '"]' );
	const tools = panel( 'tools' );
	const activity = panel( 'activity' );
	if ( !tools || !activity ) return;
	if ( settings.childElementCount ) actions.before( settings );
	const notice = document.createElement( 'p' );
	notice.setAttribute( 'role', 'status' );
	notice.className = 'wpe-ui-editor-feedback';
	notice.hidden = true;
	actions.after( notice );
	const tell = ( message: string, error = false ) => {
		notice.hidden = !message;
		notice.textContent = message;
		notice.setAttribute( 'role', error ? 'alert' : 'status' );
	};
	const stamp = () => JSON.stringify( [ config.current(), config.snapshot() ] );
	const check = ( before: string ) => {
		if ( !form.isConnected || form.inert || form.closest( '[aria-busy="true"]' ) || stamp() !== before ) throw new Error( 'The draft changed. Review it and try again.' );
	};
	let busy = false;
	const run = async ( trigger: HTMLButtonElement, task: ( started: string ) => Promise<void> ) => {
		if ( busy || form.closest( '[aria-busy="true"]' ) || form.inert ) return;
		busy = true;
		trigger.disabled = true;
		trigger.setAttribute( 'aria-busy', 'true' );
		tell( 'Working…' );
		try {
			await task( stamp() );
			if ( notice.textContent === 'Working…' ) tell( '' );
		} catch ( error ) {
			tell( error instanceof Error ? error.message : 'The operation failed.', true );
		} finally {
			trigger.disabled = false;
			trigger.removeAttribute( 'aria-busy' );
			busy = false;
		}
	};
	const commands = ( config.commands ?? [] ).map( command => {
		const trigger = button( command.label );
		actions.append( trigger );
		trigger.onclick = () => void run( trigger, async started => {
			if ( command.confirm && !await confirmDialog( { title: command.label, message: command.confirm, confirmLabel: command.label } ) ) return;
			check( started );
			if ( command.available() ) await command.run();
		} );
		return () => { trigger.hidden = !command.available(); };
	} );
	const history = button( 'Revision history' );
	const list = block( 'wpe-ui-editor-history' );
	list.hidden = true;
	list.id = 'wpessential-' + prefix + '-history-list';
	history.setAttribute( 'aria-controls', list.id );
	history.setAttribute( 'aria-expanded', 'false' );
	const reset = () => {
		history.hidden = !config.current() || !config.history;
		list.replaceChildren();
		list.hidden = true;
		history.setAttribute( 'aria-expanded', 'false' );
		for ( const sync of commands ) sync();
		tell( '' );
	};
	const loadPage = ( trigger: HTMLButtonElement, before: number ) => run( trigger, async started => {
		const current = config.current();
		if ( !current || !config.history ) return;
		const page = await config.history( before );
		check( started );
		if ( !object( page ) || page.id !== current.id || page.revision !== current.revision || !Array.isArray( page.items ) ) {
			throw new Error( 'Revision changed or history unavailable. Reload before continuing.' );
		}
		const rows = document.createDocumentFragment();
		let cursor = before;
		for ( const item of page.items ) {
			if ( !object( item ) || typeof item.revision !== 'number' || !Number.isSafeInteger( item.revision ) ||
				item.revision < 1 || item.revision >= cursor || !object( item.payload ) ) throw new Error( 'Invalid revision history.' );
			cursor = item.revision;
			const payload = item.payload;
			const row = document.createElement( 'details' );
			const summary = document.createElement( 'summary' );
			summary.textContent = 'Revision ' + cursor + ' · ' + String( item.savedAt ?? '' ) + ' · ' + String( item.author || 'Unknown author' );
			const diff = document.createElement( 'pre' );
			const compare = () => {
				const draft = config.read();
				const keys = Array.from( new Set( [ ...Object.keys( draft ), ...Object.keys( payload ) ] ) );
				const changes = keys.filter( key => JSON.stringify( draft[key] ) !== JSON.stringify( payload[key] ) );
				diff.textContent = changes.length ? changes.map( key => key + '\n' + JSON.stringify( { saved: payload[key], draft: draft[key] }, null, 2 ) ).join( '\n' ) : 'No changes from the draft.';
			};
			row.ontoggle = () => {
				if ( row.open ) void run( history, async () => compare() );
			};
			row.append( summary, diff );
			if ( config.restore && payload.trashed !== true ) {
				const restore = button( 'Restore to draft' );
				restore.onclick = () => void run( restore, async token => {
					if ( !await confirmDialog( { title: 'Restore to draft?', message: 'Replace unsaved values with this revision. Review and save to persist changes.', confirmLabel: 'Restore to draft' } ) ) return;
					check( token );
					if ( JSON.stringify( config.current() ) !== JSON.stringify( current ) ) throw new Error( 'Reopen revision history.' );
					config.restore?.( structuredClone( payload ) );
					form.dispatchEvent( new Event( 'input', { bubbles: true } ) );
					reset();
					tell( 'Revision loaded into the editor. Review and save to apply.' );
					history.focus();
				} );
				row.append( restore );
			}
			rows.append( row );
		}
		if ( !page.items.length ) rows.append( 'No saved revisions available.' );
		if ( page.more === true && cursor < before ) {
			const next = button( 'Older revisions' );
			next.onclick = () => void loadPage( next, cursor );
			rows.append( next );
		}
		if ( trigger === history ) list.replaceChildren( rows );
		else trigger.replaceWith( rows );
		list.hidden = false;
		history.setAttribute( 'aria-expanded', 'true' );
	} );
	history.onclick = () => {
		if ( !list.hidden ) reset();
		else void loadPage( history, ( config.current()?.revision ?? 0 ) + 1 );
	};
	activity.append( history, list );
	form.addEventListener( 'wpe:builder-loaded', reset );
	const changed = () => {
		if ( !list.hidden ) reset();
		for ( const sync of commands ) sync();
	};
	form.addEventListener( 'input', changed );
	form.addEventListener( 'change', changed );
	reset();
	if ( !transfer ) return;
	const wrap = ( payload: Data ) => JSON.stringify( { format: 'wpessential.' + prefix, version: 1, payload }, null, 2 );
	const download = button( 'Export JSON' );
	download.onclick = () => void run( download, async () => {
		showJsonExport( download, { id: prefix + '-export', title: 'Export ' + title, description: 'Current editor values only. No stored row data.', filename: prefix + '.json' }, wrap( config.read() ) );
	} );
	const upload = button( 'Import JSON' );
	const copy = button( 'Duplicate as draft' );
	let seed = '';
	copy.onclick = () => void run( copy, async () => {
		seed = wrap( transfer.copy( structuredClone( config.read() ) ) );
		upload.click();
		seed = '';
	} );
	let reviewed: { source: string; token: string; payload: Data } | undefined;
	bindJsonDraftImport( upload, {
		id: prefix + '-import', title: 'Import ' + title, description: 'Use a unique key. Only a new draft will be created.',
		sourceLabel: 'Definition JSON', validMessage: 'Ready to preview.', readyMessage: 'Choose a file or paste JSON.',
		formattedMessage: 'JSON formatted.', localPreview: true, initialSource: () => seed,
	}, async ( commit, request ) => {
		const source = String( request.source );
		if ( commit ) {
			const accepted = reviewed;
			reviewed = undefined;
			if ( !accepted || accepted.source !== source ) throw new Error( 'Preview the draft again.' );
			check( accepted.token );
			return transfer.create( accepted.payload );
		}
		reviewed = undefined;
		const token = stamp();
		if ( source.length > 262144 ) throw new Error( 'Template exceeds the 256 KiB character limit.' );
		const data = readTransfer( source, title );
		if ( Object.keys( data ).some( key => ![ 'version', 'format', 'payload' ].includes( key ) ) || data.version !== 1 || data.format !== 'wpessential.' + prefix || !object( data.payload ) ) throw new Error( 'Wrong module or unsupported document version.' );
		const payload = await transfer.preview( data.payload );
		check( token );
		reviewed = { source, token, payload };
		return { valid: true, status: 'draft', payload };
	}, transfer.created );
	tools.hidden = false;
	tools.append( download, upload, copy );
}
