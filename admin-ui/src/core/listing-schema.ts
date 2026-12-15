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
	}>;
}
