import { ajax } from './ajax';
import type { Preview, RevisionAdapter } from './builder-history';
import { confirmDialog } from './dialog';

type Snapshot = Record<string, unknown>;
type Entry = { revision_no: number | string; created_at: string; reason: string; author_id?: number | string };
const route = 'custom-code.editor';
const fields = [ 'name', 'description', 'language', 'priority', 'hook_location', 'breakpoint_ids', 'display_rules', 'organization', 'review', 'source_code' ];

function snapshot( data: Snapshot, id: string, revision: number ): Preview {
	if ( data.id !== id || Number( data.revision_no ) !== revision ) throw new Error( 'The saved revision changed. Reload before comparing.' );
	return {
		revision, status: String( data.status ), dependencies: [],
		payload: Object.fromEntries( fields.map( key => [ key, data[ key ] ] ) ),
	};
}

export function snippetRevisions( dirty: () => boolean, restored: () => void, canRestore = () => true ): RevisionAdapter {
	return {
		help: 'Compare saved versions with the current revision. Restoring creates an inactive draft and keeps earlier versions.',
		restoreLabel: 'Restore as draft',
		list: async ( { id, expected_revision }, before ) => {
			const { items } = await ajax<{ items: Entry[] }>( route, { operation: 'history', id, before: before ?? undefined } );
			const last = Number( items[ items.length - 1 ]?.revision_no );
			return {
				can_restore: canRestore(), next_before: items.length === 30 && last > 1 ? last : null,
				items: items.map( entry => {
					const revision = Number( entry.revision_no );
					if ( !Number.isSafeInteger( revision ) || revision < 1 || revision > expected_revision ) throw new Error( 'Reload the latest snippet revision.' );
					return { revision, status: entry.reason, author: entry.author_id ? 'User #' + entry.author_id : 'Unknown', saved_at: entry.created_at + ' UTC' };
				} ),
			};
		},
		preview: async ( identity, number ) => {
			const { id, expected_revision } = identity;
			const read = ajax<Snapshot>( route, { operation: 'read', id } );
			const [ current, previous ] = await Promise.all( [
				read, number === expected_revision ? read : ajax<Snapshot>( route, { ...identity, operation: 'compare', number } ),
			] );
			return { selected: snapshot( previous, id, number ), current: snapshot( current, id, expected_revision ) };
		},
		confirm: number => {
			if ( dirty() ) throw new Error( 'Save or reset your unsaved edits before restoring.' );
			return confirmDialog( { title: 'Restore revision ' + number + '?', message: 'This will stop active output and create a new draft.', confirmLabel: 'Restore draft', tone: 'danger' } );
		},
		restore: async ( identity, number ) => {
			const result = await ajax<Snapshot>( route, { ...identity, operation: 'restore', number, confirmed: true } );
			if ( result.id !== identity.id || result.status !== 'draft' ) throw new Error( 'Reload to verify the latest revision.' );
			return Number( result.revision_no );
		},
		restored,
	};
}
