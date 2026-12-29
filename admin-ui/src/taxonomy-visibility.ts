import {
	bindTaxonomyRouting,
	collectTaxonomyRouting,
	resetTaxonomyRouting,
	setTaxonomyRouting,
} from './taxonomy-routing';
import { bindLevels, setLevel } from './core/levels';

type RecordValue = Record< string, unknown >;
type TaxonomyTier = 'essential' | 'advanced' | 'expert';

const OPTIONAL_VISIBILITY_FIELDS = [
	{
		field: 'show_ui',
		id: 'wpessential-taxonomy-show-ui',
	},
	{
		field: 'publicly_queryable',
		id: 'wpessential-taxonomy-publicly-queryable',
	},
	{
		field: 'show_in_menu',
		id: 'wpessential-taxonomy-show-in-menu',
	},
	{
		field: 'show_in_nav_menus',
		id: 'wpessential-taxonomy-show-in-nav-menus',
	},
	{
		field: 'show_tagcloud',
		id: 'wpessential-taxonomy-show-tagcloud',
	},
	{
		field: 'show_in_quick_edit',
		id: 'wpessential-taxonomy-show-in-quick-edit',
	},
] as const;

const RUNTIME_PROVIDER_SLOTS = [
	'rest_controller',
	'meta_box',
	'meta_box_sanitize',
	'term_count',
] as const;
const TAX_REST_CLASS_SELECT = 'wpessential-taxonomy-provider-rest-controller';
const TAX_REST_CLASS_CUSTOM = 'wpessential-taxonomy-rest-controller-custom';

function taxonomyRestControllerClass(): string {
	const select = selectInput( TAX_REST_CLASS_SELECT );
	return select?.value === '_custom' ? textInput( TAX_REST_CLASS_CUSTOM )?.value.trim() ?? '' : '';
}

const DEFAULT_TERM_NAME_ID = 'wpessential-taxonomy-default-term-name';
const DEFAULT_TERM_SLUG_ID = 'wpessential-taxonomy-default-term-slug';
const DEFAULT_TERM_DESCRIPTION_ID =
	'wpessential-taxonomy-default-term-description';
const SORT_ID = 'wpessential-taxonomy-sort';
const ARGS_ORDERBY_ID = 'wpessential-taxonomy-args-orderby';
const ARGS_ORDER_ID = 'wpessential-taxonomy-args-order';
const ARGS_FIELDS_ID = 'wpessential-taxonomy-args-fields';

function selectInput( id: string ): HTMLSelectElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLSelectElement ? element : null;
}

function textInput( id: string ): HTMLInputElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLInputElement ? element : null;
}

function inheritanceStateLabel( value: string ): string {
	if ( value === 'true' ) {
		return 'Explicit: enabled';
	}
	if ( value === 'false' ) {
		return 'Explicit: disabled';
	}
	return 'Default / inherited';
}

function visibilityValue( value: string ): boolean | undefined {
	if ( value === 'true' ) {
		return true;
	}
	if ( value === 'false' ) {
		return false;
	}
	return undefined;
}

function visibilitySelectValue( value: unknown ): 'true' | 'false' | 'inherit' {
	if ( value === true ) {
		return 'true';
	}
	if ( value === false ) {
		return 'false';
	}
	return 'inherit';
}

function updateInheritanceState( field: string, value: string ): void {
	const state = document.querySelector(
		`[data-wpessential-taxonomy-inheritance-state="${ field }"]`
	);
	if ( ! ( state instanceof HTMLElement ) ) {
		return;
	}

	state.textContent = inheritanceStateLabel( value );
}

function updateInheritanceStates(): void {
	for ( const option of OPTIONAL_VISIBILITY_FIELDS ) {
		const value = selectInput( option.id )?.value ?? 'inherit';
		updateInheritanceState( option.field, value );
	}
}

function defaultTermFromInputs(): RecordValue | undefined {
	const name = textInput( DEFAULT_TERM_NAME_ID )?.value.trim() ?? '';
	const slug = textInput( DEFAULT_TERM_SLUG_ID )?.value.trim() ?? '';
	const description =
		textInput( DEFAULT_TERM_DESCRIPTION_ID )?.value.trim() ?? '';
	if ( name === '' && slug === '' && description === '' ) {
		return undefined;
	}

	const value: RecordValue = { name };
	if ( slug !== '' ) {
		value.slug = slug;
	}
	if ( description !== '' ) {
		value.description = description;
	}
	return value;
}

function objectTermArgsFromInputs(): RecordValue | undefined {
	const orderby = selectInput( ARGS_ORDERBY_ID )?.value ?? '';
	const order = selectInput( ARGS_ORDER_ID )?.value ?? '';
	const fields = selectInput( ARGS_FIELDS_ID )?.value ?? '';
	if ( orderby === '' && order === '' && fields === '' ) {
		return undefined;
	}

	const value: RecordValue = {};
	if ( orderby !== '' ) {
		value.orderby = orderby;
	}
	if ( order !== '' ) {
		value.order = order;
	}
	if ( fields !== '' ) {
		value.fields = fields;
	}
	return value;
}

function providerSelect( slot: string ): HTMLSelectElement | null {
	const select = document.querySelector< HTMLSelectElement >(
		`[data-wpessential-taxonomy-runtime-provider="${ slot }"]`
	);
	return select instanceof HTMLSelectElement ? select : null;
}

function providerState( slot: string ): HTMLElement | null {
	const state = document.querySelector(
		`[data-wpessential-taxonomy-provider-state="${ slot }"]`
	);
	return state instanceof HTMLElement ? state : null;
}

function selectedProviderOption(
	select: HTMLSelectElement
): HTMLOptionElement | null {
	const option = select.selectedOptions.item( 0 );
	return option instanceof HTMLOptionElement ? option : null;
}

function updateRuntimeProviderState( slot: string ): void {
	const select = providerSelect( slot );
	if ( ! select ) {
		return;
	}
	const state = providerState( slot );

	if ( select.value === '' ) {
		select.setCustomValidity( '' );
		if ( state ) {
			state.textContent = 'WordPress default';
		}
		return;
	}
	if ( slot === 'rest_controller' && select.value === '_custom' ) {
		select.setCustomValidity( '' );
		if ( state ) {
			state.textContent = 'Using a custom REST controller class.';
		}
		return;
	}

	const option = selectedProviderOption( select );
	const available = option?.dataset.wpessentialTaxonomyProviderAvailable;
	if ( available === 'true' ) {
		select.setCustomValidity( '' );
		if ( state ) {
			state.textContent = 'Available registered provider.';
		}
		return;
	}

	select.setCustomValidity(
		'This stored runtime provider is unavailable. Choose WordPress default or an available registered provider.'
	);
	if ( state ) {
		state.textContent =
			'Unavailable. Choose WordPress default or an available registered provider before saving.';
	}
}

function syncTaxonomyCustomInputs(): void {
	for ( const field of document.querySelectorAll<HTMLElement>( '[data-wpe-tax-capability-select]' ) ) {
		if ( ! ( field instanceof HTMLSelectElement ) ) continue;
		const custom = document.getElementById( field.id + '-custom' );
		if ( ! ( custom instanceof HTMLInputElement ) ) continue;
		const wrapper = custom.closest<HTMLElement>( '.wpe-ui-field' );
		if ( wrapper ) wrapper.hidden = field.value !== 'custom';
		custom.disabled = field.value !== 'custom';
	}
	const select = selectInput( TAX_REST_CLASS_SELECT );
	const custom = textInput( TAX_REST_CLASS_CUSTOM );
	if ( custom ) {
		const wrapper = custom.closest<HTMLElement>( '.wpe-ui-field' );
		if ( wrapper ) wrapper.hidden = select?.value !== '_custom';
		custom.disabled = select?.value !== '_custom';
		custom.required = select?.value === '_custom';
	}
}

export function runtimeProvidersFromInputs(): RecordValue | undefined {
	const providers: RecordValue = {};
	for ( const slot of RUNTIME_PROVIDER_SLOTS ) {
		const value = providerSelect( slot )?.value.trim() ?? '';
		if ( value !== '' && value !== '_custom' ) {
		providers[ slot ] = value;
		}
	}
	return Object.keys( providers ).length === 0 ? undefined : providers;
}

function removeStaleProviderOption( select: HTMLSelectElement ): void {
	select
		.querySelectorAll< HTMLOptionElement >(
			'[data-wpessential-taxonomy-provider-stale]'
		)
		.forEach( ( option ) => {
			option.remove();
		} );
}

function setRuntimeProviders( payload: RecordValue ): void {
	const providers = isRecord( payload.runtime_providers )
		? payload.runtime_providers
		: {};

	for ( const slot of RUNTIME_PROVIDER_SLOTS ) {
		const select = providerSelect( slot );
		if ( ! select ) {
			continue;
		}
		removeStaleProviderOption( select );
		const stored = providers[ slot ];
		if ( typeof stored !== 'string' || stored.trim() === '' ) {
			select.value = '';
			updateRuntimeProviderState( slot );
			continue;
		}

		const providerId = stored.trim();
		const known = Array.from( select.options ).find(
			( option ) => option.value === providerId
		);
		if ( known ) {
			select.value = providerId;
			updateRuntimeProviderState( slot );
			continue;
		}

		const stale = document.createElement( 'option' );
		stale.value = providerId;
		stale.textContent = `${ providerId } — not registered`;
		stale.dataset.wpessentialTaxonomyProviderAvailable = 'false';
		stale.dataset.wpessentialTaxonomyProviderStale = '';
		select.append( stale );
		select.value = providerId;
		updateRuntimeProviderState( slot );
	}
}

function resetRuntimeProviders(): void {
	for ( const slot of RUNTIME_PROVIDER_SLOTS ) {
		const select = providerSelect( slot );
		if ( ! select ) {
			continue;
		}
		removeStaleProviderOption( select );
		select.value = '';
		updateRuntimeProviderState( slot );
	}
}

function bindRuntimeProviders(): void {
	for ( const slot of RUNTIME_PROVIDER_SLOTS ) {
		providerSelect( slot )?.addEventListener( 'change', () => {
			updateRuntimeProviderState( slot );
		} );
		updateRuntimeProviderState( slot );
	}
}

function setTextValue( id: string, value: unknown ): void {
	const input = textInput( id );
	if ( input ) {
		input.value = typeof value === 'string' ? value : '';
	}
}

function setSelectValue( id: string, value: unknown ): void {
	const input = selectInput( id );
	if ( input ) {
		input.value = typeof value === 'string' ? value : '';
	}
}

function setRuntimeDefaults( payload: RecordValue ): void {
	const defaultTerm = isRecord( payload.default_term )
		? payload.default_term
		: {};
	setTextValue( DEFAULT_TERM_NAME_ID, defaultTerm.name );
	setTextValue( DEFAULT_TERM_SLUG_ID, defaultTerm.slug );
	setTextValue( DEFAULT_TERM_DESCRIPTION_ID, defaultTerm.description );

	const args = isRecord( payload.args ) ? payload.args : {};
	setSelectValue( ARGS_ORDERBY_ID, args.orderby );
	setSelectValue( ARGS_ORDER_ID, args.order );
	setSelectValue( ARGS_FIELDS_ID, args.fields );

	const sort = selectInput( SORT_ID );
	if ( sort ) {
		sort.value = visibilitySelectValue( payload.sort );
	}
}

function resetRuntimeDefaults(): void {
	setTextValue( DEFAULT_TERM_NAME_ID, '' );
	setTextValue( DEFAULT_TERM_SLUG_ID, '' );
	setTextValue( DEFAULT_TERM_DESCRIPTION_ID, '' );
	setSelectValue( ARGS_ORDERBY_ID, '' );
	setSelectValue( ARGS_ORDER_ID, '' );
	setSelectValue( ARGS_FIELDS_ID, '' );
	const sort = selectInput( SORT_ID );
	if ( sort ) {
		sort.value = 'inherit';
	}
}

function isRecord( value: unknown ): value is RecordValue {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

export function setTaxonomyTier( tier: TaxonomyTier ): void {
	setLevel( 'taxonomy', tier );
}

export function collectTaxonomyVisibility(): RecordValue {
	const result: RecordValue = {};
	for ( const option of OPTIONAL_VISIBILITY_FIELDS ) {
		const value = selectInput( option.id )?.value ?? 'inherit';
		result[ option.field ] = visibilityValue( value );
	}
	result.default_term = defaultTermFromInputs();
	result.args = objectTermArgsFromInputs();
	result.sort = visibilityValue( selectInput( SORT_ID )?.value ?? 'inherit' );
	result.runtime_providers = runtimeProvidersFromInputs();
	const restController = taxonomyRestControllerClass();
	if ( restController !== '' ) result.rest_controller_class = restController;
	Object.assign( result, collectTaxonomyRouting() );
	return result;
}

export function setTaxonomyVisibility( payload: RecordValue ): void {
	for ( const option of OPTIONAL_VISIBILITY_FIELDS ) {
		const input = selectInput( option.id );
		if ( ! input ) {
			continue;
		}
		input.value = visibilitySelectValue( payload[ option.field ] );
	}
	setRuntimeDefaults( payload );
	setRuntimeProviders( payload );
	const controller = selectInput( TAX_REST_CLASS_SELECT );
	const storedClass = typeof payload.rest_controller_class === 'string' ? payload.rest_controller_class : '';
	if ( storedClass !== '' && controller ) controller.value = '_custom';
	setTextValue( TAX_REST_CLASS_CUSTOM, storedClass );
	syncTaxonomyCustomInputs();
	setTaxonomyRouting( payload );
	updateInheritanceStates();
}

export function resetTaxonomyVisibility(): void {
	for ( const option of OPTIONAL_VISIBILITY_FIELDS ) {
		const input = selectInput( option.id );
		if ( input ) {
			input.value = 'inherit';
		}
	}
	resetRuntimeDefaults();
	resetRuntimeProviders();
	setTextValue( TAX_REST_CLASS_CUSTOM, '' );
	syncTaxonomyCustomInputs();
	resetTaxonomyRouting();
	updateInheritanceStates();
	setTaxonomyTier( 'essential' );
}

export function bindTaxonomyVisibility(): void {
	bindTaxonomyRouting();

	bindRuntimeProviders();
	document.querySelectorAll<HTMLSelectElement>( '[data-wpe-tax-capability-select], #wpessential-taxonomy-provider-rest-controller' ).forEach( select => {
		select.addEventListener( 'change', syncTaxonomyCustomInputs );
	} );
	document.querySelectorAll<HTMLInputElement>( '[data-wpe-tax-capability-custom]' ).forEach( input => {
		input.addEventListener( 'input', () => {
		const normalized = input.value.toLowerCase().replace( /\s+/g, '_' );
		if ( normalized !== input.value ) input.value = normalized;
		} );
	} );
	syncTaxonomyCustomInputs();
	bindLevels( 'taxonomy' );

	for ( const option of OPTIONAL_VISIBILITY_FIELDS ) {
		selectInput( option.id )?.addEventListener( 'change', () => {
			updateInheritanceState(
				option.field,
				selectInput( option.id )?.value ?? 'inherit'
			);
		} );
	}

	updateInheritanceStates();
}
