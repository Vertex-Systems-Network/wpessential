import { parseListingSchema, type ListingSchema } from './listing-schema';

export const languages: Record< string, string > = {
	php: 'PHP',
	css: 'CSS',
	javascript: 'JavaScript',
	less: 'LESS',
	scss: 'SASS / SCSS',
	xml: 'XML',
	html: 'HTML',
	python: 'Python',
	csharp: 'C#',
	cpp: 'C++',
	dotnet: '.NET',
	go: 'Go',
	legacy_unknown: 'Unsupported',
};

export const hooks: Record< string, string > = {
	shortcode: 'Shortcode only (public HTML)',
	header_before: 'Header — Before',
	header_after: 'Header — After',
	footer_before: 'Footer — Before',
	footer_after: 'Footer — After',
	body_before: 'Body — Before',
	body_after: 'Body — After',
	content_before: 'Content — Before',
	content_after: 'Content — After',
};


export const customCodeListingSchema: ListingSchema = parseListingSchema( {
	schemaVersion: 1,
	id: 'custom-code',
	type: 'listing',
	itemsLabel: 'Custom Code snippets',
	perPage: 20,
	columns: [
	{ key: 'name', label: 'Name', visible: true, required: true, sort: 'text' },
	{ key: 'description', label: 'Description', visible: true },
	{ key: 'language', label: 'Language', visible: true },
	{ key: 'priority', label: 'Priority', visible: true, sort: 'number' },
	{ key: 'devices', label: 'Devices', visible: false },
	{ key: 'hook_location', label: 'Hook Location', visible: true },
	{ key: 'display_on', label: 'Display On', visible: false },
	{ key: 'shortcode_key', label: 'Shortcode', visible: true, type: 'copyable', copyLabel: 'shortcode key' },
	{ key: 'tags', label: 'Tags', visible: false },
	{ key: 'by', label: 'By', visible: true },
	{ key: 'revision_no', label: 'Revisions', visible: false },
	{ key: 'status', label: 'Status', visible: false },
	{ key: 'date', label: 'Date', visible: true, type: 'datetime-minute', sort: 'text' },
	{ key: 'created_at', label: 'Created At', visible: false, type: 'datetime-minute' },
	],
	filters: [
		{ key: 'language', type: 'select', label: 'Language', visible: true, values: Object.entries( languages ).map( ( [ value, label ] ) => ( { value, label } ) ) },
		{ key: 'hook_location', type: 'select', label: 'Hook Location', visible: true, values: Object.entries( hooks ).map( ( [ value, label ] ) => ( { value, label } ) ) },
		{ key: 'priority', type: 'numberRange', label: 'Priority range', min: 0, max: 1000, visible: false },
		{ key: 'date', type: 'date', label: 'Date', visible: true },
		{ key: 'date', type: 'dateRange', label: 'Date range', visible: false },
	],
} );

export const customCodeStatuses = [
	{ key: 'all', label: 'All' }, { key: 'active', label: 'Active' },
	{ key: 'inactive', label: 'Inactive' }, { key: 'draft', label: 'Draft' },
	{ key: 'locked', label: 'Locked' }, { key: 'trash', label: 'Trash' },
];
