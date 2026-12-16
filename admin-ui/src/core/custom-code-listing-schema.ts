import { parseListingSchema, type ListingSchema } from './listing-schema';

export const customCodeListingSchema: ListingSchema = parseListingSchema( {
	schemaVersion: 1,
	id: 'custom-code',
	type: 'listing',
	itemsLabel: 'Custom Code snippets',
	perPage: 20,
	columns: [
	{ key: 'name', label: 'Name', visible: true, required: true },
	{ key: 'description', label: 'Description', visible: true },
	{ key: 'language', label: 'Language', visible: true },
	{ key: 'priority', label: 'Priority', visible: true },
	{ key: 'devices', label: 'Devices', visible: false },
	{ key: 'hook_location', label: 'Hook Location', visible: true },
	{ key: 'display_on', label: 'Display On', visible: false },
	{ key: 'shortcode_key', label: 'Shortcode', visible: true, type: 'copyable', copyLabel: 'shortcode key' },
	{ key: 'tags', label: 'Tags', visible: false },
	{ key: 'by', label: 'By', visible: true },
	{ key: 'revision_no', label: 'Revisions', visible: false },
	{ key: 'status', label: 'Status', visible: false },
	{ key: 'date', label: 'Date', visible: true },
	{ key: 'created_at', label: 'Created At', visible: false },
	],
} );
