import { mountEditor } from './editor-panels';
import { builderListing, registrationListing } from './builder-listing';
import { bindBuilderWorkspace } from './builder-workspace';
import { editorSession } from './editor-session';
import { bindEditorWorkflow, editorRunner } from './editor-workflow';
import { enhanceTable } from './table';
import { builderRead, builderRequest } from './builder-request';
import { builderAllows } from './builder-registry';

/** Host callbacks are trusted code, never read from stored module settings. */
function bindListing( table: HTMLTableElement, definition: Parameters<typeof builderListing>[0] ): void {
	enhanceTable( table, builderListing( definition ) );
}

function bindRegistration( table: HTMLTableElement, ...args: Parameters<typeof registrationListing> ): void {
	enhanceTable( table, registrationListing( ...args ) );
}

/** Reuse the same implementations for bundled builders and compatible add-ons. */
export const builderV1 = Object.freeze( {
	version: 1, mountEditor, bindListing, bindRegistration, bindBuilderWorkspace, editorSession,
	bindEditorWorkflow, editorRunner, builderAllows, builderRead, builderRequest,
} );
