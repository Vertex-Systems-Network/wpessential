import { registrations } from './builder-config';
import { bindBuilderWorkspace } from './builder-workspace';
import { bindLevels } from './levels';
import { bindWizard } from './wizard';

/** Existing registrations post through their nonce-protected override adapter. */
export function bindExistingEditor( root: HTMLElement, prefix: 'cpt' | 'taxonomy' ): boolean {
 const form = root.querySelector<HTMLFormElement>( 'form[data-wpe-existing-editor]' );
 if ( ! form ) return false;
 const id = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-id' );
 if ( id ) id.value = 'existing-registration';
 bindLevels( prefix );
 bindBuilderWorkspace( form, registrations[ prefix ] );
 bindWizard( form, { prefix } );
 const save = form.querySelector<HTMLButtonElement>( '#wpessential-' + prefix + '-save' );
 if ( save ) save.textContent = 'Save changes';
 root.dataset.wpessentialEnhanced = 'ready';
 return true;
}
