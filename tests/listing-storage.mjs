import assert from 'node:assert/strict';
import { listingStorageKey, readListingSettings } from '../admin-ui/src/core/listing-storage.ts';

const id = 'books';
const legacy = 'wpe-list-settings:books';
const key = listingStorageKey( id, 42, '/shop/wp-admin/admin.php' );
assert.equal( key, listingStorageKey( id, '42', '/shop/wp-admin/edit.php' ) );
for ( const uid of [ undefined, null, false, 0, -1, 'invalid' ] ) {
	assert.equal( listingStorageKey( id, uid, '/' ), legacy );
}
const data = new Map( [ [ legacy, '{"size":7}' ] ] );
const storage = {
	getItem: ( name ) => data.get( name ) ?? null,
	setItem: ( name, value ) => data.set( name, value ),
	removeItem: ( name ) => data.delete( name ),
};
const denied = { ...storage, setItem() { throw new Error( 'Quota' ); } };
assert.equal( readListingSettings( denied, key, id ), '{"size":7}' );
assert.ok( data.has( legacy ) );
assert.equal( readListingSettings( storage, key, id ), '{"size":7}' );
assert.ok( !data.has( legacy ) );
assert.equal( readListingSettings( storage, key, id ), '{"size":7}' );
for ( const other of [
	listingStorageKey( id, 43, '/shop/wp-admin/admin.php' ),
	listingStorageKey( id, 42, '/other/wp-admin/admin.php' ),
	listingStorageKey( 'terms', 42, '/shop/wp-admin/admin.php' ),
] ) {
	assert.notEqual( other, key );
	assert.equal( readListingSettings( storage, other, id ), null );
}
