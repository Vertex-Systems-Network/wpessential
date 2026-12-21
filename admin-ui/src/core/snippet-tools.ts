import { activityRow } from './builder-workspace';
import { bindJsonDraftImport } from './json-draft-import';
import { emailPanel, highlightPhp } from './builder-export';
import { showExportPreview } from './export-preview';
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
	} );
	const trigger = panel.querySelector<HTMLButtonElement>( '[data-wpe-cptui-import]' );
	if ( trigger ) bindJsonDraftImport( trigger, {
		id: 'wpe-snippet-import', title: 'Import Custom Code', description: 'Drop a Custom Code JSON export or paste it below. Review the source before creating an inactive draft.',
		sourceLabel: 'Custom Code JSON source', validMessage: 'Valid JSON. Preview to check the snippet.',
		readyMessage: 'Preview to check the snippet.', formattedMessage: 'JSON formatted.', maxLength: 2097152, localPreview: true,
	}, async ( commit, payload ) => {
		const record = transfer.parse( String( payload.source ) );
		record.priority = Number( record.priority );
		if ( Array.isArray( record.display_rules ) && !record.display_rules.length ) record.display_rules = {};
		if ( !commit ) {
			const result = await ajax<{valid:boolean}>( endpoint, { operation: 'validate', record } );
			return { valid: result.valid, record };
		}
		return { definition: await ajax( endpoint, { operation: 'save', record } ) };
	}, () => {
		table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
		message( 'Imported one inactive draft.' );
	} );
	return ( form: HTMLElement, saved: {id:string;revision_no:string|number;created_at?:string;updated_at?:string;author_id?:number|string;language?:string} | null, feedback: HTMLElement, restored: () => void, dirty: () => boolean ) => {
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
		if ( !saved ) {
			for ( const label of [ 'Export PHP code', 'Export JSON' ] ) action( box, label, () => {} ).disabled = true;
			action( history, 'Revision history', () => {} ).disabled = true;
			return;
		}
		const id = saved.id;
		const revision = Number( saved.revision_no );
		const failed = ( error: unknown ) => { if ( box.isConnected ) feedback.textContent = error instanceof Error ? error.message : 'Request failed.'; };
		const mail = ( format: 'PHP' | 'JSON' ) => ( dialog: HTMLDialogElement, actions: HTMLElement ) => {
			emailPanel( dialog, actions, format, async values => {
				if ( !await confirmDialog( { title: 'Email saved code?', message: 'Send saved revision ' + revision + ' as ' + format + ' to ' + values.recipient + '?', confirmLabel: 'Send email', tone: 'danger' } ) || !box.isConnected ) return false;
				const result = await ajax<{sent:boolean}>( endpoint, { operation: 'email', id, revision, format: format.toLowerCase(), ...values, confirmed: true } );
				if ( !result.sent ) throw new Error( 'WordPress could not send the email.' );
				return true;
			} );
		};
		action( box, 'Export PHP code', button => {
			button.disabled = true;
			void ajax<{code:string}>( endpoint, { operation: 'export-php', id, revision } ).then( result => {
				if ( !button.isConnected || !result.code ) return;
				showExportPreview( button, {
					id: 'wpe-snippet-php', title: 'Export PHP code',
					description: 'Saved revision ' + revision + '. Review before pasting inside the PHP block of a child theme functions.php. Disable the original snippet to prevent duplicate output.',
					warning: saved.language === 'php' ? 'Raw PHP runs in the scope where you paste it. Apply any required hooks and conditions there.' : '',
					label: 'PHP code', previewLabel: 'Highlighted PHP code', source: result.code, preview: highlightPhp( result.code ),
					showToggle: true, copyLabel: 'Copy code', copiedMessage: 'PHP code copied.',
					fallbackMessage: 'Press Ctrl/Cmd+C to copy the selected code.', extend: mail( 'PHP' ),
				} );
			} ).catch( failed ).finally( () => { button.disabled = false; } );
		} );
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
		action( history, 'Revision history', button => {
			button.disabled = true;
			void ajax<{items:{revision_no:number;created_at:string;reason:string;author_id?:number|string}[]}>( endpoint, { operation: 'history', id } ).then( result => {
				const list = document.createElement( 'ul' );
				for ( const item of result.items ) {
					const line = document.createElement( 'li' );
					const label = document.createElement( 'span' );
					label.textContent = '#' + item.revision_no + ' · ' + item.reason + ' · ' + ( item.author_id ? 'User #' + item.author_id + ' · ' : '' ) + item.created_at + ' UTC';
					line.append( label );
					const number = Number( item.revision_no );
					if ( number < revision ) action( line, 'Compare #' + number, compare => {
						compare.disabled = true;
						void compareSnippet( compare, id, revision, number, () => { compare.closest( 'dialog' )?.close(); restored(); }, dirty ).catch( failed ).finally( () => { compare.disabled = false; } );
					} );
					list.append( line );
				}
				if ( !result.items.length ) list.textContent = 'No revisions available.';
				const dialog = document.createElement( 'dialog' );
				dialog.className = 'wpe-ui-dialog wpe-ui-builder-export wpe-ui-builder-history';
				dialog.setAttribute( 'aria-label', 'Revision history' );
				const title = document.createElement( 'h2' );
				title.textContent = 'Revision history';
				const help = document.createElement( 'p' );
				help.textContent = 'Compare saved versions with the current revision. Restoring creates an inactive draft and keeps earlier versions.';
				dialog.append( title, help, list );
				action( dialog, 'Close', () => dialog.close() );
				dialog.onclose = () => { dialog.remove(); button.focus(); };
				button.disabled = false;
				if ( !button.isConnected ) return;
				( button.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
				dialog.showModal();
			} ).catch( error => { button.disabled = false; failed( error ); } );
		} );
	};
}
