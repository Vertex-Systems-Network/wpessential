type Position = { line: number; ch: number };
export type CodeEditor = {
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
	html: [ 'Enter a body fragment. WordPress removes disallowed markup.', '<section></section> <div></div> <p></p> <strong></strong>' ],
	xml: [ 'Use one root element with balanced tags.', '<root></root>' ],
	python: [ 'Use consistent indentation. Example: print("Hello")', 'print() range() len() import' ],
	csharp: [ 'Write C# statements. Example: Console.WriteLine("Hello");', 'Console.WriteLine() using namespace public class' ],
	dotnet: [ 'Use C# syntax for .NET snippets.', 'Console.WriteLine() System.String System.Text' ],
	cpp: [ 'Use C++ syntax. Example: std::cout << "Hello";', 'std::cout std::string std::vector #include' ],
	go: [ 'Use Go syntax. Example: fmt.Println("Hello")', 'fmt.Println() func package import' ],
};

export function sourceTools( area: HTMLTextAreaElement, language: HTMLSelectElement, current: () => CodeEditor | null ) {
	const field = area.closest<HTMLElement>( '.wpe-ui-field' )!;
	field.classList.add( 'wpe-source-block' );
	const bar = document.createElement( 'div' );
	const guide = document.createElement( 'p' );
	guide.className = 'description';
	const menu = document.createElement( 'div' );
	menu.className = 'wpe-code-suggestions';
	menu.hidden = true;
	bar.className = 'wpe-code-actions';
	area.before( guide, bar, menu );
	const button = ( parent: HTMLElement, title: string, run: () => void ) => {
		const control = document.createElement( 'button' );
		control.type = 'button';
		control.textContent = title;
		control.className = 'wpe-ui-button wpe-ui-button--secondary';
		control.onclick = run;
		parent.append( control );
	};
	const refresh = () => {
		menu.hidden = true;
		guide.textContent = ( guides[ language.value ]?.[ 0 ] ?? '' ) + ( [ 'css', 'scss', 'html', 'javascript', 'php' ].includes( language.value ) ? '' : ' Storage only.' );
	};
	const normalize = () => {
		const cm = current();
		const original = cm?.getValue() ?? area.value;
		const tag = language.value === 'javascript' ? 'script' : [ 'css', 'scss' ].includes( language.value ) ? 'style' : '';
		const match = tag ? original.match( new RegExp( '^\\s*<' + tag + '>([\\s\\S]*)</' + tag + '>\\s*$', 'i' ) ) : null;
		let value = original;
		if ( match?.[ 1 ] && !new RegExp( '</?' + tag + '\\b', 'i' ).test( match[ 1 ] ) ) value = match[ 1 ];
		if ( language.value === 'php' && /^\s*<\?php\s/i.test( original ) && !original.trim().slice( 5, -2 ).includes( '?>' ) ) value = original.replace( /^\s*<\?php\s/i, '' ).replace( /\?>\s*$/, '' );
		if ( value !== original ) {
			if ( cm ) cm.setValue( value );
			area.value = value;
			refresh();
			guide.textContent += ' Removed outer wrapper.';
		}
		return value;
	};
	const suggest = () => {
		const cm = current();
		const pos = cm?.getCursor();
		const end = area.selectionEnd;
		const before = cm && pos ? cm.getLine( pos.line ).slice( 0, pos.ch ) : area.value.slice( 0, end );
		const prefix = before.match( /[\w.$@:-]+$/ )?.[ 0 ] ?? '';
		menu.replaceChildren();
		menu.hidden = false;
		const entries = guides[ language.value ]?.[ 1 ].split( ' ' ) ?? [];
		for ( const word of entries.filter( entry => entry.toLowerCase().startsWith( prefix.toLowerCase() ) ) ) {
			button( menu, word, () => {
				if ( cm && pos ) {
					cm.replaceRange( word, { line: pos.line, ch: pos.ch - prefix.length }, pos );
					cm.focus();
				} else {
					area.setRangeText( word, end - prefix.length, end, 'end' );
					area.focus();
				}
				menu.hidden = true;
			} );
		}
		if ( !menu.childElementCount ) menu.textContent = 'No matching suggestions.';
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
	button( bar, 'Suggestions', () => { if ( menu.hidden ) suggest(); else menu.hidden = true; } );
	area.addEventListener( 'keydown', event => {
		if ( event.ctrlKey && event.code === 'Space' ) { event.preventDefault(); suggest(); }
	} );
	field.addEventListener( 'keydown', event => { if ( event.key === 'Escape' ) menu.hidden = true; } );
	return { refresh, normalize, suggest };
}
