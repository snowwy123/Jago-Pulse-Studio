# Developing Pulse

## Build

Use Node.js 18+ and the Windows .NET Framework 4.8 C# compiler. Run Build.ps1 from this repository. It generates editable examples, assembles index.html and Jago-Pulse.html, then builds the Windows host. Dependencies are checked in; no network or package install is required. Generated HTML belongs in source for offline use and GitHub Pages.

Package.ps1 -Output <fresh-directory> builds app/browser ZIPs and archives Git HEAD for the source ZIP. Commit the intended source before packaging. Build-manifest.json records the commit and ZIP hashes. Public release packaging and previews should remain separate.

## Architecture

- analysis.js: original local FFT/onset/tempo/beat/novelty analysis, generated cuts and optional expressive beat following. A Blob worker keeps analysis off the UI thread. Tempo confidence is heuristic; energy regions are not semantic sections.
- direction.js: briefs, choreography, smoothed/event cues, integrated speed, easing, colour journeys and validation of deeper controls.
- catalogue.js and vocabulary.js: six collections, named structural variations and original deterministic Canvas renderers. Every look must contain visible artwork, differ from its siblings, animate and seek without history.
- palette.js: role colours, locks, extraction, contrast and reusable palette data.
- composition.js: evolution, continuous motion clocks, independent signal routing, passage directions, dependency validation, masks, links and shared group controllers. Preserve transitive dependencies of locked layers; remap references alongside identifiers.
- studio-editor.js and stage-editor.js: family audition, palette UI, relationships, passage controls, isolation, timing gestures and direct canvas text edits. Preview state must stay out of saved projects and exports.
- core.js: editable model, deterministic generation, pose evaluation, scene/layer rendering, bounds and hit testing. Render from seed/time rather than accumulating simulation state.
- fields.js: placed or full-frame procedural systems and finishing effects. Preserve inherited alpha for fades and brightness response.
- lyrics.js: SRT/VTT/LRC parsing, estimated plain-text arrangement, cue rendering and SRT output.
- app.js and music-editor.js: basic editing, imports, recovery, playback and timing controls. Snapshots deep-copy mutable project settings while sharing immutable embedded assets/audio/analysis.
- deep-editor.js and alternatives.js: motion points, selection/groups, sprite setup, paged text cues, recipes, briefs and variation audition.
- export-editor.js: exact-frame media export through Mediabunny, original store-only PNG ZIP writing, cancellation and memory guards. Playback recording is a fallback. Audio excerpt offsets, gain and loop bounds must match preview.
- speech-editor.js and Source/Windows/App.cs: optional local whisper.cpp bridge. No remote transcription service. Native executable/model paths are user-selected or found in the optional adjacent Transcription folder.

Projects embed image/font/audio data. Source-track text timestamps stay absolute; render accounts for audioStart. Sprite sheets are PNG assets with layer-level grid/playback metadata. Workscape registration and editable snapshot integration are supported. Video footage layers are not implemented.

## Verification

Run node --test Source/Tests/*.test.cjs. These include fixed-tempo/silence fixtures, locks, validation, palette roles/locks, dependency preservation, palette journeys, motion, transcript formats and gradual expressive timing.

Browser tests use Playwright with Edge. Set PULSE_PLAYWRIGHT to its module location and PULSE_TEST_WORK to an isolated output folder. Run browser.cjs, visuals-browser.cjs, deep-browser.cjs and language-browser.cjs. The deep test uses browser.cjs's timing-test.wav; point PULSE_TEST_FIXTURE at that output. music-browser.cjs additionally needs PULSE_TEST_AUDIO. User-track projects and media are personal test outputs, not app examples.

The Windows --check <directory> diagnostic checks startup using an isolated WebView2 profile. --speech-check <directory> reads speech-check.json with explicit executable, model and audio paths and writes a real local transcription result. No test should modify the user's normal recovery profile.

Decode exported files independently to check frame count, timestamps, audio and alpha. Compressed VP9 alpha need not be bit-exact; PNG sequences should be. Frame-perfect export means timeline frames are encoded, not that lossy codecs reproduce every pixel exactly.

## Dependencies and research

Pulse's code is MIT-licensed. The unmodified Mediabunny 1.61.4 bundle is MPL-2.0; its licence, attribution and complete corresponding npm source are in Notices. The optional whisper.cpp/model pack is separate and includes its own MIT licences and provenance. No user music, noncommercial lyric dataset or model is part of the app/source ZIPs.

Primary references:
- https://mediabunny.dev/guide/writing-media-files
- https://mediabunny.dev/guide/media-sources
- https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Using_the_WebCodecs_API
- https://librosa.org/doc/latest/auto_tutorials/01-intro/06-rhythm.html
- https://github.com/ggml-org/whisper.cpp
- https://arxiv.org/abs/2506.15514

The DSP and visual systems are original implementations. Do not claim semantic verse/chorus recognition, source separation, perfect sung-lyric accuracy or true word alignment. Word display uses explicit imported/manual times where present and estimates within phrases otherwise.

Research references for this pass: p5 noise documentation (https://p5js.org/reference/p5/noise/), Babylon.js particle-system documentation (https://doc.babylonjs.com/features/featuresDeepDive/particles/), and the W3C relative luminance definition (https://www.w3.org/WAI/WCAG21/Understanding/relative-luminance.html). These informed concepts and colour maths; the visual-family kernels are original Canvas code with no added rendering dependency.


## Workspace UI

workspace-ui.js organises existing control nodes into task/property tabs, preserving IDs, listeners and model bindings. All original control IDs must remain in the document. The fixed stack uses stable row nodes while values change: rebuilding on field blur can swallow the next selection click. Row actions resolve current model objects by ID so undo/replacement cannot leave stale object handlers. Preview states and panel navigation do not belong in portable project data.

workspace-browser.cjs exercises real tab visibility, overlap selection, stacking, locks, live slider undo, context-specific sizing, imports and MP4 export. Existing lower-level control regressions use test-panels.cjs to expand panels independently of navigation; keep that helper test-only. Analysis, rendering and musical checks remain independent of the interface layout.

Layout research: Kdenlive’s workspace documentation (https://docs.kdenlive.org/en/user_interface/customizing_interface.html) and Blender’s contextual Properties editor (https://docs.blender.org/manual/en/5.0/editors/properties_editor.html). No UI framework or third-party code added.


## Major creative controls

major.js contains pure scoped selection, time parsing, resize/rebalance, drift/channel evaluation, palette journeys, text layout and the ordered effect renderer. new-fields.js contains eight family integrations (seven shape kernels and the vocabulary type-blocks renderer). major-ui.js connects model controls to the existing undo/bind system; major-extras.js promotes the family chooser and bridges timing/export controls. Keep IDs and legacy defaults intact. pulseMajorComplete marks the fully assembled interface.

Channels use normalised scene time with per-property points, stable sorting, bounds and duplicate-time validation. Resolve order is presets/keys → musical response/groups/relationships → drift → independent channels; field-specific perspective drift remains a later field operation. Colour journeys feed the original direction colour mapper. Default paletteJourney=off, no channels/drift/effects override preserves older projects. Effect stack undefined reads legacy finish amounts; once edited, effects is authoritative. Rendering must remain stateless, including phosphor echoes (fresh raw earlier frames, never accumulated playback buffers).

Output uses a cloned composition at the requested same-aspect dimensions, independent of preview resolution. VideoEncoder.isConfigSupported preflights requested codecs. Do not promise universal 4K hardware encode. In-memory memory limits still apply; exact PNG provides a codec-independent export. Custom resize is previewed before applying; merely auditioning changes must not create undo or dirty state.

Primary implementation references: Blender per-channel F-curves and snapping (https://docs.blender.org/manual/en/latest/editors/graph_editor/fcurves/editing.html), Kdenlive transform/aspect controls (https://docs.kdenlive.org/en/effects_and_filters/video_effects/transform_distort_perspective/transform.html), and MDN codec capability checks (https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/isConfigSupported_static and https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection). These informed interaction and capability choices; no additional rendering dependency or copied visual kernels were introduced.

major.test.cjs covers pure model behaviour. major-browser.cjs exercises real visible scopes, briefs, import decisions, independent channels, effects and 4K PNG/HD MP4 output. language-browser.cjs checks all 141 looks for meaningful motion, distinctness and repeatable seeking. Run editor regressions and multiple real-track analyses after changes that affect shared rendering/timing.


## Workflow and quick refinement (0.8)

workflow.js contains targeted repeat movement, music response and PCM WAV helpers. workflow-ui.js reorganises existing nodes rather than copying controls, preserves scene-level Motion access when no layer is selected, and keeps precision controls below a clear quick-action scope. Its declarations use a block scope because earlier scripts share lexical globals. workflow-output.js offers file routes, not a fake direct-transfer bridge.

Compare-three previews now use Major.surprise and the same family pool/locks as the main Surprise action. Projects are kept separate until choosing one; preview-only size and clocks stay outside saved data. The shared audio clock plays the current track while all cards scrub/render synchronously. Cancelling stops preview/audio without replacing the model.

Full-frame zoom/rotation are applied once in core.fieldTransform; legacy Fields must not apply the same reaction a second time. Overscan covers rotated frames. Flow-speed response now uses reactAmount and musicBoost. Quick music settings use localMusic to override a composition-wide signal for only their target layers. Repeated images keep their outer pose while internal tiled cells pan and clip to the original frame.

Research references: Blender camera fit (https://docs.blender.org/manual/en/latest/editors/3dview/navigate/camera_view.html) informed fitting artwork to the editor bounds; Ableton’s Session View alternatives/scenes (https://www.ableton.com/en/manual/session-view/) informed auditioning alternatives before choosing one. Original implementation, no added dependencies.


## Musical evidence and film composition (0.9)

timing.js performs original multiband flux consensus, local passage votes, phase fitting and optional dynamic-programming attack tracking. analysis.js serialises it into the worker before its own installer. Confidence is a heuristic, not a calibrated probability. Reject aperiodic low-correlation evidence; expose half/double-time and other plausible alternatives. Fixed-tempo and changing-tempo tests use independently known beat timestamps, not the detector output as truth. Real-track tests exercise integration and provide private listening-review files; they do not establish human-labelled accuracy.

film.js owns seeded visual arcs, recurring family choices, family-specific response defaults, role weights and end-settling clocks. Preserve named-look variation, explicit drift, locked scenes/layers and Original mode. Older projects without the new fields default to Original/family-responses off; new projects opt into cohesive generation. Visual roles do not claim semantic musical structure.

directions.js stores up to eight bounded visual snapshots without embedded audio/assets/analysis or recursively copying the bank. Lightweight beat grids preserve timing during Restore; explicit adaptation keeps current track timing and rescales scenes. art-ui.js uses block scope, explicit drafts/Apply/Undo, reduced-motion-aware gallery animation and close-cancelled preview playback. Comparison previews never replace project state.

Run art.test.cjs and art-browser.cjs alongside all earlier regressions. The new browser test uses an actual supplied track, audition cancellation, pulse correction/undo, recipe scope, alternative capture, retained bank across replacement, linked preview playback and project reopen. Native readiness includes pulseArtReady. Source-free recipe examples contain no user music.

Primary rhythm references: https://librosa.org/doc/0.10.2/generated/librosa.beat.beat_track.html and https://essentia.upf.edu/reference/std_RhythmExtractor2013.html . These informed multi-feature evidence and dynamic tracking concepts. No external DSP package or copied implementation is included.


## Task navigation and Words (0.10)

navigation-ui.js reorganises existing controls, adds task-level routes and keeps generation replacements in Create. Existing IDs/bindings remain. New pane keys participate in the shared task system; navigation/preview state stays out of project data. Quick scope defaults to a selected visual layer, or scene visuals for text/no-layer selections. Generation-only continuity stays in Film shape; scoped evolution lives beside motion/reaction. Test-only panel expansion exposes hidden generation controls for low-level regressions.

lyrics.js now owns caption validation, enhanced LRC/WebVTT word starts, weighted estimates, bounded shifts, split/merge, excerpt-relative export, wrapping/readability and stateless karaoke drawing. direction.js calls its normaliser when validating. Cue/word timestamps remain absolute source time; composition export rebases/clips without mutating the source project. Imported multiword VTT segments are conservatively labelled estimated. Explicit word intervals must be ordered, non-overlapping and match phrase text. Changing phrase content/boundaries invalidates the old word alignment.

lyric-workspace.js handles phrase selection/search, source-clock fields, bounded listening, tap marking, manual words, waveform drag drafts and export. A drag commits once on pointer-up; cancellation leaves model untouched. words-ui.js separates scene text from lyrics and adds atomic multi-scene text placement, explicit title hiding, generation protection and selected-only update. Respect scene locks, layer limits and Undo. Optional native transcription is unchanged; do not claim automatic sung-word alignment.

Primary references: Aegisub audio/subtitle timing workflow (https://aegisub.org/docs/latest/overview/), the W3C WebVTT timing/cue-text specification (https://www.w3.org/TR/webvtt1/), and Blender contextual properties (https://docs.blender.org/manual/en/5.0/editors/properties_editor.html). Original implementation; no new dependency or copied source.

Run lyrics-workspace.test.cjs, navigation-browser.cjs and lyrics-browser.cjs alongside earlier suites. The latter uses supplied audio and an excerpt for actual playback, enhanced imports, waveform Undo, explicit-word rendering and VTT rebasing, then exports the source-free word example. Native readiness includes the new navigation/word modules.

Asset loading now uses an operation serial and project identity. A completed decode from an older load cannot replace the active project's audio/images. Exact export captures its source audio buffer and gain at start, preventing asynchronous changes from leaking into output. lyrics-browser.cjs deliberately delays a previous-track decode while opening a source-free example and checks the resulting export.


## Surprise refinement (0.11.2)

Major.surprise owns palette and cutting exploration; runGeneration no longer pre-rerolls a conflicting palette. Palette.explore expands broad surprise without changing the existing Fresh palette action. generatedPaletteJourney ignores stored custom stops only for an automatically selected journey; manually choosing/editing a journey clears it. Flow clocks start at the excerpt; analysis events remain source-clock and manual passages composition-clock. Keep-direction preserves the resolved family pool independently of colour/cut choices.

analysis.cuts supports measured/breathing/bursts/build duration weights before snapping to the selected evidence. Sparse candidates cap the scene target. It does not change the detector, BPM or corrected grid. New model defaults omit generated text; examples explicitly opt into their established typography. The standalone text control does not change imported lyrics.

Run all model tests (116), plus surprise-browser.cjs. The browser check requires three named supplied tracks in PULSE_TEST_AUDIO_FOLDER (defaults to Downloads), Playwright on NODE_PATH and PULSE_TEST_WORK for private output. It exercises actual buttons, text off/on, same-seed generation, colour locks, Undo, comparison descriptions and three-track cut evidence. Track results validate integration/marker adherence, not human-labelled beat accuracy or listening quality. Windows --check remains startup evidence only.

## Experimental feedback and depth branch

The top-bar Experimental visuals lab adds optional scene-bound settings (`scene.experimental`). `experimental.js` validates plain settings and renders stateless perspective depth; `feedback.js` adapts pinned local Butterchurn with bounded resources and local PCM audio. `experimental-ui.js` owns draft audition, scope/Undo and source-free examples. The ordinary family generator remains available. No arbitrary preset code is accepted from project files.

Run `node --test Source/Tests/*.test.cjs`. For `Source/Tests/experimental-browser.cjs`, install Playwright outside the source tree (or set PULSE_PLAYWRIGHT) and set PULSE_TEST_WORK to a private output folder. PULSE_TEST_AUDIO_FOLDER selects the private test-track directory. Do not publish its supplied music or test artifacts.

Feedback seeking is approximate. Exact feedback exports are blocked; use still PNG or real-time WebM. The separate phosphor-history filter is bypassed with feedback to prevent recursive GPU contexts. Depth supports ordinary exact-frame output. Artist presets retain their own colours/camera behaviour. Windows experimental builds use a separate Pulse-Experimental WebView2 profile. See Notices/Butterchurn.md for dependency versions and provenance.


## Musical styles and environments (0.13.0 experimental)

musical-style.js owns stateless beat subdivisions, causal envelope averaging, signal routing, local hue policies and reviewed scene-cut planning. style-atlas.js owns three direct-time instruments; cosmic-environment.js owns bounded WebGL2 space/sky surfaces. The ringed planet analytically intersects an orthographic sphere and ring plane, uses spherical rotating procedural textures and mutual shadow tests. No external renderer or texture dependency was added. Source-referenced shaders are not copied.

Keep source audio time separate from motion time. Pixel worlds now sample audio before travel scaling. Preview excerpt offsets restore manual beat offsets in depth rendering; pixel/water receive the current scene span so auditions and full-film renders use the same cyclic interval. Musical smoothing is evaluated from fixed past samples, never accumulated playback state.

design-engine.js adds aspect-correct radial copies, independent delayed signals/motion, gradients, stars/arcs/waves and closed/smoothed paths. Instance limits remain 1024 and element limit 24. manual sliders preview without rebuilding during a drag. lab-precision.js edits the existing range input; it is not a second property model. Whole-song option nodes are shared between home and lab; colour movement is one extended existing chooser.

Tests: musical-style.test.cjs, design-instruments.test.cjs; musical-style-browser.cjs, environment-styles-browser.cjs, planet-browser.cjs, design-instruments-browser.cjs, instrument-export-browser.cjs and musical-tracks-browser.cjs. Private track paths are supplied with PULSE_TEST_TRACKS JSON; no private audio enters examples or packages. Existing authoring/journey and pixel/water/wallpaper regressions remain relevant. Quantitative tests establish timing/render/seek behaviour, not a human listening judgement.


Preview budgeting: preview-budget.js is a pure preview-copy policy; do not apply it to export projects. preview-budget-ui.js reuses one local quality selector across main/lab. Run preview-budget.test.cjs and preview-budget-browser.cjs (JAGO_TEST_OUTPUT for evidence). CPU throttle4x is synthetic: report frame times and unchanged authored/export state, not lower-end hardware certification.

## Interface (0.25)

`index.html` holds the bar, menus, layer rail, stage, timeline and the three inspector hosts: tasks, the selected layer or scene, and all layers. Feature modules still create their own controls; `shell.js` runs last and puts each one in its place. `PulseShellMissing` lists any control it could not find and should stay empty. `workspace-ui.js` switches panes. `style.css` holds this studio's own colours and parts.

When `shell.js` moves controls out of a container, that module must listen on the controls themselves and query the document, not the container.

`look.css`, `look.js` and `fonts` are copies of the look shared by every studio. Edit them in `Jago-Suite/Suite/Look` and run `sync.cjs` there. `shell-browser.cjs` checks the interface. Other browser tests load `workspace-driver.cjs`, which opens the panel holding a control before using it.

## Moving controls

`drives.js` turns a control into something that moves by itself. `targets` names each control by its element id; `apply` runs after the section controls in `music-controls.js`, so previews, exports and wallpapers agree. A drive follows an analysed signal, marked hits, a beat-locked wave or recorded moves. Live MIDI and slider positions are only used while the hand is moving (`PulseDriveLive`); exports read saved points. `drives-ui.js` adds the wave button, the panel, recording and MIDI. Run `node --test Source/Tests/drives.test.cjs` and `node Source/Tests/drives-browser.cjs`.

## Send

`suite-bridge.js` and `Windows/JagoSendHost.cs` are copies. Edit them in `Jago-Suite/Suite/shared` and run `node sync-bridge.cjs` there. `suite-adapter.js` holds what Pulse itself sends and receives. Check with `node Jago-Suite/Suite/Tests/send-routes.cjs pulse`.

## Strength, beat looks and pictures

- presence.js: Visual strength and Beat punch. Both are project settings (`presence`, `beatPunch`). A film saved before they existed carries neither, and every change to how something is drawn is held behind `presence > 0`, so old films stay pixel for pixel the same.
- beat-fields.js: five families drawn from the last few beats (Shockwaves, Light wall, Beat confetti, Sunburst, Poster shapes).
- picture-fx.js and picture-ui.js: treatments for imported pictures, and the drop-a-picture route. The picture itself is never changed. `PulsePicture.scenes` cuts a whole film to the beat. See-through pictures (`clear`) are treated as cut-outs: nothing is painted behind them, and the returned canvas carries spare room (`pulseRoom`) that `paintImage` allows for.
- picture-clips.js and clip-ui.js: video clips. A clip is an image asset whose `clip` holds packed WebP or PNG frames; `data` is its first frame. Any exact render must await `PulseClips.prepare(project, time, images)` first (`PulseExperimental.prepareFrame` does). Previews draw the nearest frame and redraw when the right one is unpacked. Loops sent from other studios become clips too.
- picture-depth.js and depth-ui.js: painted depth. The asset's `depth` holds the painted shapes, the layer's `apart` holds how they move and what the music treats. (`layer.depth` is an older, unrelated setting.)
- Source/make-examples.cjs writes every drawn example. Run it after changing how films are generated; keep examples to things the gallery preview cannot show.
- living-fields.js: second drawings of the Cellular, Orbital lattice, Chromatic blobs, Ink blooms, Falling sparks and Branching families, plus denser particle ribbons and orbits. It wraps the earlier painters. It needs `presence > 0`; cells also need `cellTreatment: 'living'`, and particles, orbits and orbiting letters need the layer flag `redraw`, which new films get in `catalogue.js`.

## Visual library, workshop and song films (0.36)

- renewed-looks.js: third drawings of the light, haze, aurora, stream, terrain and tunnel looks. Held behind `presence > 0`, like living-fields.js. pattern-fields.js, forms.js, style-atlas.js, depth-engine.js and type-language.js carry their own redrawn looks behind the same test.
- Original flow draws with its current renderer only when `flow.drawing === 2`. New scenes get it; saved ones without it keep the old picture.
- design-engine.js is the Build your own engine: `parts` (up to 40, each with copies, trail, orbit and up to six music `links`) and one `stage` (backdrop, mirrors, echoes, camera). `starters` are the finished designs, `invent` makes a new one and `vary` moves an existing one. design-ui.js is its panel, with its own undo.
- Tools/make-music-examples.cjs plans the films that follow a song: one place, palette and cutting speed per section. It leaves the recordings alone. `import <hits.json>` assembles Long way up from its Sound files.
- music-controls.js: section colours now reach a look's `secondColour` too, in films with `presence > 0`.
- Checks: workshop.test.cjs, visual-library-browser.cjs, sound-music-examples-browser.cjs.

## Forces of nature, ink and living networks (0.37)

- nature-model.js holds six families (fire, gravity, clouds, land, ink, colony): their looks, six controls each and saved settings. `of` remembers which look the values belong to, so a different look starts from its own.
- nature-renderer.js draws fire, black holes, clouds and land. These depend only on time, so any frame can be drawn on its own. Land is carved once in short bursts by land-carve.js; exact renders wait for it.
- living-renderer.js runs the ink and the networks: 30 fixed steps a second from the start of the scene, with saved states to jump back to. Seeking, looping and export therefore repeat exactly. Anything that needs an exact frame must await `PulseExperimental.prepareFrame` when `prepares(engine)` is true.
- land-carve.js is copied into World (`Source/Web/land-carve.js`) and 3D (`Source/land-carve.js`, as a module). Change them together.
- Accretion halo uses the black hole renderer when `presence > 0`.
- Checks: nature.test.cjs, nature-browser.cjs.

## Foam and the wandering lens (0.38)

- `ocean.foamLook`: `water` is the current foam. A saved scene without the field is read as the earlier speckled foam, so every shipped example names the one it was made with. Calm seas get thin, broken foam from `calm` and `froth` in shared-environment.js; the 3D Workshop holds a copy.
- The Wandering lens black hole bends a whole galaxy (`galaxy()` in nature-renderer.js), since a lens over an empty sky has nothing to bend.
