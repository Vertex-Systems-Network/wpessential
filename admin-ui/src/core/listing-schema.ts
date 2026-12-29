/** JSON-compatible presentation configuration consumed by the existing shared table.
 * Runtime adapters and callbacks stay outside this configuration.
 * Filter references use stable column keys.
 */
import type { TableOptions } from './table';

interface ListingFilter {
	key: string;
	type: 'select' | 'date' | 'dateRange' | 'numberRange';
	label: string;
	visible: boolean;
	split?: boolean;
	min?: number;
	max?: number;
	values?: Array<{ value: string; label: string }>;
}

export interface ListingSchema {
	schemaVersion: 1;
	id: string;
	type: 'listing';
	itemsLabel: string;
	perPage: number;
	filters?: ListingFilter[];
	columns: Array<{
		key: string;
		label: string;
		visible: boolean;
		required?: boolean;
		sort?: 'text' | 'number';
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
	if ( !record( input ) || !keys( input, [ 'schemaVersion', 'id', 'type', 'itemsLabel', 'perPage', 'columns', 'filters' ] )
		|| input.schemaVersion !== 1 || input.type !== 'listing' || !identifier( input.id )
		|| !label( input.itemsLabel ) || typeof input.perPage !== 'number'
		|| !Number.isInteger( input.perPage ) || input.perPage < 1 || input.perPage > 100
		|| !Array.isArray( input.columns ) || input.columns.length < 1 || input.columns.length > 100 ) {
		throw new Error( 'Invalid listing schema.' );
	}
	const seen = new Set<string>();
	const columns: ListingSchema['columns'] = [];
	for ( const column of input.columns ) {
		if ( !record( column ) || !keys( column, [ 'key', 'label', 'visible', 'required', 'type', 'copyLabel', 'sort' ] )
			|| !identifier( column.key ) || seen.has( column.key ) || !label( column.label )
			|| ( column.sort !== undefined && column.sort !== 'text' && column.sort !== 'number' )
			|| typeof column.visible !== 'boolean'
			|| ( column.type !== undefined && !identifier( column.type ) )
			|| ( column.copyLabel !== undefined && !label( column.copyLabel ) )
			|| ( column.required !== undefined && typeof column.required !== 'boolean' ) ) {
			throw new Error( 'Invalid listing column.' );
		}
		seen.add( column.key );
		columns.push( { key: column.key, label: column.label, visible: column.visible,
			...( column.sort === undefined ? {} : { sort: column.sort } ),
			...( column.required === undefined ? {} : { required: column.required } ),
			...( column.type === undefined ? {} : { type: column.type } ),
			...( column.copyLabel === undefined ? {} : { copyLabel: column.copyLabel } ) } );
	}
	const filters: ListingFilter[] = [];
	if ( input.filters !== undefined ) {
		if ( !Array.isArray( input.filters ) || input.filters.length > 102 ) throw new Error( 'Invalid listing filters.' );
		const used = new Set<string>();
		for ( const item of input.filters ) {
			if ( !record( item ) || !keys( item, [ 'key', 'type', 'label', 'visible', 'split', 'min', 'max', 'values' ] )
				|| !identifier( item.key ) || !seen.has( item.key ) || !label( item.label )
				|| typeof item.visible !== 'boolean'
				|| ( item.type !== 'select' && item.type !== 'date' && item.type !== 'dateRange' && item.type !== 'numberRange' )
				|| ( item.split !== undefined && ( item.type !== 'select' || typeof item.split !== 'boolean' ) ) ) {
				throw new Error( 'Invalid listing filter.' );
			}
			const slot = item.type === 'select' || item.type === 'numberRange' ? item.type + ':' + item.key : item.type;
			if ( used.has( slot ) ) throw new Error( 'Duplicate listing filter.' );
			used.add( slot );
			if ( item.type === 'numberRange' ) {
				if ( typeof item.min !== 'number' || typeof item.max !== 'number'
					|| !Number.isSafeInteger( item.min ) || !Number.isSafeInteger( item.max )
					|| item.min > item.max || item.values !== undefined ) throw new Error( 'Invalid listing range.' );
				filters.push( { key: item.key, type: item.type, label: item.label, visible: item.visible, min: item.min, max: item.max } );
				continue;
			}
			if ( item.min !== undefined || item.max !== undefined ) throw new Error( 'Unexpected listing bounds.' );
			const values: Array<{ value: string; label: string }> = [];
			if ( item.values !== undefined ) {
				if ( item.type !== 'select' || !Array.isArray( item.values ) || !item.values.length || item.values.length > 500 ) {
					throw new Error( 'Invalid listing choices.' );
				}
				const unique = new Set<string>();
				for ( const choice of item.values ) {
					if ( !record( choice ) || !keys( choice, [ 'value', 'label' ] ) || !label( choice.value )
						|| !label( choice.label ) || unique.has( choice.value ) ) throw new Error( 'Invalid listing choice.' );
					unique.add( choice.value );
					values.push( { value: choice.value, label: choice.label } );
				}
			}
			filters.push( { key: item.key, type: item.type, label: item.label, visible: item.visible,
				...( values.length ? { values } : {} ),
				...( item.split === undefined ? {} : { split: item.split } ) } );
		}
	}
	return { schemaVersion: 1, id: input.id, type: 'listing', itemsLabel: input.itemsLabel, perPage: input.perPage, columns,
		...( input.filters === undefined ? {} : { filters } ) };
}

/** Translate data into the existing table and settings drawer options. */
export function listingOptions( input: unknown ): Omit<TableOptions, 'rowSelector'> {
	const { columns, filters, itemsLabel, perPage } = parseListingSchema( input );
	const options: Omit<TableOptions, 'rowSelector'> = { columns, itemsLabel, perPage, filters: [], sortable: [] };
	columns.forEach( ( column, index ) => {
		if ( column.sort ) options.sortable?.push( { column: index, numeric: column.sort === 'number' } );
	} );
	for ( const filter of filters ?? [] ) {
		const column = columns.findIndex( ( entry ) => entry.key === filter.key );
		const control = { column, label: filter.label, visible: filter.visible };
		if ( filter.type === 'select' ) options.filters?.push( { ...control, key: filter.key, split: filter.split === true,
			...( filter.values ? { values: filter.values } : {} ) } );
		else if ( filter.type === 'numberRange' && filter.min !== undefined && filter.max !== undefined ) {
			options.ranges ??= [];
			options.ranges.push( { ...control, key: filter.key, min: filter.min, max: filter.max } );
		}
		else if ( filter.type === 'date' ) options.dateFilter = control;
		else options.dateRange = control;
	}
	return options;
}
