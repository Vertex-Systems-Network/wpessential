// A create-only compatibility workflow. The server maps and validates the same source again on commit.
type ImportRequest = ( commit: boolean, payload: Record< string, unknown > ) => Promise< unknown >;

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

export function bindCptUiImport( trigger: HTMLButtonElement, request: ImportRequest, openEditor: ( id: string ) => void ): void {
	trigger.hidden = false;
	trigger.addEventListener( 'click', () => {
		const dialog = document.createElement( 'dialog' );
		dialog.className = 'wpe-ui-dialog wpe-ui-builder-export wpe-ui-cptui-import';
		const title = document.createElement( 'h2' );
		title.id = 'wpe-cptui-import-title';
		title.textContent = 'Import a Custom Post Type from CPT UI JSON';
		title.className = 'wpe-ui-dialog__title';
		dialog.setAttribute( 'aria-labelledby', title.id );
		const help = document.createElement( 'p' );
		help.className = 'wpe-ui-dialog__message';
		help.textContent = 'Paste a CPT UI post type export or one entry from its exported map. Validate and format the JSON here, then preview the mapped fields. Import creates a draft for you to review before publishing.';
		const label = document.createElement( 'label' );
		label.htmlFor = 'wpe-cptui-import-source';
		label.textContent = 'CPT UI JSON source';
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
		code.className = 'wpe-ui-cptui-json-editor__code';
		const lineNumbers = document.createElement( 'pre' );
		lineNumbers.className = 'wpe-ui-cptui-json-editor__lines';
		lineNumbers.setAttribute( 'aria-hidden', 'true' );
		const source = document.createElement( 'textarea' );
		source.id = label.htmlFor;
		source.rows = 18;
		source.maxLength = 262144;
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
		create.disabled = true;
		preview.disabled = true;
		let hash = '';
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
				JSON.parse( source.value ) as unknown;
				jsonValid = true;
				source.removeAttribute( 'aria-invalid' );
				if ( announce ) status.textContent = 'JSON syntax is valid. Preview import to check CPT UI field mapping.';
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
			create.disabled = busy || hash === '' || reviewed !== source.value;
			close.disabled = busy;
			validateJson.disabled = busy || source.value.trim() === '';
			formatJson.disabled = busy || source.value.trim() === '';
			source.readOnly = busy;
		};
		const changed = (): void => {
			hash = '';
			reviewed = '';
			report.hidden = true;
			updateLines();
			inspectJson( false );
			status.textContent = source.value.trim() === '' ? 'Paste JSON to begin.' : jsonValid ? 'JSON syntax is valid. Preview import to validate the CPT UI mapping.' : 'JSON syntax is invalid. Use Validate JSON to see the error.';
			sync();
		};
		source.addEventListener( 'input', () => {
			changed();
		} );
		source.addEventListener( 'scroll', () => { lineNumbers.scrollTop = source.scrollTop; } );
		source.addEventListener( 'keydown', ( event ) => {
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
			if ( ! inspectJson( true ) ) return;
			try {
				source.value = JSON.stringify( JSON.parse( source.value ) as unknown, null, 2 );
				changed();
				status.textContent = 'JSON formatted with 2 space indentation. Preview import to validate the CPT UI mapping.';
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'JSON formatting failed.';
			}
			sync();
		} );
		preview.addEventListener( 'click', async () => {
			if ( busy || ! inspectJson( true ) ) return;
			busy = true;
			hash = '';
			reviewed = '';
			report.hidden = true;
			status.textContent = 'Validating import…';
			sync();
			try {
				const result = await request( false, { source: source.value } );
				if ( ! record( result ) || typeof result.valid !== 'boolean' ) throw new Error( 'Invalid preview response.' );
				report.textContent = JSON.stringify( result, null, 2 );
				report.hidden = false;
				if ( result.valid && typeof result.source_hash === 'string' ) {
					hash = result.source_hash;
					reviewed = source.value;
					status.textContent = 'Preview valid. Review all mapped and unsupported fields before creating the draft.';
				} else {
					status.textContent = 'Import blocked. Review the validation report.';
				}
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'Import preview failed.';
			} finally {
				busy = false;
				sync();
			}
		} );
		create.addEventListener( 'click', async () => {
			if ( busy || ! hash || reviewed !== source.value || ! window.confirm( 'Create a new draft from this reviewed mapping? Unsupported fields will not be imported.' ) ) return;
			busy = true;
			sync();
			status.textContent = 'Creating draft…';
			try {
				const result = await request( true, { source: reviewed, source_hash: hash, confirmed: true } );
				if ( ! record( result ) || ! record( result.definition ) || typeof result.definition.id !== 'string' || result.definition.status !== 'draft' ) throw new Error( 'Import outcome uncertain. Reload the list before retrying.' );
				openEditor( result.definition.id );
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'Import failed.';
			} finally {
				busy = false;
				hash = '';
				sync();
			}
		} );
		close.addEventListener( 'click', () => dialog.close() );
		dialog.addEventListener( 'cancel', ( event ) => { if ( busy ) event.preventDefault(); } );
		dialog.addEventListener( 'close', () => { dialog.remove(); trigger.focus(); }, { once: true } );
		status.textContent = 'Paste JSON to begin.';
		updateLines();
		dialog.append( title, help, label, editor, status, report, actions );
		( trigger.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
		dialog.showModal();
		source.focus();
	} );
}
