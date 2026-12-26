# Spec: OAS Guardian

## Assumptions
1. **Desktop framework:** Wails v2 (stable) with Go 1.23+ backend and React 18+ / TypeScript / Vite / Tailwind CSS frontend.
2. **Persistence:** Local SQLite (`modernc.org/sqlite`, pure Go — no CGO required) stored in the OS user config/data directory (`os.UserConfigDir()` + `/oas-guardian/history.db`), so the app remains a single lightweight binary without external services.
3. **OpenAPI versions:** Primary support for OpenAPI 3.0.x and 3.1.x via `getkin/kin-openapi` (and `gopkg.in/yaml.v3` for YAML/JSON parsing and syntax validation).
4. **Offline-first:** All parsing, validation, diffing, reporting, and history storage run 100% locally. No SharePoint or Microsoft Teams network calls in MVP; future integration points are defined as Go interfaces.
5. **Single-user desktop utility:** No authentication, no background daemon, no telemetry.
6. **Target platforms:** Linux, macOS, and Windows (standard Wails targets).

---

## 1. Objective
**OAS Guardian** is a lightweight desktop utility for backend and frontend developers working in teams that manage OpenAPI YAML/JSON files without Git-based spec version control.

It enables developers to:
- Import and validate OpenAPI YAML/JSON specifications locally (with clear syntax and spec error reporting).
- Semantically compare two specification versions (added/removed/modified endpoints, request/response schema changes, and breaking change detection).
- Verify whether a YAML file and a JSON file represent the exact same specification.
- Keep a local history of imported specifications for quick re-inspection and comparison.
- Run diagnostics for common frontend code-generation issues (e.g., missing `operationId`, inline anonymous schemas, missing response types, duplicate tags/params).
- Export readable Markdown/HTML comparison reports and generate Teams-ready change announcement text.

---

## 2. Tech Stack & Required Go Libraries

### Backend (Go)
| Library | Purpose |
|---|---|
| `github.com/wailsapp/wails/v2` | Desktop shell, native file dialogs, Go↔JS bindings, window management |
| `github.com/getkin/kin-openapi` | OpenAPI 3.0/3.1 loading, structural parsing, and specification validation |
| `gopkg.in/yaml.v3` | YAML parsing, syntax error line/column reporting, canonicalization |
| `modernc.org/sqlite` | Pure-Go embedded SQLite (zero CGO) for local version history & settings |
| `github.com/google/uuid` | Unique IDs for imported spec snapshots and diff runs |
| `encoding/json` (stdlib) | JSON syntax validation with offset/line reporting and canonical serialization |
| `crypto/sha256` (stdlib) | Content hashing for deduplication and YAML↔JSON equivalence checks |
| `html/template` & `text/template` (stdlib) | Generating HTML reports, Markdown reports, and Teams announcements |

### Frontend
| Library | Purpose |
|---|---|
| React + TypeScript + Vite | UI framework and build tooling |
| Tailwind CSS | Styling with dark/light theme support (`class` strategy) |
| `lucide-react` | Minimal, consistent iconography |
| `react-router-dom` | Simple client-side navigation (HashRouter for Wails) |

---

## 3. Application Architecture

The backend follows a clean layered architecture keeping **business logic completely independent of Wails/UI**:

```
┌──────────────────────────────────────────────────────────┐
│                 React + TypeScript UI                    │
│  Dashboard | Compare | Validate | History | Settings     │
└─────────────────────────┬────────────────────────────────┘
                          │ Wails RPC Bindings (typed TS)
┌─────────────────────────▼────────────────────────────────┐
│                internal/app (Wails Bridge)               │
│  App struct: File dialogs, DTO mapping, error wrapping   │
└───────┬─────────────┬─────────────┬─────────────┬────────┘
        │             │             │             │
┌───────▼──┐  ┌───────▼──┐  ┌───────▼──┐  ┌───────▼────────┐
│ validator│  │  differ  │  │  report  │  │    history     │
│ (syntax, │  │(semantic │  │(MD/HTML/ │  │ (SQLite repo + │
│ OAS,     │  │ diff &   │  │ Teams)   │  │  settings)     │
│ codegen) │  │ breaking)│  │          │  │                │
└───────┬──┘  └───────┬──┘  └──────────┘  └────────────────┘
        │             │
┌───────▼─────────────▼────────────────────────────────────┐
│        internal/domain (Models + Integration Ports)      │
│  SpecSnapshot, ValidationResult, DiffReport, Issue       │
│  Future Ports: SpecSourceProvider (SharePoint),          │
│                AnnouncementPublisher (Teams)             │
└──────────────────────────────────────────────────────────┘
```

### Future Integration Points (No Implementation in MVP)
Defined as Go interfaces in `internal/domain/ports.go`:
- `SpecSourceProvider`: `ListSpecs()`, `FetchSpec(id)` — future SharePoint adapter.
- `AnnouncementPublisher`: `Publish(announcement)` — future Microsoft Teams webhook/Graph adapter.

---

## 4. Wails Backend ↔ Frontend Communication

Wails automatically generates TypeScript bindings from exported methods on `internal/app.App`.

| Method | Input | Output | Purpose |
|---|---|---|---|
| `SelectSpecFile()` | — | `string` (path) | Open native file picker for `.yaml`, `.yml`, `.json` |
| `ImportAndValidate(path string)` | file path | `ValidationResult` | Parse, validate syntax + OpenAPI + codegen diagnostics, save snapshot to history |
| `ValidateRaw(content, format string)` | raw text + format | `ValidationResult` | Validate dragged-and-dropped or pasted content |
| `CompareSpecs(baseID, targetID string)` | 2 snapshot IDs | `DiffReport` | Semantic diff, schema changes, breaking change classification |
| `CheckEquivalence(pathA, pathB string)` | 2 file paths | `EquivalenceResult` | Check if YAML and JSON represent the exact same normalized spec |
| `ListHistory()` | — | `[]SpecSummary` | Return imported spec history ordered by newest first |
| `DeleteHistoryItem(id string)` | snapshot ID | `error` | Remove a snapshot from local SQLite history |
| `ExportReport(reportID, format string)` | format: `md` \| `html` | `string` (saved path) | Save comparison report via native save dialog |
| `GenerateTeamsAnnouncement(diff DiffReport)` | diff report | `string` (formatted text) | Generate copy-ready Teams announcement markdown |
| `GetSettings()` / `SaveSettings(s Settings)` | settings DTO | `Settings` / `error` | Persist theme, breaking-change rules, codegen check toggles |

---

## 5. Project Structure

```
OASy/
├── main.go                          # Wails entry point & window config
├── wails.json                       # Wails project configuration
├── go.mod / go.sum
├── SPEC.md                          # This specification
├── internal/
│   ├── app/                         # Wails-bound App struct & DTO adapters
│   │   ├── app.go
│   │   ├── dialogs.go
│   │   └── handlers.go
│   ├── domain/                      # Core types & future integration interfaces
│   │   ├── spec.go
│   │   ├── diff.go
│   │   ├── validation.go
│   │   └── ports.go                 # SharePoint / Teams interfaces
│   ├── parser/                      # YAML/JSON loading, canonicalization, hashing
│   │   └── parser.go
│   ├── validator/                   # Syntax, OpenAPI (kin-openapi), codegen diagnostics
│   │   ├── syntax.go
│   │   ├── openapi.go
│   │   └── codegen.go
│   ├── differ/                      # Semantic diff & breaking change detector
│   │   ├── endpoints.go
│   │   ├── schemas.go
│   │   └── breaking.go
│   ├── report/                      # Markdown, HTML, and Teams announcement generators
│   │   ├── markdown.go
│   │   ├── html.go
│   │   └── teams.go
│   └── storage/                     # SQLite persistence (migrations, history, settings)
│       ├── db.go
│       ├── history_repo.go
│       └── settings_repo.go
├── frontend/
│   ├── package.json
│   ├── index.html
│   ├── tailwind.config.js
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                  # Layout shell, sidebar nav, theme provider
│       ├── components/              # DropZone, SeverityBadge, DiffTable, EndpointSearch
│       ├── pages/
│       │   ├── Dashboard.tsx
│       │   ├── Compare.tsx
│       │   ├── Validate.tsx
│       │   ├── History.tsx
│       │   └── Settings.tsx
│       └── wailsjs/                 # Auto-generated by Wails
└── testdata/                        # Sample valid/invalid/v1/v2 OpenAPI specs
```

---

## 6. MVP Features & Initial Desktop Screens

### MVP Scope (In)
1. **Dashboard:** Quick actions (Import/Validate, Compare Two Specs), summary stats (total specs imported, last validation status, recent breaking changes), recent history list.
2. **Validate Specification:** Drag-and-drop or file picker for YAML/JSON; tabbed results for **Syntax**, **OpenAPI Validation**, and **Frontend Codegen Diagnostics** (missing `operationId`, untyped responses, duplicate parameters, inline anonymous schemas). Clear severity badges (`Error`, `Warning`, `Info`).
3. **Compare Specifications:** Select two specs (from file picker, drag-and-drop, or History). Side-by-side summary of added/removed/modified endpoints, request/response schema diffs, color-coded breaking vs. non-breaking changes, searchable endpoint list, and a **Check YAML ↔ JSON Equivalence** toggle.
4. **Export & Teams Output:** Buttons on Compare screen to export readable Markdown or HTML report, and to copy a Teams-ready announcement summary.
5. **Version History:** Searchable local table of imported specs (title, version, format, hash, timestamp, validation status) with quick actions to Validate, Compare, or Delete.
6. **Settings:** Dark/Light theme toggle, toggle individual codegen diagnostic rules, view local SQLite DB path.

### Deferred (Post-MVP)
- SharePoint file browser & sync implementation.
- Direct Microsoft Teams webhook posting.
- OpenAPI 2.0 (Swagger) auto-conversion.
- Interactive OpenAPI documentation preview.

---

## 7. Commands

```bash
# Development (hot reload)
wails dev

# Production build
wails build

# Run Go unit tests
go test ./... -v

# Run Go tests with coverage
go test ./... -cover

# Frontend typecheck & build
cd frontend && npm run build
```

---

## 8. Code Style

Standard idiomatic Go with explicit error wrapping and small focused packages:

```go
// CheckEquivalence compares two normalized OpenAPI documents regardless of YAML/JSON formatting.
func CheckEquivalence(a, b *domain.ParsedSpec) domain.EquivalenceResult {
	if a.CanonicalHash == b.CanonicalHash {
		return domain.EquivalenceResult{Equal: true}
	}
	return domain.EquivalenceResult{
		Equal:   false,
		Summary: "Canonical JSON representations differ.",
	}
}
```

- Go: `gofmt`, descriptive package names, no global mutable state, return structured domain errors.
- Frontend: Functional React components, strict TypeScript (`strict: true`), no `any`, Tailwind utility classes with theme tokens.

---

## 9. Testing Strategy

- **Go unit tests** (`*_test.go` next to source) covering:
  - `internal/parser`: YAML/JSON syntax errors, canonical hash stability, equivalence check.
  - `internal/validator`: valid/invalid OpenAPI 3.0/3.1 specs, codegen diagnostic rules.
  - `internal/differ`: added/removed/modified endpoints, required field additions (breaking), optional field additions (non-breaking), response schema changes.
  - `internal/report`: Markdown, HTML, and Teams output snapshot checks.
  - `internal/storage`: in-memory SQLite (`:memory:`) repository CRUD tests.
- **Fixtures:** Sample OpenAPI files in `testdata/`.
- **Manual UI verification:** Test drag-and-drop, theme switching, report export, and history persistence in `wails dev`.

---

## 10. Boundaries
- **Always:** Validate all inputs, keep business logic out of `internal/app`, run `go test ./...` before finishing a milestone, keep local processing offline-first, and use disciplined Git workflow (short-lived `feat/*` or `chore/*` branches, atomic Conventional Commits per task, never commit broken tests or build artifacts).
- **Ask first:** Adding new external Go/npm dependencies beyond this list, changing the SQLite schema after Milestone 1, implementing any network/SharePoint/Teams HTTP calls, installing system-level OS packages (`apt`).
- **Never:** Commit secrets/credentials, require a background server/service, modify generated `frontend/src/wailsjs/` files by hand, delete failing tests without approval, or bypass Git checks with `--no-verify`.

---

## 11. Resolved Decisions
1. **OpenAPI Version Scope:** OpenAPI **3.0.x and 3.1.x** only for MVP (OpenAPI 2.0/Swagger deferred).
2. **History Storage:** Store **full raw specification content** (alongside metadata and canonical hash) directly inside local SQLite so version history and comparisons remain available even if original files on disk are moved or deleted.
3. **Codegen Diagnostics:** Use **generator-agnostic rules** covering common frontend TypeScript codegen pain points (`openapi-typescript`, `orval`, `swagger-typescript-api`, `openapi-generator`):
   - Missing or duplicate `operationId`
   - Inline anonymous request/response object schemas (instead of `$ref` in `components/schemas`)
   - Operations missing a `2xx` response schema or media type
   - Untyped bare `object` schemas without `properties` or `additionalProperties`
   - Duplicate parameter names across path/query/header on an operation
4. **Git Workflow:** Trunk-based short-lived feature branches (`chore/foundation`, `feat/validate-spec`, `feat/compare-specs`, `feat/reports-and-history`, `feat/settings-and-release`), Conventional Commits, versioned `.githooks/` guards, and atomic commits after every verified task.
5. **Linux / Ubuntu 24.04 Build Note:** Use `-tags webkit2_41` for Wails builds on systems providing `libwebkit2gtk-4.1`.

---

## 12. Milestone-Based Implementation Plan

| Milestone | Scope | Verification |
|---|---|---|
| **M1: Foundation** | Scaffold Wails v2 + React/TS/Tailwind app, set up `internal/domain`, `internal/storage` (SQLite), theme toggle, sidebar shell with 5 screens. | `wails dev` launches with dark/light theme and navigation; storage unit tests pass. |
| **M2: Parser & Validator** | Implement `internal/parser` and `internal/validator` (syntax, `kin-openapi`, codegen diagnostics). Wire up **Validate Specification** screen with file picker & drag-and-drop. | Unit tests pass on valid/invalid `testdata/`; UI displays clear errors & warnings. |
| **M3: Semantic Diff & Equivalence** | Implement `internal/differ` (endpoints, schemas, breaking change rules) and YAML↔JSON equivalence check. Wire up **Compare Specifications** screen with side-by-side color-coded view and search. | Unit tests pass for breaking/non-breaking fixtures; UI compares two specs smoothly. |
| **M4: History & Reports** | Wire up **Version History** and **Dashboard** with SQLite snapshots. Implement `internal/report` (Markdown, HTML, Teams announcement) with native save dialog and copy button. | History persists across restarts; exported MD/HTML and Teams copy work end-to-end. |
| **M5: Polish & Package** | Add **Settings** toggles, refine empty/error states, run full test suite, and verify `wails build` produces a standalone binary. | `go test ./...`, `npm run build`, and `wails build` all succeed. |

---

## 13. Success Criteria
- Imports `.yaml`, `.yml`, and `.json` files via both native file picker and drag-and-drop.
- Accurately reports YAML/JSON syntax errors with line numbers where available.
- Validates OpenAPI 3.0/3.1 specs and flags 5 common frontend codegen issues.
- Semantically compares two specs and flags breaking changes (removed endpoint, removed/renamed response field, new required request field, changed type).
- Correctly reports whether a YAML file and a JSON file are semantically identical.
- Persists full imported spec snapshots in local SQLite across app restarts.
- Exports readable Markdown and HTML comparison reports and generates copy-ready Teams announcements.
- Runs completely offline with no background services and supports Dark/Light themes.

## Open Questions
None — all MVP scope questions resolved (see Section 11).
