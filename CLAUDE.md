# NSPanelManager Web UI

A browser-based "virtual NSPanel" for [NSPanelManager](https://github.com/NSPManager). It registers with the MQTTManager just like a physical Sonoff NSPanel (`model: "web"`) and lets the user control the same things the panel firmware can, without the Nextion screen's limitations. The long-term goal is feature parity with the panel firmware.

The NSPanelManager installation deploys it automatically, served under `/webapp/`.

**Target version: NSPanelManager's `devel` branch.** That's what the owner runs, and it has unreleased features (media players, covers, sounds, `tz_posix`). Build against the `devel` protocol, not `main`.

## Stack
React 19, TypeScript, Vite 8, Tailwind v4, Zustand 5, Radix (dialog, slider), `@stomp/stompjs`, protobuf via `ts-proto`, and React Router 7.

## Commands
- `npm run dev`: dev server. It proxies `/websocket/stomp` to the manager set in `VITE_MANAGER_HOST` (`host:port`), read from `.env.local`.
  - With several managers, keep one `.env.<name>.local` per manager and run `npm run dev -- --mode <name>`. The owner has `home` and `cabin`. See `.env.example`.
  - `*.local` files are git-ignored. Never commit manager IPs.
- `npm run build`: `tsc -b` followed by `vite build`.
- `npm run lint`: ESLint, including `react-hooks` rules. **Lint is clean (0 problems). Keep it that way.**
- `npm test` runs Vitest in watch mode, and `npm run test:run` runs it once.
  - Tests use jsdom and live next to the code as `*.test.ts`.
  - Test `commands.ts` by mocking `./stompService` and decoding the bytes passed to `publishManagerCommand` (see `commands.test.ts`). Test stores directly with `getState()`.
  - Add tests for new commands and store logic.
- `npm run proto:sync [-- <ref>]`: downloads `protobuf_nspanel.proto` and `protobuf_nspanel_entity.proto` from NSPanelManager `docker/protobuf/` at `devel` (or `<ref>`), then regenerates.
  - The upstream commit is recorded in `src/proto/UPSTREAM`.
  - Never hand-edit `src/proto/` or `src/generated/`. Sync them instead.
- `npm run proto:generate`: regenerates `src/generated/` from `src/proto/*.proto` (needs `protoc` 3.19 and ts-proto).

## Architecture
```
manager (MQTT) ⇄ STOMP websocket ⇄ stompService ─▶ Zustand stores ─▶ pages/components
                                       ▲                                   │
                                       └──────── services/commands ◀───────┘
```
Imports only point one way: components → `commands` → `stompService` → stores. **Stores never import services.** This keeps the code free of import cycles.

### Connection flow (`src/services/stompService.ts`)
0. `useConnectionStore.status` tracks the flow: `connecting` (socket closed, stompjs retries every 5 s), then `registering` (socket open, waiting for accept and config), then `ready` (config received).
   - `App` renders a `<Navigate>` to the loading page whenever the status isn't `ready`.
   - `LoadingPage` redirects to the main page once the status is `ready`.
   - On socket close, subscriptions, timers and the config are cleared and the status goes back to `connecting`.
1. Connect to `ws(s)://<host>/websocket/stomp` (`wss` when the page is served over https). On connect, subscribe to `mqtt/nspanel/<virtualMac>/command` and send a JSON `register_request` to `mqtt/nspanel/mqttmanager/command` every 5 s.
2. The register accept (base64 JSON) gives `address` (the manager address) and `config_topic`. Stop the register timer, publish status `online`, and subscribe to the config.
3. **`NSPanelConfig`**: on every new config, `newConfigCleanUp()` drops the dependent subscriptions and resets the stores. Then subscribe to:
   | Topic (prefixed `mqtt/nspanel/mqttmanager_<addr>/`) | Message | Store |
   |---|---|---|
   | `status/weather` | `NSPanelWeatherUpdate` | `useWeatherStore` |
   | `all_rooms_status` | `NSPanelRoomStatus` | `useRoomsStore.globalRoom` |
   | `room/<id>/state` | `NSPanelRoomStatus` | `useRoomsStore.rooms` |
   | `entity_pages/<id>/state` (entity pages) | `NSPanelRoomEntitiesPage` | `useEntityPagesStore` |
   | `entity_pages/<id>/state` (room scene pages and `config.globalSceneEntityPageIds`) | `NSPanelRoomEntitiesPage` | `useScenePagesStore` |
   | each entity slot's `mqttStateTopic` (when set) | `NSPanelEntityState` (oneof) | `storeEntityState`: `light`, `thermostat`, `mediaPlayer` and `cover` go to `useLightsStore`, `useThermostatsStore`, `useMediaPlayersStore` and `useCoversStore` |
4. Outgoing commands live in `src/services/commands.ts`:
   - The low-level `send*` builders create the `NSPanelMQTTManagerCommand` (protobuf, the `oneof CommandData`).
   - `sendNspanelMqttManagerCommand` adds `nspanelId` and encodes the command.
   - `stompService.publishManagerCommand` publishes the bytes to `mqttmanager_<addr>/command`.
   - UI-level actions (`toggleRoomLights`, `handleMainPageLightSlider`, `handleLightPageSlider`, `toggleLight`, `activateScene`, `saveScene`, `setThermostatTemperature`, `setThermostatOption`, `openCover`, `closeCover`, `stopCover`, `setCoverPosition`) read the stores with `getState()` and call the builders. Add new commands here.
   - Activating a scene is the same `toggleEntityFromEntitiesPage` command as toggling an entity: the manager sees the slot holds a scene. Saving is `saveSceneCommand`.

Incoming bodies are base64 protobuf, decoded by `convertProtbuf` in `src/services/protoService.ts`. Add new incoming message types to its `messageRegistry`.

### Stores (`src/stores/`)
- Stores hold data and setters only. Logic that sends commands goes in `services/commands.ts`.
- One store per kind of manager message, plus `useConfigStore` (config, current room, room order; it persists `virtualMac` and `friendlyName` to localStorage), `useUIStore` (main page mode, orientation, room selector) and `useIdleStore` (the screensaver timer).
- Pattern: `create()(devtools((set, get) => ({...}), { name }))`. Always pass an action name as the 3rd argument to `set` (`set({...}, false, "actionName")`).
- Records are keyed by `String(id)`.
- In components, select narrowly (`useStore((s) => s.x)`). Outside React, use `useStore.getState()`.

### Pages and routes (`src/routes.tsx`, base `/webapp`)
- `/webapp`: LoadingPage. It shows the connection status, then goes to the main page once the status is `ready`.
- `mainpage`: scenes button (top left), ceiling and table toggles (long press = lock the sliders to that light type), brightness and kelvin sliders, room and all-lights mode, room selector (long press = list).
- `roompage`: a horizontal swipe carousel over *all* entity pages of all rooms in config order. Each page is an `EntityGrid` with 4, 8 or 12 slots.
  - The position is `useConfigStore.currentRoomId` plus `currentEntityPageIndex`. Every room change must reset the index (see the tests).
- `scenespage`: the same carousel over scene pages, opened from the main page's scenes button.
  - Room mode: the scene pages of all rooms (`currentRoomId` + `currentScenePageIndex`, set with `setCurrentScenePage`). Swiping into another room's scenes makes it the current room, like the firmware.
  - All mode: the global scene pages; the position is local state.
  - `SceneGrid`: tap a scene to activate it. Scenes with `canSaveScene` (NSPanelManager scenes) have a save button: hold it 3 s (`useHoldToConfirm`), then "Scene saved" shows in the header for 1 s.
- `PageCarousel` (header with back, ◀ title ▶, and the swipeable pages) is shared by both carousels. The sequences come from `utils/pageSequence.ts` (`buildRoomSequence`, `buildGlobalSequence`, `findPosition`, `neighbours`).
- `lightpage/:id`: brightness, kelvin or saturation, hue.
- `thermostatpage/:id`: opened by tapping a thermostat on the room page (its card shows the setpoint).
  - Laid out like the panel: room temperature, the setpoint with ‹ ›, and the option buttons (`Mode`, `Fan`, `Presets`, `Swing`, `H Swing`, only those the thermostat has) centred below.
  - ‹ › step the setpoint by the manager's `stepSize` (`utils/thermostat.ts`). Sent 1 s after the last change, or when leaving the page; shown in yellow until the manager reports a new value.
  - Pressing an option button shows that option in place of the setpoint, and ‹ › step through its values (`cycleOption`). The choice is sent 2 s after the last ‹ ›. Pressing the same button again cancels an unsent choice; the view closes 5 s after the last press. Closing, switching option or leaving sends an unsent choice right away.
  - `setThermostatOption` sends the option's `name` and the value's `value` (the manager matches them against its labels).
  - The option icons in the state are Nextion font glyphs, so the page uses its own lucide icons per option name.
- `coverpage/:id`: opened by tapping a cover's name on the room page (the right-hand side toggles it, like lights).
  - Laid out like the panel's `blinds` page: presets | open, stop, close | a vertical position slider. The header shows the name and the state with the position (`Opening… 40%`).
  - Controls the cover doesn't have are hidden (`utils/cover.ts`, `coverAxisControls`). Open and close fall back to moving to 100 or 0 when the cover can only take a position.
  - A cover that can set both position and tilt gets a header button that switches all three columns to the tilt (`CoverAxis` in `types.ts`).
  - A position sent from the page is shown, in yellow, until the cover reports it or for 5 s, so the slider doesn't jump back while the motor starts.
  - Stop sends a real `STOP`. The panel firmware's stop button sends `OPEN`, which is a firmware bug: don't copy it.
  - `Slider` takes an `onCommit` prop for sliders that don't send light commands.
- `screensaver`: weather or clock, according to `config.screensaverMode`.
- `dropdown`: a placeholder, pulled down from the main page. It will hold entities later.

### Swipe navigation (`src/components/SwipeStack.tsx`)
- `App` renders `SwipeStack` instead of an `<Outlet>`. `SwipeStack` draws the current page and the page underneath it, each through `Screen`, which uses `useRoutes(pageRoutes, path)` to render any route by path.
- **Swipe up** goes to the parent page:
  - light page / thermostat page / cover page → room page → main page → screensaver; scenes page → main page.
  - The parent pages are listed in `swipePages` and `parentPageOf`.
- **Pull down** opens the page's `dropDownPage`. Only the main page has one.
- Gestures use `motion/react` pan handlers:
  - The axis is decided after 8 px.
  - A drag swallows the following click (`onClickCapture`).
- Put `data-no-swipe` on elements that need their own drags, such as sliders.
- After a long press that navigates, call `useUIStore.lockPointerEvents()` (a 300 ms overlay), so the lifted finger doesn't click on the new page.
- `routes.tsx` must not import `App`, and `Screen` isn't in the components barrel; both rules avoid import cycles.

### Background (`src/components/Background.tsx`)
- `CrossfadeImage` shows the photo from `useBackgroundImage`.
  - Per-room photos are switched **off** (`ROOM_BACKGROUNDS_ENABLED = false`), because the test photos and hard-coded room ids don't match the owner's rooms.
  - With them off, every page uses the default photo (Jeremy Bishop, Unsplash).
  - Proper per-room backgrounds, chosen by the user, are planned for later.
- `RoomGlow` adds a tint that follows the room's brightness and colour temperature.
- A vignette and a noise layer go on top.

## Conventions
- Import through the `@/` alias, which maps to `src/`. Folders re-export through `index.ts` barrels.
- Use generated proto types and enums directly (for example `NSPanelRoomEntitiesPage_EntitySlot_EntityType`). Don't redefine them.
- Styling: Tailwind utility classes.
  - Use the shared class names in `src/styles/classNames.ts` (`card`, `cardBg`, `cardBorderShadow`) rather than repeating card styles.
  - The accent colour is `#ffc101`. Layouts switch on `useUIStore.orientation` (`landscape`/`portrait`) and use `md:` for larger screens.
- The app never scrolls: every page must fit the visible area, also with the browser's bars showing.
  - Rows that fill the rest of a page are `minmax(0,1fr)` (or have `min-h-0`), so they can get lower than their content. A plain `1fr` can't.
  - `short:` (`src/index.css`) applies on screens up to 400 px high, mostly phones on their side. Use it for smaller text, icons and padding.
  - Check new pages at 360×580 and 780×260.
- Long-press interactions use `useLongPress` and `useLongPressLock` from `src/hooks/`.
  - `useLongPress` ignores presses that start on a nested `button`, `a` or `input` (`isFromInteractiveChild`). Buttons inside a long-press row therefore just use `onClick`.
  - Don't bypass that check: the row's `preventDefault()` on `touchend` would kill the button's click on touch devices.
  - Presses that move more than 8 px are cancelled, so they don't fight with swipes.
  - Always test touch interactions on a real phone or tablet: desktop mouse behaviour differs.
- Follow the Rules of Hooks: no hooks inside conditions, ternaries or `.map()`. Extract a child component instead.
- Don't copy props or store values into state with a `useEffect` (`react-hooks/set-state-in-effect`).
  - To reset or follow state when a value changes, adjust it during render, guarded by a "last seen" state:
    `if (value !== lastValue) { setLastValue(value); setX(...) }`
  - Used in `Slider`, `LightPage`, `SwipeStack` and `useBackgroundImage`. See https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
- Never read or write `ref.current` during render; only in effects and event handlers.
- Use `useEffectEvent` when an effect needs the latest values without re-running (see `App`'s idle timer).
- Statements are statements: write `if (cond) doThing()`, not `cond ? doThing() : ""`.
- The build targets old Chromium and Safari (`chrome60`, `safari12`) for smart TVs.

## Working with the owner
The owner is learning by building this. Make small, focused changes in the existing style, explain non-obvious decisions, and ask before large restructures.
