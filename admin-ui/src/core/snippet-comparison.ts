import { ajax } from './ajax';
import { confirmDialog } from './dialog';

type Snapshot = Record<string, unknown>;
const fields: Record<string, string> = {
	name: 'Name', description: 'Description', status: 'Status', language: 'Language', priority: 'Priority',
	hook_location: 'Placement', breakpoint_ids: 'Devices', display_rules: 'Targeting', source_code: 'Source code',
};

export async function compareSnippet( trigger: HTMLButtonElement, id: string, revision: number, number: number, restored: () => void, dirty: () => boolean ) {
	const route = 'custom-code.editor';
	const request = { id, expected_revision: revision, number };
	const [ previous, current ] = await Promise.all( [
		ajax<Snapshot>( route, { ...request, operation: 'compare' } ),
		ajax<Snapshot>( route, { id, operation: 'read' } ),
	] );
	if ( !trigger.isConnected ) return;
	if ( Number( current.revision_no ) !== revision || previous.id !== id || current.id !== id || Number( previous.revision_no ) !== number ) throw new Error( 'The saved revision changed. Reload before comparing.' );
	const dialog = document.createElement( 'dialog' );
	dialog.className = 'wpe-ui-dialog wpe-snippet-compare';
	const title = document.createElement( 'h2' );
	title.id = 'wpe-compare-title';
	title.textContent = 'Compare saved revisions';
	dialog.setAttribute( 'aria-labelledby', title.id );
	const close = document.createElement( 'button' );
	close.type = 'button';
	close.className = 'wpe-ui-button wpe-ui-button--secondary';
	close.textContent = 'Close';
	close.onclick = () => dialog.close();
	const table = document.createElement( 'table' );
	table.className = 'widefat striped';
	const head = table.createTHead().insertRow();
	for ( const label of [ 'Changed field', 'Revision ' + number, 'Current #' + revision ] ) {
		const cell = document.createElement( 'th' );
		cell.textContent = label;
		head.append( cell );
	}
	const body = table.createTBody();
	for ( const [ key, label ] of Object.entries( fields ) ) {
		const values = [ previous[ key ], current[ key ] ].map( value => typeof value === 'string' ? value : JSON.stringify( value ?? null, null, 2 ) );
		if ( values[ 0 ] === values[ 1 ] ) continue;
		const row = body.insertRow();
		row.insertCell().textContent = label;
		for ( const text of values ) {
			const pre = document.createElement( 'pre' );
			pre.textContent = text;
			row.insertCell().append( pre );
		}
	}
	const note = document.createElement( 'p' );
	note.setAttribute( 'role', 'status' );
	note.textContent = !body.rows.length ? 'No field changes.' : 'Restore creates a new draft and stops active output. Existing history is kept.';
	const restore = document.createElement( 'button' );
	restore.type = 'button';
	restore.className = 'wpe-ui-button wpe-ui-button--primary';
	restore.textContent = 'Restore as draft';
	restore.disabled = !body.rows.length;
	restore.onclick = async () => {
		if ( dirty() ) { note.textContent = 'Save or reset your unsaved edits before restoring.'; return; }
		restore.disabled = true;
		try {
			if ( !await confirmDialog( { title: 'Restore revision ' + number + '?', message: 'This will stop active output and create a new draft.', confirmLabel: 'Restore draft', tone: 'danger' } ) ) return;
			close.disabled = true;
			const result = await ajax<Snapshot>( route, { ...request, operation: 'restore', confirmed: true } );
			if ( result.id !== id || result.status !== 'draft' || Number( result.revision_no ) !== revision + 1 ) throw new Error( 'Reload to verify the latest revision.' );
			dialog.close();
			restored();
		} catch ( error ) {
			note.textContent = error instanceof Error ? error.message : 'Restore failed.';
		} finally { restore.disabled = close.disabled = false; }
	};
	dialog.addEventListener( 'cancel', event => { if ( close.disabled ) event.preventDefault(); } );
	dialog.addEventListener( 'close', () => { dialog.remove(); trigger.focus(); }, { once: true } );
	dialog.append( title, table, note, restore, close );
	document.body.append( dialog );
	dialog.showModal();
	close.focus();
}
