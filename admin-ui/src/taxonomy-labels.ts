// Persistence and import adapter only. Shared schema/binder owns all label presentation.
import { bindTaxonomyCptUiImportCommit } from './taxonomy-cptui-import-commit';
import { bindTaxonomyCptUiPreview } from './taxonomy-cptui-preview';

type RecordValue = Record< string, unknown >;

type LabelEditorPayload = {
	automatic_labels?: boolean;
	labels?: Record< string, string >;
};

let loadedAutomaticLabels: boolean | undefined;
let loadedHadLabels = false;

function isRecord( value: unknown ): value is RecordValue {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

function labelInputs(): HTMLInputElement[] {
	return Array.from(
		document.querySelectorAll< HTMLInputElement >(
			'[data-wpessential-taxonomy-label-field]'
		)
	);
}

function automaticLabelsInput(): HTMLSelectElement | null {
	const input = document.getElementById( 'wpessential-taxonomy-automatic-labels' );
	return input instanceof HTMLSelectElement ? input : null;
}

function labelKey( input: HTMLInputElement ): string {
	return input.dataset.wpessentialTaxonomyLabelField ?? '';
}

export function collectTaxonomyLabels(): LabelEditorPayload {
	const labels: Record< string, string > = {};
	for ( const input of labelInputs() ) {
		const key = labelKey( input );
		const value = input.value.trim();
		// Text generated from the names is left out: WordPress writes it itself.
		if ( key !== '' && value !== '' && input.dataset.wpeAuto !== '1' ) {
			labels[ key ] = value;
		}
	}

	const result: LabelEditorPayload = {};
	const automatic = automaticLabelsInput()?.value !== 'false';
	if ( loadedAutomaticLabels !== undefined || automatic === false ) {
		result.automatic_labels = automatic;
	}
	if ( Object.keys( labels ).length > 0 || loadedHadLabels ) {
		result.labels = labels;
	}
	return result;
}

export function setTaxonomyLabels( payload: RecordValue ): void {
	loadedAutomaticLabels =
		typeof payload.automatic_labels === 'boolean'
			? payload.automatic_labels
			: undefined;
	loadedHadLabels = isRecord( payload.labels );

	const automatic = automaticLabelsInput();
	if ( automatic ) {
		automatic.value = loadedAutomaticLabels === undefined ? '' : String( loadedAutomaticLabels );
	}

	const labels = isRecord( payload.labels ) ? payload.labels : {};
	for ( const input of labelInputs() ) {
		const value = labels[ labelKey( input ) ];
		input.value = typeof value === 'string' ? value : '';
		// Hydrated values came from the saved `labels` override map. Mark them as
		// authored before the shared binder's initial sync so it does not drop them.
		input.dataset.wpeAuto = typeof value === 'string' && value.trim() !== '' ? '0' : '1';
	}

	const details = document.getElementById( 'wpessential-taxonomy-labels' );
	if ( details instanceof HTMLDetailsElement ) details.open = false;
}

export function resetTaxonomyLabels(): void {
	loadedAutomaticLabels = undefined;
	loadedHadLabels = false;
	const automatic = automaticLabelsInput();
	if ( automatic ) {
		automatic.value = '';
	}
	for ( const input of labelInputs() ) {
		input.value = '';
		input.dataset.wpeAuto = '1';
	}
	const details = document.getElementById( 'wpessential-taxonomy-labels' );
	if ( details instanceof HTMLDetailsElement ) {
		details.open = false;
	}
}

export function bindTaxonomyLabelImports(): void {
	bindTaxonomyCptUiPreview();
	bindTaxonomyCptUiImportCommit();
}
