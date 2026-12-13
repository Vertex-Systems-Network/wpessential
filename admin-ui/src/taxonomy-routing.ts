import {
	bindTaxonomyCapabilities,
	collectTaxonomyCapabilityAssignments,
	collectTaxonomyCapabilities,
	resetTaxonomyCapabilities,
	setTaxonomyCapabilityAssignments,
	setTaxonomyCapabilities,
} from './taxonomy-capabilities';

type RecordValue = Record< string, unknown >;

const REWRITE_MODE_ID = 'wpessential-taxonomy-rewrite-mode';
const REWRITE_SLUG_ID = 'wpessential-taxonomy-rewrite-slug';
const PERMALINK_MODE_ID = 'wpessential-taxonomy-permalink-mode';
const REWRITE_WITH_FRONT_ID = 'wpessential-taxonomy-rewrite-with-front';
const REWRITE_HIERARCHICAL_ID = 'wpessential-taxonomy-rewrite-hierarchical';
const REWRITE_EP_MASK_ID = 'wpessential-taxonomy-rewrite-ep-mask';
const QUERY_VAR_MODE_ID = 'wpessential-taxonomy-query-var-mode';
const QUERY_VAR_NAME_ID = 'wpessential-taxonomy-query-var-name';
const ROUTING_STATE_ID = 'wpessential-taxonomy-routing-policy-state';
const REST_BASE_ID = 'wpessential-taxonomy-rest-base';
const REST_NAMESPACE_ID = 'wpessential-taxonomy-rest-namespace';
const REST_STATE_ID = 'wpessential-taxonomy-rest-policy-state';
const REST_TOGGLE_ID = 'wpessential-taxonomy-rest';

function isRecord( value: unknown ): value is RecordValue {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

function selectInput( id: string ): HTMLSelectElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLSelectElement ? element : null;
}

function textInput( id: string ): HTMLInputElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLInputElement ? element : null;
}

function optionalBoolean( value: string ): boolean | undefined {
	if ( value === 'true' ) {
		return true;
	}
	if ( value === 'false' ) {
		return false;
	}
	return undefined;
}

function rewriteFromInputs(): boolean | RecordValue | undefined {
	const mode = selectInput( REWRITE_MODE_ID )?.value ?? '';
	if ( mode === '' ) {
		return undefined;
	}
	if ( mode === 'true' ) {
		return true;
	}
	if ( mode === 'false' ) {
		return false;
	}

	const rewrite: RecordValue = {};
	const slug = textInput( REWRITE_SLUG_ID )?.value.trim() ?? '';
	if ( slug !== '' ) {
		rewrite.slug = slug;
	}
	const withFront = optionalBoolean(
		selectInput( REWRITE_WITH_FRONT_ID )?.value ?? ''
	);
	if ( withFront !== undefined ) {
		rewrite.with_front = withFront;
	}
	const hierarchical = optionalBoolean(
		selectInput( REWRITE_HIERARCHICAL_ID )?.value ?? ''
	);
	if ( hierarchical !== undefined ) {
		rewrite.hierarchical = hierarchical;
	}
	const epMask = textInput( REWRITE_EP_MASK_ID )?.value.trim() ?? '';
	if ( epMask !== '' ) {
		rewrite.ep_mask = Number( epMask );
	}
	return rewrite;
}

function queryVarFromInputs(): boolean | string | undefined {
	const mode = selectInput( QUERY_VAR_MODE_ID )?.value ?? '';
	if ( mode === '' ) {
		return undefined;
	}
	if ( mode === 'true' ) {
		return true;
	}
	if ( mode === 'false' ) {
		return false;
	}
	return textInput( QUERY_VAR_NAME_ID )?.value.trim() ?? '';
}

function optionalTextValue( id: string ): string | undefined {
	const value = textInput( id )?.value.trim() ?? '';
	return value === '' ? undefined : value;
}

function setBooleanSelect( id: string, value: unknown ): void {
	const select = selectInput( id );
	if ( ! select ) {
		return;
	}
	if ( value === true ) {
		select.value = 'true';
	} else if ( value === false ) {
		select.value = 'false';
	} else {
		select.value = '';
	}
}

function setRoutingPolicy( payload: RecordValue ): void {
	const permalink = selectInput( PERMALINK_MODE_ID );
	if ( permalink ) {
		permalink.value = isRecord( payload.permalink ) && payload.permalink.mode === 'hide_base' ? 'hide_base' : '';
	}
	const rewriteMode = selectInput( REWRITE_MODE_ID );
	if ( rewriteMode ) {
		if ( payload.rewrite === true ) {
			rewriteMode.value = 'true';
		} else if ( payload.rewrite === false ) {
			rewriteMode.value = 'false';
		} else if ( isRecord( payload.rewrite ) ) {
			rewriteMode.value = 'custom';
		} else {
			rewriteMode.value = '';
		}
	}
	const rewrite = isRecord( payload.rewrite ) ? payload.rewrite : {};
	const slug = textInput( REWRITE_SLUG_ID );
	if ( slug ) {
		slug.value = typeof rewrite.slug === 'string' ? rewrite.slug : '';
	}
	setBooleanSelect( REWRITE_WITH_FRONT_ID, rewrite.with_front );
	setBooleanSelect( REWRITE_HIERARCHICAL_ID, rewrite.hierarchical );
	const epMask = textInput( REWRITE_EP_MASK_ID );
	if ( epMask ) {
		epMask.value =
			typeof rewrite.ep_mask === 'number' &&
			Number.isInteger( rewrite.ep_mask ) &&
			rewrite.ep_mask >= 0
				? String( rewrite.ep_mask )
				: '';
	}

	const queryMode = selectInput( QUERY_VAR_MODE_ID );
	if ( queryMode ) {
		if ( payload.query_var === true ) {
			queryMode.value = 'true';
		} else if ( payload.query_var === false ) {
			queryMode.value = 'false';
		} else if ( typeof payload.query_var === 'string' ) {
			queryMode.value = 'custom';
		} else {
			queryMode.value = '';
		}
	}
	const queryName = textInput( QUERY_VAR_NAME_ID );
	if ( queryName ) {
		queryName.value =
			typeof payload.query_var === 'string' ? payload.query_var : '';
	}
	updateRoutingState();
}

function setRestPolicy( payload: RecordValue ): void {
	const restBase = textInput( REST_BASE_ID );
	if ( restBase ) {
		restBase.value =
			typeof payload.rest_base === 'string' ? payload.rest_base : '';
	}
	const restNamespace = textInput( REST_NAMESPACE_ID );
	if ( restNamespace ) {
		restNamespace.value =
			typeof payload.rest_namespace === 'string'
				? payload.rest_namespace
				: '';
	}
	updateRestState();
}

function resetRoutingPolicy(): void {
	const permalink = selectInput( PERMALINK_MODE_ID );
	if ( permalink ) {
		permalink.value = '';
	}
	const rewriteMode = selectInput( REWRITE_MODE_ID );
	const queryMode = selectInput( QUERY_VAR_MODE_ID );
	if ( rewriteMode ) {
		rewriteMode.value = '';
	}
	if ( queryMode ) {
		queryMode.value = '';
	}
	const slug = textInput( REWRITE_SLUG_ID );
	const epMask = textInput( REWRITE_EP_MASK_ID );
	const queryName = textInput( QUERY_VAR_NAME_ID );
	if ( slug ) {
		slug.value = '';
	}
	if ( epMask ) {
		epMask.value = '';
	}
	if ( queryName ) {
		queryName.value = '';
	}
	setBooleanSelect( REWRITE_WITH_FRONT_ID, undefined );
	setBooleanSelect( REWRITE_HIERARCHICAL_ID, undefined );
	updateRoutingState();
}

function resetRestPolicy(): void {
	const restBase = textInput( REST_BASE_ID );
	const restNamespace = textInput( REST_NAMESPACE_ID );
	if ( restBase ) {
		restBase.value = '';
	}
	if ( restNamespace ) {
		restNamespace.value = '';
	}
	updateRestState();
}

function updateRoutingState(): void {
	const state = document.getElementById( ROUTING_STATE_ID );
	if ( ! ( state instanceof HTMLElement ) ) {
		return;
	}
	const rewriteMode = selectInput( REWRITE_MODE_ID )?.value ?? '';
	const queryMode = selectInput( QUERY_VAR_MODE_ID )?.value ?? '';
	const rewriteLabel = rewriteMode === '' ? 'WordPress default' : rewriteMode;
	const queryLabel = queryMode === '' ? 'WordPress default' : queryMode;
	state.textContent = `Rewrite: ${ rewriteLabel }; query variable: ${ queryLabel }. Validate for server-authoritative effective routing and collision diagnostics.`;
}

function updateRestState(): void {
	const state = document.getElementById( REST_STATE_ID );
	if ( ! ( state instanceof HTMLElement ) ) {
		return;
	}
	const restEnabled = textInput( REST_TOGGLE_ID )?.checked ?? false;
	const base = optionalTextValue( REST_BASE_ID ) ?? 'taxonomy key';
	const namespace = optionalTextValue( REST_NAMESPACE_ID ) ?? 'wp/v2';
	state.textContent = restEnabled
		? `REST exposure enabled. Candidate route: /${ namespace }/${ base }. Validate for server-authoritative route and compatibility diagnostics.`
		: `REST exposure disabled. Authored base/namespace values are preserved but inactive. Validate for block-editor compatibility diagnostics.`;
}

export function collectTaxonomyRouting(): RecordValue {
	return {
		rewrite: rewriteFromInputs(),
		permalink: selectInput( PERMALINK_MODE_ID )?.value === 'hide_base' ? { mode: 'hide_base' } : undefined,
		query_var: queryVarFromInputs(),
		rest_base: optionalTextValue( REST_BASE_ID ),
		rest_namespace: optionalTextValue( REST_NAMESPACE_ID ),
		capabilities: collectTaxonomyCapabilities(),
		...( collectTaxonomyCapabilityAssignments() ? { capability_assignments: collectTaxonomyCapabilityAssignments() } : {} ),
	};
}

export function setTaxonomyRouting( payload: RecordValue ): void {
	setRoutingPolicy( payload );
	setRestPolicy( payload );
	setTaxonomyCapabilities( payload );
	setTaxonomyCapabilityAssignments( payload.capability_assignments );
}

export function resetTaxonomyRouting(): void {
	resetRoutingPolicy();
	resetRestPolicy();
	resetTaxonomyCapabilities();
}

export function bindTaxonomyRouting(): void {


	bindTaxonomyCapabilities();
	for ( const id of [
		REWRITE_MODE_ID,
		REWRITE_WITH_FRONT_ID,
		REWRITE_HIERARCHICAL_ID,
		QUERY_VAR_MODE_ID,
	] ) {
		selectInput( id )?.addEventListener( 'change', updateRoutingState );
	}
	for ( const id of [
		REWRITE_SLUG_ID,
		REWRITE_EP_MASK_ID,
		QUERY_VAR_NAME_ID,
	] ) {
		textInput( id )?.addEventListener( 'input', updateRoutingState );
	}
	for ( const id of [ REST_BASE_ID, REST_NAMESPACE_ID ] ) {
		textInput( id )?.addEventListener( 'input', updateRestState );
	}
	textInput( REST_TOGGLE_ID )?.addEventListener( 'change', updateRestState );
	updateRoutingState();
	updateRestState();
}
