# Implementation Plan: OAS Guardian

## Overview
OAS Guardian is an offline-first, lightweight desktop utility built with Go, Wails v2, React, TypeScript, Tailwind CSS, and pure-Go SQLite (`modernc.org/sqlite`). It enables backend and frontend developers to import, validate, diagnose frontend codegen issues, semantically compare OpenAPI 3.0/3.1 YAML and JSON specifications, check YAML↔JSON equivalence, persist full spec snapshots in local SQLite history, and generate Markdown/HTML diff reports and Microsoft Teams-ready change announcements.

## Architecture Decisions
- **Pure-Go SQLite (`modernc.org/sqlite`) with Full Content Snapshots:** Eliminates CGO database compilation issues across OSes while storing raw YAML/JSON content directly in SQLite so history and comparisons remain intact even when source files are moved or deleted.
- **Strict Separation of Domain & Wails Shell:** `internal/domain`, `internal/parser`, `internal/validator`, `internal/differ`, `internal/report`, and `internal/storage` have zero imports of `github.com/wailsapp/wails/v2`. All business logic is unit-testable via `go test ./...` without a GUI or display server.
- **OpenAPI 3.0/3.1 Focused Engine:** Uses `getkin/kin-openapi` (`openapi3.Loader`) paired with `gopkg.in/yaml.v3` line-aware syntax checking and canonical JSON SHA-256 hashing for fast, deterministic YAML↔JSON equivalence checks.
- **Generator-Agnostic Codegen Diagnostics:** Five built-in static rules target defects that break popular TypeScript generators (`openapi-typescript`, `orval`, `swagger-typescript-api`, `openapi-generator`): missing/duplicate `operationId`, inline anonymous object schemas, missing `2xx` response schemas, bare untyped `object` schemas, and duplicate parameter names.
- **Future SharePoint & Teams Extension Ports:** Defined in `internal/domain/ports.go` (`SpecSourceProvider` and `AnnouncementPublisher`) so cloud sync and webhook publishing can be added later as adapters without refactoring core logic.
- **Disciplined Git Workflow:** Trunk-based workflow with short-lived branches (`chore/*`, `feat/*`), versioned `.githooks/` (Conventional Commit enforcement, secret scan, `go test` gate), atomic commits per completed task, and `v0.1.0` semantic tag + `CHANGELOG.md` at MVP completion.

## Dependency Graph

```
Git Repo & Hooks (Task 1)
    │
    └── Go Module + Domain Models & Ports (Task 2)
            │
            ├── SQLite Storage: Snapshots & Settings (Task 3)
            │       │
            │       └── Wails App Bridge + React/Tailwind Desktop Shell (Task 4)
            │               │
            ├── YAML/JSON Parser & Canonical Hasher (Task 5)
            │       │
            │       ├── OpenAPI 3.x Validator & Codegen Diagnostics (Task 6)
            │       │       │
            │       │       └── Validate Spec Vertical Slice: RPC + UI (Task 7)
            │       │
            │       └── Endpoint Differ & Equivalence Engine (Task 8)
            │               │
            │               └── Schema Differ & Breaking Classifier (Task 9)
            │                       │
            │                       ├── Compare Specs Vertical Slice: RPC + UI (Task 10)
            │                       │       │
            │                       └── Report & Teams Generators (Task 11)
            │                               │
            │                               └── Export & Teams UI Wiring (Task 12)
            │
            └── History & Dashboard Vertical Slice (Task 13)
                    │
                    └── Settings, Final Build & v0.1.0 Release Tag (Task 14)
```

## Git Branching & Commit Strategy
- `main` remains clean and deployable at all times; initial spec and plan commit establishes the baseline before feature branches begin.
- Each phase runs on a dedicated short-lived branch merged back to `main` (`--no-ff` or fast-forward after checkpoint verification):
  1. `chore/foundation` (Tasks 1–4)
  2. `feat/validate-spec` (Tasks 5–7)
  3. `feat/compare-specs` (Tasks 8–10)
  4. `feat/reports-and-history` (Tasks 11–13)
  5. `feat/settings-and-release` (Task 14, tagged `v0.1.0`)
- Every completed task produces an atomic Conventional Commit (`feat(parser): ...`, `feat(differ): ...`, `test(validator): ...`) only after tests and typechecks pass.

## Task List

Full task details, acceptance criteria, file lists, and verification commands are tracked in `tasks/todo.md`.

### Phase 1: Git Discipline, Desktop Shell & Persistence Foundation (`chore/foundation`)
- [x] Task 1: Initialize Git repository, `.gitignore`, and Git hooks
- [x] Task 2: Scaffold Go module, Wails config, and domain contracts
- [x] Task 3: Implement SQLite storage for full spec snapshots and settings
- [x] Task 4: Build React + Tailwind desktop shell with navigation and theme toggle

### Checkpoint 1: Foundation & App Shell
- [x] `go test ./...` and `cd frontend && npm run build` pass cleanly
- [x] Git log shows atomic Conventional Commits on `chore/foundation`, merged cleanly to `main`

### Phase 2: Specification Import, Validation & Codegen Diagnostics (`feat/validate-spec`)
- [x] Task 5: Implement YAML/JSON parser, syntax validator, and canonical hashing
- [x] Task 6: Implement OpenAPI 3.0/3.1 validator and frontend codegen diagnostics
- [x] Task 7: Deliver Validate Specification vertical slice (Wails RPC + Drag-and-Drop UI)

### Checkpoint 2: Import & Validation Flow
- [x] Valid and invalid OpenAPI 3.0/3.1 specs import, validate, surface codegen warnings, and save to SQLite
- [x] All Go unit tests and frontend typecheck/build pass; `feat/validate-spec` merged to `main`

### Phase 3: Semantic Comparison, Breaking Changes & Equivalence (`feat/compare-specs`)
- [x] Task 8: Implement semantic endpoint diff and YAML↔JSON equivalence engine
- [x] Task 9: Implement request/response schema diff and breaking-change classifier
- [x] Task 10: Deliver Compare Specifications vertical slice (Side-by-Side UI + Search)

### Checkpoint 3: Semantic Diff & Equivalence Flow
- [x] Comparing two specs highlights added/removed/modified endpoints, schema diffs, breaking badges, and YAML↔JSON equivalence
- [x] All tests and frontend build pass; `feat/compare-specs` merged to `main`

### Phase 4: Reports, Teams Announcements, History & Dashboard (`feat/reports-and-history`)
- [x] Task 11: Implement Markdown/HTML comparison reports and Teams announcement generator
- [x] Task 12: Wire report export and Teams copy actions into Wails and Compare UI
- [x] Task 13: Deliver Version History and Dashboard screens

### Checkpoint 4: End-to-End MVP Features
- [x] Full workflow (Import → Validate → History → Compare → Export MD/HTML → Copy Teams summary) works offline end-to-end
- [x] All tests and frontend build pass; `feat/reports-and-history` merged to `main`

### Phase 5: Settings, Hardening & Release Packaging (`feat/settings-and-release`)
- [x] Task 14: Implement Settings screen, final desktop build verification, and `v0.1.0` tag

### Checkpoint 5: Complete
- [x] All `SPEC.md` success criteria met
- [x] `go test ./...`, `cd frontend && npm run build`, and desktop binary build succeed
- [x] `CHANGELOG.md` updated and `v0.1.0` annotated Git tag created

## Parallelization Opportunities
- **Safe to parallelize once Task 4 & Task 5 land:**
  - `internal/validator` (Task 6) and `internal/differ` (Tasks 8–9) only depend on `internal/domain` and `internal/parser` and can be built concurrently in separate `git worktree` directories if multi-agent execution is desired.
  - `internal/report` (Task 11) depends only on `internal/domain.DiffReport` and can be developed in parallel with `Compare.tsx` (Task 10).
- **Must be sequential:** Task 1 → Task 2 → Task 3 → Task 4 (repo, domain types, DB schema, app shell) and Wails binding regeneration steps (`internal/app/*` before corresponding page wiring).

## Risks and Mitigations
| Risk | Impact | Mitigation |
|------|--------|------------|
| **Wails CLI & Linux GTK/WebKit headers missing on host:** Host currently has Go 1.26.4, Node 26.11, and `libwebkit2gtk-4.1-0` runtime, while `wails` CLI binary and `libgtk-3-dev` / `libwebkit2gtk-4.1-dev` dev headers are not yet installed. | High (for final native GUI binary compilation) | Install `wails` CLI via `go install github.com/wailsapp/wails/v2/cmd/wails@latest` (`~/go/bin/wails`). Keep all business logic packages (`domain`, `parser`, `validator`, `differ`, `report`, `storage`) 100% pure Go so `go test ./...` runs without GTK headers. Prompt user before any `sudo apt install libgtk-3-dev libwebkit2gtk-4.1-dev` and pass `-tags webkit2_41` on Ubuntu 24.04. |
| **OpenAPI 3.1 vs 3.0 schema differences (`type` array / nullable):** OpenAPI 3.1 allows `type: ["string", "null"]` whereas 3.0 uses `nullable: true`. | Medium | Normalize `kin-openapi` `Schema.Types` (`*openapi3.Types`) and `Nullable` through a single helper in `internal/validator` and `internal/differ` so both 3.0 and 3.1 compare consistently. |
| **Circular `$ref` schemas causing infinite recursion during schema diff or codegen checks:** Real-world OpenAPI files often contain self-referencing models (e.g., `Node -> children: []Node`). | High | Track visited schema `$ref` pointers (`map[string]bool`) during recursive traversal in `internal/validator/codegen.go` and `internal/differ/schemas.go`. |
| **Large OpenAPI files slowing SQLite queries:** Enterprise specs can be several MBs of YAML/JSON. | Low | Only load `raw_content` when fetching a single snapshot by ID (`GetByID`); `ListHistory` queries metadata columns only (`id, title, version, format, hash, status, created_at`). |

## Open Questions
- None blocking implementation. Note: When we reach Wails native GUI compilation (`wails build` / `wails dev`), Ubuntu 24.04 requires `libgtk-3-dev` and `libwebkit2gtk-4.1-dev` if not yet installed — per `SPEC.md` boundaries, we will ask before running any system `apt` command.

---

## Phase 6: Side-by-Side CodeMirror Editor, Inline Validation Editing & UI Polish (`feat/side-by-side-editor`)

Reference spec: `SPEC-side-by-side-editor.md`

### Architecture Decisions (Phase 6)
- **CodeMirror 6 (`@codemirror/lang-yaml`, `@codemirror/lang-json`, `@codemirror/theme-one-dark`):** Lightweight, modular editor with YAML/JSON syntax highlighting, bracket matching, search, line numbers, and native dark/light theme switching (far smaller than Monaco).
- **Safe Save-As & Immutable Snapshots:** Edits never silently overwrite original files on disk or mutate existing SQLite snapshot rows; saving always uses **Save As** (native dialog) or **Save as New Snapshot**.
- **Pure-Go Side-by-Side Line Differ (`internal/differ/linediff.go`):** Produces aligned `LineDiffRow` entries (`equal`, `added`, `removed`, `modified`) using LCS diffing so side-by-side diff highlighting stays fast and deterministic in Go.
- **UI Polish Pass (`frontend-ui-engineering`):** Upgrade split-pane viewport usage, consistent button/toolbar density, accessible `aria-label`/focus rings, crisp border hierarchy, and non-color status cues (icons + labels) in both dark and light themes.

### Task List (Phase 6)
- [x] Task 15: Add `SpecContent` and `LineDiffRow` domain types + pure-Go line differ (`internal/differ/linediff.go`)
- [x] Task 16: Add `LoadSpecContent`, `ComputeLineDiff`, and `SaveSpecFile` (Save As) Wails RPCs + `main.go` dialog filter
- [x] Task 17: Install CodeMirror 6 packages and build reusable `CodeSpecEditor.tsx` & `SideBySideSourceEditor.tsx`
- [x] Task 18: Integrate **Source Side-by-Side** tab & Save As/Snapshot actions into `Compare.tsx`
- [x] Task 19: Integrate live CodeMirror editor into `Validate.tsx` (fix syntax errors inline + re-validate + Save As)
- [x] Task 20: UI polish pass across `App.tsx`, `Compare.tsx`, `Validate.tsx`, full verification, merge & tag `v0.2.0`

### Checkpoint 6: Complete (Phase 6)
- [x] `go test ./internal/... -race -cover` passes
- [x] `cd frontend && npm run build` passes cleanly
- [x] Side-by-side diff, CodeMirror YAML/JSON editing, Save As, Save Snapshot, Validate inline editing, and UI polish verified

---

## Phase 7: YAML↔JSON Converter, Compare Inline Errors, GitHub Actions & Push (`feat/convert-and-compare-errors`)

Reference spec: `SPEC-convert-and-compare-errors.md`

### Architecture Decisions (Phase 7)
- **Pure-Go YAML ↔ JSON Conversion (`internal/parser/convert.go`):** Validates syntax first, pretty-prints JSON/YAML with 2-space indent, preserves canonical hash equivalence, and swaps extension `.yaml`/`.yml` ↔ `.json`.
- **Read-Only `ValidatePreview` RPC:** Live debounced validation inside Compare panes never inserts rows into SQLite Version History.
- **Per-Pane Error Strip + CodeMirror Line Highlights:** Each Compare pane shows its own status badge (`Valid`, `N error(s)`, `N warning(s)`), collapsible error list with clickable **`Line N`** jump buttons, and subtle red line highlights directly inside CodeMirror.
- **Tag-Gated Release CI:** `go-test` and `frontend-build` run on every push/PR to `main`; Linux + Windows Wails desktop binary builds and artifact uploads run only on `v*` tags to keep CI fast and lightweight.

### Task List (Phase 7)
- [x] Task 21: Implement pure-Go YAML↔JSON converter (`internal/parser/convert.go`) + `ConvertSpecFormat` & `ValidatePreview` RPCs
- [x] Task 22: Add `errorLines` highlight to `CodeSpecEditor` and live per-pane error strip + Convert buttons to `Compare` & `Validate`
- [x] Task 23: Add GitHub Actions workflow (`.github/workflows/ci.yml`), update `CHANGELOG.md` for `v0.3.0`, and verify tests & build
- [x] Task 24: Merge to `main`, tag `v0.3.0`, add remote `origin`, and push `main` + tags to `https://github.com/teyorkk/oas-tool.git`

### Checkpoint 7: Complete (Phase 7)
- [x] `go test ./internal/... -race -cover` and `cd frontend && npm run build` pass
- [x] `origin` remote added and `main` + tags pushed to GitHub

---

## Phase 8: Clear Local Storage Options in Settings (`feat/clear-storage`)

Reference spec: `SPEC-clear-storage.md`

### Architecture Decisions (Phase 8)
- **Two Explicit Destructive Actions:**
  1. **Clear File History** — deletes all rows from `spec_snapshots` (clearing both **Version History** and the **Compare Specifications** dropdown combo boxes) and runs `VACUUM`, preserving theme & codegen settings.
  2. **Clear Everything & Reset Settings** — clears `spec_snapshots`, resets `app_settings` to defaults, runs `VACUUM`, clears `localStorage` keys, and clears in-memory UI snapshot state.
- **Inline Two-Step Confirmation:** Both actions use an in-app confirmation panel (`Confirm` / `Cancel`) instead of native `window.confirm`.

### Task List (Phase 8)
- [x] Task 25: Add `StorageStats` model, `Store.Stats()`, `HistoryRepo.ClearAll()`, and `App` RPCs (`GetStorageStats`, `ClearHistoryStorage`, `ClearAllStorageAndReset`) with unit tests
- [x] Task 26: Add storage usage stats and both confirmed clear buttons to `Settings.tsx`, wire state clearing in `App.tsx`, and verify build
- [x] Task 27: Update `CHANGELOG.md` (`v0.3.1`), merge to `main`, tag `v0.3.1`, and push to GitHub

### Checkpoint 8: Complete (Phase 8)
- [x] `go test ./internal/... -race -cover` and `cd frontend && npm run build` pass
- [x] Merged to `main`, tagged `v0.3.1`, and pushed to `origin`

---

## Phase 9: Editor Tab Support & Zero-Layout-Shift Compare Layout (`fix/editor-tab-and-layout`)

Reference spec: `SPEC-editor-tab-and-layout-stability.md`

### Task List (Phase 9)
- [x] Task 28: Add `indentWithTab` (2-space indent/dedent) to `CodeSpecEditor.tsx`
- [x] Task 29: Lock Compare pane toolbars to single row, move fixed-height scrollable diagnostics tray (`h-32`) below each editor, and move transient banners below the editor grid
- [x] Task 30: Verify `npm run build` + `go test`, merge to `main`, tag `v0.3.3`, and push to GitHub

### Checkpoint 9: Complete (Phase 9)
- [x] `Tab` / `Shift+Tab` indent/dedent by 2 spaces in both Compare and Validate
- [x] Zero vertical editor jump in Compare while typing
- [x] Merged to `main`, tagged `v0.3.3`, and pushed to `origin`

---

## Phase 10: Cursor-Aware Tab Indentation & Frontend Unit Tests (`fix/cursor-tab-and-tests`)

Reference spec: `SPEC-cursor-tab-and-frontend-tests.md`

### Task List (Phase 10)
- [x] Task 31: Replace `indentWithTab` with cursor-aware `handleEditorTab` (2 spaces at cursor, `indentMore` on selection, `indentLess` on `Shift+Tab`)
- [x] Task 32: Configure Vitest + React Testing Library + `jsdom` and add unit tests (`CodeSpecEditor`, `SeverityBadge`, `SideBySideSourceEditor`, `backend`)
- [x] Task 33: Wire `npm test` into `.github/workflows/ci.yml` and update `CHANGELOG.md` (`v0.3.4`)
- [x] Task 34: Verify tests + build, merge to `main`, tag `v0.3.4`, and push to GitHub

### Checkpoint 10: Complete (Phase 10)
- [x] `cd frontend && npm test && npm run build` pass
- [x] `main` and `v0.3.4` pushed to `origin`

---

## Phase 11: Larger Window Size, Zoom In/Out Controls & PR Workflow (`feat/zoom-and-window-size`)

### Architecture Decisions (Phase 11)
- **Larger Default Window (`main.go`):** Bump default window to `1440 × 900` (`MinWidth: 1024`, `MinHeight: 680`) and launch maximized (`options.Maximised`). Remove `max-w-[1440px]` in `App.tsx` so wide displays use full width.
- **Zero-Schema-Change Zoom Control (`frontend/src/lib/zoom.ts`):** Persist zoom factor (`0.8`–`1.5`, step `0.1`, default `1.0`) in `localStorage` (`oas-guardian-zoom`) and apply it via `document.documentElement.style.zoom` (supported in both Windows WebView2 and Linux WebKit2GTK). No SQLite migration needed.
- **Keyboard Shortcuts + Visible Controls:** Bind `Ctrl/Cmd + =`/`+` (zoom in), `Ctrl/Cmd + -` (zoom out), and `Ctrl/Cmd + 0` (reset), alongside compact **`−` `100%` `+`** buttons in both the sidebar footer and **Settings → Appearance**.
- **GitHub Pull Request Workflow:** Push branch `feat/zoom-and-window-size` to `origin` and open a PR against `main` using `gh pr create` instead of pushing directly to `main`.

### Task List (Phase 11)
- [x] Task 35: Update `main.go` window size/maximized start state and widen `App.tsx` container
- [x] Task 36: Add `frontend/src/lib/zoom.ts` helper + Vitest unit tests (`zoom.test.ts`)
- [x] Task 37: Wire zoom controls & keyboard shortcuts into `App.tsx` and `Settings.tsx`
- [x] Task 38: Verify tests + build, push branch, and open PR to `main` with `gh pr create`

### Checkpoint 11: Complete (Phase 11)
- [x] `cd frontend && npm test && npm run build` and `go test ./internal/... -race` pass
- [x] Pull Request opened cleanly against `main` via `gh` CLI
