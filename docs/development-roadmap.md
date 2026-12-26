# Birthday Mansion — 500-improvement master roadmap

**Repository:** pidailey/birthday • Three.js / TypeScript / WebGPU and WebGL2
**Goal:** highest practical visual fidelity, stability, immersion, and meaningful extensions, while preserving the existing mansion, game logic, multiplayer, and mobile performance.

Ranks 1–100 retain the original broad priority list. Ranks 101–500 add implementation-level ideas and new features, grouped from high to moderate value. Some later tasks implement earlier broad goals; they are deliberately specific rather than 500 separate massive features. This is a proposed backlog, not a statement that every item is missing or already implemented. Check existing systems before each task. Benchmark, test, and commit coherent verified changes directly to main. For mobile, prefer matching baked results over expensive new live effects.

## 01 | S-tier — Fundamental game-changing upgrades (1–20)

1. Eliminate remaining iOS/Android GPU resets and memory-related crashes.
2. Room-specific baked global illumination with multiple diffuse bounces and color bleeding.
3. Higher-resolution spatially adaptive light probes for detailed indoor lighting.
4. True room-specific reflection probes with parallax correction throughout the house.
5. Physically accurate materials using calibrated metal, glass, wood, stone and fabric properties.
6. Adaptive resolution and GPU frame-time quality scaling without sudden visual changes.
7. Stable temporal antialiasing or equivalent high-quality edge smoothing.
8. More realistic indirect lighting, contact occlusion and grounded objects.
9. Cinematic HDR exposure, calibrated light intensities and tone mapping.
10. Proper soft area-light appearance from large windows, lamps and luminous panels.
11. Fully reliable multiplayer reconciliation, including reconnects and late joiners.
12. Seamless room streaming and asset unloading to reduce peak memory.
13. Intelligent GPU texture budgets and per-device compressed textures.
14. Detailed architectural glass with convincing thickness, edges, absorption and Fresnel.
15. Auditorium film-quality lighting, acoustic finishes and architectural shadows.
16. Speaker Gallery industrial-grade machinery, cables, valves, controls and metalwork.
17. AV control-room studio-quality materials, instrument displays and task lighting.
18. Spatial audio occlusion, reflections and room-to-room sound transmission.
19. Sustained 60 FPS on capable hardware and stable 30 FPS on weaker phones.
20. Actual-browser regression tests for entering rooms, media, phones and multiplayer.

## 02 | A+ tier — Major visual and technical upgrades (21–40)

21. Physically consistent sunlight and sky color across the full day/night cycle.
22. Localized high-resolution baked shadow masks and ambient occlusion.
23. Improved shadow cascades and contact shadow quality on desktop.
24. Physically coherent roughness variation, microscopic scratches and fingerprints.
25. Anisotropic brushed metal on machinery, lift doors and architectural fittings.
26. Procedural material weathering: dust, edge wear and subtle stains.
27. Triplanar textures where necessary to eliminate UV seams and stretching.
28. Parallax or relief detail for selected close-up architectural surfaces.
29. Fabric microstructure, directional sheen, stitching and cushion seams.
30. Physically realistic crystal, glassware and translucent decorative materials.
31. Filmic bloom with controlled thresholds rather than excessive glowing surfaces.
32. Optional desktop screen-space contact/reflection enhancement within a frame-time budget.
33. Baked high-quality window caustic patterns and light transmission.
34. Architecture-scale PBR atlas with consistent real-world texel density.
35. Dynamic reflection exposure synchronized with local lighting and breakers.
36. Progressive shader pre-warming to avoid first-interaction freezes.
37. Occlusion culling by portals and room boundaries.
38. Distance-dependent mesh LODs with smooth transitions.
39. Mesh instancing and batching of repeated hardware, fittings and furniture.
40. Asset and bake validation that rejects mismatched lighting and geometry before deployment.

## 03 | A tier — Deep immersion and sound (41–60)

41. Directional 3D footsteps for marble, carpet, wood, grass and steel.
42. Realistic door, elevator and switch acoustic signatures.
43. Layered room tone with ventilation, electrical hum and exterior ambience.
44. Position-dependent auditorium decay and frequency-sensitive acoustic absorption.
45. More precise object-audio localization and smooth movement between speakers.
46. Speaker distortion protection and calibrated bass management.
47. Media buffering with synchronized recovery after network interruptions.
48. Higher-quality live rack analyzer, spectrum, waveform and channel meters.
49. Gallery live digital twin showing rail movement and speaker health.
50. Mechanical gear, bearing, coupling and rail movement details.
51. Routed cable bundles with bends, organized trays, strain relief and labels.
52. Interactive showroom-style equipment inspection and accessible technical readouts.
53. Authentic cooling ducts, ventilation grilles and animated motor fans.
54. Electrical cabinet interiors with modeled relays, terminal blocks and busbars.
55. More convincing automatic equipment startup/shutdown sequences.
56. Screen light with spatially varying reflected colors and brightness.
57. Cinematic curtain fabric simulation or believable lightweight procedural folds.
58. Accurate lens and indicator models for machinery and control panels.
59. Better rain accumulation, glass streaking and surface drying over time.
60. Realistic pond reflections, wave normals, underwater light and shoreline ripples.

## 04 | B+ tier — Expanded mansion and playable experiences (61–80)

61. Professional recording studio extension integrated with auditorium routing.
62. Private immersive screening room beside the main auditorium.
63. Music rehearsal room with playable instruments and acoustic treatment.
64. High-end rooftop lounge with panoramic glazing and night lighting.
65. Luxury spa extension with sauna, steam room and ambient sound.
66. Interactive chef's kitchen extension with functional appliances.
67. Concealed cellar-style tasting/lounge room with decorative furnishings.
68. Botanical greenhouse with seasonal vegetation and atmospheric lighting.
69. Observatory exhibit with an interactive star map and telescope controls.
70. Outdoor cinema terrace with synchronized media.
71. Indoor climbing or fitness room with recreational game mechanics.
72. Arcade room with original playable mini-games.
73. Tabletop game lounge with shared chess and other games.
74. Immersive art installation room with interactive original sculpture and light.
75. Water-garden extension with layered waterfalls and realistic landscaping.
76. Basement engineering access corridor connecting existing plant infrastructure.
77. Workshop with detailed tools, equipment and safe interactive demonstrations.
78. Guest reception desk and native house directory.
79. Outdoor covered walkway with consistent landscaping and lighting.
80. Secret discovery routes and environmental storytelling without changing existing rooms.

## 05 | B tier — Polish, accessibility and replayability (81–100)

81. Interactive minimap and optional room navigation guidance.
82. Contextual interaction highlights that appear only when necessary.
83. Natural first-person camera movement and optional head-bob.
84. Improved sitting, standing and device interaction animations.
85. More lifelike remote avatars, posture and movement interpolation.
86. Multiplayer facial/emote and hand gestures.
87. Reliable remote phone screen mirroring and privacy controls.
88. Better mobile landscape/portrait touch controls and reachability.
89. Accessibility options for text size, motion, contrast and interaction timing.
90. Controller support and customizable keyboard bindings.
91. Photo mode with free camera, exposure, focal length and depth of field.
92. High-quality screenshot capture mode without UI.
93. Customizable room lighting scenes with synchronized presets.
94. Personalizable PC wallpapers, desk decorations and phone themes.
95. Seamless in-game settings previews that do not reload the world.
96. Graphics/performance diagnostics with a simple FPS and memory view.
97. Intelligent audio/device detection and safe fallback on unsupported hardware.
98. Automatic save recovery and graceful handling of invalid saved locations.
99. Curated asset catalog and removal of verified unused assets/code.
100. Maintained technical roadmap, visual regression gallery and performance baselines.

## 06 | High-value implementation — Crash resilience and memory (101–120)

101. Exercise real WebGPU device-lost and WebGL context-lost recovery with injected test faults.
102. Keep a renderer-independent world snapshot so recovery preserves position and interaction state.
103. Retry failed shader compilation with an explicit compatible material fallback.
104. Handle context restoration during phone opening, AV playback and room transitions.
105. Cap simultaneously decoded video frames and promptly release superseded video textures.
106. Pool offscreen canvases used by devices rather than allocating a canvas per refresh.
107. Make graphics resource ownership explicit so scene disposal cannot destroy shared textures.
108. Measure texture, buffer and attachment estimates while walking across all floor transitions.
109. Keep a small emergency resource reserve for rendering the restart/recovery interface.
110. Use a bounded warm-up queue so several expensive programs never compile in the same frame.
111. Release hidden screen mirror bitmaps and cancel stale asynchronous decode work.
112. Use browser visibility events to pause expensive inactive-tab rendering and resynchronize safely.
113. Protect resize transactions from repeated orientation changes and on-screen keyboard churn.
114. Separate the phone OS overlay lifecycle from renderer initialization and recovery.
115. Add a test for closing a room while an asynchronous mesh or texture load is pending.
116. Record minimal local error diagnostics without usernames, PINs, media URLs or private files.
117. Add retry backoff to failed room loads with a visible, nonblocking status indicator.
118. Validate all texture image dimensions before sending data to the GPU.
119. Prevent unhandled promise rejections from stopping the main game simulation loop.
120. Benchmark recovery latency and memory after repeated room-entry and device-open cycles.

## 07 | High-value implementation — Real-time rendering efficiency (121–140)

121. Measure CPU simulation, command submission and GPU frame time separately.
122. Use quality hysteresis and cooldowns to prevent resolution oscillation.
123. Limit expensive visual options by measured capability, not just user-agent detection.
124. Reduce shadow resolution for distant casters while preserving close architectural detail.
125. Quantize invisible animation updates to a slower cadence outside the player's attention.
126. Cull hidden device screens from rendering and audio refresh while keeping app state alive.
127. Generate spatial cell bounds for repeated architecture batches to improve frustum rejection.
128. Merge only equivalent render states so glass sorting and custom material nodes remain correct.
129. Use broad-phase spatial grids for dense interaction hit tests and collision candidates.
130. Replace repeated per-frame object allocations with reusable vectors and bounded pools.
131. Use precomputed transforms for static fixture lights and cables.
132. Budget expensive mobile transparent pixels instead of only counting mesh triangles.
133. Introduce distance-based texture mip choices with anisotropy reserved for grazing surfaces.
134. Reduce unnecessary normal-map samples on far-away tiny geometry.
135. Progressively load detailed materials after the simple initial scene becomes interactive.
136. Benchmark alternative geometry compression on static architectural meshes before adopting it.
137. Avoid recomputing environment filtering when a cube's content and resolution are unchanged.
138. Stagger rack canvas and phone app repaint deadlines to avoid correlated frame spikes.
139. Set frame-rate-independent animation interpolation when rendering at 30, 45 or 60 FPS.
140. Create per-room CPU/GPU performance budgets backed by repeatable walking routes.

## 08 | High-value implementation — Baked lighting system (141–160)

141. Add deterministic fixture photometric distribution profiles for common spot and strip types.
142. Bake localized dense probes around staircase treads where existing volume cells are coarse.
143. Separate neutral ambient fill from warm fixture contributions for accurate breaker-off scenes.
144. Bake second-bounce contributions under furniture using nearby surface albedo.
145. Calibrate emissive diffuser geometry against each fixture's baked luminous output.
146. Use directional obstruction masks around slender shelf and machinery edges.
147. Introduce narrow wall-wash light profiles that respect actual architectural setback.
148. Generate a separate garden twilight bake blend instead of recoloring daylight uniformly.
149. Improve outdoor-to-indoor spill around glazed doors and veranda thresholds.
150. Compute ceiling-cove light bounce based on the actual cavity geometry.
151. Bake localized under-cabinet task illumination for kitchen and workshop surfaces.
152. Ensure power-room lighting spill does not cross opaque walls or closed boundaries.
153. Add per-luminance normalization checks to detect blown highlights in generated probes.
154. Preserve manual breaker layers when regenerating unrelated architectural changes.
155. Create bake metadata containing geometry hashes, fixture versions and affected zones.
156. Generate desktop and mobile light-volume precision variants and compare visual error.
157. Provide a command that rebakes an affected room without changing unrelated assets.
158. Visualize fixture direction, radius and irradiance in an opt-in developer overlay.
159. Add neutral reference material swatches to the offline lighting verification scene.
160. Compare before/after baked energy distributions quantitatively, not merely file size.

## 09 | High-value implementation — Reflection architecture (161–180)

161. Use distinct box-projection bounds for each upper-floor suite in high quality.
162. Blend adjacent room probes at open thresholds without hard reflection jumps.
163. Use separate local captures for the electrical room, control room and service plant.
164. Capture large glazed surfaces without the same pane causing recursive baked artifacts.
165. Provide a low-resolution proxy capture before downloading the corresponding HD row.
166. Improve cube-edge seam continuity with directional filtering across face boundaries.
167. Generate roughness-dependent mip levels using consistent energy-preserving convolution.
168. Choose probe resolution based on visible glass area and material roughness.
169. Warm the probe for the lift's destination before the landing doors open.
170. Keep local probe selection stable when a player looks across the house from a balcony.
171. Blend a neutral nighttime capture for outdoor reflective metal when lights are off.
172. Give reflecting basins dedicated captures instead of the generic garden view.
173. Model metal and glass as distinct specular lobes without double-counting reflection energy.
174. Correct probe orientation between cinema-local coordinates and world coordinates.
175. Add independent regression images for every native reflection capture and quality setting.
176. Detect a stale cube map that survived renderer recovery but belongs to another room.
177. Defer hidden probe uploads until a visible surface requests them.
178. Limit the number of high-resolution filtered environment maps resident at once.
179. Add a diagnostic view labeling which probe influences each reflective material.
180. Document all probe capture locations with screenshots and verification coordinates.

## 10 | High-value implementation — Materials and color pipeline (181–200)

181. Establish a calibrated linear-color swatch set with known neutral gray and white values.
182. Use different baked roughness values for freshly polished and worn marble traffic paths.
183. Give stone tiles physically scaled bevel edges and shallow realistic grout recesses.
184. Add coherent walnut end-grain on exposed cut edges rather than repeated face grain.
185. Use layered clearcoat and base roughness for varnished timber.
186. Introduce directional hairline scuffs on stainless steel at handle height.
187. Add physically plausible oxide patina in protected brass recesses.
188. Create subtle concrete aggregate normal patterns at centimeter scale.
189. Give carpet pile a direction-dependent highlights pattern consistent across adjoining tiles.
190. Use separate stitched leather and molded plastic textures on racing chair components.
191. Define anti-fingerprint matte surfaces for device enclosures without fake gray emission.
192. Add subtle lint and weave variation to acoustic absorber fabrics.
193. Use optically appropriate dark smoked plastic on inactive instrument faceplates.
194. Represent rubber gaskets as low-reflectance dielectric materials with rounded edges.
195. Apply layer-aware shading to anodized aluminum versus bare polished aluminum.
196. Make indoor polished surfaces vary roughness across fingerprints only near interaction sites.
197. Generate seamless small material tiles with optional higher-frequency secondary detail.
198. Check mobile texture compression for visible normal-map block artifacts.
199. Use color-space assertions for color textures versus linear roughness/normal data.
200. Maintain a reproducible material reference scene in the repository.

## 11 | High-value implementation — Geometry and architecture fidelity (201–220)

201. Replace overlapping window frame seams with continuous connected gasket geometry.
202. Model door leaf edge thickness and frame reveals visible at open angles.
203. Use chamfered steel handrails with real mounting brackets where historically present.
204. Add screw recesses and countersunk fasteners to accessible fittings.
205. Model stepped electrical faceplates and junction box cover profiles.
206. Give wall panel edges small shadow gaps rather than perfectly flush coplanar faces.
207. Introduce correct corner molding joints that meet cleanly at right angles.
208. Model door handles with distinct spindle, base plate and grip geometry.
209. Add realistic hinge knuckles only where the current door mechanism requires them.
210. Improve staircase nosing profiles and riser-to-tread transitions.
211. Create continuous skirting termination at door openings.
212. Resolve z-fighting on decorative trim without shifting collision geometry.
213. Grade outdoor path edges into planting beds with fine curb detail.
214. Model earth and gravel depth beneath garden surface geometry.
215. Use more natural rounded countertop edge radii and undercut profiles.
216. Add realistic vent slot depth on ceiling and wall grills.
217. Give acoustic ceiling panels subtle thickness and evenly spaced suspension joints.
218. Improve wall-to-floor transitions in the auditorium stair fan.
219. Add local geometric detail around lift door sensors while maintaining opening clearance.
220. Create geometry integrity tests for visible gaps and collision bounds at extensions.

## 12 | High-value implementation — Auditorium cinematic fidelity (221–240)

221. Model recessed speaker grilles with visible perimeter retention frames.
222. Upgrade screen surround acoustic masking with light-absorbing material rather than a visible frame.
223. Add narrow RGB-independent aisle marker diffusers with believable lens geometry.
224. Introduce distinct stitched seams across individual seat upholstery panels.
225. Give armrest mounts beveled hardware and realistic clearances.
226. Improve the curved screen surface normal consistency across segment boundaries.
227. Add cloth tension variations near curtain gathering points without changing its travel.
228. Use correctly spaced ceiling acoustic diffusion fins near the rear wall.
229. Enhance wall timber groove frequency to avoid moire at distance.
230. Add restrained emergency wayfinding signage consistent with existing routes.
231. Give stair side rails accurate post anchoring and trim joints.
232. Add carpet changes in traffic areas while preserving existing hall colors.
233. Model acoustically appropriate absorption panels behind fixed screen-zone speakers.
234. Build a low-light seating mode that remains legible without illuminating the screen.
235. Introduce a gradual pre-show fade sequence using existing light circuits.
236. Offer synchronized house-light presets for entry, film, intermission and exit.
237. Improve screen-black calibration so black content does not appear as a gray rectangle.
238. Add discreet sightline guides in an optional auditorium planning view.
239. Test all seating positions for unobstructed virtual screen visibility.
240. Add a developer camera route documenting wide hall, stair, screen and piano detail.

## 13 | High-value implementation — Gallery plant and machinery (241–260)

241. Add individually modeled cable crimp terminals where large leads enter distribution boxes.
242. Introduce color-coded identification sleeves at both ends of major cable runs.
243. Apply consistent cable bend radii and strain relief around moving carriages.
244. Model realistic cable ladder crossbars and end caps at tray junctions.
245. Add bolt heads with washers at rail mounting points.
246. Give rail profiles a consistent flange, web and precisely aligned trolley running surface.
247. Add trolley wheel hubs, bearings and side retaining plates.
248. Introduce realistic rail-end limit switch housings without altering motion limits.
249. Model flexible protective bellows around selected moving cable assists.
250. Add cast-metal seam lines, motor cooling ribs and mounting flanges on pump bodies.
251. Create visual-only flow direction arrows on plant pipe runs.
252. Add textured insulation jackets and seam bands to selected service pipes.
253. Model pipe-wall clearance at support clamps and hanger rods.
254. Show independent status light colors using the existing pump state.
255. Add legible equipment asset identifiers and maintenance plate text.
256. Animate visible gauge needles from existing simulated states when those states exist.
257. Render switches with mechanical position feedback synchronized with breaker truth.
258. Improve service walkway grating with correct repeated load-bearing ribs.
259. Use distinct paint roughness for plant skids, pipe fittings and control cabinets.
260. Verify new machinery geometry never intrudes into walkable or rail-travel space.

## 14 | High-value implementation — AV control room workflow (261–280)

261. Add a persistent local rack workspace layout independent of window z-order.
262. Expose the actual channel mapping with interactive highlighting of selected speaker paths.
263. Give gain-staging meters peak hold and clear clipping markers.
264. Add an accurate signal-presence indicator for each active source and bus.
265. Make patch selection keyboard-friendly while retaining mouse/touch support.
266. Provide a readable routing diagram of the virtual audio devices.
267. Show source sample rate, channel layout and selected output mode without fabricating capabilities.
268. Add an audio engine diagnostics panel for worklet versus fallback path.
269. Preserve the last selected channel and view when switching rack apps.
270. Provide a compact mobile rack overview before expanding a detailed module.
271. Use proper subpixel alignment and raster scales for tiny numeric displays.
272. Add consistent physical knob and slider position feedback to virtual panels.
273. Model ventilation apertures on rack side panels and recessed handles.
274. Render inactive screens with a clean black display and subtle edge reflections.
275. Introduce synchronized per-device readiness and fault indication from existing state.
276. Show a nonintrusive warning when a device lacks supply from an upstream breaker.
277. Allow a read-only inspection mode while another player controls a shared rack.
278. Make the media queue show which items are genuinely prepared for playback.
279. Add a one-tap restoration of default console layout without resetting audio settings.
280. Create walkthrough tests for startup, source selection, playback and graceful shutdown.

## 15 | High-value implementation — Audio realism and reliability (281–300)

281. Use calibrated equal-power transitions between listening zones.
282. Add doorway-specific low-pass filtering for sound heard through partly open doors.
283. Blend room reverb parameters gradually during elevator and corridor movement.
284. Implement independent volume sliders for ambience, device UI, effects and media.
285. Offer an optional headphone mode optimized for binaural presentation.
286. Keep multichannel virtual routing separate from actual hardware output capability.
287. Avoid double processing when a source is already in the intended channel format.
288. Measure processing latency across source conversion, worklet and output stages.
289. Use gain ramps when speaker power is removed or restored.
290. Protect against denormals and pathological silent-buffer processing.
291. Normalize divergence between object-audio worklet and fallback spatial positions.
292. Keep moving-source interpolation smooth across unequal frame rates.
293. Add offline test bursts to validate expected channel isolation and polarity.
294. Provide a safe audibility check for every speaker using original synthetic test tones.
295. Improve source decoder failure messages without exposing local file paths.
296. Handle Bluetooth or headphone route changes without losing playback state.
297. Prevent distant environmental loops from repeating in obvious identical cycles.
298. Add randomized subtle footsteps while avoiding phase duplication between players.
299. Use quiet ambient fades when the game tab returns from the background.
300. Maintain regression checks for clipping, silent channels, clicks and clock drift.

## 16 | High-value implementation — Multiplayer and shared state (301–320)

301. Give state messages monotonic sequence numbers and reject stale updates.
302. Resynchronize authoritative breaker and door snapshots after a reconnect.
303. Use explicit ownership or deterministic conflict resolution for simultaneous seat attempts.
304. Make shared switch toggles idempotent so packet retransmission cannot reverse them twice.
305. Keep interpolation buffers bounded during high jitter or temporary network outages.
306. Distinguish player disconnects from room changes in avatar cleanup.
307. Recover remote phone visibility when delayed close and reopen messages arrive out of order.
308. Use a bounded update rate for remote avatar hand and device poses.
309. Prevent public phone mirroring from showing authentication or sensitive notification text.
310. Associate interaction requests with current room and proximity before applying them.
311. Test rapid simultaneous lift calls from different floors.
312. Track shared curtain and gallery-slider progress from a common event timeline.
313. Keep joining player audio muted until media clock and readiness are established.
314. Add clear shared playback status when a participant cannot decode the selected source.
315. Resolve stale seating snapshots when a player leaves a party during stand-up.
316. Use predictable per-player local audio and graphics preferences without overwriting peers.
317. Improve host departure handling and transfer or pause shared controls gracefully.
318. Make game-score resets and round starts consistent across late joiners.
319. Add network simulator tests for delayed, duplicate, dropped and reordered packets.
320. Provide a reconnect indicator that never blocks local camera control unnecessarily.

## 17 | High-value implementation — Phone and in-game operating systems (321–340)

321. Restore the last active app when reopening the handset without replaying initialization.
322. Separate handset animation state from app screen visibility to prevent stuck poses.
323. Implement an explicit swipe gesture dead zone so looking around does not pull the phone out.
324. Provide a configurable desktop phone shortcut that avoids text-entry conflicts.
325. Correct touch coordinate mapping when the mobile viewport changes while an app is open.
326. Keep scrollable app content within safe-area insets and notch regions.
327. Use a fixed internal logical screen resolution with smooth visual scaling.
328. Optimize frequently updated Home controls using fine-grained DOM changes.
329. Group existing rooms and breakers in a searchable Home app list.
330. Show the current room's actual power state and upstream supply at a glance.
331. Enable quick access to relevant instructions from a native phone help app.
332. Make phone notification dismissal local and safe during remote state updates.
333. Add optional vibration-like visual feedback for taps without requiring hardware vibration.
334. Improve desktop window snapping without changing the existing app behaviors.
335. Make window focus and Escape handling consistent between phone and monitor modes.
336. Restore minimized app state while avoiding independent duplicate media playback.
337. Add optional larger touch targets in rack apps on phone-sized screens.
338. Fix stale notification badge counts when apps are opened from multiple UI entry points.
339. Use consistent powered-off and locked-screen appearance for remote observers.
340. Test phone open/close, rotation, sleep and reconnect combinations systematically.

## 18 | Strong value — Navigation, physics and tactile interactions (341–360)

341. Improve step-up detection at very small architectural thresholds.
342. Use swept collision checks for rapid door movement near the player.
343. Prevent diagonal movement from exceeding normal walking speed.
344. Add smooth vertical camera easing over stairs with reduced-motion support.
345. Maintain stable camera heading when changing from seated to standing.
346. Ensure chair exit positions never spawn into adjacent furniture.
347. Improve door opening triggers for approach from either side.
348. Add visual and audible feedback when a powered interaction is unavailable.
349. Refine interaction raycast priority where transparent panes overlap device screens.
350. Use deterministic lift arrival and passenger positioning across floor boundaries.
351. Preserve movement controls when a focused app closes unexpectedly.
352. Add optional collision debug visualization for new extensions.
353. Make billiard rail and pocket collisions consistent across display frame rates.
354. Improve table tennis spin feedback with bounded deterministic simulation.
355. Refine basketball shot feedback and rim collision timing.
356. Improve draughts piece-selection readability on smaller screens.
357. Add local practice mode for shared recreational games.
358. Provide clear reset affordances that do not interrupt other activities accidentally.
359. Use physically consistent curtain movement speed and smooth acceleration.
360. Add small interaction sounds and motion only when the corresponding action succeeded.

## 19 | Strong value — Outdoor atmosphere and vegetation (361–380)

361. Add parallax sky gradient and atmospheric color falloff at horizon level.
362. Introduce layered cloud motion with quality-bounded texture sampling.
363. Blend cloud-cover changes with actual garden lighting behavior.
364. Add subtle distant tree silhouettes for improved landscape depth.
365. Provide believable leaf clumping and varied branch orientation.
366. Use restrained branch motion with synchronized wind direction.
367. Add vegetation species variation around new pavilion pathways.
368. Create seasonal flower palettes without changing established building layout.
369. Improve grass edge transitions with scattered blades near paths.
370. Introduce small animated butterflies or insects using minimal draw calls.
371. Add gentle wind movement to lotus leaves and floating pond plants.
372. Create foam rings where fountain jets meet the water surface.
373. Model fine splashes only close to the player's viewpoint.
374. Give wet soil and mulch distinct darker roughness response during rain.
375. Improve veranda roof runoff with subtle drip emitters during rain.
376. Use rain direction and wind sound consistently along glass walls.
377. Add distant thunder ambience only as an optional weather setting.
378. Provide morning mist in the garden using depth-bounded atmospheric shading.
379. Give outdoor furniture believable weather-resistant fabric and metal finishes.
380. Add low-glare path edge markers for nighttime garden navigation.

## 20 | Strong value — New space experience and connectivity (381–400)

381. Build a quiet reading alcove extension with native seating and warm task lamps.
382. Add a compact photography gallery with original images and adjustable light presets.
383. Expand the existing atelier with a separate ceramics display and sculptural lighting.
384. Add a garden tea pavilion with interactive lights and seating.
385. Create a stargazing lounge connected to the observatory route.
386. Add a small bridge over a new landscaped stream extension.
387. Build a conservatory botanical observation bench with plant information cards.
388. Introduce an open-air meditation deck with gentle spatial ambience.
389. Expand the half-court with a native equipment bench and synchronized practice mode.
390. Add a poolside lounge extension with safe non-swimming interaction options.
391. Create a winter garden with glass roof and dramatic dusk lighting.
392. Add a sound demonstration booth using original synthetic audio exercises.
393. Build a small museum of virtual auditorium equipment and explanatory displays.
394. Add a record-library room using user-provided or original audio assets only.
395. Add a creative drawing studio with a shared canvas and privacy-safe session state.
396. Create a party planning room with a synchronized schedule board.
397. Add a balcony extension on a new wing rather than alter original balcony geometry.
398. Introduce an accessible alternate garden route with gentle gradients.
399. Build a sheltered garden dining extension with native table interactions.
400. Add a small guest cloakroom extension near a new pavilion entrance.

## 21 | Moderate-high value — Fine visual polish and environmental detail (401–420)

401. Add tasteful wall switch labels using consistent typography and engraved appearance.
402. Model cable sockets and unused ports on equipment side panels.
403. Create realistic outlet covers with small bevels and screw slots.
404. Add frosted edge gradients to translucent decorative glass blocks.
405. Give handles subtle worn highlights at common touch locations.
406. Render thin seam gaps between cushion surfaces and furniture bases.
407. Add slightly irregular paper edges and folded leaves to decorative books.
408. Use different heights and widths for books without increasing texture count.
409. Add original framed photographs or abstract art authored for the game.
410. Introduce fabric-backed panel seams at curtain edges.
411. Add narrow shadows beneath floating cabinet plinths.
412. Improve decorative vase glazing with subtle ring-shaped highlights.
413. Add ceramic roughness variation to flowerpots and tableware.
414. Give water fixtures realistic stainless escutcheons and small joints.
415. Create countertop objects with correct human-scale dimensions.
416. Model floor drain grates in plant and wet-room extensions.
417. Add discreet warning decals to virtual maintenance panels.
418. Improve equipment serial-number plates with readable large text.
419. Use subtle lens tint differences among indicator lights.
420. Add compact detail meshes only at distances where they remain visible.

## 22 | Moderate-high value — Accessibility and usable visual design (421–440)

421. Offer colorblind-safe indicators that combine color with symbols and text.
422. Make critical state labels readable without requiring a change in room lighting.
423. Add adjustable font scale independent of canvas render resolution.
424. Ensure UI focus order follows visual layout for keyboard navigation.
425. Provide optional toggle-versus-hold behavior for movement actions.
426. Offer left-handed mobile control placement.
427. Allow configurable touch sensitivity and separate walk/look sensitivity.
428. Provide optional camera horizon stabilization on stair and lift motion.
429. Add a reduced-flashing graphics mode for animated status lights.
430. Allow a lower motion setting for curtains, opening UI and camera easing.
431. Add captions for important environmental and device sound cues.
432. Provide a readable transcript of non-sensitive party notifications.
433. Make room names visible in an optional location indicator.
434. Allow directional movement assistance near narrow passages on touch devices.
435. Add meaningful alt descriptions to important in-game icon controls.
436. Use consistent confirm and cancel positions in modal dialogs.
437. Persist audio and graphics accessibility preferences separately from save position.
438. Permit quick restoring of camera input defaults.
439. Ensure critical dialogs remain usable at narrow portrait widths.
440. Test core interactions without depending on color recognition or sound.

## 23 | Moderate value — Replayability and social experience (441–460)

441. Add optional scavenger hunts using existing architectural details and new extension clues.
442. Add synchronized cooperative puzzle boards with clear opt-out controls.
443. Create a birthday event sequence using original visual and audio material.
444. Offer a shared party countdown display with local time formatting.
445. Add a guided mansion tour for first-time players.
446. Provide a free-explore mode without onboarding popups after the first visit.
447. Create a native collection book of discovered room and equipment details.
448. Add local high scores for billiards, table tennis and basketball practice.
449. Introduce optional cooperative challenges across existing game rooms.
450. Add a multiplayer spectator mode for recreational games.
451. Provide host-adjustable session presets without overriding individual accessibility settings.
452. Add a personal favorites list of rooms and saved photo positions.
453. Allow players to mark a favorite seating location for future visits.
454. Create an optional guided audiovisual demonstration in the auditorium.
455. Add an interactive before-and-after visualization of new extensions.
456. Offer session milestones for exploration rather than competitive pressure.
457. Support shared light-scene presets for group gatherings.
458. Add simple invitation links that avoid exposing player PINs.
459. Provide clear privacy controls for local device and media visibility.
460. Create an opt-in local event album containing only authorized photos.

## 24 | Moderate value — Developer experience, testing and asset pipeline (461–480)

461. Add lint rules that detect unsafe early texture updates before image readiness.
462. Generate a static dependency graph for rendering, room and device modules.
463. Maintain a small set of representative real-device manual test scenarios.
464. Use deterministic screenshot comparisons with tolerance for renderer variance.
465. Create distinct quality-profile snapshots for WebGPU and WebGL2.
466. Validate all room extension bounds and their traversal routes during tests.
467. Add a scripted test for cold and warm navigation to every room.
468. Create a benchmark table for frame time, draw calls and texture memory by room.
469. Add a gallery bake parser test checking both LOD streams and all moving speakers.
470. Validate every generated PNG face dimension and cube row count.
471. Require matching generated-asset metadata before the build may use a modified fixture plan.
472. Keep a reproducible reference test for architectural glass over bright and dark backgrounds.
473. Add a user-facing error catalog linked to practical recovery steps.
474. Introduce a documented asset naming scheme with source and license attribution.
475. Separate reusable geometry helpers from room-specific placement code.
476. Remove unreachable modules only after verifying dynamic imports and lazy routes.
477. Add independently runnable tests for each device OS and app registry entry.
478. Track build chunk sizes and flag unexpected regressions rather than impose arbitrary caps.
479. Write practical instructions for recreating a single room capture on a fresh checkout.
480. Maintain a concise verified main-branch changelog explaining user-visible behavior.

## 25 | Moderate value — Optional premium polish and finishing touches (481–500)

481. Add an optional cinema-style opening camera sequence using the existing bow introduction.
482. Add a polished room-entry title animation that can be disabled.
483. Design context-aware phone haptics using supported device capabilities.
484. Provide a customizable minimalist HUD with clean default behavior.
485. Add an optional clock/calendar widget for existing PC desktop interfaces.
486. Introduce a native screenshot album with local-only user-controlled storage.
487. Create presets for architectural photography focal lengths.
488. Add a fine highlight on physical cabinet labels when inspected closely.
489. Make light switch travel animation reflect the actual switch mechanism.
490. Add subtle motor coast-down animation when gallery supply is disconnected.
491. Upgrade speaker cone visual motion using bounded audio envelope data.
492. Add a discreet airflow animation in optional equipment inspection mode.
493. Create a visually convincing warm-up tint for certain decorative lamps.
494. Use consistent numerical readout formatting across rack instrument screens.
495. Add subtle glass edge highlights on decorative display cases.
496. Create several coordinated garden décor palettes as optional local preferences.
497. Add a maintenance-mode visual overlay to the engineering gallery without changing safety or logic.
498. Refine lobby signage kerning and spacing with a shared typographic scale.
499. Provide alternate neutral material palettes for newly built extensions only.
500. Create a gallery of benchmark scenes establishing the final visual quality bar for future revisions.

