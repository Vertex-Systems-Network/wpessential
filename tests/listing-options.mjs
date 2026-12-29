import assert from 'node:assert/strict';
import { listingOptions } from '../admin-ui/src/core/listing-schema.ts';

const schema = {
	schemaVersion: 1, id: 'books', type: 'listing', perPage: 15, itemsLabel: 'Books',
	columns: [
		{ key: 'date', label: 'Date', visible: false },
		{ key: 'count', label: 'Count', visible: true, sort: 'number' },
	],
	filters: [
		{ key: 'date', type: 'dateRange', visible: false, label: 'Range' },
		{ key: 'count', type: 'select', visible: true, label: 'Count' },
	],
};
const options = listingOptions( schema );
schema.columns.reverse();
assert.equal( options.dateRange.column, 0 );
assert.equal( options.filters[0].column, 1 );
assert.equal( options.filters[0].key, 'count' );
assert.equal( listingOptions( schema ).filters[0].key, 'count' );
assert.equal( listingOptions( schema ).filters[0].column, 0 );
assert.deepEqual( listingOptions( schema ).sortable, [ { column: 0, numeric: true } ] );
assert.equal( listingOptions( schema ).dateRange.column, 1 );
for ( const invalid of [ { key: 'missing' }, { type: 'script' }, { visible: 1 }, { handler: 'x' } ] ) {
	assert.throws( () => listingOptions( { ...schema, filters: [ { ...schema.filters[0], ...invalid } ] } ) );
}
assert.throws( () => listingOptions( { ...schema, filters: schema.filters.concat( schema.filters ) } ) );

const range = { key: 'count', type: 'numberRange', label: 'Count', visible: true, min: 0, max: 100 };
const choice = { key: 'count', type: 'select', label: 'Count', visible: true, values: [ { value: '0', label: 'None' } ] };
const configured = listingOptions( { ...schema, filters: [ range, choice ] } );
choice.values[0].label = 'Changed';
assert.equal( configured.filters[0].values[0].label, 'None' );
assert.deepEqual( configured.ranges, [ { column: 0, key: 'count', label: 'Count', visible: true, min: 0, max: 100 } ] );
for ( const filters of [
	[ range, range ], [ { ...range, min: 101 } ], [ { ...range, max: 1.5 } ],
	[ { ...range, min: null } ], [ { ...range, max: Infinity } ], [ { ...range, split: true } ],
	[ { ...choice, min: 0 } ], [ { ...choice, values: [] } ], [ { ...choice, values: choice.values.concat( choice.values ) } ],
	[ { ...choice, values: [ { value: '0', label: 'None', action: 'run' } ] } ],
	[ { ...range, values: choice.values } ],
] ) assert.throws( () => listingOptions( { ...schema, filters } ) );
