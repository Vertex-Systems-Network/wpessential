import { builderRequest } from './builder-request';
import { previewTransfer } from './transfer-json';
import { showExportPreview } from './export-preview';

// Read-only PHP and JSON export of the canonical saved definition, not browser-supplied code.
type ExportResponse = { code?: string; json?: string; key?: string; revision?: number; warnings?: string[]; error?: string };
type ExportRoute = { type: string; nonce: string };
type Bootstrap = { ajaxUrl: string; ajaxAction: string; routes: { exportPhp?: ExportRoute; emailPhp?: ExportRoute } };

// Only the declarative PHP subset emitted by the server is highlighted.
// Text nodes preserve exact source and never interpret PHP strings as HTML.
export function highlightPhp( source: string ): HTMLElement {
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

export function emailPanel( dialog: HTMLDialogElement, actions: HTMLElement, format: 'PHP' | 'JSON', deliver: ( values: {recipient:string;subject:string;message:string} ) => Promise<boolean>, kind = 'Custom Code' ): void {
	const toggle = document.createElement( 'button' );
	toggle.type = 'button';
	toggle.className = 'wpe-ui-button wpe-ui-button--secondary';
	toggle.textContent = 'Send via email';
	toggle.setAttribute( 'aria-expanded', 'false' );
	const panel = document.createElement( 'form' );
	panel.className = 'wpe-ui-builder-export__email';
	panel.hidden = true;
	panel.setAttribute( 'aria-label', 'Email ' + format + ' export' );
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
	subject.value = 'WPEssential ' + format + ' ' + kind + ' export';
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
			if ( !await deliver( { recipient: recipient.value, subject: subject.value, message: note.value } ) ) return;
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

function bindEmail( bootstrap: Bootstrap, dialog: HTMLDialogElement, actions: HTMLElement, id: string, revision: number, format: 'PHP' | 'JSON' = 'PHP' ): void {
	const route = bootstrap.routes.emailPhp;
	if ( !route ) return;
	emailPanel( dialog, actions, format, async values => {
		const data = await builderRequest( bootstrap, route, {
			id, expected_revision: revision, ...values, ...( format === 'JSON' ? { format: 'json' } : {} ),
		}, 'Email could not be sent.' ) as { sent?: boolean; error?: string } | undefined;
		if ( !data?.sent ) throw new Error( data?.error ?? 'Email could not be sent.' );
		return true;
	}, 'registration' );
}

export function bindBuilderExport( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy', sidebar: HTMLElement, bootstrapId: string ): void {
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
	const jsonButton = button.cloneNode( false ) as HTMLButtonElement;
	jsonButton.textContent = 'Export JSON';
	const hint = document.createElement( 'p' );
	hint.className = 'wpe-ui-muted';
	hint.textContent = 'Exports the last saved revision. Save changes first if needed.';
	const feedback = document.createElement( 'p' );
	feedback.setAttribute( 'role', 'status' );
	feedback.className = 'wpe-ui-muted';
	let pending = false;
	const currentId = () => form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-id' )?.value;
	const currentRevision = () => Number( form.querySelector< HTMLInputElement >( '#wpessential-' + prefix + '-revision' )?.value );
	const refresh = (): void => {
		button.disabled = pending || ! currentId();
		jsonButton.disabled = button.disabled;
	};
	form.addEventListener( 'change', refresh );
	form.addEventListener( 'reset', () => window.setTimeout( refresh ) );
	// Hidden id is assigned programmatically when the editor loads or saves.
	new MutationObserver( refresh ).observe( form.querySelector( '#wpessential-' + prefix + '-id' ) ?? form, { attributes: true, attributeFilter: [ 'value' ] } );
	sidebar.append( button, jsonButton, hint, feedback );
	refresh();

	const requestExport = async ( json: boolean ): Promise<void> => {
		if ( pending ) return;
		const id = currentId();
		const revision = currentRevision();
		if ( ! id || ! Number.isInteger( revision ) || revision < 1 ) return;
		pending = true;
		refresh();
		feedback.textContent = '';
		try {
			const data = await builderRequest( bootstrap, route, {
				id, expected_revision: revision, ...( json ? { format: 'json' } : {} ),
			}, 'Registration export could not be generated.' ) as ExportResponse | undefined;
			if ( !data || data.error ) throw new Error( data?.error ?? 'Registration export could not be generated.' );
			if ( ! form.isConnected || currentId() !== id || currentRevision() !== revision ) return;
			if ( data.revision !== undefined && data.revision !== revision ) throw new Error( 'Export revision changed. Refresh and try again.' );
			if ( json ) {
				if ( typeof data.json !== 'string' || data.revision !== revision || ! data.key ) throw new Error( 'Invalid JSON export response.' );
				const safeKey = data.key.replace( /[^a-z0-9_-]/gi, '-' ).slice( 0, 60 );
				previewTransfer( jsonButton, {
					id: 'wpe-builder-json-export',
					email: ( dialog, actions ) => bindEmail( bootstrap, dialog, actions, id, revision, 'JSON' ),
					title: 'Export JSON',
					description: [ 'Saved registration revision ' + revision + '.', ...( data.warnings ?? [] ) ].join( ' ' ),
					filename: prefix + '-' + safeKey + '-r' + revision + '.json',
				}, data.json );
				return;
			}
			showPhpExport( button, data.code, {
				id: 'wpe-builder-export', title: 'Export PHP code',
				description: 'Saved revision ' + revision + '. Paste into the existing PHP block of a child theme functions.php or site plugin. Disable the original registration on the destination first.',
				warning: Array.isArray( data.warnings ) ? data.warnings.join( ' ' ) : '',
				label: 'PHP registration code', previewLabel: 'Highlighted PHP registration code',
				extend: ( dialog, actions ) => bindEmail( bootstrap, dialog, actions, id, revision ),
			} );
		} catch ( error ) {
			feedback.textContent = error instanceof Error ? error.message : 'Registration export failed.';
		} finally {
			pending = false;
			refresh();
		}
	};
	button.addEventListener( 'click', () => { void requestExport( false ); } );
	jsonButton.addEventListener( 'click', () => { void requestExport( true ); } );
}

type PhpPreview = Pick<Parameters<typeof showExportPreview>[1], 'id' | 'title' | 'description' | 'warning' | 'label' | 'previewLabel' | 'extend'>;

export function showPhpExport( trigger: HTMLButtonElement, source: unknown, options: PhpPreview ): void {
	if ( typeof source !== 'string' || !source.trim() ) throw new Error( 'No PHP returned. Check the saved source and export permissions.' );
	showExportPreview( trigger, {
		...options, source, preview: highlightPhp( source ), showToggle: true,
		copyLabel: 'Copy code', copiedMessage: 'PHP code copied.',
		fallbackMessage: 'Clipboard unavailable. Press Ctrl/Cmd+C to copy the selected code.',
	} );
}
