import { snippetLibrary } from './snippet-library';
import { codeOverview } from './code-overview';
import { correctionTools } from './snippet-corrections';
import { ajax } from './ajax';

let coreFunctions: Promise<string[]> | undefined;
function wordpressFunctions(): Promise<string[]> {
	coreFunctions ??= ajax<{functions:string[]}>( 'custom-code.editor', { operation: 'completions' } )
		.then( data => data.functions.filter( word => /^[a-z][a-z0-9_]+\(\)$/i.test( word ) ) ).catch( () => [] );
	return coreFunctions;
}

// Read data properties only. Suggesting JavaScript must never invoke a getter.
function wordpressScripts(): string[] {
	const names: string[] = [];
	const root = Object.getOwnPropertyDescriptor( window, 'wp' )?.value as object | undefined;
	if ( !root ) return names;
	for ( const [ name, descriptor ] of Object.entries( Object.getOwnPropertyDescriptors( root ) ) ) {
		if ( !/^[a-z_$][\w$]*$/i.test( name ) ) continue;
		if ( typeof descriptor.value === 'function' ) names.push( 'wp.' + name + '()' );
		if ( !descriptor.value || typeof descriptor.value !== 'object' ) continue;
		for ( const [ key, entry ] of Object.entries( Object.getOwnPropertyDescriptors( descriptor.value as object ) ) ) {
			if ( /^[a-z_$][\w$]*$/i.test( key ) && typeof entry.value === 'function' ) names.push( 'wp.' + name + '.' + key + '()' );
		}
	}
	return names;
}

function nearMatch( token: string, candidate: string ): boolean {
	const word = candidate.replace( /\(\)$/, '' ).toLowerCase();
	const input = token.toLowerCase();
	if ( input.length < 4 || Math.abs( word.length - input.length ) > 1 ) return false;
	let index = 0;
	while ( index < input.length && word[ index ] === input[ index ] ) index++;
	if ( word.length !== input.length ) return word.slice( index + Number( word.length > input.length ) ) === input.slice( index + Number( input.length > word.length ) );
	return word.slice( index + 1 ) === input.slice( index + 1 ) ||
		( word[ index ] === input[ index + 1 ] && word[ index + 1 ] === input[ index ] && word.slice( index + 2 ) === input.slice( index + 2 ) );
}

type Position = { line: number; ch: number };
export type CodeEditor = {
	getScrollerElement?(): HTMLElement;
	scrollTo?( left: number | null, top: number ): void;
	cursorCoords?( pos: Position, mode: 'window' ): { left: number; top: number; bottom: number };
	on( event: 'change', callback: ( editor: CodeEditor ) => void ): void;
	save(): void; toTextArea(): void; getValue(): string; setValue( value: string ): void;
	lineCount(): number; indentLine( line: number, how: string ): void; operation( fn: () => void ): void;
	getCursor(): Position; getLine( line: number ): string; replaceRange( text: string, from: Position, to: Position ): void;
	focus(): void; addKeyMap( map: Record<string, () => void> ): void;
};
const guides: Record<string, [string, string]> = {
	css: [ 'Write selectors and declarations without style tags. Example: .notice { color: teal; }', 'display: color: background: padding: margin: font-size: var() @media' ],
	scss: [ 'Use SCSS Lite variables and rules without style tags. Check compilation before activation.', '$primary: color: background: padding: margin:' ],
	less: [ 'Use LESS variables and rules. Example: @brand: teal;', '@brand: color: background:' ],
	javascript: [ 'Write JavaScript without script tags. WordPress suggestions require the corresponding scripts to be loaded.', 'document.querySelector() document.addEventListener() console.log() wp.domReady() wp.i18n.__() wp.apiFetch() wp.hooks.addFilter() wp.data.select()' ],
	php: [ 'Write PHP without opening or closing tags. Stored for reference only. WordPress functions require WordPress.', 'add_action() add_filter() do_action() apply_filters() get_option() get_post() get_the_ID() get_permalink() wp_enqueue_script() wp_enqueue_style() esc_html() esc_attr() esc_url() sanitize_text_field() current_user_can() wp_nonce_field() wp_json_encode()' ],
	html: [ 'Enter a body fragment. WordPress removes disallowed markup. Shortcode text supports {{label}}, {{site_name}} and {{year}}. Set label="Welcome" in the shortcode.', '<section></section> <div></div> <p></p> <strong></strong> {{label}} {{site_name}} {{year}}' ],
	xml: [ 'Use one root element with balanced tags.', '<root></root>' ],
	python: [ 'Use consistent indentation. Example: print("Hello")', 'print() range() len() import' ],
	csharp: [ 'Write C# statements. Example: Console.WriteLine("Hello");', 'Console.WriteLine() using namespace public class' ],
	dotnet: [ 'Use C# syntax for .NET snippets.', 'Console.WriteLine() System.String System.Text' ],
	cpp: [ 'Use C++ syntax. Example: std::cout << "Hello";', 'std::cout std::string std::vector #include' ],
	go: [ 'Use Go syntax. Example: fmt.Println("Hello")', 'fmt.Println() func package import' ],
};

export function sourceTools( area: HTMLTextAreaElement, language: HTMLSelectElement, current: () => CodeEditor | null, checks: readonly string[] ) {
	const field = area.closest<HTMLElement>( '.wpe-ui-field' )!;
	field.classList.add( 'wpe-source-block' );
	const bar = document.createElement( 'div' );
	const guide = document.createElement( 'p' );
	guide.className = 'description';
	const menu = document.createElement( 'div' );
	menu.className = 'wpe-code-suggestions';
	menu.hidden = true;
	bar.className = 'wpe-code-actions';
	area.before( guide, bar );
	const overview = codeOverview( area, current );
	overview.frame.append( menu );
	menu.setAttribute( 'role', 'listbox' );
	menu.setAttribute( 'aria-label', 'Code completions' );
	let automaticEnabled = true;
	const onPreference = ( key: string, enabled: boolean ) => {
		if ( key === 'overview' ) {
			overview.frame.classList.toggle( 'is-compact', !enabled );
			overview.update();
		} else if ( key === 'suggest' ) {
			automaticEnabled = enabled;
			menu.hidden = true;
		}
	};
	let active = 0;
	let timer = 0;
	const button = ( parent: HTMLElement, title: string, run: () => void ) => {
		const control = document.createElement( 'button' );
		control.type = 'button';
		control.textContent = title;
		control.className = 'wpe-ui-button wpe-ui-button--secondary';
		control.onclick = run;
		parent.append( control );
	};
	const updateLibrary = snippetLibrary( bar, area, language, current );
	const resetCorrections = correctionTools( bar, area, language, current, checks );
	let candidates: string[] = [];
	let generation = 0;
	const refresh = () => {
		bar.inert = area.readOnly;
		bar.hidden = area.readOnly;
		window.clearTimeout( timer );
		overview.update();
		const version = ++generation;
		resetCorrections();
		updateLibrary();
		candidates = guides[ language.value ]?.[ 1 ].split( ' ' ) ?? [];
		if ( language.value === 'javascript' ) candidates.push( ...wordpressScripts() );
		if ( language.value === 'php' ) void wordpressFunctions().then( names => {
			if ( version === generation ) candidates.push( ...names );
		} );
		menu.hidden = true;
		guide.textContent = ( guides[ language.value ]?.[ 0 ] ?? '' ) + ( [ 'css', 'scss', 'html', 'javascript', 'php' ].includes( language.value ) ? '' : ' Storage only.' ) + ' Type to see matches. Use arrows and Enter to complete, Escape to dismiss or Ctrl+Space to open.';
	};
	const normalize = () => {
		const cm = current();
		const original = cm?.getValue() ?? area.value;
		const tag = language.value === 'javascript' ? 'script' : [ 'css', 'scss' ].includes( language.value ) ? 'style' : '';
		const match = tag ? original.match( new RegExp( '^\\s*<' + tag + '>([\\s\\S]*)</' + tag + '>\\s*$', 'i' ) ) : null;
		let value = original;
		if ( match?.[ 1 ] && !new RegExp( '</?' + tag + '\\b', 'i' ).test( match[ 1 ] ) ) value = match[ 1 ];
		if ( language.value === 'php' && /^\s*<\?php\s/i.test( original ) ) {
			const body = original.replace( /^\s*<\?php\s/i, '' );
			// A closing tag may terminate a statement. Leave that block intact for server parsing.
			if ( !body.includes( '?>' ) ) value = body;
			else if ( /;\s*\?>\s*$/.test( body ) && !body.trimEnd().slice( 0, -2 ).includes( '?>' ) ) value = body.replace( /\?>\s*$/, '' );
		}
		if ( value !== original ) {
			if ( cm ) cm.setValue( value );
			area.value = value;
			refresh();
			guide.textContent += ' Removed outer wrapper.';
		}
		return value;
	};
	const suggest = ( automatic = false ) => {
		if ( area.readOnly ) { menu.hidden = true; return; }
		const cm = current();
		const pos = cm?.getCursor();
		const end = area.selectionEnd;
		const before = cm && pos ? cm.getLine( pos.line ).slice( 0, pos.ch ) : area.value.slice( 0, end );
		const token = before.match( /[\w.$@:-]+$/ )?.[ 0 ] ?? '';
		const prefix = language.value === 'html' ? before.match( /(?:<|\{\{)[\w-]*$/ )?.[ 0 ] ?? token : token;
		menu.replaceChildren();
		active = 0;
		if ( automatic && ( !automaticEnabled || prefix.length < 2 || !overview.frame.contains( document.activeElement ) ) ) { menu.hidden = true; return; }
		const bounds = overview.frame.getBoundingClientRect();
		const cursor = pos && cm?.cursorCoords?.( pos, 'window' );
		const y = cursor ? cursor.bottom - bounds.top : before.split( '\n' ).length * ( parseFloat( getComputedStyle( area ).lineHeight ) || 18 ) - area.scrollTop + 8;
		menu.style.left = Math.max( 0, Math.min( bounds.width - 280, cursor ? cursor.left - bounds.left : 12 ) ) + 'px';
		menu.style.top = Math.max( 0, y > bounds.height - 184 ? y - 200 : y ) + 'px';
		menu.hidden = false;
		const entries = Array.from( new Set( candidates ) );
		if ( prefix.length >= 2 ) {
			const source = ( cm?.getValue() ?? area.value ).slice( 0, 100000 );
			const symbols = language.value === 'php' ? /\$[a-zA-Z_]\w*/g :
				language.value === 'javascript' ? /\b(?:let|const|var|function|class)\s+([a-zA-Z_$][\w$]*)/g :
					[ 'css', 'scss' ].includes( language.value ) ? /--[\w-]+(?=\s*:)/g : null;
			if ( symbols ) {
				for ( const match of source.matchAll( symbols ) ) {
					const word = match[ 1 ] ?? match[ 0 ];
					if ( word !== prefix && word.startsWith( prefix ) && !entries.includes( word ) ) entries.push( word );
					if ( entries.length >= candidates.length + 24 ) break;
				}
			}
		}
		const matches = entries.filter( entry => entry.toLowerCase().startsWith( prefix.toLowerCase() ) );
		const proposals = matches.length ? matches : entries.filter( entry => nearMatch( prefix, entry ) );
		for ( const word of proposals.slice( 0, 24 ) ) {
			const option = document.createElement( 'div' );
			option.setAttribute( 'role', 'option' );
			option.setAttribute( 'aria-selected', String( !menu.childElementCount ) );
			option.textContent = word;
			option.onmousedown = event => event.preventDefault();
			menu.append( option );
			option.onclick = () => {
				if ( cm && pos ) {
					cm.replaceRange( word, { line: pos.line, ch: pos.ch - prefix.length }, pos );
					cm.focus();
				} else {
					area.setRangeText( word, end - prefix.length, end, 'end' );
					area.focus();
					area.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				}
				window.clearTimeout( timer );
				menu.hidden = true;
			};
		}
		if ( !menu.childElementCount ) menu.hidden = true;
	};
	button( bar, 'Format', () => {
		normalize();
		const cm = current();
		if ( cm && language.value !== 'python' ) {
			cm.operation( () => { for ( let line = 0; line < cm.lineCount(); line++ ) cm.indentLine( line, 'smart' ); } );
			cm.save();
		} else {
			const clean = ( cm?.getValue() ?? area.value ).replace( /[ \t]+$/gm, '' );
			if ( cm ) cm.setValue( clean );
			area.value = clean;
		}
	} );
	const changed = () => {
		menu.hidden = true;
		overview.update();
		window.clearTimeout( timer );
		timer = window.setTimeout( () => { updateLibrary(); suggest( true ); }, 110 );
	};
	area.addEventListener( 'input', changed );
	overview.frame.addEventListener( 'focusout', () => { menu.hidden = true; } );
	overview.frame.addEventListener( 'keydown', event => {
		if ( event.isComposing ) return;
		const manual = ( event.ctrlKey || event.metaKey ) && event.code === 'Space';
		if ( !manual && ( menu.hidden || ![ 'Escape', 'ArrowDown', 'ArrowUp', 'Enter', 'Tab' ].includes( event.key ) ) ) return;
		event.preventDefault();
		event.stopPropagation();
		window.clearTimeout( timer );
		if ( manual ) { suggest(); return; }
		if ( event.key === 'Escape' ) { menu.hidden = true; return; }
		const entries = Array.from( menu.querySelectorAll<HTMLElement>( '[role="option"]' ) );
		if ( event.key === 'Enter' || event.key === 'Tab' ) { entries[ active ]?.click(); return; }
		active = ( active + entries.length + ( event.key === 'ArrowDown' ? 1 : -1 ) ) % entries.length;
		entries.forEach( ( entry, i ) => { entry.setAttribute( 'aria-selected', String( i === active ) ); } );
		entries[ active ]?.scrollIntoView( { block: 'nearest' } );
	}, true );
	return { refresh, normalize, suggest, changed, onPreference };
}
