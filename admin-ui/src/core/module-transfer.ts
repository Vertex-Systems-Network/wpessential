import { previewTransfer, readTransfer } from './transfer-json';

type Data = Record<string, unknown>;
type ModuleTransfer = { module: string; label: string; fields: readonly string[]; importDraft: ( record: Data ) => Promise<void> };

export function moduleTransfer( config: ModuleTransfer ) {
	const project = ( record: Data ): Data => Object.fromEntries( config.fields.map( key => [ key, record[ key ] ] ) );
	return {
		exportSaved( trigger: HTMLButtonElement, id: string, record: Data ) {
			const source = JSON.stringify( { version: 1, module: config.module, record: project( record ) }, null, 2 );
			previewTransfer( trigger, {
				id: config.module + '-json', filename: config.module + '-' + id + '.json',
				title: config.label + ' export', description: 'Saved revision only. Review for sensitive data before sharing.',
			}, source );
		},
		async importFile( file: File ) {
			if ( file.size > 2097152 ) throw new Error( 'Choose a JSON file under 2 MB.' );
			const value = readTransfer( await file.text(), config.label );
			if ( !value || value.module !== config.module || value.version !== 1 || !value.record
				|| typeof value.record !== 'object' || Array.isArray( value.record ) ) throw new Error( 'Expected a ' + config.label + ' JSON export.' );
			await config.importDraft( project( value.record as Data ) );
		},
	};
}
