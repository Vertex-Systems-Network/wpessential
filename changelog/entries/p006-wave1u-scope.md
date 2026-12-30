# P-006 Wave 1U fixture detection

- Include the exact approved FP-90 SQL and JSON paths and .gitattributes in the latest-change gate. Preserve all snapshot, candidate identity, preflight and migration assertions. Disposable CI only.
- Verify the A1 source, run and artifact independently of the historical report format. Pin the original report bytes and SQL size without modifying the candidate or its semantic snapshot.
- Inspect the restored snapshot before plugin loading. Keep SQL and HTTP probes active and boot the actual pair in fresh upgrade and settled processes.
- Distinguish the exact existing-ledger initialization query from replay. Require identical settled schema and rows, no migration writes and no other DDL.
- Integrate current Free main for architecture validation. Compare all Wave 1U scripts and fixtures to the historical source before replaying the exact pre-split package pair. This exercise does not certify today's product builds.
- Feed the changed-path list directly to grep so early matches on a large merge cannot cause a broken pipe and skip the fixture jobs.

- Restrict historical replay to PR #1426 and require a five-minute terminal aggregate for all in-scope evidence jobs.
- Apply the 18-minute disposable job limit to FP-89 and FP-90 as well as FP-86. Label the terminal evidence check for review.
