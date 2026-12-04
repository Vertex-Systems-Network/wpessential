// List-table tools for builder list pages, laid out like WordPress list tables (wp-admin
// edit.php): status views with counts ("All (12) | Published (5) | Draft (4)"), a search box with
// a Search button, filter dropdowns with a Filter button, "N items" with first / previous / "1 of 2" / next / last paging
// above and below the table, and sortable column headers. Works on the rows the page script
// renders and re-applies itself whenever they are re-rendered (refresh, status change).
import { icon } from './controls';

export interface TableOptions {
	/** Rows that are data (not the empty-state row). */
	rowSelector: string;
	/** Column (0-based) whose values become the status views above the table. */
	viewsColumn?: number;
	/** Columns (0-based) that get a filter dropdown, with its label ("All runtime health"). */
	filters?: Array< { column: number; label: string; split?: boolean } >;
	/** A specific date and optional date range for the same date column. */
	dateFilter?: { column: number; label: string };
	dateRange?: { column: number; label: string };
	/** Columns (0-based) that can be sorted; numeric columns sort as numbers. */
	sortable?: Array< { column: number; numeric?: boolean } >;
	/** Plural item name for the search button and counts, e.g. "Post Types". */
	itemsLabel: string;
	perPage?: number;
	columns?: Array<{ key: string; label: string; visible: boolean }>;
	settingsButton?: HTMLElement | null;
	settingsPanel?: HTMLElement | null;
	/** Fixed views matched on row state (All / Published / Draft / Locked / Trash); replaces viewsColumn. */
	views?: Array< { key: string; label: string; match: ( row: HTMLTableRowElement ) => boolean } >;
	/** Bulk actions: adds a checkbox column with select-all, and a "Bulk actions" select with Apply. */
	bulk?: {
		actions: ( view: string ) => Array< [ string, string ] >;
		run: ( action: string, ids: string[] ) => void | Promise< void >;
		/** Row attribute holding the item id. */
		idOf: ( row: HTMLTableRowElement ) => string;
		eligible?: ( row: HTMLTableRowElement ) => boolean;
	};
}

type Direction = 'ascending' | 'descending';

function cellText( row: HTMLTableRowElement, column: number, offset = 0 ): string {
	return ( row.cells[ column + offset ]?.textContent ?? '' ).replace( /\s+/g, ' ' ).trim();
}

function el< K extends keyof HTMLElementTagNameMap >(
	tag: K,
	attrs: Record< string, string > = {},
	text = ''
): HTMLElementTagNameMap[ K ] {
	const node = document.createElement( tag );
	for ( const [ name, value ] of Object.entries( attrs ) ) {
		node.setAttribute( name, value );
	}
	if ( text !== '' ) {
		node.textContent = text;
	}
	return node;
}

/** First / previous / [n] of N / next / last, like WordPress' .tablenav-pages (SVG icons, no glyphs). */
function pagerControls( id: string, onPage: ( page: number ) => void ) {
	const wrap = el( 'div', { class: 'wpe-ui-tablenav__pages' } );
	const count = el( 'span', { class: 'wpe-ui-tablenav__count' } );
	const first = el( 'button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'First page' } );
	first.innerHTML = icon( 'chevrons-left', 14 );
	const prev = el( 'button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'Previous page' } );
	prev.innerHTML = icon( 'chevron-left', 14 );
	const input = el( 'input', { type: 'number', min: '1', class: 'wpe-ui-pageinput', id, 'aria-label': 'Current page' } );
	const total = el( 'span', { class: 'wpe-ui-tablenav__total' } );
	const next = el( 'button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'Next page' } );
	next.innerHTML = icon( 'chevron-right', 14 );
	const last = el( 'button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'Last page' } );
	last.innerHTML = icon( 'chevrons-right', 14 );
	const paging = el( 'span', { class: 'wpe-ui-tablenav__paging' } );
	paging.append( first, prev, input, total, next, last );
	wrap.append( count, paging );
	let pages = 1;
	first.addEventListener( 'click', () => onPage( 1 ) );
	prev.addEventListener( 'click', () => onPage( Number( input.value ) - 1 ) );
	next.addEventListener( 'click', () => onPage( Number( input.value ) + 1 ) );
	last.addEventListener( 'click', () => onPage( pages ) );
	input.addEventListener( 'change', () => onPage( Number( input.value ) ) );
	return {
		wrap,
		update( items: number, page: number, pageCount: number ): void {
			pages = pageCount;
			count.textContent = `${ items } item${ items === 1 ? '' : 's' }`;
			input.value = String( page );
			input.max = String( pageCount );
			total.textContent = ` of ${ pageCount } `;
			paging.hidden = pageCount <= 1;
			first.disabled = prev.disabled = page <= 1;
			next.disabled = last.disabled = page >= pageCount;
		},
	};
}

export function enhanceTable( table: HTMLTableElement, options: TableOptions ): void {
	const maybeBody = table.tBodies[ 0 ];
	if ( ! maybeBody || table.dataset.wpeTable === 'ready' ) {
		return;
	}
	const body: HTMLTableSectionElement = maybeBody;
	table.dataset.wpeTable = 'ready';
	const id = table.id || 'wpe-table';
	// The bulk checkbox column comes first; option columns count from the first data column.
	const offset = options.bulk ? 1 : 0;
	const text = ( row: HTMLTableRowElement, column: number ): string => cellText( row, column, offset );
	const state = {
		view: '',
		query: '',
		filters: new Map< number, string >(),
		sort: null as null | { column: number; direction: Direction; numeric: boolean },
		page: 1,
		size: options.perPage ?? 20,
		mode: 'pagination' as 'pagination' | 'infinite',
		shown: options.perPage ?? 20,
		date: '',
		dateFrom: '',
		dateTo: '',
	};
	const settingsKey = 'wpe-list-settings:' + id;
	const columnPrefs: Record<string, boolean> = {};
	for (const col of options.columns ?? []) columnPrefs[col.key] = col.visible;
	try {
		const saved = JSON.parse(window.localStorage.getItem(settingsKey) ?? '{}') as {mode?: string; size?: number; columns?: Record<string, boolean>};
		if (saved.mode === 'infinite') state.mode = 'infinite';
		if (Number.isInteger(saved.size) && saved.size! >= 5 && saved.size! <= 200) state.size = saved.size!;
		Object.assign(columnPrefs, saved.columns ?? {});
	} catch {}
	columnPrefs.name = true;
	const saveSettings = (): void => { try { window.localStorage.setItem(settingsKey, JSON.stringify({mode:state.mode,size:state.size,columns:columnPrefs})); } catch {} };
	const applyColumnVisibility = (): void => {
		let visibleCount = 0;
		for (const col of options.columns ?? []) {
			const visible = col.key === 'name' || columnPrefs[col.key] !== false;
			if (visible) visibleCount++;
			for (const cell of Array.from(table.querySelectorAll<HTMLElement>('[data-wpe-column="' + col.key + '"]'))) cell.hidden = !visible;
		}
		table.dataset.wpeVisibleColumns = String(visibleCount);
		table.style.width = 'max-content';
		table.style.minWidth = 'min(100%, 680px)';
		table.style.maxWidth = '100%';
	};
	const settingsPanel = options.settingsPanel;
	if (settingsPanel && options.columns?.length) {
		settingsPanel.replaceChildren();
		settingsPanel.classList.add('wpe-ui', 'wpe-ui-table-settings');
		document.body.append(settingsPanel);
		const heading = el('h3', {}, 'Settings');
		const close = el('button', {type:'button',class:'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--sm'},'Close');
		close.addEventListener('click',()=>{settingsPanel.hidden=true;options.settingsButton?.setAttribute('aria-expanded','false');});
		settingsPanel.append(heading,close,el('h4',{},'Columns'));
		for(const col of options.columns) {
			if (col.key === 'name') continue;
			const label=el('label',{class:'wpe-ui-table-settings__row'});
			const check=el('input',{type:'checkbox'}); check.checked=columnPrefs[col.key]!==false;
			check.addEventListener('change',()=>{columnPrefs[col.key]=check.checked;saveSettings();applyColumnVisibility();});
			label.append(check,document.createTextNode(col.label)); settingsPanel.append(label);
		}
		settingsPanel.append(el('h4',{},'Loading'));
		const mode=el('select',{class:'wpe-ui-select','aria-label':'Loading type'});
		mode.append(el('option',{value:'pagination'},'Pagination'),el('option',{value:'infinite'},'Infinite Load More')); mode.value=state.mode;
		const perPageLabel=el('label',{class:'wpe-ui-table-settings__per-page'},'Items per page');
		const perPage=el('select',{class:'wpe-ui-select','aria-label':'Items per page'});
		for(const size of [10,20,50,100]) perPage.append(el('option',{value:String(size)},String(size)));
		perPage.value=String(state.size); perPageLabel.append(perPage);
		const sync=():void=>{state.mode=mode.value==='infinite'?'infinite':'pagination';perPageLabel.hidden=state.mode==='infinite';state.page=1;state.shown=state.size;saveSettings();apply();};
		mode.addEventListener('change',sync);
		perPage.addEventListener('change',()=>{state.size=Number(perPage.value);state.page=1;state.shown=state.size;saveSettings();apply();});
		settingsPanel.append(mode,perPageLabel);
		options.settingsButton?.addEventListener('click',()=>{settingsPanel.hidden=!settingsPanel.hidden;options.settingsButton?.setAttribute('aria-expanded',String(!settingsPanel.hidden));});
	}

	// Row 1: status views (left) and search box (right).
	const top = el( 'div', { class: 'wpe-ui-tablenav__head' } );
	// Status views use the toolkit tabs (Figma UI/Tabs) with a count badge on each.
	const views = el( 'nav', { class: 'wpe-ui-tabs wpe-ui-views', 'aria-label': 'Filter by status' } );
	const searchForm = el( 'form', { class: 'wpe-ui-tablesearch', role: 'search' } );
	const searchLabel = `Search ${ options.itemsLabel }`;
	const search = el( 'input', { type: 'search', id: `${ id }-search`, class: 'wpe-ui-input', 'aria-label': searchLabel } );
	const searchButton = el( 'button', { type: 'submit', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, searchLabel );
	searchForm.append( search, searchButton );
	top.append( views, searchForm );

	// Row 2: filter dropdowns + Filter button (left), item count and paging (right).
	const nav = el( 'div', { class: 'wpe-ui-tablenav' } );
	const filterBox = el( 'div', { class: 'wpe-ui-tablenav__filters' } );
	const selects: Array< { column: number; label: string; split: boolean; select: HTMLSelectElement } > = [];
	// "a, b" cells (several taxonomies or post types) filter on each value, not the whole text.
	const cellValues = ( row: HTMLTableRowElement, column: number, split: boolean ): string[] => {
		const value = text( row, column );
		return split ? value.split( ',' ).map( ( part ) => part.trim() ).filter( Boolean ) : [ value ];
	};
	for ( const filter of options.filters ?? [] ) {
		const select = el( 'select', { class: 'wpe-ui-select', 'aria-label': `Filter by ${ filter.label.toLowerCase() }` } );
		selects.push( { column: filter.column, label: filter.label, split: filter.split ?? false, select } );
		filterBox.append( select );
	}
	const makeDateInput = ( label: string, suffix: string ): { wrapper: HTMLLabelElement; input: HTMLInputElement } => {
		const wrapper = el( 'label', { class: 'wpe-ui-tablenav__date-filter' }, label );
		const input = el( 'input', { type: 'date', class: 'wpe-ui-input', 'aria-label': label, id: `${ id }-${ suffix }` } );
		wrapper.append( input );
		return { wrapper, input };
	};
	const dateFilter = options.dateFilter ? makeDateInput( options.dateFilter.label, 'date' ) : null;
	if ( dateFilter ) filterBox.append( dateFilter.wrapper );
	const dateFrom = options.dateRange ? makeDateInput( 'From', 'date-from' ) : null;
	const dateTo = options.dateRange ? makeDateInput( 'To', 'date-to' ) : null;
	if ( dateFrom && dateTo ) {
		const range = el( 'div', { class: 'wpe-ui-tablenav__date-range', 'aria-label': options.dateRange?.label ?? 'Date range' } );
		range.append( el( 'span', { class: 'wpe-ui-tablenav__date-range-label' }, options.dateRange?.label ?? 'Date range' ), dateFrom.wrapper, dateTo.wrapper );
		filterBox.append( range );
	}
	const bulkSelect = el( 'select', { class: 'wpe-ui-select', id: `${ id }-bulk`, 'aria-label': 'Bulk actions' } );
	const bulkApply = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Apply' );
	const bulkBox = el( 'div', { class: 'wpe-ui-tablenav__bulk' } );
	bulkBox.append( bulkSelect, bulkApply );
	const filterButton = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Filter' );
	if ( selects.length || dateFilter || dateFrom || dateTo ) {
		filterBox.append( filterButton );
	}
	const goTo = ( page: number ): void => {
		state.page = page;
		apply();
	};
	const topPager = pagerControls( `${ id }-page`, goTo );
	nav.append( ...( options.bulk ? [ bulkBox ] : [] ), filterBox, topPager.wrap );
	// Below the table: bulk actions, count and paging again, as in WordPress list tables.
	const bottomNav = el( 'div', { class: 'wpe-ui-tablenav wpe-ui-tablenav--bottom' } );
	const bottomPager = pagerControls( `${ id }-page-bottom`, goTo );
	const bottomBulkSelect = el( 'select', { class: 'wpe-ui-select', id: `${ id }-bulk-bottom`, 'aria-label': 'Bulk actions' } );
	const bottomBulkApply = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Apply' );
	const bottomBulkBox = el( 'div', { class: 'wpe-ui-tablenav__bulk' } );
	bottomBulkBox.append( bottomBulkSelect, bottomBulkApply );
	bottomNav.append( ...( options.bulk ? [ bottomBulkBox ] : [] ), bottomPager.wrap );

	table.before( top, nav );
	table.after( bottomNav );

	// Bulk selection: a checkbox column with select-all in the header (and footer).
	const selectAll: HTMLInputElement[] = [];
	const checkCell = ( tag: 'th' | 'td', label: string ): { cell: HTMLTableCellElement; box: HTMLInputElement } => {
		const cell = el( tag, { class: 'wpe-ui-table__check' } );
		const box = el( 'input', { type: 'checkbox', class: 'wpe-ui-checkbox', 'aria-label': label } );
		cell.append( box );
		return { cell, box };
	};
	const headRow = table.tHead?.rows[ 0 ];
	if ( options.bulk && headRow ) {
		const { cell, box } = checkCell( 'th', 'Select all' );
		cell.setAttribute( 'scope', 'col' );
		headRow.prepend( cell );
		selectAll.push( box );
	}

	// Sortable headers: a button inside each th, aria-sort on the th.
	const headers = Array.from( headRow?.cells ?? [] );
	for ( const sortable of options.sortable ?? [] ) {
		const th = headers[ sortable.column + offset ];
		if ( ! th ) {
			continue;
		}
		const button = el( 'button', { type: 'button', class: 'wpe-ui-sort' }, th.textContent?.trim() ?? '' );
		th.replaceChildren( button );
		th.setAttribute( 'aria-sort', 'none' );
		button.addEventListener( 'click', () => {
			const same = state.sort?.column === sortable.column;
			const direction: Direction = same && state.sort?.direction === 'ascending' ? 'descending' : 'ascending';
			state.sort = { column: sortable.column, direction, numeric: sortable.numeric ?? false };
			for ( const header of headers ) {
				if ( header.hasAttribute( 'aria-sort' ) ) {
					header.setAttribute( 'aria-sort', header === th ? direction : 'none' );
				}
			}
			apply();
		} );
	}

	// Footer: the column headings again, as in WordPress list tables.
	if ( headRow && ! table.tFoot ) {
		const footRow = el( 'tr' );
		for ( const [ index, header ] of headers.entries() ) {
			if ( options.bulk && index === 0 ) {
				const { cell, box } = checkCell( 'th', 'Select all' );
				selectAll.push( box );
				footRow.append( cell );
				continue;
			}
			const cell = el( 'th', { scope: 'col' } );
			if ( header.dataset.wpeColumn ) {
				cell.dataset.wpeColumn = header.dataset.wpeColumn;
			}
			const sortButton = header.querySelector< HTMLButtonElement >( '.wpe-ui-sort' );
			if ( sortButton ) {
				// Same sort control as the header; it drives the header's state.
				const twin = el( 'button', { type: 'button', class: 'wpe-ui-sort' }, sortButton.textContent ?? '' );
				twin.addEventListener( 'click', () => sortButton.click() );
				cell.append( twin );
			} else {
				cell.innerHTML = header.innerHTML;
			}
			footRow.append( cell );
		}
		table.createTFoot().append( footRow );
	}

	const empty = el( 'tr', { class: 'wpe-ui-table-nomatch', hidden: '' } );
	empty.append( el( 'td', { colspan: String( headers.length || 1 ) }, `No ${ options.itemsLabel.toLowerCase() } found.` ) );
	const loadMore = el('button',{type:'button',class:'wpe-ui-button wpe-ui-button--secondary wpe-ui-table-more'},'Load more');
	loadMore.hidden=true;
	table.after(loadMore);

	let observer: MutationObserver | null = null;
	const rows = (): HTMLTableRowElement[] => Array.from( body.querySelectorAll< HTMLTableRowElement >( options.rowSelector ) );

	const viewMatches = ( row: HTMLTableRowElement ): boolean => {
		if ( options.views ) {
			return ( options.views.find( ( view ) => view.key === ( state.view || options.views?.[ 0 ]?.key ) )?.match ?? ( () => true ) )( row );
		}
		return options.viewsColumn === undefined || state.view === '' || text( row, options.viewsColumn ) === state.view;
	};

	function renderFixedViews( all: HTMLTableRowElement[] ): void {
		const list = options.views ?? [];
		if ( ! list.some( ( view ) => view.key === state.view ) ) {
			state.view = list[ 0 ]?.key ?? '';
		}
		views.replaceChildren(
			...list
				.map( ( view ) => ( { view, n: all.filter( view.match ).length } ) )
				// Keep every view visible with its count, including views with zero rows.
				.map( ( { view, n } ) => {
					const current = state.view === view.key;
					const link = el( 'a', { href: '#', class: `wpe-ui-tab${ current ? ' is-active' : '' }`, 'data-wpe-view': view.key } );
					if ( current ) {
						link.setAttribute( 'aria-current', 'page' );
					}
					link.append( view.label, el( 'span', { class: 'wpe-ui-count' }, String( n ) ) );
					link.addEventListener( 'click', ( event ) => {
						event.preventDefault();
						state.view = view.key;
						state.page = 1;
						state.shown = state.size;
						apply();
					} );
					return link;
				} )
		);
	}

	function renderBulk( all: HTMLTableRowElement[] ): void {
		if ( ! options.bulk ) {
			return;
		}
		const actions = options.bulk.actions( state.view );
		for ( const box of [ bulkSelect, bottomBulkSelect ] ) {
			const current = box.value;
			box.replaceChildren( el( 'option', { value: '' }, 'Bulk actions' ), ...actions.map( ( [ value, label ] ) => el( 'option', { value }, label ) ) );
			box.value = actions.some( ( [ value ] ) => value === current ) ? current : '';
		}
		for ( const row of all ) {
			if ( ! row.querySelector( ':scope > .wpe-ui-table__check' ) ) {
				const name = text( row, 0 );
				const control = checkCell( 'td', `Select ${ name }` );
				const eligible = options.bulk?.eligible?.( row ) ?? true;
				control.box.disabled = !eligible;
				row.prepend( control.cell );
			}
		}
		// Non-data rows (the empty state) span the extra column.
		for ( const row of Array.from( body.rows ) ) {
			const only = row.cells.length === 1 ? row.cells[ 0 ] : undefined;
			if ( only && only.colSpan < headers.length ) {
				only.colSpan = headers.length;
			}
		}
	}

	const checkedIds = (): string[] =>
		rows()
			.filter( ( row ) => ! row.hidden && row.querySelector< HTMLInputElement >( ':scope > .wpe-ui-table__check input' )?.checked )
			.map( ( row ) => options.bulk?.idOf( row ) ?? '' )
			.filter( Boolean );

	function renderViews( all: HTMLTableRowElement[] ): void {
		if ( options.views ) {
			renderFixedViews( all );
			return;
		}
		if ( options.viewsColumn === undefined ) {
			views.hidden = true;
			return;
		}
		const column = options.viewsColumn;
		const counts = new Map< string, number >();
		for ( const row of all ) {
			const value = text( row, column );
			counts.set( value, ( counts.get( value ) ?? 0 ) + 1 );
		}
		if ( state.view !== '' && ! counts.has( state.view ) ) {
			state.view = '';
		}
		const items: Array< [ string, string, number ] > = [ [ '', 'All', all.length ], ...[ ...counts.entries() ].sort().map( ( [ value, n ] ): [ string, string, number ] => [ value, value, n ] ) ];
		views.replaceChildren(
			...items.map( ( [ value, label, n ] ) => {
				const current = state.view === value;
				const link = el( 'a', { href: '#', class: `wpe-ui-tab${ current ? ' is-active' : '' }` } );
				if ( current ) {
					link.setAttribute( 'aria-current', 'page' );
				}
				link.append( label, el( 'span', { class: 'wpe-ui-count' }, String( n ) ) );
				link.addEventListener( 'click', ( event ) => {
					event.preventDefault();
					state.view = value;
					state.page = 1;
					state.shown = state.size;
					apply();
				} );
				return link;
			} )
		);
	}

	function renderFilterOptions( all: HTMLTableRowElement[] ): void {
		for ( const { column, label, split, select } of selects ) {
			const current = select.value;
			const values = Array.from( new Set( all.flatMap( ( row ) => cellValues( row, column, split ) ).filter( Boolean ) ) ).sort();
			select.replaceChildren( el( 'option', { value: '' }, `All ${ label.toLowerCase() }` ), ...values.map( ( value ) => el( 'option', { value }, value ) ) );
			select.value = values.includes( current ) ? current : '';
			if ( ! values.includes( state.filters.get( column ) ?? '' ) ) {
				state.filters.set( column, '' );
			}
		}
	}

	function apply(): void {
		observer?.disconnect();
		const all = rows();
		renderBulk( all );
		renderViews( all );
		renderFilterOptions( all );
		for ( const box of selectAll ) {
			box.checked = false;
		}
		const query = state.query.toLowerCase();
		const matching = all.filter( ( row ) => {
			if ( ! viewMatches( row ) ) {
				return false;
			}
			if ( query !== '' && ! ( row.textContent ?? '' ).toLowerCase().includes( query ) ) {
				return false;
			}
			for ( const [ column, value ] of state.filters ) {
				const split = selects.find( ( item ) => item.column === column )?.split ?? false;
				if ( value !== '' && ! cellValues( row, column, split ).includes( value ) ) {
					return false;
				}
			}
			const dateAt = ( column: number ): string => {
				const timestamp = Date.parse( text( row, column ) );
				return Number.isNaN( timestamp ) ? '' : new Date( timestamp ).toISOString().slice( 0, 10 );
			};
			if ( options.dateFilter && state.date !== '' && dateAt( options.dateFilter.column ) !== state.date ) return false;
			if ( options.dateRange && ( state.dateFrom !== '' || state.dateTo !== '' ) ) {
				const date = dateAt( options.dateRange.column );
				if ( date === '' || ( state.dateFrom !== '' && date < state.dateFrom ) || ( state.dateTo !== '' && date > state.dateTo ) ) return false;
			}
			return true;
		} );
		const sort = state.sort;
		if ( sort ) {
			const factor = sort.direction === 'ascending' ? 1 : -1;
			matching.sort( ( a, b ) => {
				const x = text( a, sort.column );
				const y = text( b, sort.column );
				// Non-numbers ("—") sort below every number.
				const num = ( value: string ): number => ( Number.isNaN( Number( value ) ) || value === '' ? -Infinity : Number( value ) );
				return factor * ( sort.numeric ? ( num( x ) === num( y ) ? 0 : num( x ) > num( y ) ? 1 : -1 ) : x.localeCompare( y, undefined, { numeric: true, sensitivity: 'base' } ) );
			} );
			for ( const row of matching ) {
				body.append( row );
			}
		}
		const pages = Math.max( 1, Math.ceil( matching.length / state.size ) );
		state.page = Math.min( Math.max( 1, state.page ), pages );
		const start = ( state.page - 1 ) * state.size;
		const visibleRows = state.mode === 'infinite' ? matching.slice(0,state.shown) : matching.slice(start,start+state.size);
		const visible = new Set( visibleRows );
		for ( const row of all ) {
			row.hidden = ! visible.has( row );
		}
		const hasData = all.length > 0;
		empty.hidden = ! hasData || matching.length > 0;
		if ( empty.parentElement !== body ) {
			body.append( empty );
		}
		top.hidden = nav.hidden = ! hasData;
		applyColumnVisibility();
		if ( table.tFoot ) {
			table.tFoot.hidden = ! hasData;
		}
		bottomNav.hidden = ! hasData;
		bottomPager.wrap.hidden = state.mode === 'infinite';
		topPager.wrap.hidden = state.mode === 'infinite';
		loadMore.hidden = state.mode !== 'infinite' || visibleRows.length >= matching.length;
		topPager.update( matching.length, state.page, pages );
		bottomPager.update( matching.length, state.page, pages );
		observer?.observe( body, { childList: true } );
	}
	loadMore.addEventListener('click',()=>{state.shown+=state.size;apply();});
	window.addEventListener('scroll', () => {
		if (state.mode !== 'infinite' || loadMore.hidden) return;
		if (loadMore.getBoundingClientRect().top < window.innerHeight + 240) {
			state.shown += state.size;
			apply();
		}
	}, { passive: true });

	searchForm.addEventListener( 'submit', ( event ) => {
		event.preventDefault();
		state.query = search.value.trim();
		state.page = 1;
		state.shown = state.size;
		apply();
	} );
	// Clearing the box (the search field's own ×) shows everything again, as in WordPress.
	search.addEventListener( 'search', () => {
		if ( search.value === '' ) {
			state.query = '';
			state.page = 1;
			state.shown = state.size;
			apply();
		}
	} );
	filterButton.addEventListener( 'click', () => {
		for ( const { column, select } of selects ) {
			state.filters.set( column, select.value );
		}
		state.date = dateFilter?.input.value ?? '';
		state.dateFrom = dateFrom?.input.value ?? '';
		state.dateTo = dateTo?.input.value ?? '';
		state.page = 1;
		state.shown = state.size;
		apply();
	} );

	for ( const box of selectAll ) {
		box.addEventListener( 'change', () => {
			for ( const other of selectAll ) {
				other.checked = box.checked;
			}
			for ( const row of rows() ) {
				const check = row.querySelector< HTMLInputElement >( ':scope > .wpe-ui-table__check input' );
				if ( check && ! row.hidden ) {
					check.checked = box.checked;
				}
			}
		} );
	}
	bottomBulkApply.addEventListener( 'click', () => {
		bulkSelect.value = bottomBulkSelect.value;
		bulkApply.click();
	} );
	bulkApply.addEventListener( 'click', () => {
		const action = bulkSelect.value;
		const ids = checkedIds();
		if ( action === '' || ids.length === 0 || ! options.bulk ) {
			return;
		}
		void options.bulk.run( action, ids );
	} );

	// Rows are re-rendered by the page script on refresh and status changes.
	observer = new MutationObserver( apply );
	apply();
}
