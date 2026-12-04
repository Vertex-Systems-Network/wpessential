/** Click a table row action through the intended Name-cell hover interaction. */
export async function clickRowAction(row, label) {
	await row.locator('[data-wpe-column="name"]').hover();
	await row.getByRole('button', { name: label, exact: true }).click();
}
