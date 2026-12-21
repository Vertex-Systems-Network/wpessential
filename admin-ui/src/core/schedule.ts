/** Convert wall times without applying the browser zone to UTC records. */
export function wallTime( seconds: number, zone: string ): string {
	if ( !seconds ) return '';
	const format = new Intl.DateTimeFormat( 'en-GB', {
		timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
		hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
	} );
	const p = Object.fromEntries( format.formatToParts( seconds * 1000 ).map( part => [ part.type, part.value ] ) );
	return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}

export function instant( value: string, zone: string ): number {
	if ( !value ) return 0;
	const target = Date.parse( value + 'Z' ) / 1000;
	if ( !Number.isFinite( target ) ) return NaN;
	const candidates = new Set<number>();
	for ( const delta of [ -86400, 0, 86400 ] ) {
		const sample = target + delta;
		const offset = Date.parse( wallTime( sample, zone ) + 'Z' ) / 1000 - sample;
		const candidate = target - offset;
		if ( candidate > 0 && wallTime( candidate, zone ) === value ) candidates.add( candidate );
	}
	// Reject DST gaps and folds. UTC provides an unambiguous alternate input.
	return candidates.size === 1 ? Array.from( candidates )[ 0 ]! : NaN;
}

export function schedule( selector: HTMLSelectElement, start: HTMLInputElement, end: HTMLInputElement, feedback: HTMLElement ) {
	const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const intl = Intl as typeof Intl & { supportedValuesOf?: ( key: 'timeZone' ) => string[] };
	for ( const zone of new Set( [ local, ...( intl.supportedValuesOf?.( 'timeZone' ) ?? [] ) ] ) ) {
		if ( zone && zone !== 'UTC' ) selector.add( new Option( zone, zone ) );
	}
	let zone = 'UTC';
	const stamp = ( field: HTMLInputElement ) => instant( field.value, zone );
	const error = 'Invalid or ambiguous schedule. Use UTC for repeated times and avoid skipped times.';
	selector.addEventListener( 'change', () => {
		const from = stamp( start );
		const to = stamp( end );
		const next = selector.value;
		const convert = ( time: number ) => wallTime( time, next );
		if ( !Number.isFinite( from + to ) || instant( convert( from ), next ) !== from || instant( convert( to ), next ) !== to ) {
			selector.value = zone;
			feedback.textContent = error;
			return;
		}
		start.value = convert( from );
		end.value = convert( to );
		zone = next;
		if ( feedback.textContent === error ) feedback.textContent = '';
	} );
	return {
		stamp,
		valid: () => {
			const from = stamp( start );
			const to = stamp( end );
			if ( Number.isFinite( from + to ) && ( !to || to > from ) ) return true;
			feedback.textContent = Number.isFinite( from + to ) ? 'End must be later than start.' : error;
			return false;
		},
		reset: () => { zone = 'UTC'; selector.value = zone; },
	};
}
