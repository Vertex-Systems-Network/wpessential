import { promptProposal } from './prompt-proposal';
import { confirmDialog } from './dialog';
import type { CodeEditor } from './snippet-source';

const examples: Record<string, [string, string][]> = {
	css: [
		[ 'Keyboard focus', ':focus-visible { outline: 3px solid #175cd3; outline-offset: 3px; }' ],
		[ 'Responsive images', '.entry-content img { max-width: 100%; height: auto; }' ],
		[ 'Notice style', '.wpe-notice { border-left: 4px solid teal; padding: 1rem; background: #eefaf8; }' ],
	],
	html: [
		[ 'Notice', '<aside class="wpe-notice"><strong>Notice</strong><p>Our opening hours have changed.</p></aside>' ],
		[ 'Disclosure', '<details><summary>Delivery information</summary><p>Check your confirmation email for tracking details.</p></details>' ],
	],
	javascript: [
		[ 'Print button', "document.querySelectorAll('[data-print]').forEach(button => button.addEventListener('click', () => window.print()));" ],
	],
};

export function snippetLibrary( bar: HTMLElement, source: HTMLTextAreaElement, language: HTMLSelectElement, current: () => CodeEditor | null ) {
	const read = () => current()?.getValue() ?? source.value;
	const create = ( title: string ) => {
		const control = document.createElement( 'button' );
		control.className = 'wpe-ui-button wpe-ui-button--secondary';
		control.type = 'button';
		control.textContent = title;
		return control;
	};
	const library = create( 'Templates' );
	const preview = create( 'Preview' );
	const size = document.createElement( 'span' );
	const ai = create( 'Generate with AI' );
	bar.append( library, preview, ai, size );
	const open = ( label: string ) => {
		const dialog = document.createElement( 'dialog' );
		dialog.className = 'wpe-ui-dialog wpe-ui-builder-export';
		dialog.setAttribute( 'aria-label', label );
		const close = create( 'Close' );
		close.onclick = () => dialog.close();
		dialog.onclose = () => dialog.remove();
		dialog.append( close );
		( bar.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
		dialog.showModal();
		return dialog;
	};
	ai.onclick = () => promptProposal( open( 'Generate a code proposal' ), language.value, create );
	library.onclick = () => {
		const mode = language.value;
		const dialog = open( 'Snippet templates' );
		for ( const [ title, code ] of examples[ mode ] ?? [] ) {
			const insert = create( 'Use ' + title );
			const sample = document.createElement( 'pre' );
			sample.textContent = code;
			insert.onclick = async () => {
				const original = read();
				if ( original && !await confirmDialog( { title: 'Replace editor contents?', message: 'The template replaces the current source. Review before saving.', confirmLabel: 'Replace' } ) ) return;
				if ( !dialog.open || read() !== original || mode !== language.value ) return;
				current()?.setValue( code );
				source.value = code;
				source.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				dialog.close();
			};
			dialog.append( insert, sample );
		}
	};
	preview.onclick = () => {
		const dialog = open( 'Isolated preview' );
		const frame = document.createElement( 'iframe' );
		frame.title = 'Static preview without scripts or network access';
		frame.setAttribute( 'sandbox', '' );
		frame.style.cssText = 'width:100%;height:45vh;border:0;pointer-events:none';
		frame.tabIndex = -1;
		const doc = document.implementation.createHTMLDocument( '' );
		const policy = doc.createElement( 'meta' );
		policy.httpEquiv = 'Content-Security-Policy';
		policy.content = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
		doc.head.append( policy );
		if ( language.value === 'css' ) {
			const style = doc.createElement( 'style' );
			style.textContent = read().replaceAll( '<', '\\3c ' );
			doc.head.append( style );
			doc.body.innerHTML = '<main class="entry-content"><h2>Page title</h2><p class="wpe-notice">Sample notice</p><button>Continue</button></main>';
		} else {
			const template = document.createElement( 'template' );
			template.innerHTML = read();
			for ( const node of template.content.querySelectorAll( '*' ) ) {
				if ( node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !/^(aside|main|section|article|div|p|span|strong|em|b|i|ul|ol|li|details|summary|button|a|h[1-6]|br|hr|pre|code|blockquote|small)$/i.test( node.tagName ) ) {
					node.remove();
					continue;
				}
				for ( const attr of Array.from( node.attributes ) ) if ( ![ 'style', 'class', 'id' ].includes( attr.name ) ) node.removeAttribute( attr.name );
			}
			doc.body.append( template.content );
		}
		frame.srcdoc = doc.documentElement.outerHTML;
		dialog.append( frame );
	};
	return () => {
		library.hidden = !Object.hasOwn( examples, language.value );
		preview.hidden = ![ 'html', 'css' ].includes( language.value );
		size.textContent = new Blob( [ read() ] ).size + ' / 262144 bytes';
	};
}
