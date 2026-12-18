/** A later request or edit invalidates all earlier responses, including A → B → A edits. */
export function importPreviewGuard( source: HTMLTextAreaElement, target: () => string = () => '' ) {
	let generation = 0;
	const invalidate = (): void => { generation++; };
	source.addEventListener( 'input', invalidate );
	return {
		invalidate,
		begin() {
			const version = ++generation;
			const value = source.value;
			const identity = target();
			return { value, current: () => generation === version && source.value === value && target() === identity };
		},
	};
}
