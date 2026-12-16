/** JSON-compatible presentation configuration consumed by the existing shared table.
 * Runtime adapters and callbacks stay outside this configuration.
 * This initial contract covers columns and paging defaults; filters/actions remain existing adapters.
 */
export interface ListingSchema {
	schemaVersion: 1;
	id: string;
	type: 'listing';
	itemsLabel: string;
	perPage: number;
	columns: Array<{
		key: string;
		label: string;
		visible: boolean;
		required?: boolean;
		type?: string;
		copyLabel?: string;
	}>;
}

function record( value: unknown ): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray( value );
}

function keys( value: Record<string, unknown>, allowed: string[] ): boolean {
	return Object.keys( value ).every( ( key ) => allowed.includes( key ) );
}

function label( value: unknown ): value is string {
	return typeof value === 'string' && value.trim().length > 0 && value.length <= 200;
}

function identifier( value: unknown ): value is string {
	return typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test( value )
		&& ![ 'constructor', 'prototype', '__proto__' ].includes( value );
}

/** Validate presentation data and return a detached, allowlisted configuration. */
export function parseListingSchema( input: unknown ): ListingSchema {
	if ( !record( input ) || !keys( input, [ 'schemaVersion', 'id', 'type', 'itemsLabel', 'perPage', 'columns' ] )
		|| input.schemaVersion !== 1 || input.type !== 'listing' || !identifier( input.id )
		|| !label( input.itemsLabel ) || typeof input.perPage !== 'number'
		|| !Number.isInteger( input.perPage ) || input.perPage < 1 || input.perPage > 100
		|| !Array.isArray( input.columns ) || input.columns.length < 1 || input.columns.length > 100 ) {
		throw new Error( 'Invalid listing schema.' );
	}
	const seen = new Set<string>();
	const columns: ListingSchema['columns'] = [];
	for ( const column of input.columns ) {
		if ( !record( column ) || !keys( column, [ 'key', 'label', 'visible', 'required', 'type', 'copyLabel' ] )
			|| !identifier( column.key ) || seen.has( column.key ) || !label( column.label )
			|| typeof column.visible !== 'boolean'
			|| ( column.type !== undefined && !identifier( column.type ) )
			|| ( column.copyLabel !== undefined && !label( column.copyLabel ) )
			|| ( column.required !== undefined && typeof column.required !== 'boolean' ) ) {
			throw new Error( 'Invalid listing column.' );
		}
		seen.add( column.key );
		columns.push( { key: column.key, label: column.label, visible: column.visible,
			...( column.required === undefined ? {} : { required: column.required } ),
			...( column.type === undefined ? {} : { type: column.type } ),
			...( column.copyLabel === undefined ? {} : { copyLabel: column.copyLabel } ) } );
	}
	return { schemaVersion: 1, id: input.id, type: 'listing', itemsLabel: input.itemsLabel, perPage: input.perPage, columns };
}
