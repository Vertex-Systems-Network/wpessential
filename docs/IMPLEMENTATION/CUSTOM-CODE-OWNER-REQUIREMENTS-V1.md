# Custom Code owner requirements V1

**Status:** Canonical product-requirements capture. These requirements describe expected user workflows; they do not prescribe the final technical design. Validate every implementation against current Free repository architecture and the linked AI-Native plan.

**Owner direction:** 2026-12-14.  
**Product owner:** Custom Code remains a Free WPEssential module.  
**Technical source of truth:** `CUSTOM-CODE-MODULE-AI-NATIVE-PLAN-V1.md`, the frozen schema/contract documents, and accepted architecture decisions.

## 1. Objective and rules

Build a complete, secure Custom Code management platform inside the existing product architecture. Users should be able to author, organize, review, activate/deactivate, target, and monitor code snippets from a consistent WordPress admin experience.

The implementation must:

- Reuse the existing CPT list and New/Edit UI contracts wherever they fit. Do not create a parallel listing/editor design.
- Store snippets in Free-owned custom tables through the existing migration and database services, not as CPT posts.
- Reuse existing services, security boundaries, design tokens, controls, hooks, breakpoint registration, and test infrastructure where suitable.
- Keep management, validation, target resolution, persistence, and execution as separate services.
- Treat the requirements as functional intent. Record architectural conflicts and choose a safe implementation with documented evidence.
- Avoid claiming execution support for a language or context until its runtime, isolation, validation, permissions, and recovery behavior are proven.

## 2. Discovery and architecture deliverables

Before expanding the module, inspect and record the current implementation and integration contracts for:

- CPT registration, listing table, column preferences, filters, bulk/row actions, statuses, and New/Edit builder.
- Shared sidebar, publishing/status, tags, revision/history, and author metadata.
- Fixed migrations, database adapter, table naming, repository, transaction and multisite scope.
- Existing Custom Code option, admin routes, code editor, sanitizer, frontend hooks, safe mode, and AI restrictions.
- Layout breakpoint registry, hook/module extension patterns, AJAX/REST, capability/nonce enforcement, and caching.
- Existing logging, error handling, package compatibility, test fixtures, documentation and release gates.

Required planning outputs:

1. Architecture discovery report.
2. Component reuse/extension/new-service matrix.
3. Requirements gap and risk analysis.
4. Technical architecture covering storage, repositories, editor, targeting, hook delivery, execution, libraries, API and security.
5. Database schema and migration plan.
6. Execution and targeting engine designs.
7. CPT UI mapping for list, New/Edit, sidebar, filters and bulk actions.
8. Security and recovery architecture.
9. Task breakdown with dependencies and acceptance criteria.
10. Dependency graph, test strategy and staged implementation roadmap.

The accepted technical plan determines which components are reused, extended or added. Do not duplicate existing behavior merely to satisfy a screen mockup.

## 3. Storage and lifecycle

Use dedicated Custom Code tables owned by the Free module and created through the existing fixed migration lifecycle. Do not use CPT posts or the Pro Custom Tables Builder for snippet storage.

The data model must support:

- Stable snippet IDs and shortcode keys.
- Name, description, language, source, priority, publication/execution status, lock flag, hook location, typed targeting rules, breakpoint IDs and author/timestamps.
- Reusable tags and snippet-tag relations.
- Immutable revisions with source/config snapshots, checksums, author, timestamp and reason.
- Indexed list/filter queries and network/site scoping.
- Safe upgrade, retry, backup and uninstall/retention conventions.

Publication status and execution activation are related but distinct concepts. Required lifecycle states are Active, Inactive, Draft and Trash; Locked is an independent protection state. Trash remains recoverable and is excluded from execution. A lock restricts content edits, duplication, trashing and activation changes until an authorized unlock.

Existing legacy option data and valid IDs must be preserved through a resumable, idempotent import. The import must keep the old option unchanged until verification, preserve unsupported/malformed PHP and unknown-language rows as inert raw data, and record only non-content checkpoint metadata in the per-site control option. No automatic import or runtime cutover may occur during plugin bootstrap.

## 4. Listing workspace

Reuse the existing CPT listing table UI. Make these columns available:

| Column | Default |
|---|---|
| Name | Visible |
| Description | Visible |
| Language | Visible |
| Priority | Visible |
| Devices | Hidden |
| Hook Location | Visible |
| Display On | Hidden |
| Shortcode | Visible |
| Tags | Hidden |
| By | Visible |
| Revisions | Hidden |
| Status | Hidden |
| Date | Visible |
| Created At | Hidden |

Reuse common search, sorting, pagination, column visibility, bulk selection, row actions, empty/loading/error states and keyboard behavior. Preferences must use the shared persistence pattern.

Provide counted status tabs: All, Active, Inactive, Draft, Locked and Trash. Counts must be consistent with the current filters and documented status semantics.

## 5. Bulk actions and filters

Bulk actions:

- Publish/Activate.
- Draft.
- Lock.
- Move to Trash.
- Deactivate.
- Duplicate.

Validate permissions and lock rules for every affected record. Duplicate creates a new ID and shortcode, starts as Draft, and does not copy revision identity.

Available filters:

- Date and date range.
- Priority.
- Devices.
- Display On.
- Hook Location.
- Language.

Date, Hook Location and Language are enabled by default. Multiple filters can be applied at once and update results through the existing shared filter/query framework. Validate dates, ranges and filter values on the server.

## 6. Languages and editor/runtime boundary

The editor language list must cover PHP, CSS, JavaScript, LESS, SASS/SCSS, XML, HTML, Python, C#, C++, .NET and Go.

Evaluate the existing editor first. Reuse it when it supports the required extension points; otherwise select a maintained editor that fits WordPress, accessibility, package-size and licensing constraints. Evaluate:

- Syntax highlighting, language-aware completion/suggestions and formatting.
- Find/replace/replace-all, line numbers, folding, bracket matching, indentation and diagnostics.
- Undo/redo, multiple cursors, keyboard shortcuts, full-screen mode and light/dark themes.
- WordPress APIs, functions, actions, filters, hooks, CSS and JavaScript guidance.

Editing support does not imply execution support. WordPress PHP and browser CSS/JS/HTML require different security and delivery designs; Python, C#, C++, .NET, Go and other languages need a separately approved external runtime/compiler or must remain authoring-only. Do not imply a runtime exists where it does not.

PHP execution remains disabled until a dedicated security ADR covers capabilities, isolation, fatal-error recovery, compatibility, safe mode and rollback. Unknown or unsupported legacy code remains preserved and inert.

## 7. Hook locations and delivery

Offer Header, Footer, Body and Content locations, each with Before and After placement. Map each placement to an actual WordPress action/filter or a documented delivery adapter.

Define ordering, priority, duplicate prevention, context availability, theme/plugin compatibility, caching and output safety. A location that cannot be represented accurately by the host must be rejected or shown unavailable with an explanation; do not silently remap it.

## 8. Display On targeting

Support targeting for:

- Selected Posts and Pages, all Posts, all Pages.
- Selected taxonomy/terms and all taxonomies.
- Entire website, Home, Blog, Author, Archive and Search pages.
- All admin areas or selected WordPress admin screens.
- When WooCommerce is active: Shop, Cart, Checkout, My Account, Order Thank You, Product, Product Category and Product Archive contexts.
- Extensible future rules: post types, categories, tags, authors, templates, roles, logged-in/logged-out users and custom URL conditions.

Selected post/page and taxonomy/term pickers use permission-checked AJAX search, initially show no more than three results, load more on search, and support multiple selections. Admin screen choices should be discovered from registered WordPress screens and searchable rather than hard-coded where possible.

Define a versioned targeting grammar with explicit AND/OR grouping and include/exclude rules. Validate every saved identifier and re-resolve it at runtime. Unknown or unavailable contexts fail closed. WooCommerce-specific choices appear only while the dependency is active.

## 9. Devices and breakpoints

Read active breakpoints dynamically from the Layout module. Allow multiple selections and store stable breakpoint identifiers, not copied/hard-coded widths. Changes to Layout configuration must be reflected by the Custom Code consumer.

Define per-language behavior. CSS can use validated media rules; browser-side JS can use responsive client checks. Server-rendered PHP cannot reliably know a visitor's viewport. Do not promise server-side device selection unless the implementation can enforce it correctly without unreliable user-agent guesses.

## 10. New/Edit screen

Use the same shared CPT New/Edit builder and sidebar contracts, driven by Custom Code configuration. Do not fork those screens.

Main content should include Name, Description, Language, editor, Priority, Hook Location, Display On, Devices and Shortcode. Reuse applicable sidebar sections for Status/Publish, Tags, Revisions, Priority, Visibility/Targeting and additional code settings.

Show only settings relevant to the selected language and targeting scope. Preserve common save, validation, dirty-state, error, accessibility and navigation behavior.

## 11. Tags

Support creating multiple tags, searching/reusing existing tags, selecting multiple tags, assigning/removing tags and filtering the list by tags. Use the shared tagging architecture if one exists; otherwise use the frozen scoped Custom Code tag/relation tables and module-owned repository. Enforce normalized uniqueness within the proper site/network scope.

## 12. WordPress code library

Build an extensible, searchable Code Library with categories such as:

- WordPress Core, Actions & Hooks, Filters.
- Custom Post Types, Taxonomies, User Management and Roles/Capabilities.
- Admin and Frontend customization, Database, REST API and AJAX.
- Shortcodes, WooCommerce, Performance, Security and SEO.
- Theme/Plugin development and Gutenberg/Block Editor.

Each entry needs category, language, code preview, description, usage, dependencies, compatibility and provenance. Users can search/filter, preview, import into Custom Code, favorite and save entries.

Design for indexed external knowledge sources/repositories and official documentation first; do not scrape or republish arbitrary internet code. Track licenses, attribution, source URL/version, compatibility and deprecation. Validate imported examples for security and mark any unsupported execution inert. The library must be removable and maintainable without binding runtime behavior to a remote source.

## 13. Shortcodes

Generate a stable unique shortcode key for compatible snippets, display it, and provide copy support. Use a documented form such as `[custom_code id="…"]`. Enforce snippet permissions/status, language capability and targeting rules at invocation. Prevent duplicate output and reject unsupported languages/contexts. Do not execute arbitrary code merely because the shortcode is rendered.

## 14. Recommended operational features and AI

Evaluate and phase code validation, diagnostics/error logs, revision diff/rollback, JSON import/export with dry-run conflict report, execution preview, conflict/dependency detection, advanced conditions, execution logs, safe mode and REST API.

Prepare an AI Code Assistant architecture for later: natural-language draft generation, explanation, error/optimization suggestions, hook discovery, deprecation/security checks and documentation generation. AI-generated code is a proposal only: static validation, impact preview, explicit user approval and an auditable apply action are required. AI must not bypass capabilities, policies or execution controls.

## 15. Security and execution architecture

Security is part of the initial design. Define:

- Role/capability checks, input validation and nonce-protected AJAX/REST actions.
- Secure activation/deactivation, edit locks, authorization and immutable revisions.
- Output safety, language-specific validation and production-safe diagnostics.
- Execution isolation for external runtimes, error/log handling and fatal-error recovery.
- Safe Mode, duplicate execution protection, dependency checks and rollback.
- Library provenance/licensing/security checks and import validation.
- Caching/performance limits and fail-closed behavior.

Keep the execution engine separate from management UI and data access. Do not expose arbitrary SQL/DDL or direct privileged execution to UI, REST, CLI, library imports or AI.

## 16. AI-Native development workflow

Deliver work in reviewable milestones:

1. **Discovery:** inspect the live repository and publish the architecture/component reuse report.
2. **Architecture:** finalize data, repository, execution, targeting, editor, library, API and security contracts.
3. **Planning:** publish tasks, dependencies, files, acceptance criteria, test needs and rollback.
4. **Implementation:** inspect the current code, plan each bounded change, implement, add requested automated tests, run them, fix failures and update docs.
5. **Validation:** verify architecture, storage/migrations, UI, security, integration, compatibility, performance and regressions after each milestone.
6. **Integration:** finish technical/user/API docs, migration/recovery instructions, packaging and deployment requirements.

Do not claim a milestone complete until its defined evidence and exact-head CI gates pass.

## 17. Acceptance and implementation status

The module is accepted only when:

- Shared CPT list/New/Edit components are demonstrably reused.
- Data is in Free-owned scoped tables with retry-safe migration, resumable import, digest/count verification and recoverable rollback.
- Legacy data remains preserved; unsupported PHP/unknown languages are inert.
- Status, locks, counts, filters, targeting, breakpoint behavior, tags and revisions follow documented contracts.
- Editor/runtime support is stated accurately per language.
- Hook and target behavior is covered in WordPress runtime/browser evidence with duplicate prevention.
- Permissions, nonce checks, security, safe mode, library provenance and failure recovery are verified.
- Package/upgrade compatibility and all required exact-head workflows pass.

This document records requirements, not completion. Current implementation status is maintained in the AI-Native plan and linked issue. At document creation, the empty-table migration and scoped persistence repository are implemented; the import preflight is under review; resumable import, UI convergence, targeting/runtime expansion, library and AI features remain pending.
