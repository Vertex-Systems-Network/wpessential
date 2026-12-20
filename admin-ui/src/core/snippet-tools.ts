import { compareSnippet } from './snippet-comparison';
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

export function snippetTools( panel: HTMLElement, table: HTMLElement, message: ( text: string ) => void ) {
	const endpoint = 'custom-code.editor';
	const transfer = moduleTransfer( {
		module: 'custom-code', label: 'Custom Code',
		fields: [ 'name', 'description', 'language', 'source_code', 'priority', 'hook_location', 'breakpoint_ids', 'display_rules' ],
		importDraft: async record => {
			if ( !await confirmDialog( { title: 'Import as a new draft?', message: 'Review imported code before activation. Existing snippets will be kept.', confirmLabel: 'Import draft' } ) ) return;
			record.priority = Number( record.priority );
			if ( Array.isArray( record.display_rules ) && !record.display_rules.length ) record.display_rules = {};
			const result = await ajax<{status:string}>( endpoint, { operation: 'save', record } );
			if ( result.status !== 'draft' ) throw new Error( 'Could not verify import.' );
			table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
			message( 'Imported one inactive draft.' );
		},
	} );
	const file = document.createElement( 'input' );
	file.type = 'file';
	file.accept = '.json,application/json';
	file.hidden = true;
	panel.append( file );
	const report = ( error: unknown ) => message( error instanceof Error ? error.message : 'Request failed.' );
	file.onchange = () => {
		const selected = file.files?.[ 0 ];
		file.value = '';
		if ( selected ) void transfer.importFile( selected ).catch( report );
	};
	const add = panel.querySelector<HTMLElement>( '[data-wpe-managed-add]' );
	if ( add?.parentElement ) add.after( action( add.parentElement, 'Import JSON', () => file.click() ) );
	return ( form: HTMLElement, saved: {id:string;revision_no:string|number} | null, feedback: HTMLElement, restored: () => void, dirty: () => boolean ) => {
		const tools = form.querySelector<HTMLElement>( '[data-wpe-builder-card="tools"]' );
		const activity = form.querySelector<HTMLElement>( '[data-wpe-builder-card="activity"]' );
		if ( !tools || !activity ) return;
		form.querySelectorAll( '[data-snippet-tools]' ).forEach( node => { node.remove(); } );
		tools.hidden = !saved;
		if ( !saved ) return;
		const container = ( parent: HTMLElement ) => {
			const box = document.createElement( 'div' );
			box.dataset.snippetTools = '';
			parent.append( box );
			return box;
		};
		const box = container( tools );
		const history = container( activity );
		const id = saved.id;
		const revision = Number( saved.revision_no );
		const failed = ( error: unknown ) => { if ( box.isConnected ) feedback.textContent = error instanceof Error ? error.message : 'Request failed.'; };
		action( box, 'Export JSON', button => {
			void ajax<Record<string, unknown>>( endpoint, { operation: 'read', id } ).then( record => {
				if ( !button.isConnected ) return;
				if ( Number( record.revision_no ) !== revision ) throw new Error( 'Reload the latest revision before exporting.' );
				transfer.exportSaved( button, id, record );
			} ).catch( failed );
		} );
		const recipient = document.createElement( 'input' );
		recipient.type = 'email';
		recipient.addEventListener( 'keydown', event => { if ( event.key === 'Enter' ) event.preventDefault(); } );
		recipient.placeholder = 'recipient@example.com';
		recipient.setAttribute( 'aria-label', 'Email recipient' );
		recipient.disabled = true;
		recipient.hidden = true;
		box.append( recipient );
		action( box, 'Send via email', button => {
			if ( recipient.hidden ) {
				recipient.hidden = recipient.disabled = false;
				recipient.focus();
				return;
			}
			if ( !recipient.value || !recipient.reportValidity() ) { recipient.focus(); return; }
			const address = recipient.value;
			recipient.disabled = true;
			button.disabled = true;
			void confirmDialog( { title: 'Email saved code?', message: 'Revision ' + revision + ' includes source code. Send JSON to ' + address + '?', confirmLabel: 'Send email', tone: 'danger' } ).then( async ok => {
				if ( !ok || !button.isConnected ) return;
				const result = await ajax<{sent:boolean}>( endpoint, { operation: 'email', id, revision, recipient: address, confirmed: true } );
				if ( button.isConnected ) feedback.textContent = result.sent ? 'WordPress accepted the email for delivery.' : 'WordPress could not send the email.';
			} ).catch( failed ).finally( () => { button.disabled = recipient.disabled = false; } );
		} );
		action( history, 'Revision history', button => {
			button.disabled = true;
			void ajax<{items:{revision_no:number;created_at:string;reason:string}[]}>( endpoint, { operation: 'history', id } ).then( result => {
				const list = document.createElement( 'ol' );
				for ( const item of result.items ) {
					const line = document.createElement( 'li' );
					line.textContent = '#' + item.revision_no + ' · ' + item.reason + ' · ' + item.created_at + ' UTC';
					const number = Number( item.revision_no );
					if ( number < revision ) action( line, 'Compare #' + number, compare => {
						compare.disabled = true;
						void compareSnippet( compare, id, revision, number, restored, dirty ).catch( failed ).finally( () => { compare.disabled = false; } );
					} );
					list.append( line );
				}
				if ( !result.items.length ) list.textContent = 'No revisions available.';
				button.replaceWith( list );
			} ).catch( error => { button.disabled = false; failed( error ); } );
		} );
	};
}
