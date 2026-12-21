import { historyDialog } from './builder-history';
import { activityRow } from './builder-workspace';
import { bindJsonDraftImport } from './json-draft-import';
import { emailPanel, showPhpExport } from './builder-export';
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
		const notice = document.createElement( 'p' );
		notice.setAttribute( 'role', 'status' );
		box.append( notice );
		const failed = ( error: unknown ) => {
			if ( !box.isConnected ) return;
			notice.textContent = error instanceof Error ? error.message : 'Request failed.';
			feedback.textContent = notice.textContent;
			notice.scrollIntoView( { block: 'nearest' } );
		};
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
			const { dialog, heading, help, status, list } = historyDialog();
			help.textContent = 'Compare saved versions with the current revision. Restoring creates an inactive draft and keeps earlier versions.';
			dialog.append( heading, help, status, list );
			let before: number | undefined;
			const more = action( dialog, 'Load older revisions', () => { void load(); } );
			const load = async () => {
				more.disabled = true;
				more.textContent = 'Load older revisions';
				status.textContent = 'Loading revisions…';
				try {
					const result = await ajax<{items:{revision_no:number|string;created_at:string;reason:string;author_id?:number|string}[]}>( endpoint, { operation: 'history', id, before } );
					if ( !dialog.open ) return;
					status.textContent = '';
					for ( const item of result.items ) {
						const line = document.createElement( 'li' );
						const label = document.createElement( 'span' );
						label.textContent = '#' + item.revision_no + ' · ' + item.reason + ' · ' + ( item.author_id ? 'User #' + item.author_id + ' · ' : '' ) + item.created_at + ' UTC';
						line.append( label );
						const number = Number( item.revision_no );
						if ( number === revision ) action( line, 'View revision ' + number, view => {
							view.disabled = true;
							void ajax<Record<string, unknown>>( endpoint, { operation: 'read', id } ).then( latest => {
								if ( latest.id !== id || Number( latest.revision_no ) !== revision ) throw new Error( 'Revision changed. Reload the editor.' );
								const source = document.createElement( 'pre' );
								source.tabIndex = 0;
								source.textContent = String( latest.source_code ?? '' );
								status.replaceChildren( source );
								source.focus();
							} ).catch( error => { status.textContent = error instanceof Error ? error.message : 'Preview unavailable.'; } ).finally( () => { view.disabled = false; } );
						} );
						if ( number < revision ) action( line, 'Compare #' + number, compare => {
							compare.disabled = true;
							void compareSnippet( compare, id, revision, number, () => { compare.closest( 'dialog' )?.close(); restored(); }, dirty ).catch( error => { status.textContent = error instanceof Error ? error.message : 'Comparison unavailable.'; } ).finally( () => { compare.disabled = false; } );
						} );
						list.append( line );
					}
					const last = Number( result.items[ result.items.length - 1 ]?.revision_no );
					more.hidden = result.items.length < 30 || !Number.isSafeInteger( last ) || last <= 1 || last >= ( before ?? Infinity );
					before = last;
					if ( !list.childElementCount ) status.textContent = 'No revisions available.';
				} catch ( error ) {
					status.textContent = error instanceof Error ? error.message : 'History unavailable.';
					more.textContent = 'Retry';
				} finally { more.disabled = false; }
			};
			action( dialog, 'Close', () => dialog.close() );
			dialog.onclose = () => { dialog.remove(); button.focus(); };
			( button.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
			dialog.showModal();
			void load();
		} );
	};
}
