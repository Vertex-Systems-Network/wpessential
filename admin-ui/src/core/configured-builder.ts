import { builderListing } from './builder-listing';
import { builderRequest } from './builder-request';
import { bindBuilderWorkspace } from './builder-workspace';
import { bindEditorWorkflow, editorRunner } from './editor-workflow';
import { bindLevels } from './levels';
import { parseListingSchema } from './listing-schema';
import { enhanceTable } from './table';
import { appendTableCells } from './table-cell';
import { bindWizard } from './wizard';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Value = string | string[] | boolean | number;
type Item = { id: string; revision: number; payload: Record<string, Value> };
type Config = {
	listing: unknown; basics: string; records: Item[];
	route: { ajaxUrl: string; ajaxAction: string; type: string; nonce: string };
};

function read( field: Field ): Value {
	if ( field instanceof HTMLInputElement ) {
		if ( field.type === 'checkbox' ) return field.checked;
		if ( field.type === 'number' && field.value !== '' ) return field.valueAsNumber;
	}
	if ( field instanceof HTMLSelectElement && field.multiple ) {
		return Array.from( field.selectedOptions, option => option.value );
	}
	return field.value;
}

function write( field: Field, value: Value ): void {
	if ( field instanceof HTMLInputElement && field.type === 'checkbox' ) {
		field.checked = value === true;
	} else if ( field instanceof HTMLSelectElement && field.multiple ) {
		for ( const option of field.options ) option.selected = Array.isArray( value ) && value.includes( option.value );
	} else field.value = String( value );
}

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
	if ( !list || !editor || !form || !table || !body || !add || !cancel ||
		new URL( route.ajaxUrl, location.href ).origin !== location.origin ) throw new Error( 'Invalid builder configuration.' );
	const attribute = 'data-wpessential-' + prefix + '-field';
	const fields = Array.from( form.querySelectorAll<Field>( '[' + attribute + ']' ), field => ( {
		field, key: field.getAttribute( attribute )!, initial: read( field ),
	} ) );
	const identity = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-id' );
	const revision = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-revision' );
	let current: Item | undefined;
	let trigger: HTMLButtonElement = add;
	const open = ( button: HTMLButtonElement, item?: Item ): void => {
		current = item;
		trigger = button;
		feedback.textContent = '';
		list.hidden = true;
		editor.hidden = false;
		if ( identity ) identity.value = item?.id ?? '';
		if ( revision ) revision.value = String( item?.revision ?? '' );
		for ( const { field, key, initial } of fields ) write( field, item?.payload[ key ] ?? initial );
		bindBuilderWorkspace( form, { prefix, basics: config.basics, showLevels: true } );
		if ( !form.dataset.wpeConfiguredReady ) {
			bindLevels( prefix );
			bindWizard( form, { prefix } );
			form.dataset.wpeConfiguredReady = '1';
		}
		form.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		form.dispatchEvent( new Event( 'wpe:builder-loaded' ) );
		fields[ 0 ]?.field.focus();
	};
	add.addEventListener( 'click', () => open( add ) );
	cancel.addEventListener( 'click', () => {
		editor.hidden = true;
		list.hidden = false;
		feedback.textContent = '';
		trigger.focus();
	} );
	list.querySelector( '#wpessential-' + prefix + '-refresh' )?.addEventListener( 'click', () => location.reload() );
	for ( const item of config.records ) {
		const row = body.insertRow();
		row.dataset.wpeConfiguredRow = item.id;
		appendTableCells( row, schema.columns, key => {
			const value = item.payload[ key ];
			return Array.isArray( value ) ? value.join( ', ' ) : String( value ?? '' );
		} );
		const edit = document.createElement( 'button' );
		edit.type = 'button';
		edit.className = 'button-link';
		edit.textContent = 'Edit';
		edit.addEventListener( 'click', () => open( edit, item ) );
		row.cells[ 0 ]?.append( document.createTextNode( ' ' ), edit );
	}
	enhanceTable( table, builderListing( { schema, options: { rowSelector: '[data-wpe-configured-row]' } } ) );
	bindEditorWorkflow( form, {
		run: editorRunner( root, message => { feedback.textContent = message; } ),
		prepare: () => ( {
			id: current?.id ?? '', expected_revision: current?.revision ?? 0,
			payload: Object.fromEntries( fields.map( ( { key, field } ) => [ key, read( field ) ] ) ),
		} ),
		validate: () => form.reportValidity(),
		save: async request => {
			form.inert = true;
			try {
				const result = await builderRequest( route, route, request ) as { definition?: Item } | null;
				const saved = result?.definition;
				if ( !saved || typeof saved.id !== 'string' || !saved.id || ( request.id && saved.id !== request.id )
					|| saved.revision !== request.expected_revision + 1 ) throw new Error( 'Save could not be verified. Reload before retrying.' );
				location.reload();
			} finally { form.inert = false; }
		},
	} );
}

export function bootConfiguredBuilders(): void {
	for ( const root of document.querySelectorAll<HTMLElement>( '[data-wpe-configured-builder]' ) ) {
		const feedback = root.querySelector<HTMLElement>( '[data-wpe-feedback]' );
		if ( !feedback || root.dataset.wpeMounted ) continue;
		try {
			mount( root, JSON.parse( root.dataset.wpeConfiguredBuilder ?? '' ) as Config, feedback );
			root.dataset.wpeMounted = '1';
		} catch { feedback.textContent = 'Could not load this builder. Check its configuration.'; }
	}
}
