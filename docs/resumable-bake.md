# Full directional and reflection bake (resumable)
 
Run the same full-bake command from the repository root with Node 22.18+ and Chromium available:

```sh
BIRTHDAY_CHROME=/path/to/chromium node scripts/bake-lighting.mjs
```

The default timeout is 60 minutes **per phase**, not for the whole bake. Set
`BIRTHDAY_BAKE_TIMEOUT_MS` to a per-phase limit (1 minute to 2 hours). Reflection
capture groups default to four rooms; set `BIRTHDAY_BAKE_REFLECTION_GROUP_SIZE`
(1–8) for a smaller group if software rendering is memory-constrained.
`BIRTHDAY_CHROME_NO_SANDBOX=1` remains an explicit option for a sandboxed
automation environment that cannot start Chromium's own sandbox.

The source fingerprint covers all source files and authored assets, bake/helper
scripts, public assets, build configuration, lockfile, actual installed Three
and Vite package source, renderer identity, Node/platform, and hashed Vite
environment values. Generated probe/reflection outputs, the bake receipt, local
cache and temporary publication files are excluded. Source changes invalidate the
old checkpoint rather than mixing artifacts. The console timestamps and
`.bake-cache/<fingerprint>/run.log` show phase status.

1. Directional probe archive and embedded gallery lighting are compiled,
   validated, compressed and checkpointed before starting the gallery cubemap.
2. The gallery cubemap is rendered from those exact checkpoint trailer bytes.
3. Each selected reflection group is rendered in a fresh browser profile,
   checked for all six nonempty faces and expected sizes, and checkpointed.
4. The compact atlas is assembled from the exact validated individual row pixels.
   The expected directional layers and every compact/HD row must match the
   current room registry before publication.
5. Final asset files are replaced atomically one at a time. All prior generated
   files and receipt have checked backups; the receipt is the final commit
   marker. An interrupted publication is recovered automatically on the next
   full invocation, either recognizing the completed receipt or restoring the
   old assets. This is crash-recoverable, not a simultaneous cross-platform
   atomic directory exchange; do not deploy or run a selective bake against
   the same checkout while full publication is in progress.

Rerun the exact command after a timeout or interruption. The compiler skips
every valid checkpoint and recaptures a missing, damaged or mismatched artifact.
The local cache is ignored by Git; remove an obsolete fingerprint directory
when no bake is running. A live lock prevents concurrent full bakes in the
same checkout. Use separate checkouts for independent experiments.

After a completed bake:

```sh
node scripts/bake-receipt.mjs --verify
node --experimental-strip-types --test tests/bake-checkpoint.test.mjs
```

The probe archive and PNG formats are unchanged. The receipt verification,
numeric tests, real browser/device visual checks and normal release gate are
still required; the checkpoint is not a substitute for those.

The first full estate run used explicit NODE_ENV=development to keep Vite's effective environment stable across phase checkpoints. Later normalization and mismatch diagnostics were integrated without rerendering; the actual matching receipt digest and unchanged output hashes are recorded in runtime-only reconciliation provenance.
