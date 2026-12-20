interface Report {
	valid: boolean;
	issues: ReadonlyArray<{ severity: string; message: string }>;
	effective_args?: unknown;
}

export function clearReport( prefix: string ): void {
	const report = document.getElementById( 'wpessential-' + prefix + '-validation' );
	if ( report instanceof HTMLElement ) {
		report.hidden = true;
		report.classList.remove(
			'notice',
			'notice-error',
			'notice-warning',
			'notice-success'
		);
	}
}

export function renderReport( prefix: string, report: Report ): void {
	const container = document.getElementById( 'wpessential-' + prefix + '-validation' );
	if ( ! ( container instanceof HTMLElement ) ) {
		return;
	}
	const summary = container.querySelector(
		'[data-wpessential-' + prefix + '-validation-summary]'
	);
	const issues = container.querySelector(
		'[data-wpessential-' + prefix + '-validation-issues]'
	);
	if (
		! ( summary instanceof HTMLElement ) ||
		! ( issues instanceof HTMLElement )
	) {
		return;
	}

	issues.replaceChildren();
	for ( const issue of report.issues ) {
		const item = document.createElement( 'li' );
		const severity = issue.severity.replaceAll( '_', ' ' );
		item.textContent = `${ severity }: ${ issue.message }`;
		item.setAttribute( 'data-wpessential-' + prefix + '-validation-severity', issue.severity );
		issues.append( item );
	}

	const warningCount = report.issues.filter(
		( issue ) => issue.severity !== 'blocked'
	).length;
	if ( report.valid ) {
		summary.textContent =
			warningCount === 0
				? 'Validation passed. No blocking issues found.'
				: `Validation passed with ${ warningCount } warning or informational item(s).`;
	} else {
		const blockedCount = report.issues.filter(
			( issue ) => issue.severity === 'blocked'
		).length;
		summary.textContent = `Validation blocked by ${ blockedCount } issue(s). Resolve them before saving.`;
	}

	const argsWrap = container.querySelector< HTMLElement >(
		'[data-wpessential-' + prefix + '-effective-args-wrap]'
	);
	const args = container.querySelector< HTMLElement >(
		'[data-wpessential-' + prefix + '-effective-args]'
	);
	if ( argsWrap && args ) {
		argsWrap.hidden = report.effective_args == null;
		args.textContent =
			report.effective_args == null
				? ''
				: JSON.stringify( report.effective_args, null, 2 );
	}

	container.hidden = false;
	container.classList.add( 'notice' );
	container.classList.toggle( 'notice-error', ! report.valid );
	container.classList.toggle(
		'notice-warning',
		report.valid && report.issues.length > 0
	);
	container.classList.toggle(
		'notice-success',
		report.valid && report.issues.length === 0
	);
}
