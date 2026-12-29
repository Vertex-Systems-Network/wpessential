# Custom Code priority range filter

- Extend the shared admin list table with opt-in bounded numeric range filters; tables without range configuration keep their current behavior.
- Replace the Custom Code exact-priority presets with a min/max range mapped to the existing bounded `priority_min` and `priority_max` list API inputs.
- Expose the range through shared Screen Options and validate limits/order before submitting.
- Add WordPress browser coverage for the priority-range request payload.
- Repair the durable checkpoint size found by the initial exact-head architecture/smoke gate; local typecheck, lint, build and package CLI checks pass.
- No persistence, snippet source, execution, cutover, or lifecycle write behavior changes.
