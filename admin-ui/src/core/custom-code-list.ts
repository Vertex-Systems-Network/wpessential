import { ajax } from './ajax';
import { enhanceTable, type RemoteTableRequest, type RemoteTableResult } from './table';

type CustomCodeListItem = Record< string, unknown >;

type CustomCodeListResponse = {
	items: CustomCodeListItem[];
	page: number;
	per_page: number;
	total: number;
	total_pages: number;
	views: Record< string, number >;
};

const route = 'custom-code.list';

const languages: Record< string, string > = {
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
	legacy_unknown: 'Unsupported legacy',
};

const hooks: Record< string, string > = {
	header_before: 'Header — Before',
	header_after: 'Header — After',
	footer_before: 'Footer — Before',
	footer_after: 'Footer — After',
	body_before: 'Body — Before',
	body_after: 'Body — After',
	content_before: 'Content — Before',
	content_after: 'Content — After',
};

const statusLabels: Record< string, string > = {
	active: 'Active',
	inactive: 'Inactive',
	draft: 'Draft',
	trash: 'Trash',
	locked: 'Locked',
};

const columns = [
	{ key: 'name', label: 'Name', visible: true },
	{ key: 'description', label: 'Description', visible: true },
	{ key: 'language', label: 'Language', visible: true },
	{ key: 'priority', label: 'Priority', visible: true },
	{ key: 'devices', label: 'Devices', visible: false },
	{ key: 'hook_location', label: 'Hook Location', visible: true },
	{ key: 'display_on', label: 'Display On', visible: false },
	{ key: 'shortcode_key', label: 'Shortcode', visible: true },
	{ key: 'tags', label: 'Tags', visible: false },
	{ key: 'by', label: 'By', visible: true },
	{ key: 'revision_no', label: 'Revisions', visible: false },
	{ key: 'status', label: 'Status', visible: false },
	{ key: 'date', label: 'Date', visible: true },
	{ key: 'created_at', label: 'Created At', visible: false },
];

function value( item: CustomCodeListItem, key: string ): string {
	const raw = item[ key ];
	return typeof raw === 'string' || typeof raw === 'number' ? String( raw ) : '';
}

function displayDate( input: string ): string {
	return input === '' ? '—' : input.replace( 'T', ' ' ).slice( 0, 16 );
}

function addCell( row: HTMLTableRowElement, key: string, content: string ): void {
	const cell = document.createElement( 'td' );
	cell.dataset.wpeColumn = key;
	cell.textContent = content || '—';
	row.append( cell );
}

function addShortcodeCell( row: HTMLTableRowElement, shortcode: string ): void {
	const cell = document.createElement( 'td' );
	cell.dataset.wpeColumn = 'shortcode_key';
	cell.append( document.createTextNode( shortcode || '—' ) );
	if ( shortcode !== '' ) {
		const copy = document.createElement( 'button' );
		copy.type = 'button';
		copy.className = 'button button-link';
		copy.textContent = 'Copy';
		copy.setAttribute( 'aria-label', `Copy shortcode key ${ shortcode }` );
		copy.addEventListener( 'click', async () => {
			try {
				await navigator.clipboard.writeText( shortcode );
				copy.textContent = 'Copied';
				copy.setAttribute( 'aria-label', `Copied shortcode key ${ shortcode }` );
			} catch {
				copy.textContent = 'Copy failed';
				copy.setAttribute( 'aria-label', `Could not copy shortcode key ${ shortcode }` );
			}
		} );
		cell.append( document.createTextNode( ' ' ), copy );
	}
	row.append( cell );
}

function renderRow( item: CustomCodeListItem ): HTMLTableRowElement {
	const row = document.createElement( 'tr' );
	row.dataset.wpeCustomCodeRow = '1';
	row.dataset.wpeId = value( item, 'id' );
	const language = value( item, 'language' );
	const hook = value( item, 'hook_location' );
	const status = item.is_locked === true ? 'locked' : value( item, 'status' );
	const authorId = value( item, 'author_id' );
	const breakpoints = Number( item.breakpoint_count ?? 0 );
	const targets = Number( item.target_count ?? 0 );

	addCell( row, 'name', value( item, 'name' ) );
	addCell( row, 'description', value( item, 'description' ) );
	addCell( row, 'language', languages[ language ] ?? language );
	addCell( row, 'priority', value( item, 'priority' ) );
	addCell( row, 'devices', breakpoints > 0 ? `${ breakpoints } selected` : '—' );
	addCell( row, 'hook_location', hooks[ hook ] ?? hook );
	addCell( row, 'display_on', targets > 0 ? `${ targets } conditions` : '—' );
	addShortcodeCell( row, value( item, 'shortcode_key' ) );
	const tags = Array.isArray( item.tags ) ? item.tags.filter( ( tag ): tag is string => typeof tag === 'string' ) : [];
	addCell( row, 'tags', tags.join( ', ' ) );
	addCell( row, 'by', authorId !== '' ? `User #${ authorId }` : '—' );
	addCell( row, 'revision_no', value( item, 'revision_no' ) );
	addCell( row, 'status', statusLabels[ status ] ?? status );
	addCell( row, 'date', displayDate( value( item, 'activated_at' ) ) );
	addCell( row, 'created_at', displayDate( value( item, 'created_at' ) ) );
	return row;
}

function requestPayload( request: RemoteTableRequest ): Record< string, unknown > {
	const payload: Record< string, unknown > = {
		page: request.page,
		per_page: request.perPage,
		view: request.view,
	};
	if ( request.query !== '' ) payload.search = request.query;
	if ( request.filters[ 2 ] ) payload.language = request.filters[ 2 ];
	if ( request.filters[ 5 ] ) payload.hook_location = request.filters[ 5 ];
	const priorityRange = request.ranges.priority;
	if ( priorityRange?.min !== undefined && priorityRange.min !== '' ) payload.priority_min = Number( priorityRange.min );
	if ( priorityRange?.max !== undefined && priorityRange.max !== '' ) payload.priority_max = Number( priorityRange.max );
	if ( request.date !== '' ) {
		payload.activated_from = request.date;
		payload.activated_to = request.date;
	} else {
		if ( request.dateFrom !== '' ) payload.activated_from = request.dateFrom;
		if ( request.dateTo !== '' ) payload.activated_to = request.dateTo;
	}
	if ( request.sort ) {
		const sortFields: Record< number, string > = {
			0: 'name',
			3: 'priority',
			12: 'activated_at',
		};
		const orderBy = sortFields[ request.sort.column ];
		if ( orderBy ) {
			payload.order_by = orderBy;
			payload.order = request.sort.direction === 'descending' ? 'DESC' : 'ASC';
		}
	}
	return payload;
}

async function loadPage( request: RemoteTableRequest ): Promise< RemoteTableResult > {
	const result = await ajax< CustomCodeListResponse >( route, requestPayload( request ) );
	return {
		items: result.items,
		total: result.total,
		page: result.page,
		perPage: result.per_page,
		totalPages: result.total_pages,
		views: result.views,
	};
}

/** Connects Custom Code to the shared CPT list table with true database pagination. */
export function initCustomCodeList(): void {
	for ( const table of Array.from( document.querySelectorAll< HTMLTableElement >( '[data-wpe-custom-code-list]' ) ) ) {
		const panel = table.closest< HTMLElement >( '[data-wpe-custom-code-list-panel]' );
		const settingsButton = panel?.querySelector< HTMLButtonElement >( '[data-wpe-table-settings-button]' ) ?? null;
		const settingsPanel = panel?.querySelector< HTMLElement >( '[data-wpe-table-settings-panel]' ) ?? null;
		enhanceTable( table, {
			rowSelector: 'tbody > tr[data-wpe-custom-code-row]',
			itemsLabel: 'Custom Code snippets',
			perPage: 20,
			columns,
			settingsButton,
			settingsPanel,
			views: [
				{ key: 'all', label: 'All', match: () => true },
				{ key: 'active', label: 'Active', match: () => true },
				{ key: 'inactive', label: 'Inactive', match: () => true },
				{ key: 'draft', label: 'Draft', match: () => true },
				{ key: 'locked', label: 'Locked', match: () => true },
				{ key: 'trash', label: 'Trash', match: () => true },
			],
			filters: [
				{
					column: 2,
					label: 'Language',
					visible: true,
					values: Object.entries( languages ).map( ( [ filterValue, label ] ) => ( { value: filterValue, label } ) ),
				},
				{
					column: 5,
					label: 'Hook Location',
					visible: true,
					values: Object.entries( hooks ).map( ( [ filterValue, label ] ) => ( { value: filterValue, label } ) ),
				},
			],
			ranges: [ { key: 'priority', label: 'Priority range', min: 0, max: 1000, visible: false } ],
			dateFilter: { column: 12, label: 'Date', visible: true },
			dateRange: { column: 12, label: 'Date range', visible: false },
			sortable: [
				{ column: 0 },
				{ column: 3, numeric: true },
				{ column: 12 },
			],
			remote: {
				load: loadPage,
				renderRow,
				maxPerPage: 100,
				maxSearchLength: 120,
			},
		} );
	}
}
