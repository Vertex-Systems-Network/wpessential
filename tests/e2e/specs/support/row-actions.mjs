/** Click a table row action through the intended Name-cell hover interaction. */
export async function clickRowAction(row, label) {
	await row.locator('[data-wpe-column="name"]').hover();
	await row.getByRole('button', { name: label, exact: true }).click();
	// Trash and permanent deletion deliberately hold the busy state while the user confirms.
	if ( label === 'Trash' || label === 'Delete permanently' ) return;
	// A lifecycle action can finish rendering its refreshed row just before the page's
	// async busy guard is released. Wait for that operation before issuing another action.
	await row.page().waitForFunction(() => {
		const root = document.querySelector('#wpessential-admin-root, #wpessential-taxonomy-root');
		return !root?.hasAttribute('aria-busy');
	});
}
