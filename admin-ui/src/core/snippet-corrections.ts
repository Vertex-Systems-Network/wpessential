import { delimiterIssue } from './source-analysis';
import { ajax } from './ajax';
import { bindCorrections, type Checker } from './editor-corrections';
import type { CodeEditor } from './snippet-source';

const properties = new Set( 'background background-color color display position padding padding-top padding-bottom margin margin-top margin-bottom width height max-width max-height font-family font-weight font-size border border-radius line-height text-align overflow opacity visibility transform transition cursor box-shadow'.split( ' ' ) );
const spelling: Record<string, string> = {
	colro: 'color', colour: 'color', backgroud: 'background', 'backgroud-color': 'background-color',
	paddding: 'padding', margn: 'margin', widht: 'width', heigth: 'height', diplay: 'display',
	'font-szie': 'font-size', 'border-raduis': 'border-radius', postion: 'position',
	'font-weigth': 'font-weight', 'line-heigth': 'line-height', 'text-algin': 'text-align',
	'backgound-color': 'background-color', opactiy: 'opacity', 'box-shdow': 'box-shadow',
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
			.replace( /\bdocument\.getElementByID(?=\s*\()/g, 'document.getElementById' )
			.replace( /\bdocument\.querySelecotrAll(?=\s*\()/g, 'document.querySelectorAll' )
			.replace( /\bconsole\.logg(?=\s*\()/g, 'console.log' ) );
	}
	return source;
}

export function correctionTools( parent: HTMLElement, area: HTMLTextAreaElement, language: HTMLSelectElement, current: () => CodeEditor | null, enabled: readonly string[] ) {
	const read = () => current()?.getValue() ?? area.value;
	const write = ( value: string ) => {
		current()?.setValue( value );
		area.value = value;
		area.dispatchEvent( new Event( 'input', { bubbles: true } ) );
	};
	const checks = new Map<string, Checker>();
	for ( const mode of enabled ) {
		if ( mode === 'php' ) checks.set( mode, async original => {
			const source = original.trimEnd();
			const result = await ajax<{valid:boolean;message:string;line:number;semicolon:boolean}>( 'custom-code.editor', { operation: 'php-check', source } );
			return {
				message: result.valid ? result.message : 'Line ' + result.line + ': ' + result.message,
				...( result.semicolon ? { proposal: source + ';' + original.slice( source.length ) } : {} ),
			};
		} );
		else if ( mode === 'html' || mode === 'scss' ) checks.set( mode, async original => {
			const result = await ajax<{message:string;proposal?:string}>( 'custom-code.editor', { operation: 'inspect', mode, source: original } );
			return result;
		} );
		else if ( mode === 'css' || mode === 'javascript' ) checks.set( mode, original => {
			const issue = delimiterIssue( original, mode === 'javascript' );
			if ( issue ) return { message: issue };
			const proposal = corrections( mode, original );
			return { proposal, message: proposal === original ? 'No supported automatic fixes found.' : 'Review the suggested changes.' };
		} );
	}
	return bindCorrections( parent, language, checks, read, write );
}
