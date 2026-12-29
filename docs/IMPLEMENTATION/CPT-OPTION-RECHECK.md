# CPT options from #1495

Inventory against cc5b8106f93b4f273ada35de86462fdaad50aa18. These are source review pointers. A token match cannot verify save, export or runtime parity.

| Historical identifier | Review point |
|---|---|
| cpt.compat.import_cpt_ui | CustomPostTypeCptUiImportHandler.php and cptui-import.ts |
| cpt.editor.template_lock | template_lock in CPT definition |
| cpt.expert.meta_box_callback | Registered provider, never raw code |
| cpt.rest.controller | rest_controller |
| cpt.rest.autosave_controller | rest_autosave_controller |
| cpt.rest.revisions_controller | rest_revisions_controller |
| cpt.rest.late_route_registration | late_route_registration |
| cpt.soft.labels_autogenerate | CustomPostTypeLabelPolicy.php |
| cpt.soft.effective_args_preview | CustomPostTypeDefinitionProjector.php |
| cpt.soft.url_preview | Check permalink preview with site rewrite settings |
| cpt.supports.custom_fields | custom-fields |
| cpt.supports.page_attributes | page-attributes |
| cpt.supports.post_formats | post-formats |
| cpt.supports.feature_args | cpt-support-arguments.ts |
| cpt.urls.rewrite_enabled | rewrite configuration |
| cpt.urls.rewrite_slug | rewrite_slug |

Run `python3 tools/audit/ui-option-coverage.py --pro-root ../wpessential-pro` with both checkouts. The projection lives in Free. Looking for Pro controls only in Free inflated the original backlog. A missing literal still needs alias and ownership review.
