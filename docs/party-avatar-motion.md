# Remote avatar motion and mobile detail

Remote avatar animation uses the existing native pose, seated flag, phone epoch and activity values. No camera video, face tracking, additional gesture messages or user controls are introduced.

- Independent head pivot and paired-eye blink group support subtle gaze toward a raised handset, hub/console, reaching or drinking. Blink is deterministic cosmetic animation; no new animated texture.
- Distance-driven stride, damped velocity and alternating knee bend produce a smoother walk and settle when the player stops. Restrained torso sway is centred at the chest and shoulder seams remain aligned.
- Phone and cup transforms follow the actual animated wrist in avatar-local space rather than floating at fixed coordinates. The independent read-only phone texture, epoch and disposal rules remain unchanged.
- Large network corrections suppress walking, teleports snap body position/yaw and reset gait, and a stale peer settles transient gestures and closes/clears its mirror while retaining its last seated posture. Native seat-claim authority is unchanged.
- Mobile geometry uses fewer radial/profile segments and a 256×64 name texture versus desktop 512×128, without adding draw calls. The native unaccessorized avatar is 23 meshes, 2,160 vertices and 2,936 triangles on mobile vs 23 meshes, 3,278 vertices and 4,894 triangles on desktop.

`node --test tests/avatar-motion.test.mjs tests/party-avatar.test.mjs tests/party-revisions.test.mjs` verifies bounded gait, deterministic blink, wrist anchors, exact seated joints, stale phone privacy, teleport/yaw/reset, mobile detail budgets, and pre-existing receiver revision/disposal behavior. The actual renderer/browser check remains separate from these native geometry and math tests.

The lightweight actual actor check, `node scripts/check-avatar-actor.mjs` (add `--mobile` for the Android user-agent), uses a fresh Chromium profile, loopback port and Vite cache. It renders the native avatar with actual WebGL in a small synthetic scene, verifies mesh/vertex/triangle budgets, walking knees/head turns/blink, seated pose and wrist placement, and passes a generated cyan JPEG through the real mirror decoder/canvas. It then checks immediate stale clearing, rejection of old frames, teleport reset and preservation of the local handset source on disposal. No complete mansion, external party connection, external image or user media is loaded. Set `BIRTHDAY_CHROME` and, only where required by the execution environment, `BIRTHDAY_CHROME_NO_SANDBOX=1`.
