/** Return interactive definition controls without a meaningful associated description. */
export async function missingBuilderOptionDescriptions(form) {
  return form.locator('input:not([type="hidden"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="search"]), select, textarea').evaluateAll((controls) => {
    const hasDescription = (control) => {
      const ids = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      return ids.some((id) => {
        const node = document.getElementById(id);
        if (!node || !(node.textContent || '').trim() || node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
        if (node.matches('[role="status"], [data-wpessential-taxonomy-inheritance-state], [data-wpessential-taxonomy-label-state], [data-wpessential-taxonomy-provider-state]')) return false;
        return node.classList.contains('wpe-ui-builder-option-description')
          || node.matches('.description, .wpe-ui-field__help, [role="tooltip"]');
      });
    };

    return controls.filter((control) => !hasDescription(control)).map((control) => ({
      id: control.id,
      name: control.getAttribute('name'),
      label: Array.from(control.labels || []).map((label) => label.textContent.trim()).join(' '),
    }));
  });
}
