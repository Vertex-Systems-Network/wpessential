import { bindImportFile } from './import-file';
import { commitTransfer, readTransfer } from './transfer-json';
import { importPreviewGuard } from './import-preview';

export interface JsonDraftImportConfig {
	id: string;
	title: string;
	description: string;
	sourceLabel: string;
	validMessage: string;
	readyMessage: string;
	formattedMessage: string;
	maxLength?: number;
	localPreview?: boolean;
	initialSource?: () => string;
}

export type ImportRequest = ( commit: boolean, payload: Record< string, unknown > ) => Promise< unknown >;

function record( value: unknown ): value is Record< string, unknown > {
	return typeof value === 'object' && value !== null && ! Array.isArray( value );
}

function button( text: string ): HTMLButtonElement {
	const control = document.createElement( 'button' );
	control.type = 'button';
	control.className = 'wpe-ui-button wpe-ui-button--primary';
	control.textContent = text;
	return control;
}

export function bindJsonDraftImport( trigger: HTMLButtonElement, config: JsonDraftImportConfig, request: ImportRequest, openEditor: ( id: string ) => void ): void {
	if ( ! /^[a-z][a-z0-9-]{0,63}$/.test( config.id ) ) throw new Error( 'Invalid import ID.' );
	trigger.hidden = false;
	trigger.addEventListener( 'click', () => {
		if ( document.getElementById( config.id + '-title' ) ) return;
		const dialog = document.createElement( 'dialog' );
		dialog.className = 'wpe-ui-dialog wpe-ui-builder-export wpe-ui-cptui-import';
		const title = document.createElement( 'h2' );
		title.id = config.id + '-title';
		title.textContent = config.title;
		title.className = 'wpe-ui-dialog__title';
		dialog.setAttribute( 'aria-labelledby', title.id );
		const help = document.createElement( 'p' );
		help.className = 'wpe-ui-dialog__message';
		help.textContent = config.description;
		const label = document.createElement( 'label' );
		label.htmlFor = config.id + '-source';
		label.textContent = config.sourceLabel;
		label.className = 'wpe-ui-cptui-import__label';
		const editor = document.createElement( 'div' );
		editor.className = 'wpe-ui-cptui-json-editor';
		const toolbar = document.createElement( 'div' );
		toolbar.className = 'wpe-ui-cptui-json-editor__toolbar';
		const editorHint = document.createElement( 'span' );
		editorHint.textContent = 'JSON · 2 space indent';
		const validateJson = document.createElement( 'button' );
		validateJson.type = 'button';
		validateJson.className = 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm';
		validateJson.textContent = 'Validate JSON';
		const formatJson = document.createElement( 'button' );
		formatJson.type = 'button';
		formatJson.className = 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm';
		formatJson.textContent = 'Format JSON';
		toolbar.append( editorHint, validateJson, formatJson );
		const code = document.createElement( 'div' );
		code.dir = 'ltr';
		code.className = 'wpe-ui-cptui-json-editor__code';
		const lineNumbers = document.createElement( 'pre' );
		lineNumbers.className = 'wpe-ui-cptui-json-editor__lines';
		lineNumbers.setAttribute( 'aria-hidden', 'true' );
		const source = document.createElement( 'textarea' );
		source.dir = 'ltr';
		source.id = label.htmlFor;
		source.rows = 18;
		source.maxLength = config.maxLength ?? 262144;
		source.value = config.initialSource?.() ?? '';
		source.className = 'wpe-ui-cptui-json-editor__input';
		source.setAttribute( 'spellcheck', 'false' );
		source.setAttribute( 'autocapitalize', 'off' );
		source.setAttribute( 'autocomplete', 'off' );
		source.setAttribute( 'wrap', 'off' );
		code.append( lineNumbers, source );
		editor.append( toolbar, code );
		const status = document.createElement( 'p' );
		status.className = 'wpe-ui-cptui-import__status';
		status.setAttribute( 'role', 'status' );
		const report = document.createElement( 'pre' );
		report.tabIndex = 0;
		report.setAttribute( 'aria-label', 'Import preview report' );
		report.hidden = true;
		const preview = button( 'Preview import' );
		const create = button( 'Create draft' );
		const close = button( 'Close' );
		close.className = 'wpe-ui-button wpe-ui-button--secondary';
		const actions = document.createElement( 'div' );
		actions.className = 'wpe-ui-cptui-import__actions';
		actions.append( preview, create, close );
		bindImportFile( dialog, source, status, actions );
		create.disabled = true;
		preview.disabled = true;
		const guard = importPreviewGuard( source );
		let hash = '';
		let accepted = false;
		let reviewed = '';
		let busy = false;
		let jsonValid = false;
		const updateLines = (): void => {
			lineNumbers.textContent = Array.from( { length: Math.max( 1, source.value.split( '\n' ).length ) }, ( _, i ) => String( i + 1 ) ).join( '\n' );
		};
		const inspectJson = ( announce: boolean ): boolean => {
			if ( source.value.trim() === '' ) {
				jsonValid = false;
				source.removeAttribute( 'aria-invalid' );
				return false;
			}
			try {
				readTransfer( source.value );
				jsonValid = true;
				source.removeAttribute( 'aria-invalid' );
				if ( announce ) status.textContent = config.validMessage;
			} catch ( error ) {
				jsonValid = false;
				source.setAttribute( 'aria-invalid', 'true' );
				const message = error instanceof Error ? error.message : 'Invalid JSON.';
				if ( announce ) status.textContent = `Invalid JSON: ${ message }`;
			}
			return jsonValid;
		};

		const sync = (): void => {
			preview.disabled = busy || ! jsonValid;
			create.disabled = busy || !accepted || reviewed !== source.value;
			close.disabled = busy;
			validateJson.disabled = busy || source.value.trim() === '';
			formatJson.disabled = busy || source.value.trim() === '';
			source.readOnly = busy;
		};
		const changed = (): void => {
			accepted = false;
			hash = '';
			reviewed = '';
			report.hidden = true;
			updateLines();
			inspectJson( false );
			status.textContent = source.value.trim() === '' ? 'Paste JSON to begin.' : jsonValid ? config.readyMessage : 'JSON syntax is invalid. Use Validate JSON to see the error.';
			sync();
		};
		source.addEventListener( 'input', () => {
			changed();
		} );
		source.addEventListener( 'scroll', () => { lineNumbers.scrollTop = source.scrollTop; } );
		source.addEventListener( 'keydown', ( event ) => {
			if ( busy ) return;
			if ( event.key === 'Enter' && ! event.shiftKey && ! event.altKey && ! event.ctrlKey && ! event.metaKey ) {
				event.preventDefault();
				const start = source.selectionStart;
				const end = source.selectionEnd;
				const lineStart = source.value.lastIndexOf( '\n', start - 1 ) + 1;
				const lineBeforeCursor = source.value.slice( lineStart, start );
				const lineIndent = lineBeforeCursor.match( /^\s*/ )?.[ 0 ] ?? '';
				const opensContainer = /[\[{]\s*$/.test( lineBeforeCursor );
				const afterCursor = source.value.slice( end );
				const nextLine = afterCursor.replace( /^\n/, '' ).split( '\n', 1 )[ 0 ] ?? '';
				const closesContainer = /^\s*[\]}]/.test( nextLine );
				const currentLineIndent = opensContainer
					? `${ lineIndent }  `
					: closesContainer && lineBeforeCursor.trim() === ''
						? lineIndent.slice( 0, Math.max( 0, lineIndent.length - 2 ) )
						: lineIndent;
				if ( opensContainer && /^[\]}]/.test( afterCursor ) ) {
					const insertion = `\n${ currentLineIndent }\n${ lineIndent }`;
					source.setRangeText( insertion, start, end, 'preserve' );
					const caret = start + 1 + currentLineIndent.length;
					source.setSelectionRange( caret, caret );
				} else {
					source.setRangeText( `\n${ currentLineIndent }`, start, end, 'end' );
				}
				source.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				return;
			}
			if ( event.key === 'Tab' ) {
				event.preventDefault();
				const start = source.selectionStart;
				const end = source.selectionEnd;
				source.setRangeText( '  ', start, end, 'end' );
				source.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			}
		} );
		validateJson.addEventListener( 'click', () => { inspectJson( true ); sync(); } );
		formatJson.addEventListener( 'click', () => {
			if ( busy || ! inspectJson( true ) ) return;
			try {
				const formatted = JSON.stringify( readTransfer( source.value ), null, 2 );
				if ( formatted.length > source.maxLength ) throw new Error( 'Formatted JSON exceeds the import size limit.' );
				source.value = formatted;
				changed();
				status.textContent = config.formattedMessage;
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'JSON formatting failed.';
			}
			sync();
		} );
		preview.addEventListener( 'click', async () => {
			if ( busy || ! inspectJson( true ) ) return;
			busy = true;
			accepted = false;
			hash = '';
			reviewed = '';
			report.hidden = true;
			const attempt = guard.begin();
			status.textContent = 'Validating import…';
			sync();
			try {
				const result = await request( false, { source: attempt.value } );
				if ( ! attempt.current() ) return;
				if ( ! record( result ) || typeof result.valid !== 'boolean' ) throw new Error( 'Invalid preview response.' );
				report.textContent = JSON.stringify( result, null, 2 );
				report.hidden = false;
				if ( result.valid && ( config.localPreview || ( typeof result.source_hash === 'string' && result.source_hash ) ) ) {
					accepted = true;
					create.textContent = config.localPreview && Array.isArray( result.records ) && result.records.length > 1 ? 'Create drafts' : 'Create draft';
					hash = typeof result.source_hash === 'string' ? result.source_hash : '';
					reviewed = attempt.value;
					status.textContent = 'Preview valid. Review all mapped and unsupported fields before creating the draft.';
				} else {
					status.textContent = 'Import blocked. Review the validation report.';
				}
			} catch ( error ) {
				if ( attempt.current() ) status.textContent = error instanceof Error ? error.message : 'Import preview failed.';
			} finally {
				busy = false;
				sync();
			}
		} );
		create.addEventListener( 'click', async () => {
			if ( busy || !accepted || ( !config.localPreview && !hash ) || reviewed !== source.value || ! window.confirm( config.localPreview ? 'Create the reviewed inactive drafts? Existing records will remain unchanged.' : 'Create a new draft from this reviewed mapping? Unsupported fields will not be imported.' ) ) return;
			busy = true;
			sync();
			status.textContent = 'Creating draft…';
			try {
				const saved = await commitTransfer( async () => {
					const result = await request( true, { source: reviewed, source_hash: hash, confirmed: true } );
					if ( !record( result ) || !record( result.definition ) || typeof result.definition.id !== 'string' || typeof result.definition.status !== 'string' ) {
						throw new Error( 'Import outcome uncertain. Reload the list before retrying.' );
					}
					return { id: result.definition.id, status: result.definition.status };
				} );
				if ( config.localPreview ) dialog.close();
				openEditor( saved.id );
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'Import failed.';
			} finally {
				busy = false;
				accepted = false;
				hash = '';
				sync();
			}
		} );
		close.addEventListener( 'click', () => dialog.close() );
		dialog.addEventListener( 'cancel', ( event ) => { if ( busy ) event.preventDefault(); } );
		dialog.addEventListener( 'close', () => { guard.invalidate(); dialog.remove(); trigger.focus(); }, { once: true } );
		changed();
		dialog.append( title, help, label, editor, status, report, actions );
		( trigger.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
		dialog.showModal();
		source.focus();
	} );
}
