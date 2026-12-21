import { ajax } from './ajax';
import { confirmDialog } from './dialog';
import type { CodeEditor } from './snippet-source';

const properties = new Set( 'background background-color color display position padding padding-top padding-bottom margin margin-top margin-bottom width height max-width max-height font-family font-weight font-size border border-radius line-height text-align overflow opacity visibility transform transition cursor box-shadow'.split( ' ' ) );
const spelling: Record<string, string> = {
	colro: 'color', colour: 'color', backgroud: 'background', 'backgroud-color': 'background-color',
	paddding: 'padding', margn: 'margin', widht: 'width', heigth: 'height', diplay: 'display',
	'font-szie': 'font-size', 'border-raduis': 'border-radius', postion: 'position',
};

// Mask literals and comments before matching typos. Decline ambiguous literals.
function protectedSource( source: string, js: boolean ) {
	if ( source.includes( '\uE000' ) ) return null;
	const tokens: string[] = [];
	const masked = source.replace( /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g, token => {
		tokens.push( token );
		return '\uE000';
	} );
	if ( /["'\x60\\/]/.test( masked ) || ( !js && tokens.some( token => token.startsWith( '//' ) ) ) ) return null;
	return { masked, restore: ( value: string ) => {
		let index = 0;
		return value.replace( /\uE000/g, () => tokens[ index++ ] ?? '' );
	} };
}

export function corrections( language: string, source: string ): string {
	const safe = protectedSource( source, language === 'javascript' );
	if ( !safe ) return source;
	const { masked, restore } = safe;
	if ( language === 'css' && !/url\s*\(|--[\w-]+\s*:/i.test( masked ) ) {
		return restore( masked.replace( /\{([^{}]*)\}/g, ( _block, body: string ) => {
			const fixed = body.replace( /(^|[;\n])([ \t\uE000]*)([a-z-]+)([ \t]*):/gi, ( original, separator: string, space: string, property: string, gap: string ) => {
				const key = property.toLowerCase();
				const name = Object.hasOwn( spelling, key ) ? spelling[ key ] : key;
				if ( !name || !properties.has( name ) ) return original;
				return separator + space + name + gap + ':';
			} ).replace( /([^;\s\uE000])([ \t]*\r?\n[ \t]*)([a-z-]+)\s*:/gi, ( original, end: string, space: string, name: string ) =>
				properties.has( name ) ? end + ';' + space + name + ':' : original );
			return '{' + fixed + '}';
		} ) );
	}
	if ( language === 'javascript' ) {
		return restore( masked.replace( /\bdocument\.querySelecotr(?=\s*\()/g, 'document.querySelector' )
			.replace( /\b([A-Za-z_$][\w$]*)\.addEventListner(?=\s*\()/g, '$1.addEventListener' )
			.replace( /\bconsole\.logg(?=\s*\()/g, 'console.log' ) );
	}
	return source;
}

export function correctionTools( parent: HTMLElement, area: HTMLTextAreaElement, language: HTMLSelectElement, current: () => CodeEditor | null ) {
	const check = document.createElement( 'button' );
	const undo = document.createElement( 'button' );
	const note = document.createElement( 'span' );
	note.setAttribute( 'role', 'status' );
	for ( const button of [ check, undo ] ) {
		button.type = 'button';
		button.className = 'wpe-ui-button wpe-ui-button--secondary';
	}
	check.textContent = 'Check & fix';
	undo.textContent = 'Undo fix';
	parent.append( check, undo, note );
	const read = () => current()?.getValue() ?? area.value;
	const write = ( value: string ) => {
		current()?.setValue( value );
		area.value = value;
		area.dispatchEvent( new Event( 'input', { bubbles: true } ) );
	};
	let version = 0;
	const reset = () => {
		version++;
		check.hidden = ![ 'php', 'css', 'javascript' ].includes( language.value );
		check.disabled = false;
		undo.hidden = true;
		undo.onclick = null;
		note.textContent = '';
	};
	check.onclick = async () => {
		const request = ++version;
		const original = read();
		const mode = language.value;
		const unchanged = () => request === version && mode === language.value && read() === original;
		check.disabled = true;
		note.textContent = 'Checking code…';
		try {
			let proposal = corrections( mode, original );
			if ( mode === 'php' ) {
				const result = await ajax<{valid:boolean;message:string;line:number;semicolon:boolean}>( 'custom-code.editor', { operation: 'php-check', source: original.trimEnd() } );
				if ( !unchanged() ) { if ( version === request ) note.textContent = 'Code changed. Check again.'; return; }
				note.textContent = result.valid ? result.message : 'Line ' + result.line + ': ' + result.message;
				if ( !result.semicolon ) return;
				proposal = original.trimEnd() + ';' + original.slice( original.trimEnd().length );
			}
			if ( proposal === original ) { note.textContent = 'No supported automatic fixes found.'; return; }
			const before = original.split( '\n' );
			const edits = proposal.split( '\n' ).flatMap( ( line, index ) => line === before[ index ] ? [] : [ 'Line ' + ( index + 1 ) + ': ' + before[ index ] + ' → ' + line ] );
			const message = edits.join( '\n' );
			if ( message.length > 4096 ) { note.textContent = 'Too many changes to preview. Review the code manually.'; return; }
			const apply = await confirmDialog( { title: 'Apply suggested corrections?', message, confirmLabel: 'Apply fixes' } );
			if ( !apply || !unchanged() ) {
				if ( request === version ) note.textContent = apply ? 'Code changed. Check again.' : 'No changes applied.';
				return;
			}
			write( proposal );
			note.textContent = 'Changes applied in the editor. Review before saving.';
			undo.hidden = false;
			undo.onclick = () => {
				if ( read() !== proposal ) { note.textContent = 'Code changed. Use the editor undo command instead.'; return; }
				write( original );
				reset();
			};
		} catch ( error ) {
			if ( version === request ) note.textContent = error instanceof Error && error.message ? error.message : 'Check unavailable.';
		} finally { if ( request === version ) check.disabled = false; }
	};
	return reset;
}
