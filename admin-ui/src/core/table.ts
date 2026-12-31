// List-table tools for builder list pages, laid out like WordPress list tables (wp-admin
// edit.php): status views with counts ("All (12) | Published (5) | Draft (4)"), a search box with
// a Search button, filter dropdowns with a Filter button, "N items" with first / previous / "1 of 2" / next / last paging
// above and below the table, and sortable column headers. Works on the rows the page script
// renders and re-applies itself whenever they are re-rendered (refresh, status change).
import { listingOptions } from './listing-schema';
import { icon } from './controls';
import { createDateRangePicker } from './date-range-picker';
import { createPagination } from './pagination';

import { listingPreferences } from './listing-preferences';
import { listingStorageKey, readListingSettings } from './listing-storage';

export interface TableOptions {
	/** Opt into schema validation, settings and positional cell mapping for extension tables. */
	listingSchema?: unknown;
	/** Rows that are data (not the empty-state row). */
	rowSelector: string;
	/** Column (0-based) whose values become the status views above the table. */
	viewsColumn?: number;
	/** Columns (0-based) that get a filter dropdown, with its label ("All runtime health"). */
	filters?: Array< { key?: string; column: number; label: string; split?: boolean; visible?: boolean; values?: Array< string | { value: string; label: string } > } >;
	/** A specific date and optional date range for the same date column. */
	dateFilter?: { column: number; label: string; visible?: boolean };
	dateRange?: { column: number; label: string; visible?: boolean };
	/** A bounded numeric range, useful when exact-value dropdowns are too restrictive. */
	ranges?: Array< { column?: number; key: string; label: string; min: number; max: number; visible?: boolean } >;
	/** Columns (0-based) that can be sorted; numeric columns sort as numbers. */
	sortable?: Array< { column: number; numeric?: boolean } >;
	/** Plural item name for the search button and counts, e.g. "Post Types". */
	itemsLabel: string;
	perPage?: number;
	remote?: RemoteTableSource;
	columns?: Array<{ key: string; label: string; visible: boolean; required?: boolean }>;
	settingsButton?: HTMLElement | null;
	settingsPanel?: HTMLElement | null;
	/** Toggles registered WordPress/theme/plugin rows while keeping custom definitions visible. */
	defaultRowsToggle?: HTMLInputElement | null;
	/** Allow this module to expose status tab visibility in listing settings. */
	configureStatusTabs?: boolean;
	/** Fixed views matched on row state (All / Published / Draft / Locked / Trash); replaces viewsColumn. */
	views?: Array< { key: string; label: string; match: ( row: HTMLTableRowElement ) => boolean } >;
	/** Bulk actions: adds a checkbox column with select-all, and a "Bulk actions" select with Apply. */
	bulk?: {
		actions: ( view: string ) => Array< [ string, string ] >;
		run: ( action: string, ids: string[] ) => void | Promise< void >;
		/** Row attribute holding the item id. */
		idOf: ( row: HTMLTableRowElement ) => string;
		eligible?: ( row: HTMLTableRowElement ) => boolean;
		/** Whether an action can run for a row in its current lifecycle state. */
		canApply?: ( action: string, row: HTMLTableRowElement ) => boolean;
		/** Keep the bulk selector and Apply available even when current rows have no eligible actions. */
		keepControlsEnabled?: boolean;
	};
}

type Direction = 'ascending' | 'descending';

export interface RemoteTableRequest {
	query: string;
	view: string;
	filters: Record< number, string >;
	date: string;
	dateFrom: string;
	dateTo: string;
	ranges: Record< string, { min: string; max: string } >;
	page: number;
	perPage: number;
	sort: null | { column: number; direction: Direction; numeric: boolean };
}

export interface RemoteTableResult {
	items: Array< Record< string, unknown > >;
	total: number;
	page: number;
	perPage: number;
	totalPages: number;
	views: Record< string, number >;
}

export interface RemoteTableSource {
	load: ( request: RemoteTableRequest ) => Promise< RemoteTableResult >;
	renderRow: ( item: Record< string, unknown > ) => HTMLTableRowElement;
	maxPerPage?: number;
	maxSearchLength?: number;
}

function cellText( row: HTMLTableRowElement, column: number, offset = 0 ): string {
	const cell = row.cells[ column + offset ];
	return ( cell?.dataset.wpeValue ?? cell?.textContent ?? '' ).replace( /\s+/g, ' ' ).trim();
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

export function enhanceTable( table: HTMLTableElement, options: TableOptions ): void {
	const maybeBody = table.tBodies[ 0 ];
	if ( ! maybeBody || table.dataset.wpeTable === 'ready' ) {
		return;
	}
	if ( options.listingSchema !== undefined ) {
		const schema = listingOptions( options.listingSchema );
		if ( !table.id || table.tHead?.rows[ 0 ]?.cells.length !== schema.columns?.length ) {
			throw new Error( 'Listing requires a stable table ID and one header per configured column.' );
		}
		const panel = el( 'section', { id: table.id + '-settings-panel', 'aria-label': 'Table settings' } );
		panel.hidden = true;
		const button = el( 'button', {
			type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary', id: table.id + '-settings',
			'aria-controls': panel.id, 'aria-expanded': 'false',
		}, 'Table settings' );
		( table.closest( '.wpe-ui-builder__list' ) ?? table ).before( button );
		options = { ...options, ...schema, configureStatusTabs: true, settingsPanel: panel, settingsButton: button };
	}
	const body: HTMLTableSectionElement = maybeBody;
	table.dataset.wpeTable = 'ready';
	// PHP renders a no-script placeholder. Replace it with the shared empty state once enhanced.
	body.querySelectorAll( '[data-wpessential-cpt-empty], [data-wpessential-taxonomy-empty]' ).forEach( ( row ) => { row.remove(); } );
	const id = table.id || 'wpe-table';
	// The bulk checkbox column comes first; option columns count from the first data column.
	const offset = options.bulk ? 1 : 0;
	const text = ( row: HTMLTableRowElement, column: number ): string => cellText( row, column, offset );
	const maxSize = options.remote?.maxPerPage ?? 500;
	const defaultSize = Math.min( options.perPage ?? 20, maxSize );
	const state = {
		view: '',
		query: '',
		filters: new Map< number, string >(),
		sort: null as null | { column: number; direction: Direction; numeric: boolean },
		page: 1,
		size: defaultSize,
		mode: 'pagination' as 'pagination' | 'infinite',
		shown: defaultSize,
		date: '',
		dateFrom: '',
		dateTo: '',
		ranges: new Map< string, { min: string; max: string } >(),
	};
	const { userSettings } = window as Window & { userSettings?: { uid?: unknown } };
	const settingsKey = listingStorageKey( id, userSettings?.uid, window.location.pathname );
	const preferences = listingPreferences( table, settingsKey );
	const defaultRowsToggle = options.defaultRowsToggle;
	if ( defaultRowsToggle ) {
		const label = defaultRowsToggle.closest( 'label' );
		if ( label ) {
			if ( label.lastChild?.nodeType === Node.TEXT_NODE ) label.lastChild.textContent = ' All';
			if ( ! label.querySelector( '.wpe-ui-brand' ) ) {
				const brand = document.createElement( 'span' );
				brand.className = 'wpe-ui-brand';
				brand.textContent = 'WPEssential';
				label.classList.add( 'wpe-ui-check-brand' );
				label.prepend( brand, document.createTextNode( ' ' ) );
			}
		}
	}
	let showDefaults = true;
	const columnPrefs: Record<string, boolean> = {};
	const filterPrefs: Record<string, boolean> = {};
	const selectKeys = new Map<number, string>();
	for ( const filter of options.filters ?? [] ) {
		if ( filter.key ) selectKeys.set( filter.column, 'field:' + filter.key );
	}
	const selectKey = ( column: number ): string => selectKeys.get( column ) ?? `column:${ column }`;
	for (const col of options.columns ?? []) columnPrefs[col.key] = col.visible;
	for (const filter of options.filters ?? []) filterPrefs[ selectKey( filter.column ) ] = filter.visible ?? true;
	if ( options.dateFilter ) filterPrefs.date = options.dateFilter.visible ?? true;
	if ( options.dateRange ) filterPrefs.dateRange = options.dateRange.visible ?? true;
	for ( const range of options.ranges ?? [] ) filterPrefs[ `range:${ range.key }` ] = range.visible ?? true;
	const tabPrefs: Record<string, boolean> = Object.fromEntries( ( options.configureStatusTabs ? options.views ?? [] : [] ).slice( 1 ).map( view => [ view.key, true ] ) );
	const columnDefaults = { ...columnPrefs };
	const filterDefaults = { ...filterPrefs };
	const restoreFlags = ( target: Record<string, boolean>, saved: unknown ): void => {
		if ( !saved || typeof saved !== 'object' || Array.isArray( saved ) ) return;
		for ( const [ key, value ] of Object.entries( saved ) ) {
			if ( Object.prototype.hasOwnProperty.call( target, key ) && typeof value === 'boolean' ) target[ key ] = value;
		}
	};
	try {
		const saved = JSON.parse(preferences.saved ?? readListingSettings( window.localStorage, settingsKey, id ) ?? '{}') as {mode?: string; size?: number; showDefaults?: boolean; tabs?: Record<string, boolean>; columns?: Record<string, boolean>; filters?: Record<string, boolean>};
		if (saved.mode === 'infinite') state.mode = 'infinite';
		if ( options.remote ) state.mode = 'pagination';
		if (Number.isInteger(saved.size) && saved.size! >= 1 && saved.size! <= maxSize) state.size = saved.size!;
		if ( typeof saved.showDefaults === 'boolean' ) showDefaults = saved.showDefaults;
		restoreFlags( columnPrefs, saved.columns );
		restoreFlags( tabPrefs, saved.tabs );
		// Read positional settings until the next save writes stable schema keys.
		for ( const [ column, key ] of selectKeys ) {
			const legacy = saved.filters?.[ `column:${ column }` ];
			if ( typeof legacy === 'boolean' ) {
				filterPrefs[ key ] = legacy;
				if ( saved.filters && key !== 'column:' + column && preferences.saved == null ) {
					saved.filters[ key ] ??= legacy;
					delete saved.filters[ 'column:' + column ];
					try { window.localStorage.setItem( settingsKey, JSON.stringify( saved ) ); } catch { /* Keep the in-memory preference. */ }
				}
			}
		}
		restoreFlags( filterPrefs, saved.filters );
	} catch {}
	state.shown = state.size;
	if ( defaultRowsToggle ) defaultRowsToggle.checked = showDefaults;
	// Preserve legacy Name behavior while allowing every module to declare required columns.
	const requiredColumn = ( col: { key: string; required?: boolean } ): boolean => col.required === true || col.key === 'name';
	for ( const col of options.columns ?? [] ) if ( requiredColumn( col ) ) columnPrefs[ col.key ] = true;
	const saveSettings = (): void => {
		const value = JSON.stringify( { mode: state.mode, size: state.size, showDefaults, tabs: tabPrefs, columns: columnPrefs, filters: filterPrefs } );
		try { window.localStorage.setItem( settingsKey, value ); } catch {}
		preferences.save( value );
	};
	const applyColumnVisibility = (): void => {
		if ( options.listingSchema !== undefined && options.columns ) {
			const columns = options.columns;
			for ( const row of Array.from( table.rows ) ) {
				const start = row.cells.length - columns.length;
				if ( ( start !== 0 && start !== offset ) || row.classList.contains( 'wpe-ui-table-nomatch' ) ) continue;
				columns.forEach( ( column, index ) => {
					const cell = row.cells[ start + index ];
					if ( cell && cell.dataset.wpeColumn !== column.key ) cell.dataset.wpeColumn = column.key;
				} );
			}
		}
		let visibleCount = 0;
		for (const col of options.columns ?? []) {
			const visible = requiredColumn( col ) || columnPrefs[col.key] !== false;
			if (visible) visibleCount++;
			for (const cell of Array.from(table.querySelectorAll<HTMLElement>('[data-wpe-column="' + col.key + '"]'))) cell.hidden = !visible;
		}
		const span = Math.max( 1, Array.from( table.tHead?.rows[ 0 ]?.cells ?? [] ).filter( cell => !cell.hidden ).length );
		for ( const cell of Array.from( table.querySelectorAll<HTMLTableCellElement>( 'tr.wpe-ui-table-nomatch > td' ) ) ) cell.colSpan = span;
		table.dataset.wpeVisibleColumns = String(visibleCount);
		table.style.width = '100%';
		table.style.minWidth = '100%';
		table.style.maxWidth = 'none';
	};
	const settingsPanel = options.settingsPanel;
	if (settingsPanel && options.columns?.length) {
		settingsPanel.replaceChildren();
		settingsPanel.classList.add('wpe-ui', 'wpe-ui-table-settings');
		document.body.append(settingsPanel);
		// The drawer lives outside .wrap. Retire it when navigation removes its owner.
		const cleanup = new MutationObserver( () => {
			if ( table.isConnected ) return;
			cleanup.disconnect();
			settingsPanel.remove();
			if ( options.listingSchema !== undefined ) options.settingsButton?.remove();
		} );
		cleanup.observe( document.body, { childList: true, subtree: true } );
		const heading = el('h3', {}, 'Settings');
		const close = el('button', {type:'button',class:'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--sm'},'Close');
		const setSettingsOpen = ( open: boolean ): void => {
			settingsPanel.hidden = ! open;
			options.settingsButton?.setAttribute( 'aria-expanded', String( open ) );
			if ( open ) close.focus( { preventScroll: true } );
			else options.settingsButton?.focus( { preventScroll: true } );
		};
		close.addEventListener( 'click', () => setSettingsOpen( false ) );
		settingsPanel.addEventListener( 'keydown', ( event ) => {
			if ( event.key === 'Escape' && ! event.defaultPrevented ) {
				event.preventDefault();
				setSettingsOpen( false );
			}
		} );
		settingsPanel.append(heading,close,el('h4',{},'Columns'));
		for(const col of options.columns) {
			if ( requiredColumn( col ) ) continue;
			const label=el('label',{class:'wpe-ui-table-settings__row'});
			const check=el('input',{type:'checkbox'}); check.checked=columnPrefs[col.key]!==false;
			check.dataset.wpeColumnSetting = col.key;
			check.addEventListener('change',()=>{columnPrefs[col.key]=check.checked;saveSettings();applyColumnVisibility();});
			label.append(check,document.createTextNode(col.label)); settingsPanel.append(label);
		}
		if ( options.configureStatusTabs && options.views && options.views.length > 1 ) {
			settingsPanel.append( el( 'h4', {}, 'Status tabs' ) );
			for ( const view of options.views.slice( 1 ) ) {
				const label = el( 'label', { class: 'wpe-ui-table-settings__row' } );
				const check = document.createElement( 'input' );
				check.type = 'checkbox';
				check.dataset.wpeTabSetting = view.key;
				check.checked = tabPrefs[ view.key ] !== false;
				check.addEventListener( 'change', () => {
					tabPrefs[ view.key ] = check.checked;
					saveSettings();
					if ( !check.checked && state.view === view.key ) {
						state.view = options.views?.[ 0 ]?.key ?? '';
						state.page = 1;
						state.shown = state.size;
					}
					apply();
				} );
				label.append( check, document.createTextNode( 'Show ' + view.label + ' tab' ) );
				settingsPanel.append( label );
			}
		}
		settingsPanel.append(el('h4',{},'Filters'));
		const addFilterSetting = ( key: string, labelText: string ): void => {
			const label = el( 'label', { class: 'wpe-ui-table-settings__row' } );
			const check = el( 'input', { type: 'checkbox' } );
			check.checked = filterPrefs[ key ] !== false;
			check.dataset.wpeFilterSetting = key;
			label.append( check, document.createTextNode( labelText ) );
			settingsPanel.append( label );
		};
		for ( const filter of options.filters ?? [] ) addFilterSetting( selectKey( filter.column ), filter.label );
		if ( options.dateFilter ) addFilterSetting( 'date', options.dateFilter.label );
		if ( options.dateRange ) addFilterSetting( 'dateRange', options.dateRange.label );
		for ( const range of options.ranges ?? [] ) addFilterSetting( `range:${ range.key }`, range.label );
		if ( ! options.remote ) settingsPanel.append(el('h4',{},'Loading'));
		const mode=el('select',{class:'wpe-ui-select','aria-label':'Loading type'});
		mode.append(el('option',{value:'pagination'},'Pagination'),el('option',{value:'infinite'},'Infinite Load More')); mode.value=state.mode;
		const perPageLabel=el('div',{class:'wpe-ui-table-settings__per-page'});
		const perPageCaption=el('label',{id:`${id}-per-page-label`},'Items per page');
		const perPage=el('select',{class:'wpe-ui-select','aria-labelledby':`${id}-per-page-label`});
		const presets = [ 10, 20, 50, 100 ].filter( ( size ) => size <= maxSize );
		for(const size of presets) perPage.append(el('option',{value:String(size)},String(size)));
		perPage.append(el('option',{value:'custom'},'Custom…'));
		const customPerPage=el('input',{type:'number',class:'wpe-ui-input','aria-label':'Custom items per page',min:'1',max:String(options.remote?.maxPerPage ?? 500),step:'1',inputmode:'numeric'});
		customPerPage.value=String(state.size);
		perPageLabel.hidden = state.mode === 'infinite';
		perPage.value=presets.includes(state.size)?String(state.size):'custom';
		customPerPage.hidden=perPage.value!=='custom';
		perPageLabel.append(perPageCaption,perPage,customPerPage);
		const sync=():void=>{state.mode=mode.value==='infinite'?'infinite':'pagination';perPageLabel.hidden=state.mode==='infinite';state.page=1;state.shown=state.size;saveSettings();apply();};
		mode.addEventListener('change',sync);
		perPage.addEventListener('change',()=>{
			customPerPage.hidden=perPage.value!=='custom';
			if(perPage.value==='custom'){customPerPage.focus();return;}
			state.size=Number(perPage.value);state.page=1;state.shown=state.size;saveSettings();apply();
		});
		customPerPage.addEventListener('change',()=>{
			const size=Number(customPerPage.value);
			if(!Number.isInteger(size)||size<1||size>(options.remote?.maxPerPage ?? 500)){customPerPage.setAttribute('aria-invalid','true');return;}
			customPerPage.removeAttribute('aria-invalid');state.size=size;state.page=1;state.shown=state.size;saveSettings();apply();
		});
		if ( ! options.remote ) settingsPanel.append(mode);
		const reset = el( 'button', { type: 'button', class: 'button' }, 'Reset to Default' );
		reset.addEventListener( 'click', () => {
			Object.assign( columnPrefs, columnDefaults );
			Object.assign( filterPrefs, filterDefaults );
			for ( const check of settingsPanel.querySelectorAll<HTMLInputElement>( '[data-wpe-tab-setting]' ) ) {
				tabPrefs[ check.dataset.wpeTabSetting! ] = true;
				check.checked = true;
			}
			for ( const column of options.columns ?? [] ) {
				if ( requiredColumn( column ) ) columnPrefs[ column.key ] = true;
			}
			for ( const check of settingsPanel.querySelectorAll<HTMLInputElement>( '[data-wpe-column-setting], [data-wpe-filter-setting]' ) ) {
				const key = check.dataset.wpeColumnSetting;
				check.checked = key === undefined ? filterPrefs[ check.dataset.wpeFilterSetting ?? '' ] !== false : columnPrefs[ key ] !== false;
			}
			showDefaults = true;
			if ( defaultRowsToggle ) defaultRowsToggle.checked = true;
			mode.value = 'pagination';
			state.size = defaultSize;
			perPage.value = presets.includes( defaultSize ) ? String( defaultSize ) : 'custom';
			customPerPage.value = String( defaultSize );
			customPerPage.hidden = perPage.value !== 'custom';
			customPerPage.removeAttribute( 'aria-invalid' );
			applyColumnVisibility();
			syncFilterVisibility();
			sync();
			try { window.localStorage.removeItem( settingsKey ); } catch {}
			preferences.save( 'null' );
		} );
		settingsPanel.append( perPageLabel, reset );
		options.settingsButton?.addEventListener( 'click', () => setSettingsOpen( Boolean( settingsPanel.hidden ) ) );
	}
	defaultRowsToggle?.addEventListener( 'change', () => {
		showDefaults = defaultRowsToggle.checked;
		state.page = 1;
		state.shown = state.size;
		saveSettings();
		apply();
	} );

	// Row 1: status views (left) and search box (right).
	const top = el( 'div', { class: 'wpe-ui-tablenav__head' } );
	// Status views use the toolkit tabs (Figma UI/Tabs) with a count badge on each.
	const views = el( 'nav', { class: 'wpe-ui-tabs wpe-ui-views', 'aria-label': 'Filter by status' } );
	const searchForm = el( 'form', { class: 'wpe-ui-tablesearch', role: 'search' } );
	const searchLabel = `Search ${ options.itemsLabel }`;
	const search = el( 'input', { type: 'search', id: `${ id }-search`, class: 'wpe-ui-input', 'aria-label': searchLabel } );
	if ( ! options.remote ) {
		search.title = 'Use all: for every word, any: for alternatives, or exclude: to omit words.';
	}
	if ( options.remote?.maxSearchLength ) search.maxLength = options.remote.maxSearchLength;
	const searchButton = el( 'button', { type: 'submit', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, searchLabel );
	searchForm.append( search, searchButton );
	top.append( views, searchForm );

	// Row 2: filter dropdowns + Filter button (left), item count and paging (right).
	const nav = el( 'div', { class: 'wpe-ui-tablenav' } );
	const filterBox = el( 'div', { class: 'wpe-ui-tablenav__filters' } );
	const selects: Array< { column: number; label: string; split: boolean; select: HTMLSelectElement; wrapper: HTMLDivElement } > = [];
	// "a, b" cells (several taxonomies or post types) filter on each value, not the whole text.
	const cellValues = ( row: HTMLTableRowElement, column: number, split: boolean ): string[] => {
		const value = text( row, column );
		return split ? value.split( ',' ).map( ( part ) => part.trim() ).filter( Boolean ) : [ value ];
	};
	for ( const filter of options.filters ?? [] ) {
		const select = el( 'select', { class: 'wpe-ui-select', 'aria-label': `Filter by ${ filter.label.toLowerCase() }`, 'data-wpe-search': '' } );
		const wrapper = el( 'div', { class: 'wpe-ui-tablenav__filter' } );
		selects.push( { column: filter.column, label: filter.label, split: filter.split ?? false, select, wrapper } );
		wrapper.append( select );
		filterBox.append( wrapper );
	}
	const makeDateInput = ( label: string, suffix: string ): { wrapper: HTMLDivElement; input: HTMLInputElement; setVisible: ( visible: boolean ) => void } => {
		const wrapper = el( 'div', { class: 'wpe-ui-tablenav__date-filter' } );
		const picker = el( 'div', { class: 'wpe-ui-datepicker' } );
		const input = el( 'input', { type: 'text', readonly: '', placeholder: 'DD/MM/YYYY', class: 'wpe-ui-input wpe-ui-datepicker__input', 'aria-label': label, id: `${ id }-${ suffix }` } );
		const trigger = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon wpe-ui-datepicker__trigger', 'aria-label': `Choose ${ label.toLowerCase() }` } );
		trigger.innerHTML = icon( 'calendar', 16 );
		trigger.setAttribute( 'aria-haspopup', 'dialog' );
		trigger.setAttribute( 'aria-expanded', 'false' );
		const panel = el( 'div', { class: 'wpe-ui-datepicker__panel', role: 'dialog', 'aria-label': `${ label } calendar`, hidden: '' } );
		const header = el( 'div', { class: 'wpe-ui-datepicker__header' } );
		const previous = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--icon', 'aria-label': 'Previous month' } );
		previous.innerHTML = icon( 'chevron-left', 16 );
		const month = el( 'button', { type: 'button', class: 'wpe-ui-datepicker__month', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' } );
		const monthPicker = el( 'div', { class: 'wpe-ui-datepicker__month-picker', role: 'dialog', 'aria-label': 'Choose month and year', hidden: '' } );
		const monthSelect = el( 'select', { class: 'wpe-ui-select', 'aria-label': 'Month', 'data-wpe-native': '' } );
		const yearSelect = el( 'select', { class: 'wpe-ui-select', 'aria-label': 'Year', 'data-wpe-native': '' } );
		for ( let index = 0; index < 12; index++ ) {
			monthSelect.append( el( 'option', { value: String( index ) }, new Date( 2020, index, 1 ).toLocaleDateString( undefined, { month: 'long' } ) ) );
		}
		for ( let year = 1900; year <= 2100; year++ ) yearSelect.append( el( 'option', { value: String( year ) }, String( year ) ) );
		monthPicker.append( monthSelect, yearSelect );
		const next = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--icon', 'aria-label': 'Next month' } );
		next.innerHTML = icon( 'chevron-right', 16 );
		header.append( previous, month, next );
		const grid = el( 'div', { class: 'wpe-ui-datepicker__grid', role: 'grid' } );
		panel.append( header, monthPicker, grid );
		let shownMonth = new Date();
		const formatDate = ( date: Date ): string => `${ String( date.getDate() ).padStart( 2, '0' ) }/${ String( date.getMonth() + 1 ).padStart( 2, '0' ) }/${ date.getFullYear() }`;
		const dateKey = ( date: Date ): string => `${ date.getFullYear() }-${ String( date.getMonth() + 1 ).padStart( 2, '0' ) }-${ String( date.getDate() ).padStart( 2, '0' ) }`;
		const closeCalendar = (): void => {
			panel.hidden = true;
			monthPicker.hidden = true;
			month.setAttribute( 'aria-expanded', 'false' );
			trigger.setAttribute( 'aria-expanded', 'false' );
		};
		const renderMonth = (): void => {
			month.textContent = shownMonth.toLocaleDateString( undefined, { month: 'long', year: 'numeric' } );
			monthSelect.value = String( shownMonth.getMonth() );
			yearSelect.value = String( shownMonth.getFullYear() );
			month.setAttribute( 'aria-expanded', String( ! monthPicker.hidden ) );
			grid.replaceChildren();
			for ( const weekday of [ 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa' ] ) grid.append( el( 'span', { class: 'wpe-ui-datepicker__weekday', role: 'columnheader' }, weekday ) );
			const first = new Date( shownMonth.getFullYear(), shownMonth.getMonth(), 1 ).getDay();
			for ( let blank = 0; blank < first; blank++ ) grid.append( el( 'span', { class: 'wpe-ui-datepicker__blank', role: 'presentation' } ) );
			const days = new Date( shownMonth.getFullYear(), shownMonth.getMonth() + 1, 0 ).getDate();
			for ( let day = 1; day <= days; day++ ) {
				const date = new Date( shownMonth.getFullYear(), shownMonth.getMonth(), day );
				const selected = dateKey( date ) === ( input.dataset.dateKey ?? '' );
				const button = el( 'button', { type: 'button', class: `wpe-ui-datepicker__day${ selected ? ' is-selected' : '' }`, role: 'gridcell', 'aria-label': date.toLocaleDateString(), 'aria-pressed': String( selected ) }, String( day ) );
				button.addEventListener( 'click', () => { input.dataset.dateKey = selected ? '' : dateKey( date ); input.value = input.dataset.dateKey ? formatDate( date ) : ''; closeCalendar(); input.dispatchEvent( new Event( 'change', { bubbles: true } ) ); trigger.focus( { preventScroll: true } ); } );
				grid.append( button );
			}
		};
		previous.addEventListener( 'click', () => { shownMonth = new Date( shownMonth.getFullYear(), shownMonth.getMonth() - 1, 1 ); renderMonth(); } );
		next.addEventListener( 'click', () => { shownMonth = new Date( shownMonth.getFullYear(), shownMonth.getMonth() + 1, 1 ); renderMonth(); } );
		month.addEventListener( 'click', () => { monthPicker.hidden = ! monthPicker.hidden; month.setAttribute( 'aria-expanded', String( ! monthPicker.hidden ) ); } );
		const changeMonth = (): void => {
			shownMonth = new Date( Number( yearSelect.value ), Number( monthSelect.value ), 1 );
			renderMonth();
		};
		monthSelect.addEventListener( 'change', changeMonth );
		yearSelect.addEventListener( 'change', changeMonth );
		const togglePanel = (): void => {
			if ( ! panel.hidden ) {
				closeCalendar();
				return;
			}
			shownMonth = input.dataset.dateKey ? new Date( `${ input.dataset.dateKey }T00:00:00` ) : new Date();
			renderMonth();
			panel.hidden = false;
			trigger.setAttribute( 'aria-expanded', 'true' );
		};
		picker.addEventListener( 'keydown', ( event ) => {
			if ( event.key !== 'Escape' || panel.hidden ) return;
			event.preventDefault();
			if ( ! monthPicker.hidden ) {
				monthPicker.hidden = true;
				month.setAttribute( 'aria-expanded', 'false' );
				month.focus();
				return;
			}
			closeCalendar();
			trigger.focus();
		} );
		trigger.addEventListener( 'click', togglePanel );
		input.addEventListener( 'click', togglePanel );
		document.addEventListener( 'click', ( event ) => { if ( ! event.composedPath().includes( picker ) ) closeCalendar(); } );
		picker.append( input, trigger, panel );
		wrapper.append( picker );
		renderMonth();
		return { wrapper, input, setVisible: ( visible ) => {
			wrapper.hidden = ! visible;
			if ( ! visible ) {
				closeCalendar();
				input.value = '';
				delete input.dataset.dateKey;
			}
		} };
	};
	const dateFilter = options.dateFilter ? makeDateInput( options.dateFilter.label, 'date' ) : null;
	if ( dateFilter ) filterBox.append( dateFilter.wrapper );
	const dateRangePicker = options.dateRange ? createDateRangePicker( options.dateRange.label ) : null;
	if ( dateRangePicker ) filterBox.append( dateRangePicker.element );
	const ranges = ( options.ranges ?? [] ).map( ( range ) => {
		const wrapper = el( 'div', { class: 'wpe-ui-tablenav__filter wpe-ui-tablenav__number-range' } );
		const label = el( 'span', { class: 'screen-reader-text' }, range.label );
		const min = el( 'input', { type: 'number', class: 'wpe-ui-input', min: String( range.min ), max: String( range.max ), step: '1', 'aria-label': `${ range.label } minimum`, placeholder: 'Min' } );
		const max = el( 'input', { type: 'number', class: 'wpe-ui-input', min: String( range.min ), max: String( range.max ), step: '1', 'aria-label': `${ range.label } maximum`, placeholder: 'Max' } );
		wrapper.append( label, min, max );
		filterBox.append( wrapper );
		return { column: range.column, key: range.key, label: range.label, min: range.min, max: range.max, minInput: min, maxInput: max, wrapper };
	} );
	const bulkSelect = el( 'select', { class: 'wpe-ui-select', id: `${ id }-bulk`, 'aria-label': 'Bulk actions' } );
	const bulkApply = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Apply' );
	const bulkBox = el( 'div', { class: 'wpe-ui-tablenav__bulk' } );
	const bulkFeedback = el( 'span', { class: 'wpe-ui-tablenav__bulk-feedback', role: 'status', 'aria-live': 'polite' } );
	bulkBox.append( bulkSelect, bulkApply, bulkFeedback );
	const bottomBulkSelect = el( 'select', { class: 'wpe-ui-select', id: `${ id }-bulk-bottom`, 'aria-label': 'Bulk actions' } );
	const bottomBulkApply = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Apply' );
	const bottomBulkBox = el( 'div', { class: 'wpe-ui-tablenav__bulk' } );
	bottomBulkBox.append( bottomBulkSelect, bottomBulkApply );
	const filterButton = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Filter' );
	if ( selects.length || dateFilter || dateRangePicker || ranges.length ) {
		filterBox.append( filterButton );
	}
	const syncFilterVisibility = (): void => {
		for ( const item of selects ) {
			const visible = filterPrefs[ selectKey( item.column ) ] !== false;
			item.wrapper.hidden = ! visible;
			if ( ! visible ) {
				item.select.value = '';
				state.filters.delete( item.column );
			}
		}
		if ( dateFilter ) {
			const visible = filterPrefs.date !== false;
			dateFilter.setVisible( visible );
			if ( ! visible ) state.date = '';
		}
		if ( dateRangePicker ) {
			const visible = filterPrefs.dateRange !== false;
			dateRangePicker.setVisible( visible );
			if ( ! visible ) { dateRangePicker.clear(); state.dateFrom = ''; state.dateTo = ''; }
		}
		for ( const range of ranges ) {
			const visible = filterPrefs[ `range:${ range.key }` ] !== false;
			range.wrapper.hidden = ! visible;
			if ( ! visible ) {
				range.minInput.value = '';
				range.maxInput.value = '';
				range.minInput.removeAttribute( 'aria-invalid' );
				range.maxInput.removeAttribute( 'aria-invalid' );
				state.ranges.delete( range.key );
			}
		}
		filterButton.hidden = ! ( selects.some( ( item ) => ! item.wrapper.hidden ) || Boolean( dateFilter && ! dateFilter.wrapper.hidden ) || Boolean( dateRangePicker && ! dateRangePicker.element.hidden ) || ranges.some( ( range ) => ! range.wrapper.hidden ) );
	};
	settingsPanel?.querySelectorAll<HTMLInputElement>( '[data-wpe-filter-setting]' ).forEach( ( check ) => {
		check.addEventListener( 'change', () => {
			filterPrefs[ check.dataset.wpeFilterSetting ?? '' ] = check.checked;
			saveSettings();
			syncFilterVisibility();
			state.page = 1;
			state.shown = state.size;
			apply();
		} );
	} );
	syncFilterVisibility();
	const goTo = ( page: number ): void => {
		state.page = page;
		apply();
	};
	const topPager = createPagination( `${ id }-page`, goTo );
	nav.append( ...( options.bulk ? [ bulkBox ] : [] ), filterBox, topPager.wrap );
	// Footer controls sit outside the table frame, with bulk actions at left and shared paging at right.
	const bottomNav = el( 'div', { class: 'wpe-ui-tablenav wpe-ui-tablenav--bottom' } );
	const bottomPager = createPagination( `${ id }-page-bottom`, goTo );
	bottomNav.append( ...( options.bulk ? [ bottomBulkBox ] : [] ), bottomPager.wrap );

	// Keep the status views and filters outside the white list-table frame.
	const listPanel = table.closest< HTMLElement >( '.wpe-ui-builder__list' ) ?? table;
	listPanel.before( top, nav );
	listPanel.after( bottomNav );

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
	const footerSorts = new Map< HTMLTableCellElement, HTMLButtonElement >();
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
			state.page = 1;
			state.shown = state.size;
			for ( const header of headers ) {
				const twin = footerSorts.get( header );
				if ( twin && header === th ) {
					twin.dataset.wpeSort = direction;
					twin.setAttribute( 'aria-description', 'Sorted ' + direction );
				} else if ( twin ) {
					delete twin.dataset.wpeSort;
					twin.removeAttribute( 'aria-description' );
				}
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
				footerSorts.set( header, twin );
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
	let remoteViewCounts: Record< string, number > = {};
	let remoteRequestVersion = 0;
	const rows = (): HTMLTableRowElement[] => Array.from( body.querySelectorAll< HTMLTableRowElement >( options.rowSelector ) );

	const viewMatches = ( row: HTMLTableRowElement ): boolean => {
		if ( options.views ) {
			return ( options.views.find( ( view ) => view.key === ( state.view || options.views?.[ 0 ]?.key ) )?.match ?? ( () => true ) )( row );
		}
		return options.viewsColumn === undefined || state.view === '' || text( row, options.viewsColumn ) === state.view;
	};

	function renderFixedViews( all: HTMLTableRowElement[] ): void {
		const list = ( options.views ?? [] ).filter( view => tabPrefs[ view.key ] !== false );
		if ( ! list.some( ( view ) => view.key === state.view ) ) {
			state.view = list[ 0 ]?.key ?? '';
		}
		views.replaceChildren(
			...list
				.map( ( view ) => ( { view, n: options.remote ? ( remoteViewCounts[ view.key ] ?? 0 ) : all.filter( view.match ).length } ) )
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
			if ( only && row !== empty && only.colSpan < headers.length ) {
				only.colSpan = headers.length;
			}
		}
	}

	let bulkPending = false;
	let remotePending = false;
	const visibleBulkRows = (): HTMLTableRowElement[] => rows().filter( ( row ) => ! row.hidden );
	const rowSelection = ( row: HTMLTableRowElement ): HTMLInputElement | null =>
		row.querySelector<HTMLInputElement>( ':scope > .wpe-ui-table__check input' );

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
			const configured = options.filters?.find( ( filter ) => filter.column === column )?.values;
			const choices = configured
				? configured.map( ( choice ) => typeof choice === 'string' ? [ choice, choice ] as const : [ choice.value, choice.label ] as const )
				: Array.from( new Set( all.flatMap( ( row ) => cellValues( row, column, split ) ).filter( Boolean ) ) )
					.sort()
					.map( ( value ) => [ value, value ] as const );
			select.replaceChildren(
				el( 'option', { value: '' }, `All ${ label.toLowerCase() }` ),
				...choices.map( ( [ value, choiceLabel ] ) => el( 'option', { value }, choiceLabel ) ),
			);
			select.value = choices.some( ( [ value ] ) => value === current ) ? current : '';
			if ( ! choices.some( ( [ value ] ) => value === ( state.filters.get( column ) ?? '' ) ) ) {
				state.filters.set( column, '' );
			}
		}
	}

	async function applyRemote(): Promise<void> {
		const source = options.remote;
		if ( ! source ) return;
		const version = ++remoteRequestVersion;
		remotePending = true;
		syncBulkControls( visibleBulkRows() );
		const filters: Record< number, string > = {};
		for ( const [ column, value ] of state.filters ) {
			if ( value !== '' ) filters[ column ] = value;
		}
		const request: RemoteTableRequest = {
			query: state.query,
			view: state.view || options.views?.[ 0 ]?.key || 'all',
			filters,
			date: state.date,
			dateFrom: state.dateFrom,
			dateTo: state.dateTo,
			ranges: Object.fromEntries( state.ranges ),
			page: state.page,
			perPage: state.size,
			sort: state.sort,
		};
		table.setAttribute( 'aria-busy', 'true' );
		empty.cells[ 0 ]!.textContent = `No ${ options.itemsLabel.toLowerCase() } found.`;
		try {
			const result = await source.load( request );
			if ( version !== remoteRequestVersion ) return;
			const pages = Math.max( 1, result.totalPages );
			if ( result.total > 0 && state.page > pages ) {
				state.page = pages;
				await applyRemote();
				return;
			}
			const renderedRows = result.items.map( ( item ) => source.renderRow( item ) );
			body.replaceChildren( ...renderedRows, empty );
			remoteViewCounts = result.views;
			renderBulk( renderedRows );
			remotePending = false;
			syncBulkControls( renderedRows );
			renderViews( renderedRows );
			renderFilterOptions( renderedRows );
			const hasResults = result.total > 0;
			empty.hidden = hasResults;
			for ( const row of renderedRows ) row.hidden = false;
			top.hidden = false;
			nav.hidden = false;
			bottomNav.hidden = ! hasResults;
			if ( table.tFoot ) table.tFoot.hidden = ! hasResults;
			applyColumnVisibility();
			topPager.wrap.hidden = ! hasResults;
			bottomPager.wrap.hidden = ! hasResults;
			loadMore.hidden = true;
			topPager.update( result.total, state.page, pages );
			bottomPager.update( result.total, state.page, pages );
		} catch {
			if ( version !== remoteRequestVersion ) return;
			remoteViewCounts = {};
			body.replaceChildren( empty );
			applyColumnVisibility();
			remotePending = false;
			syncBulkControls( [] );
			empty.cells[ 0 ]!.textContent = `Could not load ${ options.itemsLabel.toLowerCase() }. Use Search or Filter to retry.`;
			empty.hidden = false;
			renderViews( [] );
			top.hidden = false;
			nav.hidden = false;
			bottomNav.hidden = true;
			if ( table.tFoot ) table.tFoot.hidden = true;
			topPager.wrap.hidden = true;
			bottomPager.wrap.hidden = true;
			loadMore.hidden = true;
			topPager.update( 0, 1, 1 );
			bottomPager.update( 0, 1, 1 );
		} finally {
			if ( version === remoteRequestVersion ) table.removeAttribute( 'aria-busy' );
		}
	}

	function apply(): void {
		if ( options.remote ) {
			void applyRemote();
			return;
		}
		observer?.disconnect();
		const allRows = rows();
		const all = allRows.filter( ( row ) => showDefaults || row.dataset.wpeExisting !== '1' );
		for ( const row of allRows ) {
			if ( row.dataset.wpeExisting === '1' && ! showDefaults ) row.hidden = true;
		}
		renderBulk( all );
		renderViews( all );
		renderFilterOptions( all );
		for ( const box of selectAll ) {
			box.checked = false;
		}
		const query = state.query.toLowerCase();
		const prefix = options.remote ? null : /^(all|any|exclude|phrase|starts|ends):\s+(.+)$/.exec( query );
		const words = prefix ? ( prefix[ 2 ] ?? '' ).trim().split( /\s+/ ) : [];
		const matchesSearch = ( value: string ): boolean => {
			const haystack = value.toLowerCase();
			if ( ! prefix ) return haystack.includes( query );
			const phrase = ( prefix[ 2 ] ?? '' ).trim();
			if ( prefix[ 1 ] === 'phrase' ) return haystack.includes( phrase );
			if ( prefix[ 1 ] === 'starts' ) return haystack.trimStart().startsWith( phrase );
			if ( prefix[ 1 ] === 'ends' ) return haystack.trimEnd().endsWith( phrase );
			if ( prefix[ 1 ] === 'all' ) return words.every( ( word ) => haystack.includes( word ) );
			const found = words.some( ( word ) => haystack.includes( word ) );
			return prefix[ 1 ] === 'exclude' ? ! found : found;
		};
		const matching = all.filter( ( row ) => {
			if ( ! viewMatches( row ) ) {
				return false;
			}
			if ( query !== '' && ! matchesSearch( row.dataset.wpeSearchText ?? row.textContent ?? '' ) ) {
				return false;
			}
			for ( const [ column, value ] of state.filters ) {
				const split = selects.find( ( item ) => item.column === column )?.split ?? false;
				if ( value !== '' && ! cellValues( row, column, split ).includes( value ) ) {
					return false;
				}
			}
			for ( const range of ranges ) {
				const bounds = state.ranges.get( range.key );
				if ( !bounds || range.column === undefined ) continue;
				const raw = text( row, range.column ).trim();
				const value = Number( raw );
				if ( !/^-?\d+$/.test( raw ) || !Number.isSafeInteger( value )
					|| ( bounds.min !== '' && value < Number( bounds.min ) )
					|| ( bounds.max !== '' && value > Number( bounds.max ) ) ) return false;
			}
			const dateAt = ( column: number ): string => {
				const timestamp = Date.parse( text( row, column ) );
				return Number.isNaN( timestamp ) ? '' : new Date( timestamp ).toISOString().slice( 0, 10 );
			};
			if ( options.dateFilter && state.date !== '' && dateAt( options.dateFilter.column ) !== state.date ) return false;
			if ( options.dateRange && ( state.dateFrom !== '' || state.dateTo !== '' ) ) {
				const timestamp = Date.parse( text( row, options.dateRange.column ) );
				const from = state.dateFrom === '' ? Number.NEGATIVE_INFINITY : Date.parse( state.dateFrom );
				const to = state.dateTo === '' ? Number.POSITIVE_INFINITY : Date.parse( state.dateTo );
				if ( Number.isNaN( timestamp ) || timestamp < from || timestamp > to ) return false;
			}
			return true;
		} );
		const sort = state.sort;
		if ( sort ) {
			const factor = sort.direction === 'ascending' ? 1 : -1;
			matching.sort( ( a, b ) => {
				const x = text( a, sort.column );
				const y = text( b, sort.column );
				if ( sort.numeric ) {
					const left = x.trim() === '' ? NaN : Number( x );
					const right = y.trim() === '' ? NaN : Number( y );
					if ( ! Number.isFinite( left ) || ! Number.isFinite( right ) ) {
						return Number( Number.isFinite( right ) ) - Number( Number.isFinite( left ) );
					}
					return factor * ( left - right );
				}
				return factor * x.localeCompare( y, undefined, { numeric: true, sensitivity: 'base' } );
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
		syncBulkControls( visibleRows );
		const hasData = all.length > 0;
		empty.hidden = matching.length > 0;
		if ( empty.parentElement !== body ) {
			body.append( empty );
		}
		top.hidden = nav.hidden = ! hasData;
		applyColumnVisibility();
		if ( table.tFoot ) {
			table.tFoot.hidden = matching.length === 0;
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
		const pending = new Map<string, { min: string; max: string }>();
		for ( const range of ranges ) {
			if ( range.wrapper.hidden ) continue;
			const min = range.minInput.value.trim();
			const max = range.maxInput.value.trim();
			const minNumber = min === '' ? range.min : Number( min );
			const maxNumber = max === '' ? range.max : Number( max );
			const invalid = range.minInput.validity.badInput || range.maxInput.validity.badInput || ( min !== '' && ( ! Number.isInteger( minNumber ) || minNumber < range.min || minNumber > range.max ) ) ||
				( max !== '' && ( ! Number.isInteger( maxNumber ) || maxNumber < range.min || maxNumber > range.max ) ) || minNumber > maxNumber;
			for ( const input of [ range.minInput, range.maxInput ] ) {
				if ( invalid ) input.setAttribute( 'aria-invalid', 'true' );
				else input.removeAttribute( 'aria-invalid' );
			}
			if ( invalid ) {
				range.minInput.focus();
				return;
			}
			if ( min !== '' || max !== '' ) pending.set( range.key, { min, max } );
		}
		state.ranges = pending;
		state.filters.clear();
		for ( const { column, select, wrapper } of selects ) {
			if ( ! wrapper.hidden ) state.filters.set( column, select.value );
		}
		state.date = dateFilter && ! dateFilter.wrapper.hidden ? dateFilter.input.dataset.dateKey ?? '' : '';
		const activeRange = dateRangePicker?.element.hidden ? null : dateRangePicker;
		state.dateFrom = activeRange?.fromValue() ?? '';
		state.dateTo = activeRange?.toValue() ?? '';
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
				if ( check && ! check.disabled && ! row.hidden ) {
					check.checked = box.checked;
				}
			}
			syncBulkControls( visibleBulkRows() );
		} );
	}
	table.addEventListener( 'change', ( event ) => {
		if ( ( event.target as HTMLElement | null )?.matches( '.wpe-ui-table__check input[type="checkbox"]' ) ) {
			syncBulkControls( visibleBulkRows() );
		}
	} );
	function syncBulkControls( visibleRows: HTMLTableRowElement[] ): void {
		if ( ! options.bulk ) return;
		const busy = bulkPending || remotePending;
		const eligibleRows = visibleRows.filter( ( row ) => {
			const check = rowSelection( row );
			if ( ! check ) return false;
			const eligible = options.bulk?.eligible?.( row ) ?? true;
			check.disabled = busy || ! eligible;
			if ( ! eligible ) check.checked = false;
			return eligible;
		} );
		const selected = eligibleRows.filter( ( row ) => rowSelection( row )?.checked );
		const candidates = selected.length ? selected : eligibleRows;
		const actions = options.bulk.actions( state.view ).filter( ( [ action ] ) => candidates.some( ( row ) => options.bulk?.canApply?.( action, row ) ?? true ) );
		for ( const [ select, button ] of [ [ bulkSelect, bulkApply ], [ bottomBulkSelect, bottomBulkApply ] ] as Array<[HTMLSelectElement, HTMLButtonElement]> ) {
			const current = select.value;
			select.replaceChildren( el( 'option', { value: '' }, 'Bulk actions' ), ...actions.map( ( [ value, label ] ) => el( 'option', { value }, label ) ) );
			select.value = actions.some( ( [ value ] ) => value === current ) ? current : '';
			select.disabled = busy || ( actions.length === 0 && ! options.bulk.keepControlsEnabled );
			button.disabled = busy || ( actions.length === 0 && ! options.bulk.keepControlsEnabled );
		}
		bulkFeedback.textContent = '';
		for ( const box of selectAll ) {
			box.disabled = busy || eligibleRows.length === 0;
			box.checked = eligibleRows.length > 0 && selected.length === eligibleRows.length;
			box.indeterminate = selected.length > 0 && selected.length < eligibleRows.length;
		}
	}
	const syncBulkSelection = ( source: HTMLSelectElement, target: HTMLSelectElement ): void => {
		target.value = source.value;
		syncBulkControls( visibleBulkRows() );
	};
	bulkSelect.addEventListener( 'change', () => syncBulkSelection( bulkSelect, bottomBulkSelect ) );
	bottomBulkSelect.addEventListener( 'change', () => syncBulkSelection( bottomBulkSelect, bulkSelect ) );
	const applyBulk = async (): Promise<void> => {
		const bulk = options.bulk;
		if ( ! bulk || bulkPending || remotePending ) return;
		const action = bulkSelect.value || bottomBulkSelect.value;
		if ( ! action || ! bulk.actions( state.view ).some( ( [ key ] ) => key === action ) ) {
			bulkFeedback.textContent = 'Choose a bulk action first.';
			return;
		}
		const ids = new Set<string>();
		for ( const row of visibleBulkRows() ) {
			const check = rowSelection( row );
			if ( ! check?.checked || check.disabled || bulk.eligible?.( row ) === false || bulk.canApply?.( action, row ) === false ) continue;
			const id = bulk.idOf( row );
			if ( id ) ids.add( id );
		}
		if ( ! ids.size ) { bulkFeedback.textContent = 'Select at least one row first.'; return; }
		bulkPending = true;
		syncBulkControls( visibleBulkRows() );
		let failed = false;
		try {
			await bulk.run( action, Array.from( ids ) );
		} catch {
			failed = true;
		} finally {
			bulkPending = false;
			syncBulkControls( visibleBulkRows() );
			if ( failed ) bulkFeedback.textContent = 'Bulk action failed. Refresh the list to check which changes were saved.';
		}
	};
	bulkApply.addEventListener( 'click', applyBulk );
	bottomBulkApply.addEventListener( 'click', applyBulk );

	// Rows are re-rendered by the page script on refresh and status changes.
	table.addEventListener( 'wpe-table-refresh', () => { apply(); } );
	observer = options.remote ? null : new MutationObserver( apply );
	apply();
}
