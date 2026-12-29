type RecordValue = Record< string, unknown >;

function isRecord( value: unknown ): value is RecordValue {
	return typeof value === 'object' && value !== null && ! Array.isArray( value );
}

export function uniqueCopyKey( source: string, existing: Set< string >, maxLength: number ): string {
	const base = source.replace( /[_-]+$/, '' );
	for ( let index = 1; index < 10000; index++ ) {
		const suffix = index === 1 ? '_copy' : `_copy_${ index }`;
		const candidate = `${ base.slice( 0, maxLength - suffix.length ).replace( /[_-]+$/, '' ) }${ suffix }`;
		if ( candidate.length <= maxLength && ! existing.has( candidate ) ) {
			return candidate;
		}
	}
	throw new Error( 'A unique copy key could not be generated.' );
}

export function uniqueCopyName( source: string, existing: Set< string > ): string {
	for ( let index = 1; index < 10000; index++ ) {
		const candidate = `${ source } Copy${ index === 1 ? '' : ` ${ index }` }`;
		if ( ! existing.has( candidate.toLocaleLowerCase() ) ) {
			return candidate;
		}
	}
	throw new Error( 'A unique copy name could not be generated.' );
}

/** Copy canonical definition settings while giving identity fields a collision-safe suffix. */
export function duplicatePayload(
	source: RecordValue,
	keyField: string,
	usedKeys: Set< string >,
	usedNames: Set< string >,
	maxKeyLength: number
): RecordValue {
	const payload = { ...source };
	const name = typeof source.name === 'string' ? source.name : '';
	const singular = typeof source.singular_name === 'string' ? source.singular_name : name;
	const copiedName = uniqueCopyName( name, usedNames );
	const copiedSingular = uniqueCopyName( singular, new Set( [ ...usedNames, name.toLocaleLowerCase() ] ) );
	const key = typeof source[ keyField ] === 'string' ? source[ keyField ] as string : '';
	payload.name = copiedName;
	payload.singular_name = copiedSingular;
	payload[ keyField ] = uniqueCopyKey( key, usedKeys, maxKeyLength );
	if ( isRecord( source.labels ) ) {
		payload.labels = { ...source.labels, name: copiedName, singular_name: copiedSingular };
	}
	// A new definition must be editable even when the original was locked.
	delete payload.locked;
	return payload;
}
