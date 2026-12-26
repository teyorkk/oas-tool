# Changelog

All notable changes to **OAS Guardian** are documented in this file.
This project adheres to [Semantic Versioning](https://semver.org/).

## [0.3.5] - 2026-12-27

### Added
- **Display & Text Zoom Controls:** Added persistent **`−` / `100%` / `+`** zoom controls (`80%`–`150%`, step `10%`) in both the sidebar footer and **Settings → Appearance**, with `Ctrl/Cmd + =`/`+` (zoom in), `Ctrl/Cmd + -` (zoom out), and `Ctrl/Cmd + 0` (reset) keyboard shortcuts plus `zoom.test.ts` unit tests.

### Changed
- **Larger Default Desktop Window:** Increased default window size from `1280×820` to `1440×900` (`MinWidth: 1024`, `MinHeight: 680`), launched maximized (`options.Maximised`), and removed the `max-w-[1440px]` cap so side-by-side editors use full desktop width.

## [0.3.4] - 2026-12-27

### Added
- **Frontend Unit Test Suite (Vitest):** Configured Vitest + `jsdom` + React Testing Library (`cd frontend && npm test`) with tests covering cursor-aware `Tab` / `Shift+Tab` editing, badges, the side-by-side diagnostics tray, and browser backend fallback helpers. Wired `npm test` into GitHub Actions CI.

### Fixed
- **Cursor-Aware `Tab` Indentation:** Replaced bare `indentWithTab` with `handleEditorTab` in `CodeSpecEditor.tsx` so pressing `Tab` mid-line inserts 2 spaces right at the cursor instead of indenting the entire line from column 0. Multi-line/non-empty selections still block-indent (`indentMore`), and `Shift+Tab` dedents (`indentLess`).

## [0.3.3] - 2026-12-27

### Fixed
- **Editor `Tab` / `Shift+Tab` Indentation:** Enabled 2-space YAML/JSON indentation (`indentWithTab`, `indentUnit`, `tabSize: 2`) in CodeMirror 6 across both **Compare Specifications** and **Validate Specification**.
- **Zero-Layout-Shift Compare Page:** Locked pane toolbars to a fixed single row (`h-11`), replaced the auto-expanding top error strip with a permanent **fixed-height (`h-32`) scrollable diagnostics tray below each editor**, and moved transient status/error/equivalence banners below the editor grid so the editors never jump while typing.

## [0.3.1] - 2026-12-27

### Added
- **Clear Local Storage Controls in Settings:** Added live SQLite storage usage stats (snapshot count + formatted database size) alongside two inline-confirmed actions: **Clear File History** (clears all snapshots in Version History and Compare dropdowns + `VACUUM` while preserving preferences) and **Clear Everything & Reset Settings** (clears all snapshots, resets preferences to defaults, clears `localStorage`, and resets in-memory state).

## [0.3.0] - 2026-12-27

### Added
- **YAML ↔ JSON Format Converter:** One-click **`To JSON` / `To YAML`** buttons in both **Validate Specification** and **Compare Specifications** toolbars using pure-Go `internal/parser/convert.go` with 2-space indentation, canonical hash round-trip fidelity, syntax guard, and automatic `.yaml`/`.yml` ↔ `.json` extension swap.
- **Inline Validation Errors in Compare Page:** Read-only `ValidatePreview` RPC (zero SQLite history spam) powering live debounced per-pane status badges (`Valid`, `N error(s)`, `N warn`), collapsible error strips with clickable **`L{line}`** jump buttons, and red line highlighting inside CodeMirror 6.
- **GitHub Actions CI/CD:** Added `.github/workflows/ci.yml` running `go vet`, `go test ./internal/... -race -cover`, and `frontend` `tsc --noEmit && vite build` on every push/PR to `main`, plus tag-gated (`v*`) Linux (`webkit2_41`) and Windows (`windows/amd64`) Wails desktop binary builds.

## [0.2.0] - 2026-12-27

### Added
- **Side-by-Side Source Viewer & CodeMirror 6 Editor:** View and edit Base and Target OpenAPI YAML/JSON specifications side by side inside **Compare Specifications** with syntax highlighting, bracket matching, line numbers, search, word wrap, and synchronized light/dark themes.
- **Aligned Line-Diff Highlighting:** Pure-Go LCS side-by-side line differ (`internal/differ/linediff.go`) highlighting added (`+`), removed (`-`), and paired modified (`~`) lines with a **Show Changed Hunks Only** toggle.
- **Inline Validation Editor & Jump-to-Line:** Edit loaded specifications directly inside **Validate Specification**, click syntax error line badges to jump the cursor directly to the offending line, and re-validate with `Ctrl/Cmd + Enter`.
- **Safe Save-As & Snapshot Persistence:** Save edited specifications via native OS **Save As** dialogs (`SaveSpecFile`) or as new immutable SQLite **Version History** snapshots without overwriting original disk files.

### Fixed
- **Desktop Layout & WebKit2GTK Contrast Polish:** Locked `h-screen` sidebar frame with independent scrollable workspace, unified `1440px` fluid container width across views, explicit dark/light contrast on native `<select>`, `<input>`, and toolbar controls, and dedicated CodeMirror Rollup chunk splitting.

## [0.1.0] - 2026-12-27

### Added
- **Local OpenAPI Import & Syntax Validation:** Native file picker, drag-and-drop, and raw YAML/JSON input supporting OpenAPI 3.0.x and 3.1.x with line-accurate YAML and JSON syntax error reporting.
- **OpenAPI Compliance & Frontend Codegen Diagnostics:** Structural OpenAPI validation via `kin-openapi` plus 5 configurable frontend code-generation checks (missing/colliding `operationId`, inline anonymous object schemas, missing `2xx` response schemas, untyped bare `object` schemas, and duplicate parameter names across locations).
- **Semantic Comparison & Breaking-Change Detection:** Endpoint-level and recursive cycle-safe parameter, request body, and response schema comparison classifying breaking API changes across OpenAPI 3.0 and 3.1 type definitions.
- **YAML ↔ JSON Equivalence Verification:** Deterministic canonical JSON normalization and SHA-256 hashing to verify whether a YAML specification and a JSON specification represent the exact same API contract.
- **Offline SQLite Version History:** Pure-Go embedded SQLite persistence (`modernc.org/sqlite`) storing full raw specification snapshots and validation summaries locally without requiring Git.
- **Exportable Reports & Teams Announcements:** Standalone XSS-safe HTML and Markdown comparison report exporters alongside one-click copyable Microsoft Teams change announcements.
- **Desktop UI & Future Enterprise Ports:** Minimal dark/light themed React + TypeScript + Tailwind CSS desktop interface (`Dashboard`, `Compare Specifications`, `Validate Specification`, `Version History`, `Settings`) and Go extension interfaces for future SharePoint (`SpecSourceProvider`) and Microsoft Teams (`AnnouncementPublisher`) connectors.
