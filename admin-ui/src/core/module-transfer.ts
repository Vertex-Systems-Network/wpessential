import { previewTransfer, readTransfer } from './transfer-json';

type Data = Record<string, unknown>;
type ModuleTransfer = { module: string; label: string; fields: readonly string[] };

export function moduleTransfer( config: ModuleTransfer ) {
	const project = ( record: Data ): Data => Object.fromEntries( config.fields.map( key => [ key, record[ key ] ] ) );
	return {
		exportBatch( trigger: HTMLButtonElement, records: Data[] ) {
			const source = JSON.stringify( { version: 1, module: config.module, records: records.map( project ) }, null, 2 );
			if ( source.length > 2097152 ) throw new Error( 'Select fewer records to stay within the import limit.' );
			previewTransfer( trigger, {
				id: config.module + '-batch', filename: config.module + '-batch.json',
				title: config.label + ' export', description: 'Saved revisions only. Review for sensitive data before sharing.',
			}, source );
		},
		exportSaved( trigger: HTMLButtonElement, id: string, record: Data, email?: ( dialog: HTMLDialogElement, actions: HTMLElement ) => void ) {
			const source = JSON.stringify( { version: 1, module: config.module, record: project( record ) }, null, 2 );
			previewTransfer( trigger, {
				email, id: config.module + '-json', filename: config.module + '-' + id + '.json',
				title: config.label + ' export', description: 'Saved revision only. Review for sensitive data before sharing.',
			}, source );
		},
		parse( source: string ) {
			const value = readTransfer( source, config.label );
			if ( !value || value.module !== config.module || value.version !== 1 || !value.record
				|| typeof value.record !== 'object' || Array.isArray( value.record ) ) throw new Error( 'Expected a ' + config.label + ' JSON export.' );
			return project( value.record as Data );
		},
	};
}
