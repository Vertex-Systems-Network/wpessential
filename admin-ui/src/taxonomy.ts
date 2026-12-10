import { bindExistingEditor } from './core/existing-editor';
import { bindAutofill, TAXONOMY_LABEL_TEMPLATES } from './core/autofill';
import { revealBuilderReport } from './core/builder-polish';
import { bindBuilderWorkspace } from './core/builder-workspace';
import { icon } from './core/controls';
import { bindCounters } from './core/counter';
import { bindDependencies } from './core/dependencies';
import { bindKeyFromName, bindLevels } from './core/levels';
import { BULK_ACTIONS, LIFECYCLE_VIEWS, lifecycleActionApplies, type LifecycleAction, markRow, rowActions, runLifecycle } from './core/lifecycle';
import { statusCell } from './core/status-pill';
import { enhanceTable } from './core/table';
import { duplicatePayload } from './core/duplicate';
import { bindWizard } from './core/wizard';
import { TAXONOMY_DEPENDENCIES } from './taxonomy-dependencies';
import './admin.scss';
import {
	bindTaxonomyEditorSafety,
	type TaxonomyEditorSafety,
} from './taxonomy-editor-safety';
import {
	bindTaxonomyLabelEditor,
	collectTaxonomyLabels,
	resetTaxonomyLabels,
	setTaxonomyLabels,
} from './taxonomy-labels';
import {
	clearTaxonomyRoleImpactPreview,
	ensureTaxonomyRoleImpactPreview,
	isTaxonomyRoleImpact,
	renderTaxonomyRoleImpactPreview,
	type TaxonomyRoleImpact,
} from './taxonomy-role-impact-preview';
import {
	bindTaxonomyVisibility,
	collectTaxonomyVisibility,
	resetTaxonomyVisibility,
	runtimeProvidersFromInputs,
	setTaxonomyVisibility,
	setTaxonomyTier,
} from './taxonomy-visibility';
import { bindTaxonomyRouting } from './taxonomy-routing';

type RecordValue = Record< string, unknown >;
type TaxonomyPayload = RecordValue;

type DefinitionReference = {
	id: string;
	resolved: boolean;
	slug: string | null;
	type: string | null;
	owner_surface_id: number | null;
	status: string | null;
};
type AssociationHealth = {
	key: string;
	state: string;
	canonical: boolean;
	canonical_definition_id: string | null;
	canonical_status: string | null;
	runtime_registered: boolean | null;
};
type DependencyUsage = {
	count: number;
	declared: DefinitionReference[];
	dependents: DefinitionReference[];
	object_types: AssociationHealth[];
};
type RuntimeHealth = {
	state: string;
	registered: boolean | null;
	definition_status: string;
};
type TaxonomyReadModel = {
	runtime_health: RuntimeHealth;
	dependency_usage: DependencyUsage;
	role_impact: TaxonomyRoleImpact;
};
type TaxonomyDefinition = {
	id: string;
	status: string;
	revision: number;
	payload: TaxonomyPayload;
	read_model: TaxonomyReadModel;
};

type ObjectTypeOption = {
	key: string;
	label: string;
	source: string;
	status: string;
	runtime_registered: boolean;
};

type Route = { type: string; nonce: string };
type ValidationIssue = {
	id: string;
	severity: string;
	field: string;
	message: string;
};
type TaxonomyDiagnostics = {
	effective_args: RecordValue;
	overrides: RecordValue;
	provider_ids: Record< string, string >;
	association_health: AssociationHealth[];
	dependency_usage: DependencyUsage;
	role_impact: TaxonomyRoleImpact;
	runtime: { registered: boolean | null };
	previews: { rest: RecordValue; rewrite: RecordValue };
};
type ValidationReport = {
	valid: boolean;
	issues: ValidationIssue[];
	candidate: { taxonomy_key: string | null };
	diagnostics: TaxonomyDiagnostics | null;
};
type Bootstrap = {
	surface: 'taxonomies';
	ajaxUrl: string;
	ajaxAction: string;
	routes: {
		list: Route;
		validate: Route;
		save: Route;
		status: Route;
		delete?: Route;
		trash?: Route;
		restore?: Route;
		lock?: Route;
	};
	definitions: TaxonomyDefinition[];
	objectTypes: ObjectTypeOption[];
	argumentSchemas: TaxonomyArgumentSchema[];
	/** Which page this is: the list or the Add/Edit editor. */
	view: 'list' | 'editor';
	listUrl: string;
	editorUrl: string;
};
type TaxonomyArgumentSchema = { id: string; label: string; description: string; fields: Record<string, { label: string; type: 'boolean'|'integer'|'string'|'enum'; required: boolean; min?: number; max?: number; max_length?: number; options?: string[] }> };

function renderTaxonomyArgumentSchemas(schemas: TaxonomyArgumentSchema[]): void {
	const root = document.getElementById('wpessential-taxonomy-argument-schemas');
	if (!root || schemas.length === 0) return;
	for (const schema of schemas) {
		const fieldset = document.createElement('fieldset');
		fieldset.className = 'wpessential-cpt-options';
		const legend = document.createElement('legend'); legend.textContent = schema.label; fieldset.append(legend);
		if (schema.description) { const help = document.createElement('p'); help.className = 'description'; help.textContent = schema.description; fieldset.append(help); }
		for (const [key, field] of Object.entries(schema.fields)) {
			const label = document.createElement('label'); label.className = 'wpe-ui-field'; label.append(document.createTextNode(field.label));
			let input: HTMLInputElement | HTMLSelectElement;
			if (field.type === 'boolean' || field.type === 'enum') {
				const select = document.createElement('select');
				const empty = document.createElement('option'); empty.value = ''; empty.textContent = field.required ? 'Choose an option' : 'Default'; select.append(empty);
				for (const value of (field.type === 'boolean' ? ['true','false'] : field.options ?? [])) { const option = document.createElement('option'); option.value = value; option.textContent = field.type === 'boolean' ? (value === 'true' ? 'Enabled' : 'Disabled') : value; select.append(option); }
				input = select;
			} else {
				const text = document.createElement('input'); text.type = field.type === 'integer' ? 'number' : 'text';
				if (field.type === 'integer') { text.step = '1'; if (field.min !== undefined) text.min = String(field.min); if (field.max !== undefined) text.max = String(field.max); }
				if (field.max_length !== undefined) text.maxLength = field.max_length; input = text;
			}
			input.dataset.wpeTaxonomySchemaValue = schema.id + ':' + key; input.required = field.required; label.append(input); fieldset.append(label);
		}
		root.append(fieldset);
	}
	root.hidden = false;
}

function setTaxonomyArguments(value: unknown, schemas: TaxonomyArgumentSchema[]): void {
	if (!isRecord(value) || typeof value.schema_id !== 'string' || !isRecord(value.values)) return;
	const schema = schemas.find(item => item.id === value.schema_id); if (!schema) return;
	for (const key of Object.keys(schema.fields)) { const control = document.querySelector<HTMLInputElement|HTMLSelectElement>('[data-wpe-taxonomy-schema-value="' + schema.id + ':' + key + '"]'); const saved = value.values[key]; if (control && saved !== undefined) control.value = String(saved); }
}

function collectTaxonomyArguments(schemas: TaxonomyArgumentSchema[]): RecordValue | undefined {
	for (const schema of schemas) {
		const values: RecordValue = {};
		for (const [key, field] of Object.entries(schema.fields)) { const control = document.querySelector<HTMLInputElement|HTMLSelectElement>('[data-wpe-taxonomy-schema-value="' + schema.id + ':' + key + '"]'); if (!control || control.value === '') continue; values[key] = field.type === 'boolean' ? control.value === 'true' : field.type === 'integer' ? Number(control.value) : control.value; }
		if (Object.keys(values).length) return { schema_id: schema.id, values };
	}
	return undefined;
}
type EditorRequest = {
	id: string;
	revision: number;
	status: string;
	payload: TaxonomyPayload;
};
type AjaxEnvelope = {
	success: boolean;
	data?: unknown;
	error?: { code?: string; message?: string };
};

function isRecord( value: unknown ): value is RecordValue {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

function isNullableString( value: unknown ): value is string | null {
	return value === null || typeof value === 'string';
}

function isNullableNumber( value: unknown ): value is number | null {
	return (
		value === null ||
		( typeof value === 'number' && Number.isInteger( value ) )
	);
}

function isNullableBoolean( value: unknown ): value is boolean | null {
	return value === null || typeof value === 'boolean';
}

function isDefinitionReference( value: unknown ): value is DefinitionReference {
	return (
		isRecord( value ) &&
		typeof value.id === 'string' &&
		typeof value.resolved === 'boolean' &&
		isNullableString( value.slug ) &&
		isNullableString( value.type ) &&
		isNullableNumber( value.owner_surface_id ) &&
		isNullableString( value.status )
	);
}

function isAssociationHealth( value: unknown ): value is AssociationHealth {
	return (
		isRecord( value ) &&
		typeof value.key === 'string' &&
		typeof value.state === 'string' &&
		typeof value.canonical === 'boolean' &&
		isNullableString( value.canonical_definition_id ) &&
		isNullableString( value.canonical_status ) &&
		isNullableBoolean( value.runtime_registered )
	);
}

function isDependencyUsage( value: unknown ): value is DependencyUsage {
	return (
		isRecord( value ) &&
		typeof value.count === 'number' &&
		Number.isInteger( value.count ) &&
		value.count >= 0 &&
		Array.isArray( value.declared ) &&
		value.declared.every( isDefinitionReference ) &&
		Array.isArray( value.dependents ) &&
		value.dependents.every( isDefinitionReference ) &&
		Array.isArray( value.object_types ) &&
		value.object_types.every( isAssociationHealth )
	);
}

function isRuntimeHealth( value: unknown ): value is RuntimeHealth {
	return (
		isRecord( value ) &&
		typeof value.state === 'string' &&
		isNullableBoolean( value.registered ) &&
		typeof value.definition_status === 'string'
	);
}

function isTaxonomyReadModel( value: unknown ): value is TaxonomyReadModel {
	return (
		isRecord( value ) &&
		isRuntimeHealth( value.runtime_health ) &&
		isDependencyUsage( value.dependency_usage ) &&
		isTaxonomyRoleImpact( value.role_impact )
	);
}

function isDefinition( value: unknown ): value is TaxonomyDefinition {
	return (
		isRecord( value ) &&
		typeof value.id === 'string' &&
		typeof value.status === 'string' &&
		typeof value.revision === 'number' &&
		Number.isInteger( value.revision ) &&
		isRecord( value.payload ) &&
		isTaxonomyReadModel( value.read_model )
	);
}

function isObjectTypeOption( value: unknown ): value is ObjectTypeOption {
	return (
		isRecord( value ) &&
		typeof value.key === 'string' &&
		typeof value.label === 'string' &&
		typeof value.source === 'string' &&
		typeof value.status === 'string' &&
		typeof value.runtime_registered === 'boolean'
	);
}

function isRoute( value: unknown ): value is Route {
	return (
		isRecord( value ) &&
		typeof value.type === 'string' &&
		typeof value.nonce === 'string'
	);
}

function parseBootstrap( value: unknown ): Bootstrap | null {
	if (
		! isRecord( value ) ||
		value.surface !== 'taxonomies' ||
		typeof value.ajaxUrl !== 'string' ||
		typeof value.ajaxAction !== 'string' ||
		! isRecord( value.routes ) ||
		! isRoute( value.routes.list ) ||
		! isRoute( value.routes.validate ) ||
		! isRoute( value.routes.save ) ||
		! isRoute( value.routes.status ) ||
		! Array.isArray( value.definitions ) ||
		! value.definitions.every( isDefinition ) ||
		! Array.isArray( value.objectTypes ) ||
		! value.objectTypes.every( isObjectTypeOption )
	) {
		return null;
	}

	return {
		surface: 'taxonomies',
		ajaxUrl: value.ajaxUrl,
		ajaxAction: value.ajaxAction,
		routes: {
			list: value.routes.list,
			validate: value.routes.validate,
			save: value.routes.save,
			status: value.routes.status,
			...( isRoute( value.routes.delete ) ? { delete: value.routes.delete } : {} ),
			...( isRoute( value.routes.trash ) ? { trash: value.routes.trash } : {} ),
			...( isRoute( value.routes.restore ) ? { restore: value.routes.restore } : {} ),
			...( isRoute( value.routes.lock ) ? { lock: value.routes.lock } : {} ),
		},
		definitions: value.definitions,
		objectTypes: value.objectTypes,
		argumentSchemas: Array.isArray(value.argumentSchemas) ? value.argumentSchemas as TaxonomyArgumentSchema[] : [],
		view: value.view === 'list' ? 'list' : 'editor',
		listUrl: typeof value.listUrl === 'string' ? value.listUrl : '',
		editorUrl: typeof value.editorUrl === 'string' ? value.editorUrl : '',
	};
}

/** Keeps the address bar on the taxonomy being edited, so a reload stays on it. */
function rememberEditedDefinition( id: string ): void {
	const url = new URL( window.location.href );
	if ( id === '' ) {
		url.searchParams.delete( 'definition' );
	} else {
		url.searchParams.set( 'definition', id );
	}
	window.history.replaceState( null, '', url );
}

function isIssue( value: unknown ): value is ValidationIssue {
	return (
		isRecord( value ) &&
		typeof value.id === 'string' &&
		typeof value.severity === 'string' &&
		typeof value.field === 'string' &&
		typeof value.message === 'string'
	);
}

function parseProviderIds( value: unknown ): Record< string, string > | null {
	if ( Array.isArray( value ) ) {
		return value.length === 0 ? {} : null;
	}
	if ( ! isRecord( value ) ) {
		return null;
	}

	const providers: Record< string, string > = {};
	for ( const [ slot, providerId ] of Object.entries( value ) ) {
		if ( typeof providerId !== 'string' ) {
			return null;
		}
		providers[ slot ] = providerId;
	}
	return providers;
}

function parseDiagnostics( value: unknown ): TaxonomyDiagnostics | null {
	if (
		! isRecord( value ) ||
		! isRecord( value.effective_args ) ||
		! isRecord( value.overrides ) ||
		! Array.isArray( value.association_health ) ||
		! value.association_health.every( isAssociationHealth ) ||
		! isDependencyUsage( value.dependency_usage ) ||
		! isTaxonomyRoleImpact( value.role_impact ) ||
		! isRecord( value.runtime ) ||
		! isNullableBoolean( value.runtime.registered ) ||
		! isRecord( value.previews ) ||
		! isRecord( value.previews.rest ) ||
		! isRecord( value.previews.rewrite )
	) {
		return null;
	}

	const providerIds = parseProviderIds( value.provider_ids );
	if ( providerIds === null ) {
		return null;
	}

	return {
		effective_args: value.effective_args,
		overrides: value.overrides,
		provider_ids: providerIds,
		association_health: value.association_health,
		dependency_usage: value.dependency_usage,
		role_impact: value.role_impact,
		runtime: { registered: value.runtime.registered },
		previews: {
			rest: value.previews.rest,
			rewrite: value.previews.rewrite,
		},
	};
}

function parseReport( value: unknown ): ValidationReport | null {
	if (
		! isRecord( value ) ||
		typeof value.valid !== 'boolean' ||
		! Array.isArray( value.issues ) ||
		! value.issues.every( isIssue ) ||
		! isRecord( value.candidate )
	) {
		return null;
	}

	const key = value.candidate.taxonomy_key;
	if ( key !== null && typeof key !== 'string' ) {
		return null;
	}

	let diagnostics: TaxonomyDiagnostics | null = null;
	if ( value.diagnostics !== null ) {
		diagnostics = parseDiagnostics( value.diagnostics );
		if ( diagnostics === null ) {
			return null;
		}
	}

	return {
		valid: value.valid,
		issues: value.issues,
		candidate: { taxonomy_key: key },
		diagnostics,
	};
}

function parseMutationDefinition( value: unknown ): TaxonomyDefinition | null {
	if ( ! isRecord( value ) || ! isDefinition( value.definition ) ) {
		return null;
	}

	return value.definition;
}

function textInput( id: string ): HTMLInputElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLInputElement ? element : null;
}

function selectInput( id: string ): HTMLSelectElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLSelectElement ? element : null;
}

function buttonInput( id: string ): HTMLButtonElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLButtonElement ? element : null;
}

function fieldValue( field: string ): string {
	const input = document.querySelector< HTMLInputElement | HTMLTextAreaElement >(
		`[data-wpessential-taxonomy-field="${ field }"]`
	);
	return input?.value.trim() ?? '';
}

function setFieldValue( field: string, value: unknown ): void {
	const input = document.querySelector< HTMLInputElement | HTMLTextAreaElement >(
		`[data-wpessential-taxonomy-field="${ field }"]`
	);
	if ( input ) {
		input.value = typeof value === 'string' ? value : '';
	}
}

function boolInput( id: string ): boolean {
	return textInput( id )?.checked ?? false;
}

function setBoolInput( id: string, value: unknown, fallback = false ): void {
	const input = textInput( id );
	if ( input ) {
		input.checked = typeof value === 'boolean' ? value : fallback;
	}
}

function splitObjectTypes( value: string ): string[] {
	return value
		.split( ',' )
		.map( ( item ) => item.trim() )
		.filter( ( item ) => item !== '' );
}

function objectTypesFromInput(): string[] {
	const selected = Array.from( selectInput( 'wpessential-taxonomy-object-types' )?.selectedOptions ?? [] )
		.map( ( option ) => option.value.trim() )
		.filter( ( value ) => value !== '' );
	const additional = splitObjectTypes(
		textInput( 'wpessential-taxonomy-object-types-extra' )?.value ?? ''
	);

	return Array.from( new Set( [ ...selected, ...additional ] ) );
}

function setObjectTypes( value: unknown ): void {
	const values = Array.isArray( value )
		? value.filter( ( item ): item is string => typeof item === 'string' )
		: [];
	const select = selectInput( 'wpessential-taxonomy-object-types' );
	const remaining = new Set( values );
	if ( select ) {
		for ( const option of Array.from( select.options ) ) {
			option.selected = remaining.has( option.value );
			remaining.delete( option.value );
		}
		select.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}

	const extra = textInput( 'wpessential-taxonomy-object-types-extra' );
	if ( extra ) {
		extra.value = Array.from( remaining ).join( ', ' );
	}
}

function setNotice( message: string, error = false ): void {
	const notice = document.getElementById( 'wpessential-taxonomy-notice' );
	if ( ! ( notice instanceof HTMLElement ) ) {
		return;
	}

	const paragraph = notice.querySelector( 'p' );
	if ( paragraph ) {
		paragraph.textContent = message;
	}
	notice.hidden = message === '';
	notice.classList.toggle( 'notice-error', error );
	notice.classList.toggle( 'notice-success', ! error && message !== '' );
}

function diagnosticsValue(
	container: HTMLElement,
	name: string
): HTMLElement | null {
	const value = container.querySelector(
		`[data-wpessential-taxonomy-diagnostic="${ name }"]`
	);
	return value instanceof HTMLElement ? value : null;
}

function createDiagnosticsValue(
	list: HTMLDListElement,
	label: string,
	name: string
): void {
	const term = document.createElement( 'dt' );
	term.textContent = label;
	const value = document.createElement( 'dd' );
	value.dataset.wpessentialTaxonomyDiagnostic = name;
	list.append( term, value );
}

function ensureDiagnosticsPanel(): HTMLElement | null {
	const existing = document.getElementById(
		'wpessential-taxonomy-diagnostics'
	);
	if ( existing instanceof HTMLElement ) {
		return existing;
	}

	const validation = document.getElementById(
		'wpessential-taxonomy-validation'
	);
	if ( ! ( validation instanceof HTMLElement ) ) {
		return null;
	}

	const panel = document.createElement( 'section' );
	panel.id = 'wpessential-taxonomy-diagnostics';
	panel.className = 'wpessential-cpt-validation';
	panel.hidden = true;
	panel.setAttribute(
		'aria-labelledby',
		'wpessential-taxonomy-diagnostics-title'
	);
	panel.setAttribute( 'aria-live', 'polite' );

	const heading = document.createElement( 'h3' );
	heading.id = 'wpessential-taxonomy-diagnostics-title';
	heading.textContent = 'Diagnostics preview';
	const intro = document.createElement( 'p' );
	intro.textContent =
		'Read-only effective runtime state compiled by the canonical Taxonomy definition. Nothing in this panel changes WordPress.';

	const summary = document.createElement( 'dl' );
	summary.dataset.wpessentialTaxonomyDiagnosticsSummary = '';
	createDiagnosticsValue( summary, 'Runtime registration', 'runtime' );
	createDiagnosticsValue( summary, 'REST route', 'rest-route' );
	createDiagnosticsValue( summary, 'Rewrite preview', 'rewrite-path' );
	createDiagnosticsValue( summary, 'Runtime providers', 'providers' );
	createDiagnosticsValue(
		summary,
		'Dependency / usage references',
		'dependency-count'
	);

	const associationHeading = document.createElement( 'h4' );
	associationHeading.textContent = 'Association health';
	const associations = document.createElement( 'ul' );
	associations.dataset.wpessentialTaxonomyAssociationHealth = '';

	const dependencyDetails = document.createElement( 'details' );
	const dependencySummary = document.createElement( 'summary' );
	dependencySummary.textContent = 'Dependency / usage summary';
	const dependencyUsage = document.createElement( 'pre' );
	dependencyUsage.tabIndex = 0;
	dependencyUsage.dataset.wpessentialTaxonomyDependencyUsage = '';
	dependencyDetails.append( dependencySummary, dependencyUsage );

	const effective = document.createElement( 'details' );
	effective.open = true;
	const effectiveSummary = document.createElement( 'summary' );
	effectiveSummary.textContent = 'Effective register_taxonomy() arguments';
	const effectiveArgs = document.createElement( 'pre' );
	effectiveArgs.tabIndex = 0;
	effectiveArgs.dataset.wpessentialTaxonomyEffectiveArgs = '';
	effective.append( effectiveSummary, effectiveArgs );

	const overrides = document.createElement( 'details' );
	const overridesSummary = document.createElement( 'summary' );
	overridesSummary.textContent = 'Explicit overrides';
	const overrideArgs = document.createElement( 'pre' );
	overrideArgs.tabIndex = 0;
	overrideArgs.dataset.wpessentialTaxonomyOverrides = '';
	overrides.append( overridesSummary, overrideArgs );

	panel.append(
		heading,
		intro,
		summary,
		associationHeading,
		associations,
		dependencyDetails,
		effective,
		overrides
	);
	ensureTaxonomyRoleImpactPreview( panel, summary );
	validation.insertAdjacentElement( 'afterend', panel );
	return panel;
}

function clearDiagnostics(): void {
	const panel = document.getElementById( 'wpessential-taxonomy-diagnostics' );
	if ( ! ( panel instanceof HTMLElement ) ) {
		return;
	}

	panel.hidden = true;
	for ( const name of [
		'runtime',
		'rest-route',
		'rewrite-path',
		'providers',
		'dependency-count',
	] ) {
		const value = diagnosticsValue( panel, name );
		if ( value ) {
			value.textContent = '';
		}
	}
	const associations = panel.querySelector(
		'[data-wpessential-taxonomy-association-health]'
	);
	if ( associations instanceof HTMLElement ) {
		associations.replaceChildren();
	}
	const dependencyUsage = panel.querySelector(
		'[data-wpessential-taxonomy-dependency-usage]'
	);
	if ( dependencyUsage instanceof HTMLElement ) {
		dependencyUsage.textContent = '';
	}
	const effective = panel.querySelector(
		'[data-wpessential-taxonomy-effective-args]'
	);
	if ( effective instanceof HTMLElement ) {
		effective.textContent = '';
	}
	const overrides = panel.querySelector(
		'[data-wpessential-taxonomy-overrides]'
	);
	if ( overrides instanceof HTMLElement ) {
		overrides.textContent = '';
	}
	clearTaxonomyRoleImpactPreview( panel );
}

function diagnosticString(
	record: RecordValue,
	key: string,
	fallback: string
): string {
	const value = record[ key ];
	return typeof value === 'string' && value !== '' ? value : fallback;
}

function renderDiagnostics( diagnostics: TaxonomyDiagnostics | null ): void {
	if ( diagnostics === null ) {
		clearDiagnostics();
		return;
	}

	const panel = ensureDiagnosticsPanel();
	if ( ! panel ) {
		return;
	}

	const runtime = diagnosticsValue( panel, 'runtime' );
	if ( runtime ) {
		let runtimeState = 'Unavailable';
		if ( diagnostics.runtime.registered === true ) {
			runtimeState = 'Registered';
		} else if ( diagnostics.runtime.registered === false ) {
			runtimeState = 'Not registered';
		}
		runtime.textContent = runtimeState;
	}
	const restRoute = diagnosticsValue( panel, 'rest-route' );
	if ( restRoute ) {
		restRoute.textContent = diagnosticString(
			diagnostics.previews.rest,
			'route',
			'Disabled'
		);
	}
	const rewritePath = diagnosticsValue( panel, 'rewrite-path' );
	if ( rewritePath ) {
		rewritePath.textContent = diagnosticString(
			diagnostics.previews.rewrite,
			'path_pattern',
			'Disabled'
		);
	}
	const providers = diagnosticsValue( panel, 'providers' );
	if ( providers ) {
		const entries = Object.entries( diagnostics.provider_ids );
		providers.textContent =
			entries.length === 0
				? 'WordPress defaults'
				: entries
						.map(
							( [ slot, providerId ] ) =>
								`${ slot }: ${ providerId }`
						)
						.join( ', ' );
	}
	const dependencyCount = diagnosticsValue( panel, 'dependency-count' );
	if ( dependencyCount ) {
		dependencyCount.textContent = String(
			diagnostics.dependency_usage.count
		);
	}

	const associations = panel.querySelector(
		'[data-wpessential-taxonomy-association-health]'
	);
	if ( associations instanceof HTMLElement ) {
		associations.replaceChildren();
		if ( diagnostics.association_health.length === 0 ) {
			const empty = document.createElement( 'li' );
			empty.textContent = 'No object-type associations selected.';
			associations.append( empty );
		} else {
			for ( const association of diagnostics.association_health ) {
				const item = document.createElement( 'li' );
				item.dataset.wpessentialTaxonomyAssociationState =
					association.state;
				const canonical =
					association.canonical_status === null
						? ''
						: `; canonical ${ association.canonical_status }`;
				item.textContent = `${ association.key }: ${ association.state }${ canonical }`;
				associations.append( item );
			}
		}
	}

	const dependencyUsage = panel.querySelector(
		'[data-wpessential-taxonomy-dependency-usage]'
	);
	if ( dependencyUsage instanceof HTMLElement ) {
		dependencyUsage.textContent = JSON.stringify(
			diagnostics.dependency_usage,
			null,
			2
		);
	}
	const effective = panel.querySelector(
		'[data-wpessential-taxonomy-effective-args]'
	);
	if ( effective instanceof HTMLElement ) {
		effective.textContent = JSON.stringify(
			diagnostics.effective_args,
			null,
			2
		);
	}
	const overrides = panel.querySelector(
		'[data-wpessential-taxonomy-overrides]'
	);
	if ( overrides instanceof HTMLElement ) {
		overrides.textContent = JSON.stringify(
			diagnostics.overrides,
			null,
			2
		);
	}
	renderTaxonomyRoleImpactPreview( panel, diagnostics.role_impact );
	panel.hidden = false;
}

function clearValidation(): void {
	const report = document.getElementById( 'wpessential-taxonomy-validation' );
	if ( report instanceof HTMLElement ) {
		report.hidden = true;
		report.classList.remove(
			'notice',
			'notice-error',
			'notice-warning',
			'notice-success'
		);
	}
	clearDiagnostics();
}

function renderValidation( report: ValidationReport ): void {
	const container = document.getElementById(
		'wpessential-taxonomy-validation'
	);
	if ( ! ( container instanceof HTMLElement ) ) {
		return;
	}

	const summary = container.querySelector(
		'[data-wpessential-taxonomy-validation-summary]'
	);
	const issues = container.querySelector(
		'[data-wpessential-taxonomy-validation-issues]'
	);
	if (
		! ( summary instanceof HTMLElement ) ||
		! ( issues instanceof HTMLElement )
	) {
		return;
	}

	issues.replaceChildren();
	for ( const issue of report.issues ) {
		const item = document.createElement( 'li' );
		item.textContent = `${ issue.severity.replaceAll( '_', ' ' ) }: ${
			issue.message
		}`;
		item.dataset.wpessentialTaxonomyValidationSeverity = issue.severity;
		issues.append( item );
	}

	const warningCount = report.issues.filter(
		( issue ) => issue.severity !== 'blocked'
	).length;
	if ( report.valid ) {
		summary.textContent =
			warningCount === 0
				? 'Validation passed. No blocking issues found.'
				: `Validation passed with ${ warningCount } warning or informational item(s).`;
	} else {
		const blockedCount = report.issues.filter(
			( issue ) => issue.severity === 'blocked'
		).length;
		summary.textContent = `Validation blocked by ${ blockedCount } issue(s). Resolve them before saving.`;
	}

	container.hidden = false;
	container.classList.add( 'notice' );
	container.classList.toggle( 'notice-error', ! report.valid );
	container.classList.toggle(
		'notice-warning',
		report.valid && report.issues.length > 0
	);
	container.classList.toggle(
		'notice-success',
		report.valid && report.issues.length === 0
	);
	renderDiagnostics( report.diagnostics );
}

async function postRoute(
	bootstrap: Bootstrap,
	route: Route,
	payload: TaxonomyPayload
): Promise< unknown > {
	const body = new URLSearchParams();
	body.set( 'action', bootstrap.ajaxAction );
	body.set( 'type', route.type );
	body.set( 'nonce', route.nonce );
	body.set( 'payload_json', JSON.stringify( payload ) );

	const response = await fetch( bootstrap.ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
		},
		body: body.toString(),
	} );
	const value: unknown = await response.json();
	if ( ! isRecord( value ) || typeof value.success !== 'boolean' ) {
		throw new Error( 'WPEssential returned an invalid AJAX response.' );
	}

	const envelope = value as AjaxEnvelope;
	if ( ! response.ok || ! envelope.success ) {
		throw new Error(
			envelope.error?.message ??
				'The requested change could not be completed.'
		);
	}
	return envelope.data;
}

function cell( text: string, column?: string ): HTMLTableCellElement {
	const element = document.createElement( 'td' );
	element.textContent = text;
	if (column) element.dataset.wpeColumn = column;
	return element;
}

function sortedDefinitions(
	definitions: TaxonomyDefinition[]
): TaxonomyDefinition[] {
	return [ ...definitions ].sort( ( left, right ) => {
		const leftKey =
			typeof left.payload.taxonomy_key === 'string'
				? left.payload.taxonomy_key
				: left.id;
		const rightKey =
			typeof right.payload.taxonomy_key === 'string'
				? right.payload.taxonomy_key
				: right.id;
		return leftKey.localeCompare( rightKey );
	} );
}

function upsertDefinition(
	definitions: TaxonomyDefinition[],
	definition: TaxonomyDefinition
): TaxonomyDefinition[] {
	return sortedDefinitions( [
		...definitions.filter(
			( candidate ) => candidate.id !== definition.id
		),
		definition,
	] );
}

function renderRows( definitions: TaxonomyDefinition[] ): void {
	const rows = document.getElementById( 'wpessential-taxonomy-rows' );
	if ( ! ( rows instanceof HTMLTableSectionElement ) ) {
		return;
	}
	// WordPress, theme and plugin rows come from the server; keep them after ours on every re-render.
	const existing = Array.from( rows.querySelectorAll< HTMLTableRowElement >( '[data-wpe-existing]' ) );
	rows.replaceChildren();
	queueMicrotask( () => rows.append( ...existing ) );

	if ( definitions.length === 0 ) {
		if ( existing.length > 0 ) return;
		const row = document.createElement( 'tr' );
		row.dataset.wpessentialTaxonomyEmpty = '';
		const empty = cell( 'No taxonomies have been created yet.' );
		empty.colSpan = 11;
		row.append( empty );
		rows.append( row );
		return;
	}

	for ( const definition of definitions ) {
		const row = document.createElement( 'tr' );
		row.dataset.wpessentialTaxonomyRow = definition.id;
		const name =
			typeof definition.payload.name === 'string'
				? definition.payload.name
				: '';
		const key =
			typeof definition.payload.taxonomy_key === 'string'
				? definition.payload.taxonomy_key
				: '';
		const locked = definition.payload.locked === true;
		const nameCell = cell( name, 'name' );
		nameCell.tabIndex = 0;
		const title = document.createElement('strong');
		title.textContent = name;
		nameCell.replaceChildren(title);
		if (definition.status === 'disabled') {
			const inactive=document.createElement('span');
			inactive.className='wpe-ui-inactive-badge';
			inactive.innerHTML=icon('eye-off',16);
			inactive.append(document.createTextNode('Inactive'));
			nameCell.append(document.createElement('br'),inactive);
		}
		if ( locked ) {
			const badge = document.createElement( 'span' );
			badge.className = 'wpe-ui-lock-badge';
			badge.textContent = 'Locked';
			nameCell.append( ' ', badge );
		}
		nameCell.append(rowActions(definition));
		const countsRaw=document.getElementById('wpessential-taxonomy-table')?.dataset.wpessentialTaxonomyCounts;
		let counts:Record<string,number>={};
		try{counts=countsRaw?JSON.parse(countsRaw) as Record<string,number>:{};}catch{}
		const status=statusCell(definition.status);status.dataset.wpeColumn='status';
		row.append(
			nameCell,
			cell(typeof definition.payload.description==='string'?definition.payload.description:'','description'),
			cell(key,'key'),
			postTypeCell( Array.isArray( definition.payload.object_types ) ? definition.payload.object_types.filter( ( value ): value is string => typeof value === 'string' ) : [], key ),
			cell('—','fields'),
			cell(String(counts[key]??0),'terms'),
			cell(String(definition.revision),'revision'),
			cell(typeof (definition as unknown as {created_by?:unknown}).created_by==='string'?(definition as unknown as {created_by:string}).created_by:'—','by'),
			status,
			cell(typeof (definition as unknown as {updated_at?:unknown}).updated_at==='string'?(definition as unknown as {updated_at:string}).updated_at:'—','date'),
			cell(typeof (definition as unknown as {created_at?:unknown}).created_at==='string'?(definition as unknown as {created_at:string}).created_at:'—','created')
		);
		markRow( row, definition );
		rows.append( row );
	}
}

function resetForm(): void {
	const form = document.getElementById( 'wpessential-taxonomy-form' );
	if ( form instanceof HTMLFormElement ) {
		form.reset();
	}
	const id = textInput( 'wpessential-taxonomy-id' );
	const revision = textInput( 'wpessential-taxonomy-revision' );
	const key = textInput( 'wpessential-taxonomy-key' );
	if ( id ) {
		id.value = '';
		id.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}
	if ( revision ) {
		revision.value = '';
	}
	if ( key ) {
		key.readOnly = false;
	}
	setObjectTypes( [ 'post' ] );
	resetTaxonomyLabels();
	resetTaxonomyVisibility();
	const status = selectInput( 'wpessential-taxonomy-status' );
	if ( status ) {
		status.value = 'published';
	}
	const title = document.getElementById(
		'wpessential-taxonomy-editor-title'
	);
	if ( title ) {
		title.textContent = 'Add taxonomy';
	}
	const cancel = buttonInput( 'wpessential-taxonomy-cancel' );
	if ( cancel ) {
		cancel.hidden = true;
	}
	clearValidation();
	document.getElementById( 'wpessential-taxonomy-form' )?.dispatchEvent( new Event( 'change' ) );
}

let activeTaxonomySchemas: TaxonomyArgumentSchema[] = [];

function editDefinition( definition: TaxonomyDefinition ): void {
	const id = textInput( 'wpessential-taxonomy-id' );
	const revision = textInput( 'wpessential-taxonomy-revision' );
	const key = textInput( 'wpessential-taxonomy-key' );
	if ( id ) {
		id.value = definition.id;
		id.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}
	if ( revision ) {
		revision.value = String( definition.revision );
	}
	setFieldValue( 'taxonomy_key', definition.payload.taxonomy_key );
	setFieldValue( 'name', definition.payload.name );
	setFieldValue( 'singular_name', definition.payload.singular_name );
	setFieldValue( 'description', definition.payload.description );
	setObjectTypes( definition.payload.object_types );
	setBoolInput(
		'wpessential-taxonomy-public',
		definition.payload.public,
		true
	);
	setBoolInput(
		'wpessential-taxonomy-rest',
		definition.payload.show_in_rest,
		true
	);
	setBoolInput(
		'wpessential-taxonomy-hierarchical',
		definition.payload.hierarchical
	);
	setBoolInput(
		'wpessential-taxonomy-admin-column',
		definition.payload.show_admin_column
	);
	const protection = selectInput( 'wpessential-taxonomy-locked' );
	if ( protection ) protection.value = definition.payload.locked === true ? 'locked' : '';
	setTaxonomyLabels( definition.payload );
	setTaxonomyVisibility( definition.payload );
	setTaxonomyArguments(definition.payload.custom_arguments, activeTaxonomySchemas);
	const status = selectInput( 'wpessential-taxonomy-status' );
	if ( status ) {
		status.value = definition.status;
	}
	if ( key ) {
		key.readOnly = true;
	}
	const title = document.getElementById(
		'wpessential-taxonomy-editor-title'
	);
	if ( title ) {
		title.textContent = 'Edit taxonomy';
	}
	const cancel = buttonInput( 'wpessential-taxonomy-cancel' );
	if ( cancel ) {
		cancel.hidden = false;
	}
	clearValidation();
	textInput( 'wpessential-taxonomy-name' )?.focus();
	// Values filled in by script: re-sync generated labels and counters.
	document.getElementById( 'wpessential-taxonomy-form' )?.dispatchEvent( new Event( 'change' ) );
}

function collectEditor( definitions: TaxonomyDefinition[] ): EditorRequest {
	const id = textInput( 'wpessential-taxonomy-id' )?.value ?? '';
	const revision = Number(
		textInput( 'wpessential-taxonomy-revision' )?.value ?? 0
	);
	const existing = definitions.find( ( definition ) => definition.id === id );

	return {
		id,
		revision,
		status: selectInput( 'wpessential-taxonomy-status' )?.value ?? 'draft',
		payload: {
			...( existing?.payload ?? {} ),
			taxonomy_key: fieldValue( 'taxonomy_key' ),
			object_types: objectTypesFromInput(),
			name: fieldValue( 'name' ),
			singular_name: fieldValue( 'singular_name' ),
			description: fieldValue( 'description' ),
			...collectTaxonomyLabels(),
			...collectTaxonomyVisibility(),
			...(collectTaxonomyArguments(activeTaxonomySchemas) ? { custom_arguments: collectTaxonomyArguments(activeTaxonomySchemas) } : {}),
			...(runtimeProvidersFromInputs() ? { runtime_providers: runtimeProvidersFromInputs() } : {}),
			public: boolInput( 'wpessential-taxonomy-public' ),
			show_in_rest: boolInput( 'wpessential-taxonomy-rest' ),
			hierarchical: boolInput( 'wpessential-taxonomy-hierarchical' ),
			show_admin_column: boolInput( 'wpessential-taxonomy-admin-column' ),
			// Entry lock; undefined drops the key when the lock is off.
			locked: selectInput( 'wpessential-taxonomy-locked' )?.value === 'locked' ? true : undefined,
		},
	};
}

function mutationRequest(
	editor: EditorRequest,
	validationOnly = false
): TaxonomyPayload {
	const request: TaxonomyPayload = { payload: editor.payload };
	if ( ! validationOnly ) {
		request.status = editor.status;
	}
	if ( editor.id !== '' ) {
		request.id = editor.id;
		if ( ! validationOnly ) {
			request.expected_revision = editor.revision;
		}
	}
	return request;
}

function traceBoot( stage: string ): void {
	try {
		if ( window.localStorage.getItem( 'wpe.debug.taxonomy' ) === '1' ) {
			console.info( `[wpe-taxonomy-boot] ${ stage }` );
		}
	} catch {
		// Diagnostics are optional when browser storage is unavailable.
	}
}

function boot(): void {
	traceBoot( 'entry' );
	const root = document.getElementById( 'wpessential-taxonomy-root' );
	const script = document.getElementById( 'wpessential-taxonomy-bootstrap' );
	if (
		! ( root instanceof HTMLElement ) ||
		! ( script instanceof HTMLScriptElement )
	) {
		return;
	}

	if ( bindExistingEditor( root, 'taxonomy' ) ) return;
	let raw: unknown;
	try {
		raw = JSON.parse( script.textContent ?? '{}' );
	} catch {
		root.dataset.wpessentialEnhanced = 'invalid-bootstrap';
		return;
	}

	const bootstrap = parseBootstrap( raw );
	if ( ! bootstrap ) {
		root.dataset.wpessentialEnhanced = 'invalid-bootstrap';
		return;
	}
	traceBoot( 'bootstrap parsed' );
	activeTaxonomySchemas = bootstrap.argumentSchemas;
	renderTaxonomyArgumentSchemas(activeTaxonomySchemas);
	traceBoot( 'argument schemas rendered' );

	let definitions = sortedDefinitions( bootstrap.definitions );
	let busy = false;
	let editorSafety: TaxonomyEditorSafety | null = null;

	const refresh = async (): Promise< void > => {
		const data = await postRoute( bootstrap, bootstrap.routes.list, {} );
		if ( ! isRecord( data ) || ! Array.isArray( data.definitions ) ) {
			throw new Error( 'The Taxonomy list response was invalid.' );
		}
		const next = data.definitions.filter( isDefinition );
		if ( next.length !== data.definitions.length ) {
			throw new Error( 'The Taxonomy list contained invalid records.' );
		}
		definitions = sortedDefinitions( next );
		renderRows( definitions );
	};

	const validate = async (
		editor: EditorRequest
	): Promise< ValidationReport > => {
		const data = await postRoute(
			bootstrap,
			bootstrap.routes.validate,
			mutationRequest( editor, true )
		);
		const report = parseReport( data );
		if ( ! report ) {
			throw new Error( 'The Taxonomy validation response was invalid.' );
		}
		renderValidation( report );
		return report;
	};

	const run = async ( operation: () => Promise< void > ): Promise< void > => {
		if ( busy ) {
			return;
		}
		busy = true;
		root.setAttribute( 'aria-busy', 'true' );
		setNotice( '' );
		try {
			await operation();
		} catch ( error ) {
			setNotice(
				error instanceof Error
					? error.message
					: 'The requested change could not be completed.',
				true
			);
		} finally {
			busy = false;
			root.removeAttribute( 'aria-busy' );
		}
	};

	const form = document.getElementById( 'wpessential-taxonomy-form' );
	if ( form instanceof HTMLFormElement ) {
		editorSafety = bindTaxonomyEditorSafety( root, form, () =>
			JSON.stringify( collectEditor( definitions ) )
		);
		traceBoot( 'editor safety bound' );
		form.addEventListener( 'input', clearValidation );
		form.addEventListener( 'change', clearValidation );
		form.addEventListener( 'submit', ( event ) => {
			event.preventDefault();
			void run( async () => {
				const editor = collectEditor( definitions );
				const report = await validate( editor );
				if ( ! report.valid ) {
					revealBuilderReport( 'taxonomy' );
					setNotice(
						'Taxonomy was not saved because validation found blocking issues.',
						true
					);
					return;
				}

				const data = await postRoute(
					bootstrap,
					bootstrap.routes.save,
					mutationRequest( editor )
				);
				const saved = parseMutationDefinition( data );
				if ( ! saved ) {
					throw new Error(
						'The Taxonomy save response was invalid.'
					);
				}
				if ( editor.id === '' && bootstrap.listUrl ) { editorSafety?.acceptBaseline(); window.location.assign( bootstrap.listUrl ); return; }
				definitions = upsertDefinition( definitions, saved );
				renderRows( definitions );
				// Stay on the saved taxonomy (WordPress-style editor page).
				editDefinition( saved );
				rememberEditedDefinition( saved.id );
				editorSafety?.acceptBaseline();
				setNotice(
					editor.id === '' ? 'Taxonomy created.' : 'Taxonomy updated.'
				);
			} );
		} );
	}

	buttonInput( 'wpessential-taxonomy-validate' )?.addEventListener(
		'click',
		() => {
			void run( async () => {
				await validate( collectEditor( definitions ) );
				revealBuilderReport( 'taxonomy' );
			} );
		}
	);
	buttonInput( 'wpessential-taxonomy-cancel' )?.addEventListener(
		'click',
		() => {
			resetForm();
			rememberEditedDefinition( '' );
			editorSafety?.acceptBaseline();
			setNotice( '' );
		}
	);
	buttonInput( 'wpessential-taxonomy-refresh' )?.addEventListener(
		'click',
		() => {
			void run( async () => {
				await refresh();
				setNotice( 'Taxonomies refreshed.' );
			} );
		}
	);

	// Row and bulk actions: Activate / Deactivate, Lock / Unlock, Trash, Restore, Delete permanently.
	const send = async ( action: LifecycleAction, definition: TaxonomyDefinition ): Promise< void > => {
		const routes = bootstrap.routes;
		const route =
			action === 'publish' || action === 'disable'
				? routes.status
				: action === 'unlock'
					? routes.lock
					: routes[ action ];
		if ( ! route ) {
			throw new Error( 'This action is not available.' );
		}
		const extra =
			action === 'publish'
				? { status: 'published' }
				: action === 'disable'
					? { status: 'disabled' }
					: action === 'lock' || action === 'unlock'
						? { locked: action === 'lock' }
						: {};
		await postRoute( bootstrap, route, { id: definition.id, expected_revision: definition.revision, ...extra } );
	};
	const DONE: Record< LifecycleAction, string > = {
		trash: 'moved to the Trash',
		restore: 'restored',
		delete: 'deleted permanently',
		lock: 'locked',
		unlock: 'unlocked',
		publish: 'published',
		disable: 'disabled',
	};
	const lifecycle = async ( action: LifecycleAction, ids: string[] ): Promise< void > => {
		const chosen = definitions.filter( ( definition ) => ids.includes( definition.id ) );
		if ( chosen.length === 0 ) {
			setNotice( 'The selected taxonomy is no longer available.', true );
			return;
		}
		await run( async () => {
			const changed = await runLifecycle( action, chosen, {
				noun: { one: 'taxonomy', many: 'taxonomies' },
				send,
			} );
			if ( changed === 0 ) {
				return;
			}
			await refresh();
			if ( chosen.some( ( definition ) => definition.id === textInput( 'wpessential-taxonomy-id' )?.value ) ) {
				resetForm();
				editorSafety?.acceptBaseline();
			}
			setNotice( `${ changed } ${ changed === 1 ? 'taxonomy' : 'taxonomies' } ${ DONE[ action ] }.` );
		} );
	};

	const editorForm = document.getElementById( 'wpessential-taxonomy-form' );
	if ( editorForm ) {
		const trash = document.createElement( 'button' );
		trash.type = 'button'; trash.className = 'wpe-ui-button wpe-ui-button--danger'; trash.innerHTML = icon( 'trash', 14 );
		trash.setAttribute( 'aria-label', 'Move to Trash' ); trash.title = 'Move to Trash';
		const syncTrash = (): void => {
			trash.hidden = ! textInput( 'wpessential-taxonomy-id' )?.value;
			trash.disabled = selectInput( 'wpessential-taxonomy-locked' )?.value === 'locked';
		};
		editorForm.addEventListener( 'change', syncTrash );
		new MutationObserver( syncTrash ).observe( editorForm, { attributes: true, subtree: true, attributeFilter: [ 'value' ] } );
		trash.addEventListener( 'click', () => { const id = textInput( 'wpessential-taxonomy-id' )?.value; if ( id ) void lifecycle( 'trash', [ id ] ); } );
		const attachTrash = (): boolean => {
			const slot = editorForm.querySelector( '[data-wpe-builder-publishing-header-actions]' );
			if ( ! slot ) return false;
			slot.append( trash );
			return true;
		};
		const workspaceObserver = new MutationObserver( () => { if ( attachTrash() ) workspaceObserver.disconnect(); } );
		if ( ! attachTrash() ) workspaceObserver.observe( editorForm, { childList: true, subtree: true } );
		syncTrash();
	}

	root.addEventListener( 'click', ( event ) => {
		const target = event.target instanceof Element ? event.target.closest( 'button' ) : null;
		if ( ! ( target instanceof HTMLButtonElement ) ) {
			return;
		}
		if ( target.dataset.wpeDuplicate ) {
			const source = definitions.find( ( item ) => item.id === target.dataset.wpeDuplicate );
			if ( source ) void run( async () => {
				const keys = new Set( Array.from( document.querySelectorAll<HTMLElement>( '#wpessential-taxonomy-table [data-wpe-column="key"]' ), ( cell ) => cell.textContent?.trim() ?? '' ) );
				const names = new Set( Array.from( document.querySelectorAll<HTMLElement>( '#wpessential-taxonomy-table [data-wpe-column="name"] strong' ), ( cell ) => cell.textContent?.trim().toLocaleLowerCase() ?? '' ) );
				const payload = duplicatePayload( source.payload, 'taxonomy_key', keys, names, 32 );
				const editor = { ...source, id: '', revision: 0, status: 'draft', payload };
				const report = parseReport( await postRoute( bootstrap, bootstrap.routes.validate, mutationRequest( editor, true ) ) );
				if ( ! report?.valid ) throw new Error( 'The copied taxonomy did not pass validation.' );
				await postRoute( bootstrap, bootstrap.routes.save, mutationRequest( editor ) );
				await refresh();
				const saved = definitions.find( ( item ) => item.payload.taxonomy_key === payload.taxonomy_key );
				if ( ! saved ) throw new Error( 'The copied taxonomy could not be saved.' );
				const url = new URL( bootstrap.editorUrl || window.location.href, window.location.href ); url.searchParams.set( 'definition', saved.id ); window.location.assign( url.toString() );
			} );
			return;
		}
		const action = target.dataset.wpeRowAction;
		const id = target.dataset.wpeRowId ?? '';
		if ( action === 'edit' && bootstrap.view === 'list' ) {
			const url = new URL( bootstrap.editorUrl || window.location.href, window.location.href );
			url.searchParams.set( 'definition', id );
			window.location.assign( url.toString() );
			return;
		}
		if ( action === 'edit' ) {
			const definition = definitions.find( ( candidate ) => candidate.id === id );
			if ( definition ) {
				editDefinition( definition );
				editorSafety?.acceptBaseline();
			}
			return;
		}
		if ( action ) {
			void lifecycle( action as LifecycleAction, [ id ] );
		}
	} );

	ensureDiagnosticsPanel();
	traceBoot( 'diagnostics panel ensured' );
	bindTaxonomyLabelEditor();
	traceBoot( 'label editor bound' );
	if ( new URL( window.location.href ).searchParams.get( 'wpe-taxonomy-import' ) === '1' ) {
		setTaxonomyTier( 'advanced' );
		requestAnimationFrame( () => document.getElementById( 'wpessential-taxonomy-cptui-preview' )?.scrollIntoView( { behavior: 'smooth', block: 'start' } ) );
	}
	const keyField = document.getElementById( 'wpessential-taxonomy-key' );
	const singularField = document.getElementById( 'wpessential-taxonomy-singular' );
	if (
		keyField instanceof HTMLInputElement &&
		singularField instanceof HTMLInputElement
	) {
		bindKeyFromName( keyField, singularField, 32 );
	}
	const taxonomyForm = document.getElementById( 'wpessential-taxonomy-form' );
	const pluralField = document.getElementById( 'wpessential-taxonomy-name' );
	if ( taxonomyForm instanceof HTMLFormElement && pluralField instanceof HTMLInputElement && singularField instanceof HTMLInputElement ) {
		bindAutofill( {
			form: taxonomyForm,
			plural: pluralField,
			singular: singularField,
			templates: TAXONOMY_LABEL_TEMPLATES,
			// Empty taxonomy labels already mean "generated" (with its own Reset): show the text as
			// placeholders while automatic labels are on.
			mode: 'placeholder',
			// Exactly the labels the server generates (TaxonomyLabelPolicy): common ones, plus the
			// hierarchical or the flat family.
			generates: ( input ) => {
				const automatic = ( document.getElementById( 'wpessential-taxonomy-automatic-labels' ) as HTMLInputElement | null )?.checked ?? true;
				const hierarchical = ( document.getElementById( 'wpessential-taxonomy-hierarchical' ) as HTMLInputElement | null )?.checked ?? false;
				const family = input.dataset.wpessentialTaxonomyLabelGeneration ?? 'wordpress';
				return automatic && ( family === 'common' || ( family === 'hierarchical' && hierarchical ) || ( family === 'flat' && ! hierarchical ) );
			},
			labels: () =>
				Array.from( taxonomyForm.querySelectorAll< HTMLInputElement >( '[data-wpessential-taxonomy-label-field]' ) ).map( ( input ) => ( {
					input,
					key: input.dataset.wpessentialTaxonomyLabelField ?? '',
				} ) ),
		} );
	}
	if ( taxonomyForm instanceof HTMLFormElement ) {
		bindLevels( 'taxonomy' );
		// Bind native Taxonomy values to controls emitted by the shared editor schema.
		bindTaxonomyRouting();
		traceBoot( 'routing bound' );
		bindTaxonomyVisibility();
		traceBoot( 'visibility bound' );
		bindDependencies( taxonomyForm, TAXONOMY_DEPENDENCIES, 'taxonomy' );
		traceBoot( 'dependencies bound' );
		bindCounters( taxonomyForm );
		traceBoot( 'counters bound' );
		bindBuilderWorkspace( taxonomyForm, 'taxonomy' );
		traceBoot( 'workspace bound' );
		bindWizard( taxonomyForm, { prefix: 'taxonomy' } );
		traceBoot( 'wizard bound' );
	}
	setObjectTypes( [ 'post' ] );
	traceBoot( 'object types set' );
	renderRows( definitions );
	traceBoot( 'rows rendered' );
	const taxonomyTable = document.getElementById( 'wpessential-taxonomy-table' );
	if ( bootstrap.view === 'list' && taxonomyTable instanceof HTMLTableElement ) {
		enhanceTable( taxonomyTable, {
			rowSelector: '[data-wpessential-taxonomy-row]',
			itemsLabel: 'Taxonomies',
			views: LIFECYCLE_VIEWS,
			bulk: {
				actions: BULK_ACTIONS,
				run: ( action, ids ) => lifecycle( action as LifecycleAction, ids ),
				idOf: ( row ) => row.dataset.wpeRowId ?? '',
				eligible: ( row ) => row.dataset.wpeExisting !== '1',
				canApply: lifecycleActionApplies,
				keepControlsEnabled: true,
			},
			filters: [
				{ column: 3, label: 'Post types', split: true, visible: true },
				{ column: 4, label: 'Field Group', visible: false },
				{ column: 5, label: 'Terms Count', visible: false },
				{ column: 8, label: 'Status', visible: true },
				{ column: 9, label: 'Date', visible: false },
			],
			dateFilter: { column: 9, label: 'On date', visible: false },
			dateRange: { column: 9, label: 'Date range', visible: false },
			sortable: [
				{ column: 0 },
				{ column: 2 },
				{ column: 5, numeric: true },
				{ column: 6, numeric: true },
			],
			columns: [
				{key:'name',label:'Name',visible:true},{key:'description',label:'Description',visible:true},{key:'key',label:'Key',visible:false},
				{key:'types',label:'Post Types',visible:true},{key:'fields',label:'Field Group',visible:true},{key:'terms',label:'Terms',visible:true},
				{key:'revision',label:'Revision',visible:false},{key:'by',label:'By',visible:false},{key:'status',label:'Status',visible:true},
				{key:'date',label:'Date',visible:false},{key:'created',label:'Created At',visible:false},
			],
			settingsButton: document.getElementById('wpessential-taxonomy-table-settings'),
			settingsPanel: document.getElementById('wpessential-taxonomy-table-settings-panel'),
			defaultRowsToggle: document.getElementById( 'wpessential-taxonomy-show-default' ) as HTMLInputElement | null,
		} );
	}

	// Editor page opened for one taxonomy (?definition=<id>): load it, from the list if needed.
	const requested =
		bootstrap.view === 'editor'
			? new URL( window.location.href ).searchParams.get( 'definition' ) ??
			  ''
			: '';
	const openRequested = ( list: TaxonomyDefinition[] ): boolean => {
		const found = list.find( ( candidate ) => candidate.id === requested );
		if ( found ) {
			editDefinition( found );
			editorSafety?.acceptBaseline();
		}
		return found !== undefined;
	};
	if ( requested !== '' && ! openRequested( definitions ) ) {
		void run( async () => {
			await refresh();
			if ( ! openRequested( definitions ) ) {
				setNotice( 'That taxonomy no longer exists.', true );
			}
		} );
	}
	editorSafety?.acceptBaseline();
	traceBoot( 'before ready event' );
	window.dispatchEvent(
		new CustomEvent( 'wpessential:admin-ready', {
			detail: { surface: 'taxonomies', payload: bootstrap },
		} )
	);
	traceBoot( 'ready event dispatched' );
	root.dataset.wpessentialEnhanced = 'ready';
	traceBoot( 'ready' );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', boot, { once: true } );
} else {
	boot();
}

/** Post type key => label map printed by the PHP list. */
function postTypeLabels(): Record< string, string > {
	const raw = document.getElementById( 'wpessential-taxonomy-table' )?.dataset
		.wpessentialPostTypeLabels;
	try {
		const parsed: unknown = raw ? JSON.parse( raw ) : {};
		return parsed && typeof parsed === 'object' && ! Array.isArray( parsed )
			? ( parsed as Record< string, string > )
			: {};
	} catch {
		return {};
	}
}

function postTypeLinks(): Record<string,{label:string;url:string;count:number}> {
	const raw = document.getElementById( 'wpessential-taxonomy-table' )?.dataset.wpessentialPostTypeLinks;
	try { const value: unknown = raw ? JSON.parse( raw ) : {}; return value && typeof value === 'object' ? value as Record<string,{label:string;url:string;count:number}> : {}; } catch { return {}; }
}

function postTypeCell( keys: string[], taxonomyKey: string ): HTMLTableCellElement {
	const cell = document.createElement( 'td' ); cell.dataset.wpeColumn = 'types';
	for ( const [ index, key ] of keys.entries() ) {
		if ( index ) cell.append( document.createTextNode( ', ' ) );
		const item = postTypeLinks()[ key ];
		if ( ! item ) { cell.append( document.createTextNode( postTypeLabels()[ key ] ?? key ) ); continue; }
		const wrapper = document.createElement( 'span' ); wrapper.className = 'wpe-ui-link-tooltip';
		const tooltipId = `wpe-post-count-${taxonomyKey}-${key}`;
		const link = document.createElement( 'a' ); link.href = item.url; link.textContent = item.label; link.setAttribute( 'aria-describedby', tooltipId );
		const tip = document.createElement( 'span' ); tip.id = tooltipId; tip.setAttribute( 'role', 'tooltip' ); tip.textContent = `${item.count} ${item.count === 1 ? 'post' : 'posts'}`;
		wrapper.append( link, tip ); cell.append( wrapper );
	}
	return cell;
}
