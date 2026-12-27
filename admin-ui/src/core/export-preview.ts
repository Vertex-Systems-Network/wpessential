import { copyText } from './clipboard';
interface ExportPreview {
	id: string;
	title: string;
	description: string;
	warning?: string;
	label: string;
	previewLabel: string;
	source: string;
	preview: Node;
	showToggle: boolean;
	copyLabel: string;
	copiedMessage: string;
	fallbackMessage: string;
	extend?: ( dialog: HTMLDialogElement, actions: HTMLElement ) => void;
}

export function showExportPreview( trigger: HTMLButtonElement, options: ExportPreview ): void {
	if ( document.getElementById( options.id + '-title' ) ) return;
	const dialog = document.createElement( 'dialog' );
	dialog.className = 'wpe-ui-dialog wpe-ui-builder-export';
	const title = document.createElement( 'h2' );
	title.className = 'wpe-ui-dialog__title';
	title.id = options.id + '-title';
	title.textContent = options.title;
	dialog.setAttribute( 'aria-labelledby', title.id );
	const message = document.createElement( 'p' );
	message.className = 'wpe-ui-dialog__message';
	message.textContent = options.description;
	const warning = document.createElement( 'p' );
	warning.className = 'wpe-ui-muted';
	warning.textContent = options.warning ?? '';
	warning.hidden = ! warning.textContent;
	const editor = document.createElement( 'textarea' );
	editor.dir = 'ltr';
	editor.className = 'wpe-ui-builder-export__code';
	editor.setAttribute( 'aria-label', options.label );
	editor.readOnly = true;
	editor.spellcheck = false;
	editor.value = options.source;
	editor.hidden = true;
	const preview = document.createElement( 'pre' );
	preview.dir = 'ltr';
	preview.className = 'wpe-ui-builder-export__code wpe-ui-builder-export__highlight';
	preview.setAttribute( 'aria-label', options.previewLabel );
	preview.tabIndex = 0;
	preview.append( options.preview );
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
	copy.textContent = options.copyLabel;
	copy.addEventListener( 'click', async () => {
		if ( await copyText( copy, editor.value ) ) {
			result.textContent = options.copiedMessage;
		} else {
			showPlain( true );
			editor.focus();
			editor.select();
			result.textContent = options.fallbackMessage;
		}
	} );
	close.addEventListener( 'click', () => dialog.close() );
	dialog.addEventListener( 'close', () => { dialog.remove(); trigger.focus(); }, { once: true } );
	if ( options.showToggle ) actions.append( plain );
	actions.append( copy, close );
	dialog.append( title, message, warning, preview, editor, result, actions );
	options.extend?.( dialog, actions );
	( trigger.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
	dialog.showModal();
}

interface JsonExportConfig {
	email?: ExportPreview['extend'];
	id: string;
	title: string;
	description: string;
	filename: string;
}

/** Accept the authorized adapter's JSON text, never executable module code. */
export function showJsonExport( trigger: HTMLButtonElement, config: JsonExportConfig, source: string ): void {
	if ( typeof config.id !== 'string' || ! /^[a-z][a-z0-9-]{0,63}$/.test( config.id )
		|| typeof config.filename !== 'string' || ! /^[a-z0-9][a-z0-9_-]{0,95}\.json$/i.test( config.filename )
		|| typeof config.title !== 'string' || ! config.title.trim() || typeof config.description !== 'string'
		|| typeof source !== 'string' ) throw new Error( 'Invalid JSON export configuration.' );
	const data: unknown = JSON.parse( source );
	if ( ! data || typeof data !== 'object' ) throw new Error( 'Expected a JSON object or array.' );
	const filename = config.filename;
	showExportPreview( trigger, {
		id: config.id, title: config.title, description: config.description,
		label: 'JSON source', previewLabel: 'JSON preview', source,
		preview: document.createTextNode( source ), showToggle: false,
		copyLabel: 'Copy JSON', copiedMessage: 'JSON copied.',
		fallbackMessage: 'Clipboard unavailable. Press Ctrl/Cmd+C to copy the selected JSON.',
		extend: ( dialog, actions ) => {
			const download = document.createElement( 'a' );
			download.className = 'wpe-ui-button wpe-ui-button--secondary';
			download.textContent = 'Download JSON';
			download.download = filename;
			const url = URL.createObjectURL( new Blob( [ source ], { type: 'application/json' } ) );
			download.href = url;
			dialog.addEventListener( 'close', () => URL.revokeObjectURL( url ), { once: true } );
			actions.prepend( download );
			config.email?.( dialog, actions );
		},
	} );
}
