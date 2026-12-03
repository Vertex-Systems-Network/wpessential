// Read-only PHP export of the canonical saved definition, not browser-supplied code.
type ExportResponse = { code?: string; key?: string; revision?: number; warnings?: string[]; error?: string };
type ExportRoute = { type: string; nonce: string };
type Bootstrap = { ajaxUrl: string; ajaxAction: string; routes: { exportPhp?: ExportRoute } };

export function bindBuilderExport( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy', sidebar: HTMLElement ): void {
	const bootstrapId = prefix === 'cpt' ? 'wpessential-admin-bootstrap' : 'wpessential-taxonomy-bootstrap';
	let bootstrap: Bootstrap;
	try {
		bootstrap = JSON.parse( document.getElementById( bootstrapId )?.textContent ?? '{}' ) as Bootstrap;
	} catch {
		return;
	}
	const route = bootstrap.routes?.exportPhp;
	if ( ! route || ! bootstrap.ajaxUrl || ! bootstrap.ajaxAction ) return;
	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'wpe-ui-button wpe-ui-button--secondary';
	button.textContent = 'Export PHP code';
	const hint = document.createElement( 'p' );
	hint.className = 'wpe-ui-muted';
	hint.textContent = 'Exports the last saved revision. Save changes first if needed.';
	const feedback = document.createElement( 'p' );
	feedback.setAttribute( 'role', 'status' );
	feedback.className = 'wpe-ui-muted';
	const refresh = (): void => {
		button.disabled = ! form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-id' )?.value;
	};
	form.addEventListener( 'change', refresh );
	form.addEventListener( 'reset', () => window.setTimeout( refresh ) );
	// Hidden id is assigned programmatically when the editor loads or saves.
	new MutationObserver( refresh ).observe( form.querySelector( '#wpessential-' + prefix + '-id' ) ?? form, { attributes: true, attributeFilter: [ 'value' ] } );
	sidebar.append( button, hint, feedback );
	refresh();

	button.addEventListener( 'click', async () => {
		const id = form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-id' )?.value;
		const revision = Number( form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-revision' )?.value );
		if ( ! id || ! Number.isInteger( revision ) || revision < 1 ) return;
		button.disabled = true;
		feedback.textContent = '';
		try {
			const body = new URLSearchParams( {
				action: bootstrap.ajaxAction,
				type: route.type,
				nonce: route.nonce,
				payload_json: JSON.stringify( { id, expected_revision: revision } ),
			} );
			const response = await fetch( bootstrap.ajaxUrl, { method: 'POST', credentials: 'same-origin', body } );
			const envelope = await response.json() as { success?: boolean; data?: ExportResponse };
			const data = envelope.data;
			if ( ! response.ok || ! envelope.success || ! data || typeof data.code !== 'string' ) {
				throw new Error( data?.error ?? 'PHP export could not be generated.' );
			}
			const dialog = document.createElement( 'dialog' );
			dialog.className = 'wpe-ui-dialog wpe-ui-builder-export';
			const title = document.createElement( 'h2' );
			title.className = 'wpe-ui-dialog__title';
			title.id = 'wpe-builder-export-title';
			title.textContent = 'Export PHP code';
			dialog.setAttribute( 'aria-labelledby', title.id );
			const message = document.createElement( 'p' );
			message.className = 'wpe-ui-dialog__message';
			message.textContent = 'Saved revision ' + revision + '. Paste into the existing PHP block of a child theme functions.php or site plugin. Disable the original registration on the destination first.';
			const warning = document.createElement( 'p' );
			warning.className = 'wpe-ui-muted';
			warning.textContent = Array.isArray( data.warnings ) ? data.warnings.join( ' ' ) : '';
			warning.hidden = ! warning.textContent;
			const editor = document.createElement( 'textarea' );
			editor.className = 'wpe-ui-builder-export__code';
			editor.setAttribute( 'aria-label', 'PHP registration code' );
			editor.readOnly = true;
			editor.spellcheck = false;
			editor.value = data.code;
			const result = document.createElement( 'p' );
			result.setAttribute( 'role', 'status' );
			const actions = document.createElement( 'div' );
			actions.className = 'wpe-ui-dialog__actions';
			const close = document.createElement( 'button' );
			close.type = 'button';
			close.className = 'wpe-ui-button wpe-ui-button--ghost';
			close.textContent = 'Close';
			const copy = document.createElement( 'button' );
			copy.type = 'button';
			copy.className = 'wpe-ui-button wpe-ui-button--primary';
			copy.textContent = 'Copy code';
			copy.addEventListener( 'click', async () => {
				try {
					await navigator.clipboard.writeText( editor.value );
					result.textContent = 'PHP code copied.';
				} catch {
					editor.focus();
					editor.select();
					result.textContent = 'Clipboard unavailable. Press Ctrl/Cmd+C to copy the selected code.';
				}
			} );
			close.addEventListener( 'click', () => dialog.close() );
			dialog.addEventListener( 'close', () => { dialog.remove(); button.focus(); }, { once: true } );
			actions.append( copy, close );
			dialog.append( title, message, warning, editor, result, actions );
			( form.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
			dialog.showModal();
		} catch ( error ) {
			feedback.textContent = error instanceof Error ? error.message : 'PHP export failed.';
		} finally {
			refresh();
		}
	} );
}
