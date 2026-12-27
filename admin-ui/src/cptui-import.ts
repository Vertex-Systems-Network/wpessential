import { bindJsonDraftImport, type ImportRequest } from './core/json-draft-import';

export function bindCptUiImport( trigger: HTMLButtonElement, request: ImportRequest, openEditor: ( id: string ) => void ): void {
	bindJsonDraftImport( trigger, {
		id: 'wpe-cptui-import',
		title: 'Import a Custom Post Type from CPT UI JSON',
		description: 'Paste a WPEssential registration JSON v1 or a CPT UI post type export. Validate and format the JSON here, then preview the mapped fields. Import creates a draft for you to review before publishing.',
		sourceLabel: 'CPT UI JSON source',
		validMessage: 'JSON syntax is valid. Preview import to check CPT UI field mapping.',
		readyMessage: 'JSON syntax is valid. Preview import to validate the CPT UI mapping.',
		formattedMessage: 'JSON formatted with 2 space indentation. Preview import to validate the CPT UI mapping.',
	}, request, openEditor );
}
