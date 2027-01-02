import { mountRowSections } from './core/row-sections';
import { bootConfiguredBuilders } from './core/configured-builder';
import { registerBuilderControl } from './core/builder-registry';
import { builderV1 } from './core/builder-api';
import { confirmDiscard } from './core/dialog';
import { showJsonExport } from './core/export-preview';
import { bindJsonDraftImport } from './core/json-draft-import';
import { registerCellRenderer, renderTableCell } from './core/table-cell';
import { bindSchemaVisibility, schemaVisible } from './core/builder-schema';
import { listingOptions, parseListingSchema } from './core/listing-schema';
import './ui.scss';
import { initAjaxForms } from './core/forms';
import { initAjaxNav } from './core/nav';
import { initClickLoaders } from './core/skeleton';
import { initDropdowns } from './core/dropdown';
import { initSiteKit, initSiteKitCustomizer } from './core/sitekit';
import { enhanceTable } from './core/table';
import { initCustomCodeList } from './core/custom-code-list';
import { BULK_ACTIONS, canRunLifecycle, lifecycleActionApplies, LIFECYCLE_VIEWS, markRow, rowActions, runLifecycle } from './core/lifecycle';
import { statusCell } from './core/status-pill';

// The list-table toolkit for Pro builder screens, so their lists look and behave like the CPT list.
( window as unknown as { wpessentialUi: unknown } ).wpessentialUi = { builderV1: Object.freeze( { ...builderV1, mount: bootConfiguredBuilders, registerBuilderControl } ), confirmDiscard, showJsonExport, bindJsonDraftImport, bindSchemaVisibility, schemaVisible, registerCellRenderer, renderTableCell, listingOptions, parseListingSchema, enhanceTable, rowActions, markRow, runLifecycle, statusCell, BULK_ACTIONS, canRunLifecycle, lifecycleActionApplies, LIFECYCLE_VIEWS };

function matches( element: HTMLElement, query: string ): boolean {
	return query === '' || ( element.dataset.search ?? '' ).includes( query );
}

function initModuleFilters( root: HTMLElement ): void {
	const cards = Array.from( root.querySelectorAll< HTMLElement >( '[data-wpe-module]' ) );
	if ( cards.length === 0 ) {
		return;
	}

	const search = root.querySelector< HTMLInputElement >( '[data-wpe-search]' );
	const category = root.querySelector< HTMLSelectElement >( '[data-wpe-category]' );
	const segments = Array.from( root.querySelectorAll< HTMLButtonElement >( '[data-wpe-edition]' ) );
	const groups = Array.from( root.querySelectorAll< HTMLElement >( '[data-wpe-category-group]' ) );
	const empty = root.querySelector< HTMLElement >( '[data-wpe-no-results]' );
	let edition = 'all';

	const apply = (): void => {
		const query = ( search?.value ?? '' ).trim().toLowerCase();
		const selectedCategory = category?.value ?? '';
		let visible = 0;
		for ( const card of cards ) {
			const editionMatch =
				edition === 'all' ||
				( edition === 'active' && card.dataset.active === '1' ) ||
				( edition === 'inactive' && card.dataset.active !== '1' ) ||
				card.dataset.edition === edition;
			const show =
				editionMatch &&
				matches( card, query ) &&
				( selectedCategory === '' || card.dataset.category === selectedCategory );
			card.hidden = ! show;
			visible += show ? 1 : 0;
		}
		for ( const group of groups ) {
			group.hidden = group.querySelector( '[data-wpe-module]:not([hidden])' ) === null;
		}
		if ( empty ) {
			empty.hidden = visible > 0;
		}
	};

	for ( const segment of segments ) {
		segment.addEventListener( 'click', () => {
			edition = segment.dataset.wpeEdition ?? 'all';
			for ( const other of segments ) {
				other.setAttribute( 'aria-pressed', other === segment ? 'true' : 'false' );
			}
			apply();
		} );
	}
	search?.addEventListener( 'input', apply );
	category?.addEventListener( 'change', apply );
	apply();
}

function initOptionFilters( root: HTMLElement ): void {
	const groups = Array.from( root.querySelectorAll< HTMLDetailsElement >( '[data-wpe-group]' ) );
	if ( groups.length === 0 ) {
		return;
	}

	const tabs = Array.from( root.querySelectorAll< HTMLButtonElement >( '[data-wpe-tier]' ) );
	const search = root.querySelector< HTMLInputElement >( '[data-wpe-option-search]' );
	const empty = root.querySelector< HTMLElement >( '[data-wpe-no-options]' );
	let tier = '';

	const apply = (): void => {
		const query = ( search?.value ?? '' ).trim().toLowerCase();
		let total = 0;
		for ( const group of groups ) {
			let visible = 0;
			for ( const option of Array.from( group.querySelectorAll< HTMLElement >( '[data-wpe-option]' ) ) ) {
				const show = ( tier === '' || option.dataset.tier === tier ) && matches( option, query );
				option.hidden = ! show;
				visible += show ? 1 : 0;
			}
			group.hidden = visible === 0;
			if ( query !== '' && visible > 0 ) {
				group.open = true;
			}
			total += visible;
		}
		if ( empty ) {
			empty.hidden = total > 0;
		}
	};

	for ( const tab of tabs ) {
		tab.addEventListener( 'click', () => {
			tier = tab.dataset.wpeTier ?? '';
			for ( const other of tabs ) {
				other.setAttribute( 'aria-selected', other === tab ? 'true' : 'false' );
			}
			apply();
		} );
	}
	search?.addEventListener( 'input', apply );
}

// In "system" mode the server cannot know the effective scheme, so submit its opposite.
function initModeToggle(): void {
	const target = document.querySelector< HTMLInputElement >( '[data-wpe-mode-target]' );
	if ( ! target || ! document.body.classList.contains( 'wpe-mode-system' ) ) {
		return;
	}
	const dark = window.matchMedia( '(prefers-color-scheme: dark)' ).matches;
	target.value = dark ? 'light' : 'dark';
}

/** Binds the screen-specific behaviour; runs on load and after each in-place navigation. */
function initNativeListings(): void {
	mountRowSections();
	for ( const table of Array.from( document.querySelectorAll<HTMLTableElement>( '.wpe-ui table[data-wpe-listing-schema]' ) ) ) {
		if ( table.dataset.wpeTable === 'ready' ) continue;
		try {
			const schema = parseListingSchema( JSON.parse( table.dataset.wpeListingSchema ?? '' ) );
			const body = table.tBodies[ 0 ];
			if ( ! body || ! body.rows.length || table.id !== 'wpessential-' + schema.id + '-table' ||
				Array.from( body.rows ).some( row => ! row.hasAttribute( 'data-wpe-native-row' ) || row.cells.length !== schema.columns.length ) ) continue;
			enhanceTable( table, { listingSchema: schema, itemsLabel: schema.itemsLabel, rowSelector: 'tbody > tr[data-wpe-native-row]' } );
		} catch {
			// Keep the server-rendered table usable if its schema is not supported.
			table.dataset.wpeListingError = 'invalid-schema';
		}
	}
}

function initScreen(): void {
	initNativeListings();
	initModeToggle();
	initSiteKit();
	initCustomCodeList();
	if ( document.readyState !== 'loading' && document.querySelector( '[data-wpe-configured-builder]' ) ) bootConfiguredBuilders();
	initDropdowns();
	const root = document.querySelector< HTMLElement >( '[data-wpessential-surface="core"]' );
	if ( root ) {
		initModuleFilters( root );
		initOptionFilters( root );
	}
}

// Account menu (<details>): closes on Esc, on a click outside it and after choosing an item.
function initAccountMenu(): void {
	document.addEventListener( 'click', ( event ) => {
		for ( const menu of Array.from( document.querySelectorAll< HTMLDetailsElement >( '[data-wpe-account][open]' ) ) ) {
			const target = event.target instanceof Node ? event.target : null;
			if ( ! target || ! menu.contains( target ) || ( target instanceof Element && target.closest( 'a' ) ) ) {
				menu.open = false;
			}
		}
	} );
	document.addEventListener( 'keydown', ( event ) => {
		if ( event.key !== 'Escape' ) {
			return;
		}
		const menu = document.querySelector< HTMLDetailsElement >( '[data-wpe-account][open]' );
		if ( menu ) {
			menu.open = false;
			menu.querySelector< HTMLElement >( 'summary' )?.focus();
		}
	} );
}

if ( document.getElementById( 'customize-controls' ) ) {
	initSiteKitCustomizer();
	initDropdowns();
} else {
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', () => {
			initNativeListings();
			if ( document.querySelector( '[data-wpe-configured-builder]' ) ) bootConfiguredBuilders();
		}, { once: true } );
	}
	initAjaxForms();
	initClickLoaders();
	initAccountMenu();
	initAjaxNav( initScreen );
	initScreen();
}
