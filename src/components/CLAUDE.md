> Correction banner: sections below still describe the pre-strip community
> hub, accounts, blueprints and cloud library sync. Those are removed from
> this fork; the local IndexedDB library is the only plan store. Live plans
> are gone as well; the app is fully local now.
>
# App UI (src/components)

The board has its own notes in `flow/CLAUDE.md`, the Pool worksheet in `pool/CLAUDE.md`.

## Interface scale: two pixel spaces

- `src/lib/ui-scale.ts` owns the size setting (60-200% of a default that is itself
  `UI_SCALE_BASE`, or `UI_SCALE_PHONE_BASE` on compact screens). A boot script in
  `layout.tsx` stamps `--ui-scale`, `data-compact` and `data-snug` before first paint.
- The app shell is CSS-`zoom`ed (`.ui-scale-shell`); the board UNZOOMS itself and carries
  the factor through its camera (`boardMaxZoom`, `boardZoomScale`). Never CSS-zoom the
  board: React Flow then measures cards and the pointer in two different spaces.
- Every measurement must know its space. REAL px: `clientX`, `getBoundingClientRect`,
  `window.innerWidth`, anything inside `.react-flow`, anything portaled to `document.body`.
  SHELL px: `offsetWidth`, `clientWidth`, `scrollLeft`, style lengths, ResizeObserver rects.
  The ratio is `getUiScale()`. Body portals keep real-px positioning and wear `.ui-zoom`.
- Viewport units are not divided by zoom: inside the shell use `--ui-vh` / `--ui-vw` /
  `--ui-dvh`, never bare `vh` / `vw`.
- The `compact:` / `snug:` Tailwind variants key on the html attributes, not media
  queries. `getUiScale()` is 1 where `matchMedia` is missing (server, jsdom).

## Compact mode (phones, small windows)

- `src/lib/compact-view.ts`: compact when the window is phone-sized in REAL px (under 900 wide or 560 tall;
  the Size setting can lower that, never raise it, so a bigger Size cannot turn a desktop window into a phone), or when
  the shell leaves under 800 x 440 shell px for the columns. A desktop window of 1280 x 720 or more is never compact at
  any Size (Large leaves 842 x 473). The boot script in `layout.tsx` repeats the rule (`ui-scale-boot.ts`); a test pins
  that the two agree. Ask the media query, never `window.innerWidth`, which mobile browsers widen when content overflows.
- Compact swaps the three columns for the board plus two drawers (`PanelDrawer`, their two keys join the top bar, which
  wraps its tabs above its keys), each toolbar for one folded button. Drawers track the finger by
  writing `translate`, not `transform`: Tailwind's translate utilities set `translate`, and
  a `transform` would compose with it and double the offset. Pair any min-height with
  `compact:min-h-0`.

## Recipe search (RecipeSearchOverlay.tsx)

- `RecipeBrowser.tsx` owns the query state. `browseResource` / `clearResourceBrowser` are
  the only doors in and out. A query is clauses (`recipe-query.ts`) plus ANY / ALL / ONLY
  per side; the server does the set algebra (`src/lib/server/CLAUDE.md`).
- It is NEI's recipe window in the panel's skin (`nei/nei-recipe.css`, NEI GTNH's GuiRecipe in website units): a tab
  per machine on the window's top edge (Generators first when any answer), paged by its own < > when they overflow; the
  machine's name and the page between NEI's arrows; the magnifier opens the name filter in the page row; the machines
  that run the open tab in a sunk column inside the window, left of the page (their tiers from `machineHandlerIcons`);
  back, forward, the rate reading and the tier ceiling along the foot; the stencil on its own card underneath. The
  window is at most 900 x 800 shell px, with room round it.
- One tab at a time, never stored: `RecipeBrowser` keeps the open tab per browse and asks the server for that map alone
  (`mapSelection` include); the first tab needs no query of its own, as the server lists recipes in tab order. Counts
  always cover everything that matched.
- A recipe is the card it becomes on the board, its machine left out (`nei/lookup-card.tsx` on the clean card's own
  classes): consumed inputs, kept ones (molds, lenses: dimmed, "not used up") and the power tile down the left, outputs
  down the right, the arrow where the machine's well would be, the plus, the time, the circuit badge and the tier chip in
  the head. A chanced output reads its average (1 at 25% is 0.25), the chance only in its tooltip. A page is as many
  cards as fit, counted by the tab's tallest card (`cardCellHeight`); rows size to their own cards. A page asks for more
  until it is full (`onLoadMore` only advances from a page that has landed, `landedRecipePageKeyRef`); the wheel over it
  and PageUp / PageDown turn it.
- A row's text is its amount then its name (units are `::after`), so a card's text runs its rows together (the tour finds
  recipes by it). A click asks what makes it, a right click what uses it, R and U over it the same, Shift+right click or
  a held press opens the menu (find, add to takes or makes, the row's other forms); pressed and moved it lifts onto the
  stencil.
- Back/forward stacks live in the store (`browseBack` / `browseForward`); Alt+arrows and
  a bare Backspace walk them.
- An add lands at `nearestFreeSpot` and the camera follows. An add started from a card's
  port wires only the clicked resource (`addConnectedRecipeNodeToState`). Refactor
  (`beginRecipeRefactor` -> `refactorNodeWithRecipe`) replaces the card in place,
  re-docking wires whose resource survives; if none would survive, it lands beside instead.
- The tier ceiling also filters generator cards by their `unlock` chip, client side
  (`powerUnlockWithinTier`); a source with no chip is never filtered.
- A machine pin (`recipeBrowserMachinePin`, a card's "Add another recipe") scopes the maps to one machine and adds the
  pick as a section of that card (`addRecipeToNode`). It sits on the stencil with its unpin key (`clearMachinePin`; the
  stencil's conditions stay); a browse inside the open search keeps it, closing drops it. With an empty stencil and no
  name typed nothing is asked: the machine is the one tab and the page asks for an item on Takes or Makes. Exam:
  `RecipeBrowser.pin.test.tsx`.
## Inspector and panels

- Right resource column 234 shell px, left items panel 256 (classic boards and the phone's drawers; fixed).
- A plan board's two side columns (the overview, the items list; swapped by Settings, Item browser) are resizable and
  give way to the board. A handle on each column's board-side edge (`PanelHandle`: drag, double-click for the default,
  arrow keys) sets its width, kept per device (`overviewWidth` 336 by default, 224 to 480; `itemsWidth` 256, 108 to 420,
  which is three item columns). Widths are shell px and the pointer is real px: divide by `getUiScale()`. The grid is
  written straight onto `main` (`usePanelFit`, from the pure `fitPanels` in `src/lib/workspace-columns.ts`), never through
  React per frame or per drag step (a drag writes only the dragged width and saves on release), and `BoardColumn` is
  memoised so a fold never rebuilds the board. The board keeps `BOARD_MIN_WIDTH` (the toolbar's one row with its labels)
  while a column can still give way: both shrink toward their least in proportion to what they have over it, then the
  items list folds to its strip, then the overview. The window's fold is derived state (`itemsAutoFolded`); the player's
  own folds (`leftPanelOpen`, the rail's `open`) are never written by it, so a column comes back as the window widens.
  A click on a strip, or a resource browsed (`requestPanelOpen`, `src/lib/panel-force.ts`), opens a window-folded column
  anyway and the other gives way. The overview's machine lines fit their text to the rail's measured width. Re-measure
  `BOARD_MIN_WIDTH` when a key is added to the board toolbar.
- The items column is NEI's list (`ResourceIndexPane`, `nei/nei.css`): page keys and n/m at the top, 32 px slots
  of art alone, a Minecraft tooltip at once (`nei/McTip`), R/U over a slot, filters and sort in one menu key. Its
  search field (`searchAt`) is a body portal at the bottom middle of the screen; on a phone, under Welcome or the
  library, and while the recipe search is open it sits at the column's foot instead. The server answers at most
  120 resources a query, so a taller page asks in pieces. Every `MinecraftTooltip` and title tooltip wears `.mc-tip`.
  Keep virtual-list row heights in sync with the CSS (`inspector/panel.css`).
- Resources show Raw or Net, switched in the first section header (Raw by default). In
  Solve, drawer rate rows hang under their resource like files in a folder
  (`BoundaryDrawers` in `inspector/flow-sections.ts`).
- The machine list is one row per CARD, never merged (`buildMachineList` in
  `src/lib/model/machine-list.ts`).
- Power display (EU/t or amps at a tier) and rate units are view dials read through
  `useRateDisplayUnits`; memoized rows subscribe to both themselves.

## Shared UI behaviour

- Dropdowns dismiss through `useDropdownDismiss`: the mouse fade counts from the nearest
  point the pointer has reached, so a panel that opens away from the pointer can be
  walked to. `fadeKeep` names the element a menu hangs from.
- Tooltips never keep themselves open: `pointer-events-none`, close as soon as the
  pointer leaves the control. Above-card tooltips anchor to their control when no card
  exists (the Pool worksheet).
- React's wheel handlers are passive: a control that adjusts on wheel needs a native
  non-passive listener to `preventDefault` the page scroll.
- Every control that changes a value on the wheel asks `wheelChangesValues()`
  (`device-settings.ts`) first and returns before `preventDefault` or `stopPropagation`, so with
  "Scroll changes values" off the wheel scrolls or zooms instead. A focused number input is
  let go of (`blur()`) on the wheel then. Lists that scroll and pages that turn are not values.
- Build heavy hover content lazily (pass a thunk).
- Rendered item textures keep the art in the middle half of the image; draw them at 2x
  the box.
- The font is a setting (`src/lib/app-font.ts`), Inter by default. The pixel font's hard
  text shadow and unsmoothed edges are `--pixel-text-shadow` / `--pixel-font-smoothing`,
  set only under it (globals.css); never hard-code them on a component.
- `DesignTabs` effects that grab refs must depend on `isHydrated`.
- Sounds are the in-game planner's own files played by its rules (`src/lib/sound/`, its
  `CLAUDE.md` has what plays where). Firefox flushes audio at the end of a task, so the
  player schedules from a task of its own there.
- The Welcome tab (`welcome/`, state in `src/lib/welcome/welcome-tab.ts`) keeps its
  backdrop paused while hidden.
