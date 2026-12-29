import { bindHistory } from './builder-history';
import { activityRow } from './builder-workspace';
import { bindJsonDraftImport } from './json-draft-import';
import { emailPanel, showPhpExport } from './builder-export';
import { snippetRevisions } from './snippet-comparison';
import { ajax } from './ajax';
import { confirmDialog } from './dialog';
import { moduleTransfer } from './module-transfer';

function action( parent: HTMLElement, label: string, run: ( button: HTMLButtonElement ) => void ): HTMLButtonElement {
	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'wpe-ui-button wpe-ui-button--secondary';
	button.textContent = label;
	button.addEventListener( 'click', () => run( button ) );
	parent.append( button );
	return button;
}

const transfer = moduleTransfer( {
	module: 'custom-code', label: 'Custom Code',
	fields: [ 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'breakpoint_ids', 'display_rules' ],
} );

export async function exportSnippets( trigger: HTMLButtonElement, selected: {id:string;revision:number}[] ) {
	if ( !selected.length || selected.length > 20 ) throw new Error( 'Select 1 to 20 snippets.' );
	const records: Record<string, unknown>[] = [];
	for ( const item of selected ) {
		const record = await ajax<Record<string, unknown>>( 'custom-code.editor', { operation: 'read', id: item.id } );
		if ( record.id !== item.id || Number( record.revision_no ) !== item.revision ) throw new Error( 'Reload before exporting changed records.' );
		records.push( record );
	}
	transfer.exportBatch( trigger, records );
}

export function snippetTools( panel: HTMLElement, table: HTMLElement, message: ( text: string ) => void ) {
	const endpoint = 'custom-code.editor';
	let imported = 0;
	const trigger = panel.querySelector<HTMLButtonElement>( '[data-wpe-cptui-import]' );
	if ( trigger ) bindJsonDraftImport( trigger, {
		id: 'wpe-snippet-import', title: 'Import Custom Code', description: 'Drop or paste a single export or a batch of up to 20 snippets. Rename conflicts before importing. For AI or team proposals add "proposal": true at the top level to require independent review.',
		sourceLabel: 'Custom Code JSON source', validMessage: 'Valid JSON. Preview to check the snippet.',
		readyMessage: 'Preview to check the snippet.', formattedMessage: 'JSON formatted.', maxLength: 2097152, localPreview: true,
	}, async ( commit, payload ) => {
		const source = String( payload.source );
		const parsed = JSON.parse( source );
		if ( !parsed || Array.isArray( parsed ) || typeof parsed !== 'object' ) throw new Error( 'Expected a Custom Code JSON object.' );
		const batch = parsed.records;
		if ( batch !== undefined && Object.prototype.hasOwnProperty.call( parsed, 'record' ) ) throw new Error( 'Supply either record or records, never both.' );
		if ( parsed.proposal !== undefined && typeof parsed.proposal !== 'boolean' ) throw new Error( 'Use true or false for proposal.' );
		const proposal = parsed.proposal === true;
		const items = batch === undefined ? [ source ] : Array.isArray( batch ) && !parsed.record
			? batch.map( ( record: unknown ) => JSON.stringify( { module: parsed.module, version: parsed.version, record } ) ) : [];
		if ( !items.length || items.length > 20 ) throw new Error( 'Expected 1 to 20 snippets.' );
		const records: Record<string, unknown>[] = [];
		const names = new Set<string>();
		for ( const item of items ) {
			const envelope = JSON.parse( item );
			if ( envelope?.record && Object.prototype.hasOwnProperty.call( envelope.record, 'proposal' ) ) throw new Error( 'Place proposal at the top level to apply review to the whole import.' );
			const record = transfer.parse( item );
			const key = String( record.name ).trim().toLowerCase();
			if ( names.has( key ) ) throw new Error( 'Duplicate name in batch. Rename ' + record.name + '.' );
			names.add( key );
			record.priority = Number( record.priority );
			if ( Array.isArray( record.display_rules ) && !record.display_rules.length ) record.display_rules = {};
			const result = await ajax<{valid:boolean;conflict?:boolean}>( endpoint, { operation: 'validate', importing: true, record } );
			if ( result.conflict ) throw new Error( 'Name conflict. Rename ' + record.name + ' before importing.' );
			if ( result.valid !== true ) throw new Error( 'Cannot validate ' + record.name + '.' );
			records.push( record );
		}
		if ( !commit && proposal ) return { valid: true, approval: 'Independent review required', records };
		if ( !commit ) return records.length === 1 ? { valid: true, record: records[ 0 ] } : { valid: true, records };
		imported = 0;
		let definition: { id: string; status: string; conflict?: boolean } | undefined;
		try {
			for ( const record of records ) {
				definition = await ajax<{id:string;status:string;conflict?:boolean}>( endpoint, { operation: 'import-draft', proposal, record } );
				if ( definition.conflict ) throw new Error( 'Name conflict. Rename ' + record.name + ' before retrying.' );
				if ( !definition.id || definition.status !== 'draft' ) throw new Error( 'Unexpected response.' );
				imported++;
			}
		} catch ( error ) {
			table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
			throw new Error( imported + ' drafts confirmed. Check the list before retrying. ' + ( error instanceof Error ? error.message : '' ) );
		}
		return { definition };
	}, () => {
		table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
		message( imported === 1 ? 'Imported one inactive draft.' : 'Imported ' + imported + ' inactive drafts.' );
	} );
	return ( form: HTMLElement, saved: {id:string;revision_no:string|number;created_at?:string;updated_at?:string;author_id?:number|string;language?:string;status?:string;is_locked?:boolean;review?:{state:string;actor?:number};can_review?:boolean;can_withdraw?:boolean;incident?:{revision:number;time:number};diagnostic_key?:string} | null, feedback: HTMLElement, restored: ( message?: string ) => void, dirty: () => boolean ) => {
		const tools = form.querySelector<HTMLElement>( '[data-wpe-builder-card="tools"]' );
		const activity = form.querySelector<HTMLElement>( '[data-wpe-builder-card="activity"]' );
		if ( !tools || !activity ) return;
		form.querySelectorAll( '[data-snippet-tools]' ).forEach( node => { node.remove(); } );
		tools.hidden = false;
		const container = ( parent: HTMLElement ) => {
			const box = document.createElement( 'div' );
			box.dataset.snippetTools = '';
			parent.append( box );
			return box;
		};
		const box = container( tools );
		const history = container( activity );
		if ( !activity.querySelector( '[data-wpe-revisions]' ) ) {
			const revisions = document.createElement( 'div' );
			revisions.dataset.wpeRevisions = '';
			activity.append( revisions );
			bindHistory( form, 'custom-code', revisions, snippetRevisions( dirty, restored, () => !form.hasAttribute( 'data-wpe-review-pending' ) ) );
		}
		activity.querySelector( '[data-wpe-revisions]' )?.before( history );
		if ( !saved ) {
			for ( const label of [ 'Export PHP code', 'Export JSON' ] ) action( box, label, () => {} ).disabled = true;
			return;
		}
		const id = saved.id;
		const revision = Number( saved.revision_no );
		const notice = document.createElement( 'p' );
		notice.setAttribute( 'role', 'status' );
		box.append( notice );
		const failed = ( error: unknown ) => {
			if ( !box.isConnected ) return;
			notice.textContent = error instanceof Error ? error.message : 'Request failed.';
			feedback.textContent = notice.textContent;
			notice.scrollIntoView( { block: 'nearest' } );
		};
		if ( saved.diagnostic_key ) {
			const key = 'wpe-js-error:' + saved.diagnostic_key;
			try {
				const time = Number( sessionStorage.getItem( key ) );
				if ( time > 0 && time <= Date.now() ) {
					const warning = document.createElement( 'p' );
					warning.textContent = 'JavaScript error on this revision at ' + new Date( time ).toLocaleString() + ' in this tab. Inspect the browser console on the affected page.';
					history.append( warning );
					action( warning, 'Dismiss', () => { sessionStorage.removeItem( key ); warning.remove(); } );
				}
			} catch {}
		}
		if ( saved.incident ) {
			const warning = document.createElement( 'p' );
			warning.textContent = 'Render failure on revision ' + saved.incident.revision + ' at ' + new Date( saved.incident.time * 1000 ).toLocaleString() +
				( saved.incident.revision === revision ? '. Output paused. Check placement, source and devices, then save a corrected revision.' : '.' );
			history.append( warning );
		}
		if ( saved.review ) {
			const state = document.createElement( 'p' );
			state.textContent = 'Review: ' + saved.review.state + ( saved.review.actor ? ' · User #' + saved.review.actor : '' );
			history.append( state );
		}
		if ( saved.status === 'draft' && !saved.is_locked ) {
			const review = ( decision: string, label: string ) => action( box, label, async button => {
				if ( dirty() ) { failed( new Error( 'Save or discard your changes first.' ) ); return; }
				button.disabled = true;
				try {
					if ( !await confirmDialog( {
						title: label + '?', message: 'Revision ' + revision + ' stays inactive. Once submitted, this snippet requires independent approval before activation. Editing approved code requires another review.',
						confirmLabel: label, tone: 'danger',
					} ) || !box.isConnected || dirty() ) return;
					const result = await ajax<{id:string;revision_no:number;status:string}>( endpoint, {
						operation: 'review', id, expected_revision: revision, decision, confirmed: true,
					} );
					if ( result.id !== id || result.revision_no !== revision + 1 || result.status !== 'draft' ) throw new Error( 'Reload to verify the review.' );
					restored( 'Review recorded. The snippet remains a draft.' );
				} catch ( error ) { failed( error ); }
				finally { button.disabled = false; }
			} );
			if ( saved.review?.state !== 'pending' ) review( 'request', 'Request review' );
			else if ( saved.can_withdraw ) review( 'withdraw', 'Withdraw review' );
			else if ( saved.can_review ) {
				review( 'approve', 'Approve draft' );
				review( 'reject', 'Reject draft' );
			}
		}
		const mail = ( format: 'PHP' | 'JSON' ) => ( dialog: HTMLDialogElement, actions: HTMLElement ) => {
			emailPanel( dialog, actions, format, async values => {
				if ( !await confirmDialog( { title: 'Email saved code?', message: 'Send saved revision ' + revision + ' as ' + format + ' to ' + values.recipient + '?', confirmLabel: 'Send email', tone: 'danger' } ) || !box.isConnected ) return false;
				const result = await ajax<{sent:boolean}>( endpoint, { operation: 'email', id, revision, format: format.toLowerCase(), ...values, confirmed: true } );
				if ( !result.sent ) throw new Error( 'WordPress could not send the email.' );
				return true;
			} );
		};
		action( box, 'Export PHP code', button => {
			notice.textContent = 'Preparing PHP…';
			button.disabled = true;
			void ajax<{code:string}>( endpoint, { operation: 'export-php', id, revision } ).then( result => {
				if ( !button.isConnected ) return;
				notice.textContent = '';
				showPhpExport( button, result?.code, {
					id: 'wpe-snippet-php', title: 'Export PHP code',
					description: ( dirty() ? 'Unsaved changes are excluded. ' : '' ) + 'Saved revision ' + revision + '. Review before pasting inside the PHP block of a child theme functions.php. Disable the original snippet to prevent duplicate output.',
					warning: saved.language === 'php' ? 'Raw PHP runs in the scope where you paste it. Apply any required hooks and conditions there.' : '',
					label: 'PHP code', previewLabel: 'Highlighted PHP code', extend: mail( 'PHP' ),
				} );
			} ).catch( failed ).finally( () => { button.disabled = false; } );
		} );
		if ( saved.language && [ 'css', 'js', 'javascript', 'html' ].includes( saved.language ) ) {
			action( box, 'Export for review', button => {
				button.disabled = true;
				void ajax<Record<string, unknown>>( endpoint, { operation: 'read', id } ).then( record => {
					if ( !button.isConnected ) return;
					if ( record.id !== id || record.language !== saved.language || Number( record.revision_no ) !== revision ) throw new Error( 'Reload before exporting changed records.' );
					transfer.exportProposal( button, id, record );
				} ).catch( failed ).finally( () => { button.disabled = false; } );
			} );
		}
		action( box, 'Export JSON', button => {
			void ajax<Record<string, unknown>>( endpoint, { operation: 'read', id } ).then( record => {
				if ( !button.isConnected ) return;
				if ( Number( record.revision_no ) !== revision ) throw new Error( 'Reload the latest revision before exporting.' );
				transfer.exportSaved( button, id, record, mail( 'JSON' ) );
			} ).catch( failed );
		} );
		const hint = document.createElement( 'p' );
		hint.className = 'wpe-ui-muted';
		hint.textContent = 'Exports the last saved revision. Save changes first if needed.';
		box.append( hint );
		for ( const [ label, value ] of [ [ 'Created', saved.created_at ], [ 'Updated', saved.updated_at ] ] ) {
			if ( !value ) continue;
			history.append( activityRow( label + ':', value, label === 'Created' && saved.author_id ? 'User #' + saved.author_id : undefined ) );
		}
	};
}
