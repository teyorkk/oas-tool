# Task Breakdown: OAS Guardian

---

## Phase 1: Git Discipline, Desktop Shell & Persistence Foundation (`chore/foundation`)

## Task 1: Initialize Git repository, `.gitignore`, and Git hooks

**Description:** Initialize the Git repository with `main` as the default branch, commit the baseline specification and planning docs, configure a comprehensive `.gitignore` (Go binaries, Wails `build/bin`, `frontend/node_modules`, `frontend/dist`, SQLite `.db` files, `.env*`), and install versioned `.githooks/` (`commit-msg` enforcing Conventional Commits and `pre-commit` blocking secrets and commits directly on `main`). Then switch to branch `chore/foundation`.

**Acceptance criteria:**
- [x] Git repository initialized with `core.hooksPath` set to `.githooks`, baseline `docs: add project spec and implementation plan` committed, and active branch switched to `chore/foundation`.
- [x] `.githooks/commit-msg` rejects non-Conventional Commit messages and `.githooks/pre-commit` blocks direct commits to `main` and scans staged diffs for secret patterns.
- [x] `.gitignore` excludes Go/Wails build artifacts, Node dependencies/dist, local SQLite databases, and environment files.

**Verification:**
- [x] Tests pass: `bash -n .githooks/pre-commit && bash -n .githooks/commit-msg`
- [x] Build succeeds: `git status` shows clean working tree on `chore/foundation`
- [x] Manual check: Verify `git config core.hooksPath` outputs `.githooks`

**Dependencies:** None

**Files likely touched:**
- `.gitignore`
- `.githooks/commit-msg`
- `.githooks/pre-commit`
- `README.md`

**Estimated scope:** Medium: 4 files

---

## Task 2: Scaffold Go module, Wails config, and domain contracts

**Description:** Install the `wails` CLI tool to `$(go env GOPATH)/bin` if absent, initialize `go.mod` (`oas-guardian`) and `wails.json` (configured for Vite frontend and Ubuntu 24.04 compatibility), create the core domain models (`SpecSnapshot`, `ValidationResult`, `Issue`, `DiffReport`, `EquivalenceResult`, `Settings`), and define future SharePoint (`SpecSourceProvider`) and Microsoft Teams (`AnnouncementPublisher`) interfaces in `internal/domain/ports.go`.

**Acceptance criteria:**
- [x] `internal/domain/models.go` and `internal/domain/ports.go` compile with zero Wails or UI imports and express all DTOs listed in `SPEC.md`.
- [x] `wails.json` and `main.go` configure the OAS Guardian desktop window (1280x820 default, min 960x640) bound to `internal/app.App`.
- [x] Required Go module dependencies (`kin-openapi`, `yaml.v3`, `modernc.org/sqlite`, `uuid`, `wails/v2`) are declared cleanly in `go.mod`.

**Verification:**
- [x] Tests pass: `go test ./internal/domain/...`
- [x] Build succeeds: `go vet ./internal/domain/...`
- [x] Manual check: Inspect `internal/domain/ports.go` to confirm SharePoint and Teams extension interfaces match `SPEC.md`

**Dependencies:** Task 1

**Files likely touched:**
- `go.mod`
- `wails.json`
- `main.go`
- `internal/domain/models.go`
- `internal/domain/ports.go`

**Estimated scope:** Medium: 5 files

---

## Task 3: Implement SQLite storage for full spec snapshots and settings

**Description:** Implement `internal/storage` using pure-Go `modernc.org/sqlite`. Run automatic schema creation on startup (`spec_snapshots` storing full `raw_content`, `canonical_hash`, `title`, `version`, `format`, `file_name`, `error_count`, `warning_count`, `created_at`; plus `settings` key-value table). Ensure `ListSnapshots` omits `raw_content` for lightweight queries while `GetSnapshot(id)` retrieves the full raw specification.

**Acceptance criteria:**
- [x] `HistoryRepo` supports `Save`, `List` (metadata-only, newest-first), `GetByID` (including `raw_content`), and `Delete`.
- [x] `SettingsRepo` loads sensible defaults (system/dark theme, all 5 codegen diagnostic rules enabled) and persists updates atomically.
- [x] Unit tests against `:memory:` SQLite verify full CRUD, raw content retrieval, ordering, and settings persistence.

**Verification:**
- [x] Tests pass: `go test ./internal/storage/... -v`
- [x] Build succeeds: `go vet ./internal/storage/...`
- [x] Manual check: Confirm zero CGO requirement (`CGO_ENABLED=0 go test ./internal/storage/...`)

**Dependencies:** Task 2

**Files likely touched:**
- `internal/storage/db.go`
- `internal/storage/history_repo.go`
- `internal/storage/settings_repo.go`
- `internal/storage/storage_test.go`

**Estimated scope:** Medium: 4 files

---

## Task 4: Build React + Tailwind desktop shell with navigation and theme toggle

**Description:** Scaffold the `frontend/` Vite + React + TypeScript + Tailwind CSS project and initial `internal/app/app.go` Wails bridge (`GetSettings`, `SaveSettings`, `GetAppInfo`). Implement the minimal modern desktop layout featuring the 5-item sidebar (`Dashboard`, `Compare Specifications`, `Validate Specification`, `Version History`, `Settings`), persistent Dark/Light theme switcher, and typed client adapter with browser-dev fallback when running outside the Wails webview.

**Acceptance criteria:**
- [x] Sidebar renders all 5 navigation views (`Dashboard`, `Compare Specifications`, `Validate Specification`, `Version History`, `Settings`) with active route highlighting.
- [x] Dark and light theme toggle applies Tailwind `dark` class cleanly across all layout surfaces and persists via settings RPC.
- [x] Frontend compiles with strict TypeScript (`tsc --noEmit`) and Vite production bundle (`npm run build`).

**Verification:**
- [x] Tests pass: `go test ./internal/...`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Verify all 5 routes and dark/light mode switch render without console errors

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `internal/app/app.go`
- `frontend/package.json`
- `frontend/tailwind.config.js`
- `frontend/src/App.tsx`
- `frontend/src/lib/backend.ts`

**Estimated scope:** Medium: 5 files

---

## Checkpoint 1: After Tasks 1-4 (Foundation & App Shell)
- [x] All Go unit tests pass (`go test ./internal/...`)
- [x] Frontend strict TypeScript check and Vite build succeed (`cd frontend && npm run build`)
- [x] Git history on `chore/foundation` consists of clean, atomic Conventional Commits; merge `chore/foundation` into `main`
- [x] Review with human if any OS package (`libgtk-3-dev` / `libwebkit2gtk-4.1-dev`) installation is needed for native window preview

---

## Phase 2: Specification Import, Validation & Codegen Diagnostics (`feat/validate-spec`)

## Task 5: Implement YAML/JSON parser, syntax validator, and canonical hashing

**Description:** Create branch `feat/validate-spec` and implement `internal/parser` to parse `.yaml`, `.yml`, and `.json` payloads using `gopkg.in/yaml.v3` and `encoding/json`. Extract exact line/column numbers on syntax failures, convert parsed structures into deterministic canonical JSON bytes, and compute SHA-256 content hashes. Add realistic OpenAPI 3.0/3.1 test fixtures under `testdata/`.

**Acceptance criteria:**
- [x] Malformed YAML and malformed JSON return structured syntax `domain.Issue` entries containing line numbers and clear descriptions.
- [x] Valid YAML and equivalent valid JSON produce identical canonical JSON bytes and identical SHA-256 hashes.
- [x] Unit tests cover valid OpenAPI YAML/JSON, syntax errors, empty files, and unsupported top-level scalar inputs.

**Verification:**
- [x] Tests pass: `go test ./internal/parser/... -v`
- [x] Build succeeds: `go vet ./internal/parser/...`
- [x] Manual check: Inspect `testdata/petstore_v1.yaml` and `testdata/invalid_syntax.yaml` error messages for developer readability

**Dependencies:** Task 2

**Files likely touched:**
- `internal/parser/parser.go`
- `internal/parser/parser_test.go`
- `testdata/petstore_v1.yaml`
- `testdata/invalid_syntax.yaml`

**Estimated scope:** Medium: 4 files

---

## Task 6: Implement OpenAPI 3.0/3.1 validator and frontend codegen diagnostics

**Description:** Implement `internal/validator` combining `kin-openapi` structural/semantic OpenAPI 3.0 & 3.1 validation with 5 cycle-safe frontend code-generation diagnostic rules: (1) missing or duplicate `operationId`, (2) inline anonymous request/response object schemas instead of `$ref`, (3) missing `2xx` response schema, (4) bare `object` schema without `properties`/`additionalProperties`, and (5) duplicate parameter names across path/query/header. Respect disabled rule toggles from `domain.Settings`.

**Acceptance criteria:**
- [x] Invalid OpenAPI 3.0/3.1 specs (missing required fields, unresolved `$ref`, invalid parameter definitions) return `Error`-severity OpenAPI issues; OpenAPI 2.0 (`swagger: "2.0"`) returns a clear unsupported-version message.
- [x] All 5 codegen diagnostic rules emit `Warning` or `Info` issues with JSON pointer/endpoint locations and remain cycle-safe on recursive `$ref` schemas.
- [x] Unit tests verify valid 3.0 & 3.1 specs, broken OpenAPI specs, recursive schemas, and all 5 codegen diagnostic rules.

**Verification:**
- [x] Tests pass: `go test ./internal/validator/... -v`
- [x] Build succeeds: `go vet ./internal/validator/...`
- [x] Manual check: Verify each codegen diagnostic includes an actionable suggestion for frontend generators

**Dependencies:** Task 5

**Files likely touched:**
- `internal/validator/openapi.go`
- `internal/validator/codegen.go`
- `internal/validator/validator_test.go`
- `testdata/codegen_issues.yaml`

**Estimated scope:** Medium: 4 files

---

## Task 7: Deliver Validate Specification vertical slice (Wails RPC + Drag-and-Drop UI)

**Description:** Expose `SelectSpecFile`, `ImportAndValidate(path)`, and `ValidateRaw(fileName, content)` on `internal/app`, saving imported snapshots (with full raw content) to SQLite history. Build `Validate.tsx` with drag-and-drop file import + native file picker button, spec metadata header (title, OpenAPI version, format, SHA-256 short hash), severity summary counters, and filterable tabs for **Syntax**, **OpenAPI Validation**, and **Codegen Diagnostics**.

**Acceptance criteria:**
- [x] Users can import `.yaml`, `.yml`, or `.json` files via native file picker or drag-and-drop and immediately view categorized Errors, Warnings, and Info diagnostics.
- [x] Validated specifications are automatically saved into SQLite `spec_snapshots` with accurate error/warning counts.
- [x] Clear, color-coded severity badges and searchable/filterable issue rows work in both dark and light themes.

**Verification:**
- [x] Tests pass: `go test ./internal/... -v`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Import both `testdata/invalid_syntax.yaml` and `testdata/codegen_issues.yaml` and confirm issue tabs and counts match

**Dependencies:** Task 3, Task 4, Task 6

**Files likely touched:**
- `internal/app/validate_handlers.go`
- `frontend/src/components/FileDropZone.tsx`
- `frontend/src/components/SeverityBadge.tsx`
- `frontend/src/pages/Validate.tsx`

**Estimated scope:** Medium: 4 files

---

## Checkpoint 2: After Tasks 5-7 (Import & Validation Flow)
- [x] All Go parser, validator, and storage unit tests pass (`go test ./... -cover`)
- [x] Frontend builds with zero TypeScript or Vite errors (`cd frontend && npm run build`)
- [x] Importing specs populates SQLite history and displays syntax, OpenAPI, and codegen diagnostics accurately
- [x] Merge `feat/validate-spec` into `main`

---

## Phase 3: Semantic Comparison, Breaking Changes & Equivalence (`feat/compare-specs`)

## Task 8: Implement semantic endpoint diff and YAML↔JSON equivalence engine

**Description:** Create branch `feat/compare-specs` and implement `internal/differ/endpoints.go` and `internal/differ/equivalence.go`. Compare two OpenAPI 3.0/3.1 documents by normalized `(path, HTTP method)` operations to detect added, removed, and modified endpoints (summary, deprecation, parameters, status codes), and implement `CheckEquivalence` to verify whether a YAML and JSON file represent the exact same normalized specification (reporting canonical hash match or high-level semantic differences).

**Acceptance criteria:**
- [x] `CheckEquivalence` returns `Equal: true` for semantically identical YAML and JSON specs regardless of key ordering, comments, or whitespace, and `Equal: false` with diff summary otherwise.
- [x] Endpoint differ accurately classifies Added, Removed, and Modified `(method, path)` operations in deterministic sorted order.
- [x] Unit tests verify equivalence between `testdata/petstore_v1.yaml` and `testdata/petstore_v1.json` as well as endpoint additions/removals.

**Verification:**
- [x] Tests pass: `go test ./internal/differ/... -v`
- [x] Build succeeds: `go vet ./internal/differ/...`
- [x] Manual check: Confirm YAML comments and key order differences do not trigger false non-equivalence

**Dependencies:** Task 5, Task 6

**Files likely touched:**
- `internal/differ/endpoints.go`
- `internal/differ/equivalence.go`
- `internal/differ/differ_test.go`
- `testdata/petstore_v1.json`

**Estimated scope:** Medium: 4 files

---

## Task 9: Implement request/response schema diff and breaking-change classifier

**Description:** Implement cycle-safe request body, parameter, and response schema comparison in `internal/differ/schemas.go` and breaking-change classification in `internal/differ/breaking.go`. Flag breaking changes (`Removed endpoint`, `Added required request parameter/property`, `Type changed incompatibly`, `Removed required/existing response property`, `Removed success status code`, `Endpoint marked deprecated` as warning) vs. non-breaking changes (`Added endpoint`, `Added optional request field`, `Added response property`).

**Acceptance criteria:**
- [x] Schema differ detects added, removed, required-ness changed, and type-changed fields in request bodies, parameters, and responses without infinite loops on recursive `$ref` models.
- [x] Breaking-change classifier tags each change with `Breaking: true/false` and human-readable rationale, computing total breaking change count on `domain.DiffReport`.
- [x] Unit tests against `testdata/petstore_v2_breaking.yaml` verify both breaking and non-breaking classifications across 3.0 and 3.1 type notations.

**Verification:**
- [x] Tests pass: `go test ./internal/differ/... -v`
- [x] Build succeeds: `go vet ./internal/differ/...`
- [x] Manual check: Review breaking change rationales to ensure clear backend/frontend developer wording

**Dependencies:** Task 8

**Files likely touched:**
- `internal/differ/schemas.go`
- `internal/differ/breaking.go`
- `testdata/petstore_v2_breaking.yaml`

**Estimated scope:** Medium: 3 files

---

## Task 10: Deliver Compare Specifications vertical slice (Side-by-Side UI + Search)

**Description:** Expose `CompareSpecs` (supporting comparison from two history IDs, two file paths, or raw dropped files) and `CheckEquivalence` on `internal/app`. Build `Compare.tsx` featuring dual Base (Old) and Target (New) spec selectors (history picker + drag-and-drop/file picker), YAML↔JSON equivalence status banner, summary pills (Breaking, Added, Modified, Removed), real-time endpoint search & change-type filter, and color-coded side-by-side endpoint & schema diff cards.

**Acceptance criteria:**
- [x] Users can select or drop any two YAML/JSON specs and view color-coded Added (green), Removed (red), Modified (amber), and Breaking (high-contrast red badge) endpoint and schema changes side-by-side.
- [x] Search input and filter pills narrow the endpoint diff list instantaneously by path, HTTP method, `operationId`, or breaking status.
- [x] Equivalence check clearly confirms when a YAML file and a JSON file represent the exact same specification.

**Verification:**
- [x] Tests pass: `go test ./internal/... -v`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Compare `petstore_v1.yaml` vs `petstore_v2_breaking.yaml` and `petstore_v1.yaml` vs `petstore_v1.json`

**Dependencies:** Task 7, Task 9

**Files likely touched:**
- `internal/app/compare_handlers.go`
- `frontend/src/components/EndpointDiffCard.tsx`
- `frontend/src/pages/Compare.tsx`
- `frontend/src/types/domain.ts`

**Estimated scope:** Medium: 4 files

---

## Checkpoint 3: After Tasks 8-10 (Semantic Diff & Equivalence Flow)
- [x] All Go unit tests (`parser`, `validator`, `differ`, `storage`) pass (`go test ./...`)
- [x] Frontend builds cleanly (`cd frontend && npm run build`)
- [x] Breaking changes, request/response schema diffs, searchable endpoint list, and YAML↔JSON equivalence work end-to-end
- [x] Merge `feat/compare-specs` into `main`

---

## Phase 4: Reports, Teams Announcements, History & Dashboard (`feat/reports-and-history`)

## Task 11: Implement Markdown/HTML comparison reports and Teams announcement generator

**Description:** Create branch `feat/reports-and-history` and implement `internal/report` using Go `text/template` and `html/template` (escaping untrusted spec strings safely). Produce (1) clean Markdown diff reports, (2) self-contained styled HTML diff reports (printable, zero external CDN dependencies), and (3) concise Microsoft Teams-ready change announcements summarizing version change, breaking changes alert section, added/modified/removed endpoints, and frontend impact notes.

**Acceptance criteria:**
- [x] `GenerateMarkdown` and `GenerateHTML` output readable, structured comparison reports including metadata, summary counts, breaking changes callout, and per-endpoint schema diffs.
- [x] `GenerateHTML` uses `html/template` auto-escaping so arbitrary strings in OpenAPI descriptions cannot inject script tags.
- [x] `GenerateTeamsAnnouncement` produces concise Teams-compatible Markdown ready to paste into a Teams channel post.

**Verification:**
- [x] Tests pass: `go test ./internal/report/... -v`
- [x] Build succeeds: `go vet ./internal/report/...`
- [x] Manual check: Verify XSS safety test (`<script>` in spec description is escaped in HTML output)

**Dependencies:** Task 9

**Files likely touched:**
- `internal/report/markdown.go`
- `internal/report/html.go`
- `internal/report/teams.go`
- `internal/report/report_test.go`

**Estimated scope:** Medium: 4 files

---

## Task 12: Wire report export and Teams copy actions into Wails and Compare UI

**Description:** Expose `ExportReport(req, format)` (opening Wails native `SaveFileDialog` for `.md` or `.html` and writing the generated file locally) and `GenerateTeamsAnnouncement(req)` on `internal/app`. Add **Export Markdown**, **Export HTML**, and **Teams Announcement** preview/copy drawer to `Compare.tsx`.

**Acceptance criteria:**
- [x] Clicking Export Markdown or Export HTML saves a valid `.md` or `.html` comparison report to the user-selected local path.
- [x] Clicking Teams Announcement previews the generated message with a one-click Copy to Clipboard button and confirmation toast.
- [x] Export errors or cancelled save dialogs are handled gracefully without crashing or showing false errors.

**Verification:**
- [x] Tests pass: `go test ./internal/... -v`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Open an exported HTML report in a browser and paste a Teams announcement into a markdown previewer

**Dependencies:** Task 10, Task 11

**Files likely touched:**
- `internal/app/report_handlers.go`
- `frontend/src/pages/Compare.tsx`

**Estimated scope:** Small: 2 files

---

## Task 13: Deliver Version History and Dashboard screens

**Description:** Expose `ListHistory`, `GetHistorySnapshot`, and `DeleteHistoryItem` on `internal/app`. Build `History.tsx` displaying all locally stored SQLite snapshots (searchable by title/filename/version/hash, showing format badge, error/warning counts, timestamp, plus quick actions: **Inspect Validation**, **Use as Base/Target in Compare**, and **Delete**). Build `Dashboard.tsx` displaying summary KPI cards (Total Snapshots, Valid Specs, Specs with Warnings/Errors), quick action dropzones/buttons, and recent activity list.

**Acceptance criteria:**
- [x] `History.tsx` lists persisted SQLite snapshots across app restarts, filters by search query, launches one-click Compare or Validate from stored `raw_content` even if the original disk file was removed, and deletes items cleanly.
- [x] `Dashboard.tsx` shows real-time metrics from local SQLite history and provides one-click navigation into Validate and Compare workflows.
- [x] Empty states guide first-time users clearly when history has 0 or 1 imported specifications.

**Verification:**
- [x] Tests pass: `go test ./internal/... -v`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Import two specs, delete the temporary source file on disk, and confirm Compare from History still succeeds using SQLite `raw_content`

**Dependencies:** Task 3, Task 7, Task 10

**Files likely touched:**
- `internal/app/history_handlers.go`
- `frontend/src/pages/History.tsx`
- `frontend/src/pages/Dashboard.tsx`

**Estimated scope:** Medium: 3 files

---

## Checkpoint 4: After Tasks 11-13 (End-to-End MVP Features)
- [x] All Go unit tests pass (`go test ./... -v`)
- [x] Frontend builds cleanly (`cd frontend && npm run build`)
- [x] End-to-end flow (Dashboard → Import/Validate → History → Compare → Export MD/HTML → Copy Teams Announcement) works offline
- [x] Merge `feat/reports-and-history` into `main`

---

## Phase 5: Settings, Hardening & Release Packaging (`feat/settings-and-release`)

## Task 14: Implement Settings screen, final desktop build verification, and `v0.1.0` tag

**Description:** Create branch `feat/settings-and-release`. Build `Settings.tsx` allowing users to switch Dark/Light theme, toggle individual frontend codegen diagnostic rules on/off, view the local SQLite database file path, and view planned SharePoint / Microsoft Teams integration placeholders (`Coming Soon — Local-First Mode Active`). Document build/run commands in `README.md`, write `CHANGELOG.md` for `0.1.0`, verify full test suite + desktop build (`wails build -tags webkit2_41` once GTK/WebKit dev headers are present), merge to `main`, and create annotated Git tag `v0.1.0`.

**Acceptance criteria:**
- [x] `Settings.tsx` persists theme and individual codegen diagnostic rule toggles in SQLite, and subsequent validations immediately reflect toggled rules.
- [x] `go test ./... -race` and `cd frontend && npm run build` pass with zero errors or warnings, and `wails build` produces the standalone binary (after user-approved GTK/WebKit header check if needed).
- [x] `CHANGELOG.md` documents `v0.1.0` features, `feat/settings-and-release` is merged to `main`, and annotated tag `v0.1.0` exists in Git.

**Verification:**
- [x] Tests pass: `go test ./... -race -cover`
- [x] Build succeeds: `cd frontend && npm run build` (and `wails build -tags webkit2_41` when native headers are available)
- [x] Manual check: Verify `git log --oneline --graph` and `git tag -l -n` show clean atomic history and `v0.1.0` tag

**Dependencies:** Task 12, Task 13

**Files likely touched:**
- `internal/app/settings_handlers.go`
- `frontend/src/pages/Settings.tsx`
- `CHANGELOG.md`
- `README.md`

**Estimated scope:** Medium: 4 files

---

## Checkpoint 5: Complete (After Task 14)
- [x] All acceptance criteria across Tasks 1–14 and all `SPEC.md` success criteria are met
- [x] All Go tests, frontend strict TypeScript checks, and production builds pass
- [x] Clean Git commit history with `v0.1.0` release tag and `CHANGELOG.md` ready for review

---

## Phase 6: Side-by-Side CodeMirror Editor, Inline Validation Editing & UI Polish (`feat/side-by-side-editor`)

## Task 15: Add `SpecContent`, `LineDiffRow` domain models and pure-Go line differ

**Description:** Create branch `feat/side-by-side-editor`. Add `SpecContent` and `LineDiffRow` structs to `internal/domain/models.go` and implement `internal/differ/linediff.go` using an LCS-based line alignment algorithm that outputs `equal`, `added`, `removed`, and paired `modified` rows with left/right 1-based line numbers.

**Acceptance criteria:**
- [x] `domain.SpecContent` and `domain.LineDiffRow` serialize cleanly to JSON.
- [x] `differ.ComputeLineDiff` accurately aligns equal, added, removed, and modified lines and handles empty inputs and large specs (2,000+ lines).
- [x] Unit tests in `internal/differ/linediff_test.go` verify all diff statuses and line numbers.

**Verification:**
- [x] Tests pass: `go test ./internal/differ/... -v`
- [x] Build succeeds: `go vet ./internal/differ/...`
- [x] Manual check: Inspect sample paired output for a modified YAML block

**Dependencies:** None

**Files likely touched:**
- `internal/domain/models.go`
- `internal/differ/linediff.go`
- `internal/differ/linediff_test.go`

**Estimated scope:** Medium: 3 files

---

## Task 16: Add `LoadSpecContent`, `ComputeLineDiff`, and `SaveSpecFile` Wails RPCs

**Description:** Extend `DialogProvider` in `internal/app/app.go` with `SaveSpecFile(ctx, defaultFilename, format)` (implemented in `main.go`). Add `internal/app/source_handlers.go` exposing `LoadSpecContent` (resolving SnapshotID, FilePath, or RawContent), `ComputeLineDiff`, and `SaveSpecFile` (always opening the Save As dialog — never silently overwriting disk files).

**Acceptance criteria:**
- [x] `LoadSpecContent` returns `fileName`, `filePath`, `format`, and `rawContent` from History snapshots even when the original disk file is deleted.
- [x] `SaveSpecFile` always opens the native Save As dialog, returns `""` cleanly if cancelled, and writes the edited spec to the chosen path.
- [x] Unit tests in `internal/app/source_handlers_test.go` cover load, diff, save, and cancel flows.

**Verification:**
- [x] Tests pass: `go test ./internal/app/... -v`
- [x] Build succeeds: `go vet ./internal/...`
- [x] Manual check: Verify `wailsDialogAdapter.SaveSpecFile` filters `*.yaml;*.yml` and `*.json`

**Dependencies:** Task 15

**Files likely touched:**
- `internal/app/app.go`
- `internal/app/source_handlers.go`
- `internal/app/source_handlers_test.go`
- `main.go`

**Estimated scope:** Medium: 4 files

---

## Task 17: Add CodeMirror 6 and build reusable `CodeSpecEditor` & `SideBySideSourceEditor`

**Description:** Install CodeMirror 6 packages (`codemirror`, `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-yaml`, `@codemirror/lang-json`, `@codemirror/theme-one-dark`). Build `CodeSpecEditor.tsx` (theme-aware YAML/JSON editor with line numbers, bracket matching, search, read-only option, word wrap, and active line highlight) and `SideBySideSourceEditor.tsx` (switching between **Diff Highlight** aligned view and **Edit Side-by-Side** dual CodeMirror panes with synchronized scroll and dirty state badges).

**Acceptance criteria:**
- [x] `CodeSpecEditor` switches cleanly between YAML and JSON highlighting and between light and dark themes.
- [x] `SideBySideSourceEditor` supports both aligned color-coded **Diff Highlight** mode (with `+`, `-`, `~` status markers + line numbers) and **Edit Side-by-Side** mode with two editable CodeMirror panes.
- [x] Toolbar exposes Save as New Snapshot, Save As, Revert, Word Wrap, and Re-compare actions with clear `Modified` indicators.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Verify zero TypeScript errors (`strict: true`) and clean dark/light contrast

**Dependencies:** Task 16

**Files likely touched:**
- `frontend/package.json`
- `frontend/src/types/domain.ts`
- `frontend/src/lib/backend.ts`
- `frontend/src/components/CodeSpecEditor.tsx`
- `frontend/src/components/SideBySideSourceEditor.tsx`

**Estimated scope:** Medium: 5 files

---

## Task 18: Integrate Source Side-by-Side tab into Compare Specifications

**Description:** Update `Compare.tsx` to load raw contents whenever Base or Target changes, add a crisp segmented view switch (**Semantic Diff** | **Source Side-by-Side**), wire editing changes back into Compare & Equivalence checks immediately, and connect **Save as New Snapshot** and **Save As**.

**Acceptance criteria:**
- [x] Users can toggle between **Semantic Diff** and **Source Side-by-Side** without losing loaded files or edits.
- [x] Editing Base or Target marks the pane as `Modified`, updates equivalence/compare on click, and lets users save via **Save As** or **Save as New Snapshot**.
- [x] Clean empty state prompts users to pick/drop Base and Target files when not yet loaded.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Tests pass: `go test ./internal/...`

**Dependencies:** Task 17

**Files likely touched:**
- `frontend/src/pages/Compare.tsx`

**Estimated scope:** Small: 1 file

---

## Task 19: Integrate inline CodeMirror editor into Validate Specification

**Description:** Update `Validate.tsx` and `App.tsx` so whenever a file is imported, dragged/dropped, pasted, or inspected from History, users can view and edit the raw YAML/JSON inside a CodeMirror 6 editor right on the Validate screen — with **Re-Validate**, **Save as New Snapshot**, and **Save As** buttons, plus jumping directly to a syntax error's line indicator.

**Acceptance criteria:**
- [x] Importing or inspecting a spec populates the collapsible/tabbed **Source Editor** on `Validate.tsx` with the file's raw YAML/JSON.
- [x] Editing and clicking **Re-Validate** immediately re-runs syntax, OpenAPI, and codegen checks on the edited text.
- [x] **Save As** opens the native save dialog and **Save as New Snapshot** saves a fresh record in SQLite without mutating the original snapshot.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Tests pass: `go test ./internal/...`

**Dependencies:** Task 17

**Files likely touched:**
- `frontend/src/pages/Validate.tsx`
- `frontend/src/App.tsx`

**Estimated scope:** Small: 2 files

---

## Task 20: UI polish pass, full verification, merge & `v0.2.0` tag

**Description:** Apply `frontend-ui-engineering` polish across `App.tsx`, `Compare.tsx`, `Validate.tsx`, and editor panels: widen main content container cleanly for side-by-side desktop ergonomics, unify toolbar/button/border rhythm, enforce WCAG focus-visible outlines and non-color indicators, verify dark/light parity, update `CHANGELOG.md` for `v0.2.0`, run full race tests and production build, merge `feat/side-by-side-editor` into `main`, and tag `v0.2.0`.

**Acceptance criteria:**
- [x] Wide desktop split-pane layout uses available window width smoothly (no cramped narrow `max-w` box clipping side-by-side code).
- [x] Consistent spacing scale, border hierarchy, crisp dark/light contrast, keyboard focus rings, and accessible button labels across all views.
- [x] `go test ./internal/... -race -cover`, `cd frontend && npm run build`, and `git status` are clean, with `v0.2.0` tagged on `main`.

**Verification:**
- [x] Tests pass: `go test ./internal/... -race -cover`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Review `git log --oneline --graph` and `git tag -l -n`

**Dependencies:** Task 18, Task 19

**Files likely touched:**
- `frontend/src/App.tsx`
- `frontend/src/index.css`
- `CHANGELOG.md`
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Medium: 5 files

---

## Checkpoint 6: Complete (After Task 20)
- [x] All acceptance criteria across Tasks 15–20 met
- [x] Race-enabled Go tests and strict TypeScript Vite build pass
- [x] Clean Git branch history merged to `main` and tagged `v0.2.0`

---

## Phase 7: YAML↔JSON Converter, Compare Inline Errors, GitHub Actions & Push (`feat/convert-and-compare-errors`)

## Task 21: Implement YAML↔JSON converter and `ValidatePreview` / `ConvertSpecFormat` RPCs

**Description:** Create branch `feat/convert-and-compare-errors`. Add `internal/parser/convert.go` (`ConvertFormat` with syntax guard, 2-space YAML/JSON encoding, and `.yaml`/`.yml` ↔ `.json` extension swap) with unit tests in `internal/parser/convert_test.go`. Add `ConvertSpecFormat` and read-only `ValidatePreview` (zero SQLite writes) to `internal/app/source_handlers.go` with tests in `internal/app/source_handlers_test.go`.

**Acceptance criteria:**
- [x] `ConvertFormat` round-trips YAML → JSON → YAML with identical `CanonicalHash` and auto-swaps file extension.
- [x] Converting invalid syntax (`testdata/invalid_syntax.yaml`) returns a clear error instead of corrupt output.
- [x] `ValidatePreview` reports syntax/OpenAPI/codegen diagnostics without adding any snapshot row to SQLite.

**Verification:**
- [x] Tests pass: `go test ./internal/parser/... ./internal/app/... -v`
- [x] Build succeeds: `go vet ./internal/...`

**Dependencies:** None

**Files likely touched:**
- `internal/parser/convert.go`
- `internal/parser/convert_test.go`
- `internal/app/source_handlers.go`
- `internal/app/source_handlers_test.go`

**Estimated scope:** Medium: 4 files

---

## Task 22: Add inline Compare errors, CodeMirror error line highlight, and Convert buttons

**Description:** Add `convertSpecFormat` and `validatePreview` to `frontend/src/lib/backend.ts`. Enhance `CodeSpecEditor.tsx` with optional `errorLines?: number[]` decoration highlighting. Update `SideBySideSourceEditor.tsx` and `Compare.tsx` to run debounced per-pane live validation (showing status badge, collapsible error list, clickable `Line N` jump buttons, and red line highlight in CodeMirror) plus **`To JSON` / `To YAML`** button. Add the **`To JSON` / `To YAML`** button to `Validate.tsx`.

**Acceptance criteria:**
- [x] Loading `invalid_syntax.yaml` on either side of **Compare Specifications** immediately displays a red error badge, error message, clickable `Line 12` jump button, and line 12 highlight in CodeMirror.
- [x] Clicking **To JSON** / **To YAML** in **Validate** or **Compare** converts the active buffer, updates syntax highlighting, and swaps `.yaml` ↔ `.json` filename extension.
- [x] Invalid conversion shows a clear error alert without wiping the user's editor text.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`

**Dependencies:** Task 21

**Files likely touched:**
- `frontend/src/lib/backend.ts`
- `frontend/src/components/CodeSpecEditor.tsx`
- `frontend/src/components/SideBySideSourceEditor.tsx`
- `frontend/src/pages/Compare.tsx`
- `frontend/src/pages/Validate.tsx`

**Estimated scope:** Medium: 5 files

---

## Task 23: Add GitHub Actions CI workflow and `v0.3.0` changelog

**Description:** Create `.github/workflows/ci.yml` running `go vet` + `go test ./internal/... -race -cover` and `frontend` `npm ci && npm run build` on every push/PR to `main`, plus a tag-triggered (`v*`) release job compiling and uploading Linux (`webkit2_41`) and Windows (`windows/amd64`) Wails binaries. Update `CHANGELOG.md` and `README.md` for `v0.3.0`.

**Acceptance criteria:**
- [x] `.github/workflows/ci.yml` is valid YAML with `go-test`, `frontend-build`, and tag-only `release-build` (`ubuntu-latest` + `windows-latest`) jobs.
- [x] `CHANGELOG.md` documents `v0.3.0` features and fixes.

**Verification:**
- [x] Tests pass: `go test ./internal/... -race -cover`
- [x] Build succeeds: `cd frontend && npm run build`
- [x] Manual check: Parse `.github/workflows/ci.yml` with Python/YAML validator

**Dependencies:** Task 22

**Files likely touched:**
- `.github/workflows/ci.yml`
- `CHANGELOG.md`
- `README.md`

**Estimated scope:** Medium: 3 files

---

## Task 24: Merge, tag `v0.3.0`, and push repository to GitHub

**Description:** Merge `feat/convert-and-compare-errors` into `main`, create annotated tag `v0.3.0`, add remote `origin` (`https://github.com/teyorkk/oas-tool.git`), and push `main` and tags (`v0.1.0`, `v0.2.0`, `v0.3.0`).

**Acceptance criteria:**
- [x] `git status` is clean on `main` with tag `v0.3.0`.
- [x] Remote `origin` points to `https://github.com/teyorkk/oas-tool.git`.
- [x] `git push -u origin main --tags` completes (or clearly reports if GitHub credentials need to be provided by the user).

**Verification:**
- [x] Manual check: `git remote -v && git log --oneline -5 && git tag -l`

**Dependencies:** Task 23

**Files likely touched:**
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Small: 2 files

---

## Checkpoint 7: Complete (After Task 24)
- [x] All acceptance criteria across Tasks 21–24 met
- [x] Go tests, frontend build, CI YAML valid, and repository pushed to GitHub

---

## Phase 8: Clear Local Storage Options in Settings (`feat/clear-storage`)

## Task 25: Add storage stats and clear-storage backend methods & tests

**Description:** Create branch `feat/clear-storage`. Add `StorageStats` to `internal/domain/models.go`, add `Stats()` to `internal/storage/db.go` and `ClearAll()` to `internal/storage/history_repo.go`, expose `GetStorageStats`, `ClearHistoryStorage`, and `ClearAllStorageAndReset` in `internal/app/history_handlers.go`, and add Go unit tests covering both clear modes.

**Acceptance criteria:**
- [x] `ClearHistoryStorage()` removes all `spec_snapshots`, runs `VACUUM`, and preserves user settings.
- [x] `ClearAllStorageAndReset()` removes all `spec_snapshots`, resets `app_settings` to defaults, and runs `VACUUM`.
- [x] `GetStorageStats()` returns accurate `snapshotCount`, `databasePath`, and `sizeBytes`.

**Verification:**
- [x] Tests pass: `go test ./internal/storage/... ./internal/app/... -v`
- [x] Build succeeds: `go vet ./internal/...`

**Dependencies:** None

**Files likely touched:**
- `internal/domain/models.go`
- `internal/storage/db.go`
- `internal/storage/history_repo.go`
- `internal/storage/storage_test.go`
- `internal/app/history_handlers.go`
- `internal/app/app_test.go`

**Estimated scope:** Medium: 5 files

---

## Task 26: Add storage stats and dual Clear Storage UI to Settings & App

**Description:** Add `StorageStats`, `getStorageStats`, `clearHistoryStorage`, and `clearAllStorageAndReset` to `frontend/src/types/domain.ts` and `frontend/src/lib/backend.ts`. Update `Settings.tsx` to display snapshot count + DB size and expose **Clear File History** and **Clear Everything & Reset Settings** with explicit inline confirmation (`Confirm` / `Cancel`). Clear in-memory snapshot IDs and loaded validation state in `App.tsx` when storage is cleared so **Compare Specifications** combo boxes and **Validate** refresh cleanly.

**Acceptance criteria:**
- [x] Both clear actions require explicit inline confirmation before deleting anything.
- [x] After clearing, snapshot count updates to `0` immediately and **Compare Specifications** combo boxes are empty.
- [x] `Clear Everything & Reset Settings` also resets theme/codegen toggles and clears `localStorage` preferences.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`

**Dependencies:** Task 25

**Files likely touched:**
- `frontend/src/types/domain.ts`
- `frontend/src/lib/backend.ts`
- `frontend/src/pages/Settings.tsx`
- `frontend/src/App.tsx`

**Estimated scope:** Medium: 4 files

---

## Task 27: Update changelog, merge, tag `v0.3.1`, and push to GitHub

**Description:** Update `CHANGELOG.md` for `v0.3.1`, mark Phase 8 tasks complete, run full race-detector tests and frontend build, merge `feat/clear-storage` into `main`, tag `v0.3.1`, and push `main` + tags to `origin`.

**Acceptance criteria:**
- [x] `go test ./internal/... -race -cover` and `cd frontend && npm run build` pass.
- [x] `main` and `v0.3.1` are pushed cleanly to `origin`.

**Verification:**
- [x] Manual check: `git status && git log --oneline -5 && git tag -l`

**Dependencies:** Task 26

**Files likely touched:**
- `CHANGELOG.md`
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Small: 3 files

---

## Phase 9: Editor Tab Support & Zero-Layout-Shift Compare Layout (`fix/editor-tab-and-layout`)

## Task 28: Enable 2-space Tab and Shift+Tab indentation in CodeMirror

**Description:** Update `CodeSpecEditor.tsx` to include `indentWithTab` from `@codemirror/commands`, `indentUnit.of('  ')` from `@codemirror/language`, and `EditorState.tabSize.of(2)` so `Tab` inserts 2 spaces and `Shift+Tab` dedents in both **Compare** and **Validate** editors.

**Acceptance criteria:**
- [x] `Tab` indents cursor/selection by 2 spaces instead of jumping focus out of the editor.
- [x] `Shift+Tab` dedents lines by 2 spaces.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`

**Dependencies:** None

**Files likely touched:**
- `frontend/src/components/CodeSpecEditor.tsx`

**Estimated scope:** XS: 1 file

---

## Task 29: Stabilize Compare layout with fixed single-row toolbars and bottom diagnostics trays

**Description:** Update `SideBySideSourceEditor.tsx` so both Base and Target pane toolbars are locked to a fixed single row (`h-11 whitespace-nowrap overflow-x-auto`), remove the auto-expanding error banner above the editors, and mount a permanent **fixed-height (`h-32`) scrollable diagnostics tray below each CodeMirror editor** (showing `Valid — No issues`, or scrollable errors/warnings with clickable `L{line}` jump buttons). Move transient `statusMsg` / `errorMsg` banners below the editor grid in `Compare.tsx` so nothing above the editor shifts while typing.

**Acceptance criteria:**
- [x] Typing or fixing syntax errors produces **0px vertical movement** of either CodeMirror editor.
- [x] Toolbar badges (`Modified`, `N error`, `N warn`) never wrap onto a second line.
- [x] Bottom tray cleanly shows `No syntax, OpenAPI, or codegen issues` when valid, or scrollable issue rows with `L{line}` buttons when issues exist.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`

**Dependencies:** Task 28

**Files likely touched:**
- `frontend/src/components/SideBySideSourceEditor.tsx`
- `frontend/src/pages/Compare.tsx`

**Estimated scope:** Small: 2 files

---

## Task 30: Update changelog, merge, tag `v0.3.3`, and push to GitHub

**Description:** Update `CHANGELOG.md` for `v0.3.3`, mark Phase 9 tasks done, run build & Go tests, merge `fix/editor-tab-and-layout` into `main`, tag `v0.3.3`, and push `main` + tags to `origin` (triggering automatic GitHub Release binaries).

**Acceptance criteria:**
- [x] `cd frontend && npm run build` and `go test ./internal/... -race` pass.
- [x] `main` and `v0.3.3` are pushed cleanly to `origin`.

**Verification:**
- [x] Manual check: `git status && git log --oneline -4 && git tag -l`

**Dependencies:** Task 29

**Files likely touched:**
- `CHANGELOG.md`
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Small: 3 files

---

## Phase 10: Cursor-Aware Tab Indentation & Frontend Unit Tests (`fix/cursor-tab-and-tests`)

## Task 31: Implement cursor-aware `handleEditorTab` in CodeMirror

**Description:** Replace bare `indentWithTab` in `frontend/src/components/CodeSpecEditor.tsx` with exported `handleEditorTab(view)` (inserts 2 spaces at cursor when all selections are empty; calls `indentMore` when text is selected) and bind `Shift-Tab` to `indentLess`.

**Acceptance criteria:**
- [x] Cursor mid-line + `Tab` inserts `"  "` right at the cursor without shifting column 0.
- [x] Multi-line or non-empty selection + `Tab` indents selected lines by 2 spaces.
- [x] `Shift+Tab` dedents by 2 spaces.

**Verification:**
- [x] Build succeeds: `cd frontend && npm run build`

**Dependencies:** None

**Files likely touched:**
- `frontend/src/components/CodeSpecEditor.tsx`

**Estimated scope:** XS: 1 file

---

## Task 32: Set up Vitest and add frontend unit tests

**Description:** Install `vitest`, `jsdom`, `@testing-library/react`, and `@testing-library/jest-dom` as devDependencies. Add `frontend/vitest.config.ts`, `frontend/src/test/setup.ts`, `test` / `test:watch` scripts, and 4 focused test files (`CodeSpecEditor.test.ts`, `SeverityBadge.test.tsx`, `SideBySideSourceEditor.test.tsx`, `backend.test.ts`).

**Acceptance criteria:**
- [x] `cd frontend && npm test` passes cleanly across all 4 test files.
- [x] `CodeSpecEditor.test.ts` proves mid-line `Tab` inserts 2 spaces at cursor against a real CodeMirror `EditorView`.

**Verification:**
- [x] Tests pass: `cd frontend && npm test`

**Dependencies:** Task 31

**Files likely touched:**
- `frontend/package.json`
- `frontend/vitest.config.ts`
- `frontend/src/test/setup.ts`
- `frontend/src/components/CodeSpecEditor.test.ts`
- `frontend/src/components/SeverityBadge.test.tsx`
- `frontend/src/components/SideBySideSourceEditor.test.tsx`
- `frontend/src/lib/backend.test.ts`

**Estimated scope:** Medium: 7 small files

---

## Task 33: Add `npm test` to GitHub Actions CI and update changelog

**Description:** Add `npm test` before `npm run build` in `.github/workflows/ci.yml` (`frontend-build` job) and update `CHANGELOG.md` for `v0.3.4`.

**Acceptance criteria:**
- [x] `.github/workflows/ci.yml` validates cleanly as YAML and runs `npm test`.
- [x] `CHANGELOG.md` records `v0.3.4`.

**Verification:**
- [x] Tests pass: `cd frontend && npm test && npm run build`

**Dependencies:** Task 32

**Files likely touched:**
- `.github/workflows/ci.yml`
- `CHANGELOG.md`

**Estimated scope:** Small: 2 files

---

## Task 34: Merge, tag `v0.3.4`, and push to GitHub

**Description:** Merge `fix/cursor-tab-and-tests` into `main`, create annotated tag `v0.3.4`, and push `main` + tags to `origin` (triggering CI tests and GitHub Release binary builds).

**Acceptance criteria:**
- [x] `git status` is clean on `main` with tag `v0.3.4` pushed to `origin`.

**Verification:**
- [x] Manual check: `git log --oneline -4 && git tag -l`

**Dependencies:** Task 33

**Files likely touched:**
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Small: 2 files

---

## Phase 11: Larger Window Size, Zoom In/Out Controls & PR Workflow (`feat/zoom-and-window-size`)

## Task 35: Increase default window size and launch maximized

**Description:** Update `main.go` to default to `1440×900` (`MinWidth: 1024`, `MinHeight: 680`) and `WindowStartState: options.Maximised`. Remove the `max-w-[1440px]` wrapper constraint in `frontend/src/App.tsx` so side-by-side editors use the full window width on larger screens.

**Acceptance criteria:**
- [x] Desktop window launches maximized with `1440×900` un-maximized fallback.
- [x] Workspace fills full desktop width cleanly.

**Verification:**
- [x] Build succeeds: `go vet ./...`

**Dependencies:** None

**Files likely touched:**
- `main.go`
- `frontend/src/App.tsx`

**Estimated scope:** Small: 2 files

---

## Task 36: Add `zoom.ts` helper and Vitest unit tests

**Description:** Create `frontend/src/lib/zoom.ts` defining `ZOOM_MIN` (`0.8`), `ZOOM_MAX` (`1.5`), `ZOOM_STEP` (`0.1`), `clampZoom`, `loadZoomLevel`, `saveZoomLevel`, and `applyZoomLevel`. Add `frontend/src/lib/zoom.test.ts` testing clamping, stepping, formatting (`110%`), and persistence.

**Acceptance criteria:**
- [x] Zoom clamps cleanly between `80%` and `150%` and rounds floating-point drift cleanly (e.g. `1.0 + 0.1 + 0.1 === 1.2`).
- [x] Unit tests pass in Vitest.

**Verification:**
- [x] Tests pass: `cd frontend && npm test`

**Dependencies:** None

**Files likely touched:**
- `frontend/src/lib/zoom.ts`
- `frontend/src/lib/zoom.test.ts`

**Estimated scope:** Small: 2 files

---

## Task 37: Wire Zoom In / Out / Reset controls and keyboard shortcuts into UI

**Description:** Update `frontend/src/App.tsx` to load/apply persisted zoom on mount, listen for `Ctrl/Cmd + =` / `+` / `-` / `0` keyboard shortcuts, and render a compact **`−` `100%` `+`** control in the sidebar footer. Add a matching **Display Zoom** control in `frontend/src/pages/Settings.tsx`.

**Acceptance criteria:**
- [x] Clicking `−` / `+` or pressing `Ctrl/Cmd + -` / `=` / `0` scales text & UI immediately and persists across reloads.
- [x] Zoom indicator shows current percentage (e.g., `110%`) and resets to `100%` on click.

**Verification:**
- [x] Tests pass: `cd frontend && npm test`
- [x] Build succeeds: `cd frontend && npm run build`

**Dependencies:** Task 35, Task 36

**Files likely touched:**
- `frontend/src/App.tsx`
- `frontend/src/pages/Settings.tsx`
- `frontend/index.html`

**Estimated scope:** Small: 3 files

---

## Task 38: Push feature branch and open PR to `main` via `gh` CLI

**Description:** Update `CHANGELOG.md`, commit cleanly on `feat/zoom-and-window-size`, run full Go + frontend checks, push the branch to `origin`, and open a Pull Request to `main` using `gh pr create`.

**Acceptance criteria:**
- [x] `go test ./internal/... -race` and `cd frontend && npm test && npm run build` pass.
- [x] PR is open on GitHub targeting `main` and its URL is returned to the user.

**Verification:**
- [x] Manual check: `gh pr view` shows the open PR and CI checks running

**Dependencies:** Task 37

**Files likely touched:**
- `CHANGELOG.md`
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Small: 3 files
