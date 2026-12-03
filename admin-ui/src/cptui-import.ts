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
		dialog.className = 'wpe-ui-dialog wpe-ui-builder-export';
		const title = document.createElement( 'h2' );
		title.id = 'wpe-cptui-import-title';
		title.textContent = 'Import CPT UI JSON';
		dialog.setAttribute( 'aria-labelledby', title.id );
		const help = document.createElement( 'p' );
		help.textContent = 'Paste one post type export or one entry from the exported map. Preview shows mapped and unsupported fields. Import creates a new draft only; publish separately after reviewing it.';
		const label = document.createElement( 'label' );
		label.htmlFor = 'wpe-cptui-import-source';
		label.textContent = 'CPT UI JSON source';
		const source = document.createElement( 'textarea' );
		source.id = label.htmlFor;
		source.rows = 10;
		source.maxLength = 262144;
		const status = document.createElement( 'p' );
		status.setAttribute( 'role', 'status' );
		const report = document.createElement( 'pre' );
		report.tabIndex = 0;
		report.setAttribute( 'aria-label', 'Import preview report' );
		report.hidden = true;
		const preview = button( 'Preview import' );
		const create = button( 'Create draft' );
		const close = button( 'Close' );
		create.disabled = true;
		preview.disabled = true;
		let hash = '';
		let reviewed = '';
		let busy = false;

		const sync = (): void => {
			preview.disabled = busy || source.value.trim() === '';
			create.disabled = busy || hash === '' || reviewed !== source.value;
			close.disabled = busy;
			source.readOnly = busy;
		};
		source.addEventListener( 'input', () => {
			hash = '';
			reviewed = '';
			report.hidden = true;
			status.textContent = 'Preview the changed source before creating a draft.';
			sync();
		} );
		preview.addEventListener( 'click', async () => {
			if ( busy ) return;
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
		dialog.append( title, help, label, source, status, report, preview, create, close );
		( trigger.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
		dialog.showModal();
		source.focus();
	} );
}
