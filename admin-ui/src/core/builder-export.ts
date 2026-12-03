// Read-only PHP export of the canonical saved definition, not browser-supplied code.
type ExportResponse = { code?: string; key?: string; revision?: number; warnings?: string[]; error?: string };
type ExportRoute = { type: string; nonce: string };
type Bootstrap = { ajaxUrl: string; ajaxAction: string; routes: { exportPhp?: ExportRoute; emailPhp?: ExportRoute } };

// Only the declarative PHP subset emitted by the server is highlighted.
// Text nodes preserve exact source and never interpret PHP strings as HTML.
function highlightPhp( source: string ): HTMLElement {
	const code = document.createElement( 'code' );
	const tokens = /\/\/[^\r\n]*|'(?:\\[\s\S]|[^'\\])*'|\b(?:static|function|if|return|true|false|null)\b|\b(?:add_action|taxonomy_exists|post_type_exists|register_taxonomy|register_post_type)\b|\b\d+(?:\.\d+)?\b/g;
	let offset = 0;
	for ( const match of source.matchAll( tokens ) ) {
		const index = match.index ?? 0;
		code.append( document.createTextNode( source.slice( offset, index ) ) );
		const token = document.createElement( 'span' );
		const value = match[ 0 ];
		token.className = 'wpe-ui-builder-export__token--' + ( value.startsWith( '//' ) ? 'comment' : value.startsWith( "'" ) ? 'string' : /^\d/.test( value ) ? 'number' : /^(?:static|function|if|return|true|false|null)$/.test( value ) ? 'keyword' : 'function' );
		token.textContent = value;
		code.append( token );
		offset = index + value.length;
	}
	code.append( document.createTextNode( source.slice( offset ) ) );
	return code;
}

function bindEmail( bootstrap: Bootstrap, dialog: HTMLDialogElement, actions: HTMLElement, id: string, revision: number ): void {
	const route = bootstrap.routes.emailPhp;
	if ( ! route ) return;
	const toggle = document.createElement( 'button' );
	toggle.type = 'button';
	toggle.className = 'wpe-ui-button wpe-ui-button--secondary';
	toggle.textContent = 'Send via email';
	toggle.setAttribute( 'aria-expanded', 'false' );
	const panel = document.createElement( 'form' );
	panel.className = 'wpe-ui-builder-export__email';
	panel.hidden = true;
	panel.setAttribute( 'aria-label', 'Email PHP export' );
	const field = ( caption: string, input: HTMLInputElement | HTMLTextAreaElement ): void => {
		const label = document.createElement( 'label' );
		label.append( document.createTextNode( caption ), input );
		panel.append( label );
	};
	const recipient = document.createElement( 'input' );
	recipient.type = 'email';
	recipient.required = true;
	recipient.maxLength = 254;
	recipient.autocomplete = 'email';
	field( 'Recipient email', recipient );
	const subject = document.createElement( 'input' );
	subject.type = 'text';
	subject.required = true;
	subject.maxLength = 160;
	subject.value = 'WPEssential PHP registration export';
	field( 'Subject', subject );
	const note = document.createElement( 'textarea' );
	note.maxLength = 1000;
	note.rows = 3;
	field( 'Message (optional)', note );
	const send = document.createElement( 'button' );
	send.type = 'submit';
	send.className = 'wpe-ui-button wpe-ui-button--primary';
	send.textContent = 'Send email';
	const status = document.createElement( 'p' );
	status.setAttribute( 'role', 'status' );
	panel.append( send, status );
	toggle.addEventListener( 'click', () => {
		panel.hidden = ! panel.hidden;
		toggle.setAttribute( 'aria-expanded', String( ! panel.hidden ) );
		if ( ! panel.hidden ) recipient.focus();
	} );
	panel.addEventListener( 'submit', async ( event ) => {
		event.preventDefault();
		if ( send.disabled || ! panel.reportValidity() ) return;
		send.disabled = true;
		status.textContent = '';
		try {
			const body = new URLSearchParams( {
				action: bootstrap.ajaxAction,
				type: route.type,
				nonce: route.nonce,
				payload_json: JSON.stringify( { id, expected_revision: revision, recipient: recipient.value, subject: subject.value, message: note.value } ),
			} );
			const response = await fetch( bootstrap.ajaxUrl, { method: 'POST', credentials: 'same-origin', body } );
			const envelope = await response.json() as { success?: boolean; data?: { sent?: boolean; error?: string } };
			if ( ! response.ok || ! envelope.success || ! envelope.data?.sent ) {
				throw new Error( envelope.data?.error ?? 'Email could not be sent.' );
			}
			status.textContent = 'Email accepted by the site mail service.';
		} catch ( error ) {
			status.textContent = error instanceof Error ? error.message : 'Email could not be sent.';
		} finally {
			send.disabled = false;
		}
	} );
	actions.prepend( toggle );
	dialog.append( panel );
}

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
			editor.hidden = true;
			const preview = document.createElement( 'pre' );
			preview.className = 'wpe-ui-builder-export__code wpe-ui-builder-export__highlight';
			preview.setAttribute( 'aria-label', 'Highlighted PHP registration code' );
			preview.tabIndex = 0;
			preview.append( highlightPhp( data.code ) );
			const plain = document.createElement( 'button' );
			plain.type = 'button';
			plain.className = 'wpe-ui-button wpe-ui-button--secondary';
			plain.textContent = 'Plain text';
			plain.setAttribute( 'aria-pressed', 'false' );
			const showPlain = ( visible: boolean ): void => {
				editor.hidden = ! visible;
				preview.hidden = visible;
				plain.setAttribute( 'aria-pressed', String( visible ) );
			};
			plain.addEventListener( 'click', () => showPlain( Boolean( editor.hidden ) ) );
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
					showPlain( true );
					editor.focus();
					editor.select();
					result.textContent = 'Clipboard unavailable. Press Ctrl/Cmd+C to copy the selected code.';
				}
			} );
			close.addEventListener( 'click', () => dialog.close() );
			dialog.addEventListener( 'close', () => { dialog.remove(); button.focus(); }, { once: true } );
			actions.append( plain, copy, close );
			dialog.append( title, message, warning, preview, editor, result, actions );
			bindEmail( bootstrap, dialog, actions, id, revision );
			( form.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
			dialog.showModal();
		} catch ( error ) {
			feedback.textContent = error instanceof Error ? error.message : 'PHP export failed.';
		} finally {
			refresh();
		}
	} );
}
