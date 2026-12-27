/** Structural diagnostics only. Do not evaluate source or guess about regex and template literals. */
export function delimiterIssue( source: string, js: boolean ): string {
	const closing: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
	const stack: { expected: string; line: number }[] = [];
	let line = 1;
	let quote = '';
	let opened = 0;
	for ( let i = 0; i < source.length; i++ ) {
		const char = source.charAt( i );
		const next = source.charAt( i + 1 );
		if ( char === '\n' ) line++;
		if ( quote === '//' ) {
			if ( char === '\n' || char === '\r' ) quote = '';
		} else if ( quote === '/*' ) {
			if ( char === '*' && next === '/' ) { quote = ''; i++; }
		} else if ( char === '\\' ) {
			if ( next === '\n' ) line++;
			i++;
		} else if ( quote ) {
			if ( char === quote ) quote = '';
		} else if ( char === "'" || char === '"' ) {
			quote = char;
			opened = line;
		} else if ( char === '/' && ( next === '*' || ( js && next === '/' ) ) ) {
			quote = char + next;
			opened = line;
			i++;
		} else if ( js && ( char === '/' || char === '`' ) ) {
			return 'Structural check skipped for slash expressions or template literals.';
		} else if ( closing[ char ] ) {
			stack.push( { expected: closing[ char ]!, line } );
		} else if ( ')]}'.includes( char ) && stack.pop()?.expected !== char ) {
			return 'Line ' + line + ': unexpected ' + char;
		}
	}
	if ( quote && quote !== '//' ) return 'Line ' + opened + ': unfinished ' + ( quote === '/*' ? 'comment' : 'string' );
	const last = stack.at( -1 );
	return last ? 'Line ' + last.line + ': missing ' + last.expected : '';
}
