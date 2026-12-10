import { bindAutofill, CPT_LABEL_TEMPLATES, TAXONOMY_LABEL_TEMPLATES, type LabelTemplates } from './autofill';

// Screen adapters supply only data. Markup, label visibility and regeneration share this binder.
const templateSets: Record<string, LabelTemplates> = { cpt: CPT_LABEL_TEMPLATES, taxonomy: TAXONOMY_LABEL_TEMPLATES };
export function bindBuilderLabels( form: HTMLFormElement ): void {
	if ( form.dataset.wpeLabelsBound === '1' || ! form.dataset.wpeLabelConfig ) return;
	let raw: unknown;
	try { raw = JSON.parse( form.dataset.wpeLabelConfig ); } catch { return; }
	if ( ! raw || typeof raw !== 'object' ) return;
	const config = raw as Record<string, unknown>;
	if ( ! [ 'plural', 'singular', 'automatic', 'hierarchical', 'templates' ].every( ( key ) => typeof config[ key ] === 'string' ) ) return;
	const get = ( key: string ): Element | null => form.querySelector( '#' + CSS.escape( config[ key ] as string ) );
	const plural = get( 'plural' );
	const singular = get( 'singular' );
	const automatic = get( 'automatic' );
	const hierarchical = get( 'hierarchical' );
	const templates = templateSets[ config.templates as string ];
	if ( ! ( plural instanceof HTMLInputElement ) || ! ( singular instanceof HTMLInputElement ) || ! ( automatic instanceof HTMLSelectElement ) || ! ( hierarchical instanceof HTMLInputElement ) || ! templates ) return;
	form.dataset.wpeLabelsBound = '1';
	bindAutofill( {
		form, plural, singular, templates, preserveExplicit: true, showState: true,
		enabled: () => automatic.value !== 'false',
		generates: ( input ) => {
			const family = input.dataset.wpeLabelGeneration ?? 'common';
			return automatic.value !== 'false' && ( family === 'common' || ( family === 'hierarchical' && hierarchical.checked ) || ( family === 'flat' && ! hierarchical.checked ) );
		},
		labels: () => Array.from( form.querySelectorAll<HTMLInputElement>( '[data-wpe-label-key]' ) ).map( ( input ) => ( { input, key: input.dataset.wpeLabelKey ?? '' } ) ),
	} );
}
