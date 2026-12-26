# Safe saved-position recovery

The normal save format is unchanged. Walking saves retain the actual world
position, floor and yaw. Legacy version 2 cinema coordinates are converted,
version 3 positions receive the original hall relocation offset, and version
4 / explicit wing flags preserve access to the original L1 room.

At startup, the saved point is decoded and checked against the same floor,
campus boundaries, gate/door predicates and furniture collisions that native
walking uses. A saved upper gallery or cinema position must still be on a
reachable floor; an old cabin pose resumes at the actual startup lift level
instead of inventing a suspended floor. L1 is warmed off-scene for up to 12
seconds so its real colliders can be checked before placing the camera. The
normal lazy loading/caching policy remains unchanged.

If the saved point is invalid, the game restores the established native
foyer anchor (18, 18.25), on the ground floor. If a future furnishing blocks
that anchor, only a validated nearby point within the existing 0.9 m
standing-exit search in the foyer may be used. A saved, authorized L1 room
whose geometry or standing point is unavailable instead uses its checked
native landing. If no safe fallback exists, startup reports an error rather
than positioning the camera inside a wall or off the estate.

Current walking autosave continues to exclude sitting, the elevator,
speaker-gallery service area, and photo/device interactions; seat bookmarks
are unchanged and are not standing poses. This policy prevents old service
locations from loading behind a closed access door.

Focused tests:
```sh
node --experimental-strip-types --test tests/save-resume.test.mjs tests/navigation-model.test.mjs tests/lazy-room.test.mjs tests/collision-grid.test.mjs tests/exploration-model.test.mjs
```

## Runtime-only bake receipt provenance

- Base source snapshot: `16891f`. Prior receipt SHA-256: `d98678fc9ea3cbcb4c7118b1ceda5d5658c3ab8a904d5ae01431870b37e04cc4`.
- All 53 generated assets were checked byte-for-byte by SHA-256 and size; output manifest digest: `29c97b228ed50d7610d0f662d3534a71605183dae2a349b26d84de9703a64360`.
- Inputs 327 → 328. Only the six runtime input paths below changed. No new asset bake or capture was run.
- This receipt refresh binds previously verified baked output to runtime-only source changes. New receipt SHA-256: `d0e476459c942bfb9c0925ec2b970e7f6396f663a4ab8451616deb76a72ca3c2`.

| Runtime input | Before SHA-256 | After SHA-256 |
|---|---|---|
| `src/house.ts` | 9b25dba3900c2a56d7f2389ef51901f4481e401e9ccb1ef745a721511f993692 | 2bacfa174729d4ab8f0e22a80c843b3dd899badadc9b6af15101260e398ce88e |
| `src/rooms/lazy-room.ts` | 1f017814aca2ebb1fac24b1e6258e43991714290e3c0e59c165b566d1ee0e409 | 05e4b5b11c2c74bd0a5dcc2e5c42ee85bafc9a292cb56ca630e16fb7ddd879a0 |
| `src/rooms/mansion/archive.ts` | 4f09879ff8a76617b97ecf62e2c1dd880a741c4c3083e3a0646f344880db425d | 832e79ba614aac2e0c6ed3ec1624c6f0eab29475398646c0771f178d2d7b8dfb |
| `src/rooms/mansion/index.ts` | 839dd19f52b53624316ec5bf60f7b8bce09f99a6d8b9ae5bb846541179e73a50 | 9f422fc35386052960f8840a30da6d8acabf5dff1a5f322f377a5ae632cfaa2c |
| `src/rooms/resume-position.ts` | new file | 507347341aa263c99f6aaf606c3775149bf03626c917d553520713b50ab8d32a |
| `src/rooms/runtime.ts` | bc8dd0aa1df608bd538117e4b3010f388a3054ebf10d334bbf775cfd75362a93 | feb748389d7a9e7f41df1500906e2d7a0bde6eaa666b6a96219fd7b4729f4229 |

Retained exact previously baked files; only runtime save decoding/validation, native collision predicate factoring, off-scene lazy-room readiness and startup camera placement changed. No authored geometry, fixture, capture location, compiler or material changes. This refresh binds existing validated assets to a runtime-only source revision; it is not a new bake.
