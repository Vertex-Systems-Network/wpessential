import { ajax } from './ajax';

export function promptProposal( dialog: HTMLDialogElement, mode: string, create: ( text: string ) => HTMLButtonElement ) {
	const intro = document.createElement( 'p' );
	intro.textContent = 'Only the prompt below will be sent to your configured WordPress AI provider. Charges may apply. Do not include secrets. Review generated code before use.';
	const prompt = document.createElement( 'textarea' );
	prompt.rows = 6;
	prompt.style.width = '100%';
	prompt.maxLength = 6000;
	prompt.setAttribute( 'aria-label', 'Prompt to send' );
	prompt.value = 'Return only ' + mode + ' source without Markdown, tags around scripts or styles, or explanations. My requirement: ';
	const send = create( 'Send prompt and generate' );
	const status = document.createElement( 'p' );
	status.setAttribute( 'role', 'status' );
	const output = document.createElement( 'textarea' );
	output.readOnly = true;
	output.hidden = true;
	output.style.width = '100%';
	output.rows = 12;
	output.setAttribute( 'aria-label', 'Generated proposal' );
	const select = create( 'Select proposal for copying' );
	select.hidden = true;
	select.onclick = () => { output.focus(); output.select(); };
	send.onclick = async () => {
		const text = prompt.value;
		if ( !text.trim() || new Blob( [ text ] ).size > 8192 ) {
			status.textContent = 'Provide a prompt up to 8 KiB.';
			return;
		}
		prompt.readOnly = true;
		send.disabled = true;
		output.hidden = true;
		select.hidden = true;
		status.textContent = 'Generating a proposal…';
		try {
			const result = await ajax<{text?:string;error?:string}>( 'custom-code.editor', { operation: 'generate', prompt: text, confirmed: true } );
			if ( !dialog.open ) return;
			if ( !result.text ) throw new Error( result.error ?? 'No suggestion returned.' );
			output.value = result.text;
			output.hidden = false;
			select.hidden = false;
			status.textContent = 'Review before copying. The proposal has not been saved or executed.';
		} catch ( error ) {
			status.textContent = error instanceof Error ? error.message : 'Generation failed.';
		} finally {
			prompt.readOnly = false;
			send.disabled = false;
		}
	};
	dialog.append( intro, prompt, send, status, output, select );
	prompt.focus();
}
