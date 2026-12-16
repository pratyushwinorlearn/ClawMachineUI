# CLAW.

Double-click [start.cmd](start.cmd) on Windows. It checks Node and npm, reuses a running CLAW server on [127.0.0.1:5176](http://127.0.0.1:5176/), installs missing dependencies from the lockfile and opens the default browser. Node 22.13+ is recommended. This workspace used Node 26.13.0 and npm 11.9.0.

For manual startup, run `npm ci` and `npm run dev`. Run `npm run build` to type-check and generate the static site in `dist`. Serve that directory at the root of a web origin. The game uses no remote services. Assets and fonts load locally. WebGL 2 is required for play.

## Play

Use WASD, the arrow keys or the joystick on the cabinet. Hover toward an edge of the joystick to steer, and move the pointer to its center or away from it to stop. W moves away from you. Press Space or the cabinet's GRAB button to pick up a prize. Once the claw lifts it, steer over the front-left chute and press again to release. Let the claw settle over the opening before dropping so the prize carries less momentum. Touch users can hold the directional buttons and tap Grab or Release prize. The View control cycles between the studio, front and higher aiming angles.

Drag a prize during its reveal to rotate it. Escape closes inspection and the collection grid. Reset rearranges the remaining prizes. Reset collection asks for confirmation before clearing the saved IDs. The collection belongs to this browser origin, under `claw.collection.1`. Clear all twelve to unlock Free Mode and Play again. Drag and release in Free Mode to throw toys in a zero-gravity box.

## How a grip works

- [src/game.ts](src/game.ts) advances Rapier at 120 Hz. Dynamic prizes use balls or rounded boxes, CCD, angular damping and sleeping. Their centers of mass come from their colliders. The shelves, well, rails around the opening, floor and chamber walls use fixed cuboids.
- Kinematic capsule sensors follow three independently hinged fingers. The two lower segments on each finger query signed contact distance and direction. During descent and closing, capped impulses applied at the contact points push prizes and resist sliding. Each finger stops closing on inward contact. This is a contact-assisted claw.
- To engage the spring, two distinct fingers must touch the same body inward during closure. Its center must be within 0.198 scene units horizontally and 0.38–0.867 below the hinge. A force-limited spring damps motion relative to the grip and preserves the measured offset. Its force cap scales with friction, contact count and squared alignment. Center error above 0.129 releases the prize. Carrying reduces carriage speed to 70%. The player controls the horizontal route and chooses where to open the claw.
- A prize must cross the entry sensor and intersect a separate sensor below the opening. The game removes that rigid body, credits the ID once, then pauses the game for inspection. Returning resumes the existing physics world. Free Mode has a separate world.
- Adjust `settings` in [src/game.ts](src/game.ts) for travel speed, acceleration, phase durations, hinge angle, grip strength, alignment, break distance, camera and resolution. [src/prizes.json](src/prizes.json) sets IDs, initial layout, collision half-extents, mass, friction, restitution and inspection scale. Changing the layout also affects the Blender scene on the next regeneration.
- The game renders on demand, caps accumulated simulation time after long pauses and adapts pixel ratio to observed frame cost during activity. A single scene shares the GLBs between gameplay, inspection and Free Mode. Glass uses alpha blending with a softbox reflection for gameplay visibility. Contact shadow textures supplement the directional shadow map.

## Models and renders

Editable sources are [the cabinet](blender/source/claw-machine.blend), [the toys](blender/source/collectibles.blend) and [the combined scene](blender/source/complete-scene.blend). The combined scene opens with its studio and camera. Blender-generated maps are packed into the source files. The Windows fonts Arial Black and Consolas are used in the model. Inter Variable is supplied through Fontsource under the SIL Open Font License. All sounds come from Web Audio oscillators in [src/audio.ts](src/audio.ts). There are no third-party sound recordings.

Run `.\scripts\assets.ps1` from the project folder to rebuild generated assets. The script overwrites the generated Blender files, browser models, maps, preview and renders. Save any hand edits under separate names first. It uses Blender 5.1, the Windows fonts, npm dependencies, FFmpeg and Python with Pillow. Pass `-Blender 'full path to blender.exe'` for a different install. Allow several minutes for the seven 3840 × 2160 Cycles views. Each collection thumbnail is a 512 × 512 transparent Cycles render.

The [model generator](blender/scripts/build.py) creates 2048 × 2048 true-resolution normal maps for powder coat, satin, machined steel and pebbled leather. The browser reuses one grain map at different strengths for powder coat and vinyl. The baked satin and original powder maps are in `blender/textures`. The browser uses indexed PNG for grain, mipmapping, anisotropic filtering and Meshopt-compressed GLBs with named pivots retained. Machine and toy files are 415,376 and 736,124 bytes. Browser maps total 2,881,473 bytes. Collection thumbnails load only when the grid is opened.

## Evidence and repeatable checks

Open [the local review](review/index.html) directly from disk for the 4K renders, object studies, screenshots and [playthrough](review/gameplay.mp4).

1. Start the dev server, then run `npm test`. Install the Playwright browser with `npx playwright install chromium` if missing. The tests run in isolated profiles. The development-only `window.claw` binding exposes simulation state for assertions.
2. [Physics trials](tests/physics.mjs) cover twelve individually targeted deliveries, a continuous twelve-prize game driven by key states, a slip, a miss, travel limits, sensor order and a collision. [Browser tests](tests/browser.mjs) exercise keyboard input, focus loss, physical button picking, a complete success and miss, sound, persistence, resets, inspection, Free Mode, touch and reduced motion. Free Mode uses a preloaded collection in that browser test.
3. Run `node tests/record.mjs` with the dev server and FFmpeg available to re-record the silent 1440 × 900 browser playthrough.
4. Run `npm run build` followed by `node tests/benchmark.mjs`. The benchmark starts its own production preview at 127.0.0.1:4176. It samples Chromium's Viz compositor draw-and-swap events during eight held direction changes and records GPU-wide NVIDIA readings. Raw [results](review/benchmark.json) include the drawing-buffer widths and all samples in utilization percent, MiB used and watts.

## Measured on the RTX 4060 Laptop GPU

Production build, headless Chromium 160.0.8195.19, ANGLE D3D11. The drawing buffer retained full width at all eight sample points for each resolution. The timing windows cover active carriage motion after warm-up. Utilization and memory cover the whole GPU.

| Viewport | Window | Swaps/s | Mean | p95 | p99 | GPU busy | Memory |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1920 × 1080 | 6.55 s | 60.00 | 16.67 ms | 18.008 ms | 18.193 ms | 23–39% | 420 MiB |
| 2560 × 1440 | 6.57 s | 59.99 | 16.67 ms | 18.061 ms | 18.258 ms | 36–39% | 446 MiB |

The production JavaScript bundle is 3.58 MB uncompressed and 1.22 MB gzipped, including the physics runtime. Vite warns about its size. The Rapier compatibility package logs an initialization deprecation warning. Blender 5.1 also logged a driver warning during Cycles initialization. All seven 4K renders completed with the OptiX device selected.

## Limits

Headless compositor swaps measure the browser's output cadence. Physical display refresh and end-to-end input latency were not measured. Mobile coverage uses Chromium touch emulation. Dynamic collisions approximate the detailed meshes, so minor clipping is possible. The assisted grip can miss off-center objects. The reset control recovers displaced prizes. The front well uses a dark insert and the lower compartment is concealed by the cabinet. The web renderer approximates glass transmission and resin translucence. Per-cubie and wheel inspection animations are omitted.
