import { builderV1 } from './builder-api';
import { bindLevels } from './levels';
import { parseListingSchema } from './listing-schema';
import { appendTableCells } from './table-cell';

import { builderControl, registerBuilderControl, type Field, type Value } from './builder-registry';
type Item = { editable?: boolean; id: string; revision: number; payload: Record<string, Value> };
type Config = {
	permissions?: unknown; listing: unknown; basics: string; records: Item[];
	route: { ajaxUrl: string; ajaxAction: string; type: string; nonce: string };
};

function mount( root: HTMLElement, config: Config, feedback: HTMLElement ): void {
	const schema = parseListingSchema( config.listing );
	const prefix = schema.id;
	const list = root.querySelector<HTMLElement>( '[data-wpe-list]' );
	const editor = root.querySelector<HTMLElement>( '[data-wpe-editor]' );
	const table = list?.querySelector( 'table' );
	const body = table?.tBodies[ 0 ];
	const form = editor?.querySelector( 'form' );
	const add = list?.querySelector<HTMLButtonElement>( '[data-wpe-managed-add]' );
	const cancel = form?.querySelector<HTMLButtonElement>( '[data-wpe-return]' );
	const route = config.route;
	if ( !list || !editor || !form || !table || !body || !cancel || ( !add && builderV1.builderAllows( config.permissions, 'create' ) ) ||
		new URL( route.ajaxUrl, location.href ).origin !== location.origin ) throw new Error( 'Invalid builder configuration.' );
	const attribute = 'data-wpessential-' + prefix + '-field';
	const fields = Array.from( form.querySelectorAll<Field>( '[' + attribute + ']' ), field => ( {
		field, key: field.getAttribute( attribute )!, control: builderControl( field ), initial: builderControl( field ).read( field ),
	} ) );
	const keys = new Set( fields.map( entry => entry.key ) );
	if ( !fields.length || keys.size !== fields.length || keys.has( '' ) ) throw new Error( 'Invalid field keys.' );
	const ids = new Set<string>();
	for ( const item of config.records ) {
		if ( typeof item.id !== 'string' || !item.id || ids.has( item.id ) ||
			!Number.isSafeInteger( item.revision ) || item.revision < 1 || !item.payload || typeof item.payload !== 'object' ) {
			throw new Error( 'Invalid builder record.' );
		}
		ids.add( item.id );
	}
	const read = () => Object.fromEntries( fields.map( ( { key, field, control } ) => [ key, control.read( field ) ] ) );
	const session = builderV1.editorSession( editor, () => JSON.stringify( read() ) );
	const allowed = ( item?: Item ) => ( item?.editable === undefined || item.editable === true ) && builderV1.builderAllows( config.permissions, item ? 'edit' : 'create' );
	if ( add ) {
		add.hidden = !allowed();
		add.disabled = !allowed();
	}
	const identity = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-id' );
	const revision = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-revision' );
	let current: Item | undefined;
	let trigger: HTMLButtonElement | undefined;
	const open = ( button: HTMLButtonElement, item?: Item ): void => {
		if ( !editor.hidden || !allowed( item ) ) return;
		current = item;
		trigger = button;
		feedback.textContent = '';
		list.hidden = true;
		editor.hidden = false;
		if ( identity ) identity.value = item?.id ?? '';
		if ( revision ) revision.value = String( item?.revision ?? '' );
		for ( const { field, key, initial, control } of fields ) control.write( field, item?.payload[ key ] ?? initial );
		builderV1.bindBuilderWorkspace( form, { prefix, basics: config.basics, showLevels: true, wizard: true } );
		if ( !form.dataset.wpeConfiguredReady ) {
			bindLevels( prefix );
			form.dataset.wpeConfiguredReady = '1';
		}
		form.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		form.dispatchEvent( new Event( 'wpe:builder-loaded' ) );
		session.capture();
		fields.find( entry => !entry.field.disabled && !entry.field.closest( '[hidden]' ) )?.field.focus();
	};
	if ( add ) add.addEventListener( 'click', () => open( add ) );
	cancel.addEventListener( 'click', async () => {
		if ( editor.hidden || form.inert || !await session.allowDiscard( undefined, busy => { form.inert = busy; } ) || form.inert ) return;
		session.close();
		editor.hidden = true;
		list.hidden = false;
		feedback.textContent = '';
		trigger?.focus();
	} );
	list.querySelector( '#wpessential-' + prefix + '-refresh' )?.addEventListener( 'click', () => location.reload() );
	for ( const item of config.records ) {
		const row = body.insertRow();
		row.dataset.wpeConfiguredRow = item.id;
		appendTableCells( row, schema.columns, key => {
			const value = item.payload[ key ];
			return Array.isArray( value ) ? value.join( ', ' ) : String( value ?? '' );
		} );
		// Capture typed cell text before adding buttons. Search and sort ignore action labels.
		row.dataset.wpeSearchText = schema.columns.map( ( { key } ) => String( item.payload[ key ] ?? '' ) ).join( ' ' );
		const first = row.cells[ 0 ];
		if ( first ) first.dataset.wpeValue = first.textContent ?? '';
		if ( !allowed( item ) ) continue;
		const edit = document.createElement( 'button' );
		edit.type = 'button';
		edit.className = 'button-link';
		edit.textContent = 'Edit';
		edit.addEventListener( 'click', () => open( edit, item ) );
		row.cells[ 0 ]?.append( document.createTextNode( ' ' ), edit );
	}
	builderV1.bindListing( table, { schema, options: { rowSelector: '[data-wpe-configured-row]' } } );
	builderV1.bindEditorWorkflow( form, {
		run: builderV1.editorRunner( root, message => { feedback.textContent = message; } ),
		prepare: () => ( {
			id: current?.id ?? '', expected_revision: current?.revision ?? 0,
			payload: read(),
		} ),
		validate: () => !form.inert && !editor.hidden && allowed( current ) && form.reportValidity(),
		save: async request => {
			if ( editor.hidden || !allowed( current ) ) throw new Error( 'Action unavailable.' );
			form.inert = true;
			try {
				const result = await builderV1.builderRequest( route, route, request ) as { definition?: Item } | null;
				const saved = result?.definition;
				if ( !saved || typeof saved.id !== 'string' || !saved.id || ( request.id && saved.id !== request.id )
					|| saved.revision !== request.expected_revision + 1 ) throw new Error( 'Save could not be verified. Reload before retrying.' );
				session.close();
				location.reload();
			} finally { form.inert = false; }
		},
	} );
}

let announced = false;
export function bootConfiguredBuilders( scope: ParentNode = document ): void {
	if ( !announced ) {
		announced = true;
		window.dispatchEvent( new CustomEvent( 'wpessential:builder-controls', {
			detail: Object.freeze( { version: 1, register: registerBuilderControl } ),
		} ) );
	}
	for ( const root of scope.querySelectorAll<HTMLElement>( '[data-wpe-configured-builder]' ) ) {
		const feedback = root.querySelector<HTMLElement>( '[data-wpe-feedback]' );
		if ( !feedback || root.dataset.wpeMounted ) continue;
		try {
			mount( root, JSON.parse( root.dataset.wpeConfiguredBuilder ?? '' ) as Config, feedback );
			root.dataset.wpeMounted = '1';
		} catch {
			feedback.textContent = 'Could not load this builder. Check its configuration.';
			for ( const control of root.querySelectorAll<HTMLButtonElement>( 'button' ) ) control.disabled = true;
		}
	}
}
