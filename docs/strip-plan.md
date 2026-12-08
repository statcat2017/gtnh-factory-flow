# Strip plan: from GTNH Factory Flow to GTNH Factory Planner

Status: proposed by ticket 02. Reviewed in PR #2. No surgery happens from this doc; it
sequences tickets 04–07 and records the keep/remove/defer decision for each subsystem.

Scope comes from ADR 0014 (fork and strip): keep the Board, recipe browser, solver,
machine math and dataset serving; strip accounts, the community hub, live co-editing and
the in-game mod's cloud hooks; keep plans local-first.

## Decisions

| Subsystem | Decision | Notes |
| --- | --- | --- |
| Board, solver, machine math, recipe/dataset serving | Keep | Dataset files and `/api/datasets/*` are self-hostable; only `resources?sort=popular` reads Supabase |
| Local design store (IndexedDB tabs, folders, autosave) | Keep | `src/lib/designs/design-storage.ts`, `src/store/design-store.ts`; authoritative plan store today |
| Cloud design copies, cloud folders and membership | Remove | `?plan=` links, hub copies and cloud library sync all need the server |
| Accounts and auth | Remove | Next API routes plus HMAC session cookie; no consumer remains after hub and live are gone |
| Community hub | Remove | Server libs, routes, shelf UI, votes, comments, blueprints, image uploads, OG previews, downloads |
| Live co-editing | Remove | Service under `src/live/**`, client stores, presence/share-members/task-board UI |
| `?plan=<post id>` share links and hub copy flows | Remove | Server-backed; die with the hub |
| `#p=gtnh1.<deflate-raw base64url>` plan-code links, file export/import, local copy | Keep | Fully client-side (`src/lib/plan-code.ts`, `factory-json.ts`, `design-store.copyDesign`) |
| Share links via blob store (ADR 0007) | Defer | Ticket 07; the `#p=` code is the zero-infrastructure fallback |
| Mod version + announcement endpoints | Keep | `api/version`, `ModAnnouncement`; no database |
| Mod feedback reports/uploads | Defer | GitHub-issue reports plus Supabase storage uploads; make inert without env, remove if that is not cheap |
| Umami analytics (script, heartbeat, rewrites, compose, deploy workflow) | Remove | Inert when env is unset, so removal is low risk |
| Self-hosted deploy workflows (site, dataset pipeline) | Defer | Already dispatch-only; revisited by tickets 03, 09 and 10 |
| Pool mode | Remove (staged) | See below; keep the legacy converter |

## Inventory and blast radius

### Accounts and auth (~12 files)

Entry points: `api/community/auth/{register,login,logout,me}`, `api/accounts/search`,
`src/lib/server/session.ts` (HMAC token in `gtnh_session`, 180 day expiry), scrypt
password hashing and `getSessionUser` in `src/lib/server/community.ts`, client
`components/community/auth.tsx`, `AccountMenu.tsx`, `AccountKey.tsx`, `SignInPanel.tsx`,
`src/store/community-auth-store.ts`. There is no Next middleware; every route checks the
cookie itself.

Removing it deletes sign-in UI, publish/update gating, votes, comments, blueprint
ownership, cloud library sync and live member management. `ModBar`, `DesignTabs`,
`PlanIdentityDrawer`, `TaskBox`, `PlanShareDialog` and `library-sync` read the auth store;
after the hub and live strips they have no remaining reason to. `AppHeader`/`ModBar` are
core chrome and stay.

### Community hub (~38 files)

Entry points: `src/app/community/page.tsx` (a redirect today), 13 routes under
`api/community/**`, 5 under `api/blueprints/**`, `api/community/images`, server libs
`community.ts` (554 lines, Supabase client, sessions, rate limits, row mappers),
`blueprints.ts`, `plan-preview.ts`, `plan-list-cache.ts`, client `src/lib/community/**`
(13 files), components `src/components/community/**` (6) and `src/components/library/**`
(7, with `LibraryPage.tsx` at 1210 lines), `BlueprintSaveDialog.tsx`, `IconPicker.tsx`,
stores `community-auth-store.ts` and `blueprint-store.ts`.

Supabase tables: `community_users`, `community_plans`, `community_votes`,
`community_events`, `community_comments`, `blueprints`, `blueprint_votes`, storage
buckets `board-images` and `plan-previews` (`supabase/schema.sql`).

Blast radius: the Community shelf, post/update/share, votes, comments, downloads and
copies, OG embeds (`src/app/page.tsx`), plan-card embeds and Welcome community tiles all
go. `browse-menu.tsx`, `HeaderLinks.tsx`, `ChangelogDialog.tsx` and `AppIdentity.tsx` look
adjacent but are app chrome or the dataset picker; they stay.

### Library and cloud designs (~25 files)

Entry points: `api/library/**` (7 routes), `src/lib/server/library.ts` (120),
`cloud-plans.ts` (196, membership/lease/`notifyLive`), client `src/lib/library/**` (15
files; `library-sync.ts` at 777 lines), `components/library/**`, `chrome/ModLibrary.tsx`
(749), `chrome/library-rows.ts`, `store/design-store.ts` (1166; owns IndexedDB and tabs).

Cloud data lives in `library_designs`, `library_folders`, `library_design_members`; the
local stores are `gtnh-factory-flow-designs` (IndexedDB) plus localStorage keys
`active-design.v1`, `last-open.v1`, `saved-setups.v1`,
`library-pending-deletes.v1`.

Keep `design-store` and the IndexedDB stores: 49 consumers depend on tabs and local
persistence. Remove sync, cloud folders, membership, shared-with-me and the library API.
Follow-up risk: designs persisted with `cloud` metadata are filtered out of the shelf
(`LibraryPage.tsx:67`); the strip must treat any surviving local copy as a local design so
users of the old site keep their boards.

### Live co-editing (~30 files across service, client, UI)

Service: `src/live/{main,service,room,doc,journal,flush-queue,store,batch}.ts` and tests.
Wire/client: `src/lib/live/{protocol,ops,client-state,validate,live-shape,live-presence,live-pending-store,live-config}.ts`.
Editor: `src/store/live-session.ts`, `live-edit-gate.ts`; `components/live/{PlanShareDialog,SharedWithMe,LiveFaces,LiveNotice}.tsx`,
mounted from `FactoryPlannerApp`, `ModBar`, `PlanIdentityDrawer`, `FactoryFlow`,
`LibraryPage`.

The service is not a second plan store: `supabasePlanStore()` reads and writes
`library_designs` (Supabase or the local PGlite stand-in) and journals unacknowledged
batches to disk. It is reached only when `NEXT_PUBLIC_LIVE_URL` is set. Removing it takes
the Share/members dialog, Shared with me, presence, notices and the task-board entry
points (`TASKS_ENABLED`), and leaves Share reverting to the plan-code button. Library
routes keep working; only `notifyLive()` disappears. Persisted local copies of live
designs remain readable as normal designs.

### Share and copy flows

- `?plan=<post id>`: server-backed hub link; remove.
- `#p=gtnh1.<deflate-raw base64url>`: client-only plan code (`plan-code.ts`,
  `open-plan-code.ts`, `CopyPlanButton`, `share-actions.ts`); keep.
- File export/import (`factory-json.ts`) and local copy (`design-store.copyDesign`): keep.

Blob-store short links (ADR 0007) are ticket 07; the plan code is the interim share path.

### In-game mod hooks

Keep `api/version` and `ModAnnouncement.tsx` (no database; the announcement reads static
assets and a GitHub release URL). Defer `api/feedback/**`: it opens GitHub issues
(`GITHUB_FEEDBACK_TOKEN`) and uploads plan/picture attachments to the Supabase
`feedback-files` bucket. It must answer 503 rather than 500 when unconfigured; otherwise
delete it with the hub. The live "game" channel is part of live and goes with it.

### Analytics

`src/app/Analytics.tsx` and `AnalyticsHeartbeat.tsx` (heartbeat every 15s while active),
mounted from `layout.tsx`, plus `data-umami-*` attributes and the `next.config.ts`
rewrites to `127.0.0.1:8582`. Removal touches no tests. Remove the components, attributes,
rewrites, `.github/workflows/deploy-umami.yml` and `tools/umami/`.

### Datasets

Keep `src/app/datasets/gtnh/**`, `api/datasets/**`, `src/lib/server/dataset-*` and the
`GTNH_DATASET_BACKEND_URL` proxy. Only `resources?sort=popular` reads Supabase
(`resource-popularity.ts`); drop that sort during the hub strip. Prewarm/catalog are
in-memory caches over local files.

## Local-first verification

Verified against the tree at the ticket-02 branch point:

- Plans are stored in IndexedDB `gtnh-factory-flow-designs` v3 with stores `design-meta`,
  `design-plans`, `design-folders` (`src/lib/designs/design-storage.ts:16-28`); metadata
  and plan bodies are split so the tab strip loads without every plan.
- Autosave runs 350 ms after a change, then on 1200 ms idle, and writes through
  `persistCanvas` → `writeDesignIfUnchanged` (`FactoryPlannerApp.tsx:284-316`,
  `design-store.ts:308-362`). Deletes hit IndexedDB immediately; the localStorage
  tombstone exists only to tell cloud sync (`design-store.ts:773-780`,
  `library-deletes.ts:13-53`).
- Hydration lists IndexedDB directly and seeds from the legacy localStorage key
  `gtnh-factory-flow.project.v2` only when empty (`design-store.ts:493-503`); no server
  call is on the load path.
- Account sync starts only after sign-in, after hydration (`library-sync.ts:284-297`). If
  the auth server cannot answer, the client stays signed out and retries later
  (`community-auth-store.ts:20-45`).
- Export/import are local JSON (`factory-json.ts`); the plan-code share is client-side
  (`plan-code.ts`).

Verdict: with no Supabase, no live service and no network, users can create, edit,
autosave, reload, close and delete plans. What breaks is account/cloud sync and hub
sharing. The one documented gap is a browser with IndexedDB blocked: the canvas works for
the session but cannot persist (`design-store.ts:495-503`). That gap is pre-existing and
acceptable for MVP.

## Pool mode

Pool is unreachable in production: `setBoardMode`/`setPoolMode` have no callers outside
tests, every load path normalises Pool into plan mode through
`src/lib/solver/plan/to-plan.ts`, and the flag only survives via
`allowLegacyModesForTests()` (`src/lib/model/project-normalize.ts:46`). It still costs
~4,280 LOC of worksheet UI, ~2,079 LOC of CSS, ~1,000 LOC of solver/model code, ~2,100
LOC of tests, and pool branches scattered through `FactoryFlow`, node components,
verdict/clog logic and the store.

Decision: remove the worksheet, mode flags, production-group UI and Pool expansion, but
keep `pool-to-plan.ts`, `listPoolCellPairs` and the legacy pool fields until old-plan
migration is retired. Old Pool plans have no wires, so dropping the converter would make
them unusable. Removal should be its own PR after the live strip because it deletes
conditionals that the hub/live strips also touch.

## Sequence

The order follows the tracker's blocking edges: 04 → 05 → 06 → 07. Auth goes first, so
the hub and live strips do not have to delete authenticated actions one by one; between
04 and 05/06 those actions (publish, vote, comment, members) are already gone, while the
core board loop is untouched. Nothing is publicly deployed during the strip, and each PR
deletes the tests for the feature it removes and keeps CI green.

1. **Ticket 04, accounts and library sync.** Remove the sign-in UI, auth routes, HMAC
   session, auth store and account search, plus every action that needs identity:
   publish/update, votes, comments, blueprint writes, cloud library sync, membership,
   shared-with-me and `api/library/**`. Trim `community.ts`/`blueprints.ts` to what the
   read-only hub shell still needs. Migrate any `cloud`-flagged persisted design to a
   plain local design. Supabase env stops being required for anything user-reachable.
2. **Ticket 05, community hub.** Remove the read-only hub shell, hub routes, blueprints,
   images, previews, OG embeds, `?plan=` handling, sitemap entries and
   `resources?sort=popular`. Keep the local Plans shelf, `#p=` sharing and file
   import/export. Make feedback inert (503 when unconfigured) or delete it here.
3. **Ticket 06, live co-editing.** Delete `src/live/**`, the live client/stores/UI,
   presence, task board and the game channel. Share buttons drop to the plan-code flow;
   the library is already local-only after step 1.
4. **Ticket 07, share links.** Decide the blob-store implementation for short share
   links, keeping `#p=` as the fallback. Additive.
5. **Pool removal PR.** Remove the Pool worksheet and expansion, keep the converter.
   Smaller after steps 1–3 because the conditionals shrink.
6. **Cleanup PR.** Pare down `LibraryPage`, `ModBar`, `DesignTabs` and drawer code of dead
   branches; drop unused env from `.env.example`; delete Umami; trim README/AGENTS
   references (including the "three modes" claim); update docs.

Ticket 03 (our deploy infra) runs in parallel with step 1; it needs the domain and
server credentials from the operators. Tickets 08–14 (datasets, runner, parity, bugs,
readiness, launch) stay as sequenced in the tracker.

## Open risks

- Existing `?plan=` links from the old site stop resolving on our deploy. Accepted: the
  old site keeps serving until it is gone; the plan code and file export are the carry
  path.
- Persisted `cloud`-flagged designs must be re-labelled local, or users will think their
  boards vanished.
- Feedback deferral only holds if the route and UI are inert without Supabase and the
  GitHub token; otherwise delete it with the hub.
- Removing auth removes the abuse controls the hub relied on; with no hub there is no
  abuse surface left to guard.
- The `#p=` code grows with plan size; large boards may outgrow practical URL limits until
  ticket 07 lands. Export/import remains the reliable path for huge plans.
