# Implementation contract
Native macOS AppKit panel + WKWebView local classic scripts with no dependencies. Canvas pixels, midnight ink #191c32 outlines, cool periwinkle shadows, warm porcelain faces, seafoam #67edc0 accents, apricot highlights. Readable silhouettes against light and dark. World units are native art pixels, positive Y down, feet at bottom center. Main 32×40, children 20×26. All JS files use IIFEs with window globals.
- native/Feed.swift owns Foundation-only final class Feed { init(_ send: @escaping ([[String:Any]])->Void); func start(); func stop() }. Send complete snapshots on change on main queue as flat array of Agent dictionaries. Each {id:string,parent:string|null (root null),name:string,activity:string,status:'active'|'idle'|'completed'|'failed'|'cancelled'|'closed'|'unknown',updated:number epoch ms,started?:epoch ms,tool?:string,inferred?:bool,model?:string,tokens?:number,context?:number,limit?:number,reset?:epoch ms,role?:string}. Only sanitized fields. No raw content. Typed event normalization native.
- web/art.js owns window.Art.draw(ctx,x,y,options) integer foot x,y, options {small:boolean,seed:unsigned int,action:string,t:elapsed seconds,faceDir:1|-1,look:-1|0|1,blink:boolean,style:object,layers?:object}. Art.wardrobe = {hat:[string,...],hair:...,outfit:...,glasses:...,phones:...,extra:...,palette:...,face:...}, style values numeric indices, missing = generated defaults. Art.actions array of strings. Art layers flags body,gear,tools,fx default true.
- web/office.js owns Office.draw(ctx,width,height,seats,t,theme) native pixels, seats [{x,y}] feet, theme index, Office.themes string[]. Row pitch 64, seat pitch 56, left/right margin 24 plus half seat, rear wall 50px above back row zone. Day/night.
- primary owns native shell, web scene, settings, demos and packaging. QA owns tests. Acceptance via live sanitized metadata, transparent window, rendered screenshots and animation captures, isolated demo, interaction and lifecycle checks.
Actions: idle blink watch stretch adjust tap sit think pace notes read write edit terminal search web debug test pass fail build install git paint model audio plan review delegate wait approval compact limit offline error done cancel sleep wake walk wave carry land snack pet photo give receive highfive concern goodbye

## Runtime behavior

1. The native shell runs a single read-only adapter off the UI thread. Feed reduces typed changes into a bounded map. Only complete JSON snapshots cross the bridge. See [feed coverage](feed.md).
2. The renderer selects a root, walks the parent links with cycle protection, and assigns deterministic seats. Switching sources clears active actors and stops the adapter in demo mode. An empty feed has a single idle mascot explicitly marked unavailable.
3. Per-character appearance starts with a deterministic ID seed. Generated role styling, lead/worker defaults, role presets and individual overrides apply in that order. A global color override takes precedence. Unknown roles use a cosmetic archetype. No appearance or animation choice is fed back to Codex.
4. The movement loop adjusts positions separately from the quantized 12 Hz pose clock. A short hold suppresses flicker. A priority change can interrupt the pose. Completion transitions queue by parent to reduce simultaneous approaches. Fixed seats prevent static overlaps. Crossing a moving actor or a prop is still possible.
5. The renderer reuses a 56-pixel tile per visible actor and a cached office background. The overlay transfers rectangular interaction regions only when they change. Screen-space placement is owned by AppKit. A separate local demo accepts no host messages unless a native bridge is present.
6. Native exports require a save dialog. Imports accept only preset fields and bounded indices. The displayed page uses local classic scripts and a restrictive Content Security Policy. The app has no API to run tools or answer approval requests.

## File ownership

- native/main.swift owns the macOS panel, preference transport, menu, hit handling and operating system integration.
- native/Feed.swift owns local file watching, decoding, typed event normalization and state reduction.
- web/app.js owns the DOM, input, settings, thread selection, session switching and native message boundary.
- web/scene.js and web/motion.js own seats, pose scheduling, movement, event markers and particles.
- web/art.js, web/office.js and web/demo.js own all character artwork, office assets and scripted scenarios.
- tools/Capture.swift and tools/capture.js use WebKit and ImageIO for the reproducible asset exports. Studio.gif records a scripted cast with the same renderer. Closet.png is a WebKit snapshot. The other stills are canvas exports.
- windows contains a separate Electron host. The web scripts run independently of either desktop implementation, leaving a future Linux shell free to provide the same narrow bridge.
