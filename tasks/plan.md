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
- [ ] Task 1: Initialize Git repository, `.gitignore`, and Git hooks
- [ ] Task 2: Scaffold Go module, Wails config, and domain contracts
- [ ] Task 3: Implement SQLite storage for full spec snapshots and settings
- [ ] Task 4: Build React + Tailwind desktop shell with navigation and theme toggle

### Checkpoint 1: Foundation & App Shell
- [ ] `go test ./...` and `cd frontend && npm run build` pass cleanly
- [ ] Git log shows atomic Conventional Commits on `chore/foundation`, merged cleanly to `main`

### Phase 2: Specification Import, Validation & Codegen Diagnostics (`feat/validate-spec`)
- [ ] Task 5: Implement YAML/JSON parser, syntax validator, and canonical hashing
- [ ] Task 6: Implement OpenAPI 3.0/3.1 validator and frontend codegen diagnostics
- [ ] Task 7: Deliver Validate Specification vertical slice (Wails RPC + Drag-and-Drop UI)

### Checkpoint 2: Import & Validation Flow
- [ ] Valid and invalid OpenAPI 3.0/3.1 specs import, validate, surface codegen warnings, and save to SQLite
- [ ] All Go unit tests and frontend typecheck/build pass; `feat/validate-spec` merged to `main`

### Phase 3: Semantic Comparison, Breaking Changes & Equivalence (`feat/compare-specs`)
- [ ] Task 8: Implement semantic endpoint diff and YAML↔JSON equivalence engine
- [ ] Task 9: Implement request/response schema diff and breaking-change classifier
- [ ] Task 10: Deliver Compare Specifications vertical slice (Side-by-Side UI + Search)

### Checkpoint 3: Semantic Diff & Equivalence Flow
- [ ] Comparing two specs highlights added/removed/modified endpoints, schema diffs, breaking badges, and YAML↔JSON equivalence
- [ ] All tests and frontend build pass; `feat/compare-specs` merged to `main`

### Phase 4: Reports, Teams Announcements, History & Dashboard (`feat/reports-and-history`)
- [ ] Task 11: Implement Markdown/HTML comparison reports and Teams announcement generator
- [ ] Task 12: Wire report export and Teams copy actions into Wails and Compare UI
- [ ] Task 13: Deliver Version History and Dashboard screens

### Checkpoint 4: End-to-End MVP Features
- [ ] Full workflow (Import → Validate → History → Compare → Export MD/HTML → Copy Teams summary) works offline end-to-end
- [ ] All tests and frontend build pass; `feat/reports-and-history` merged to `main`

### Phase 5: Settings, Hardening & Release Packaging (`feat/settings-and-release`)
- [ ] Task 14: Implement Settings screen, final desktop build verification, and `v0.1.0` tag

### Checkpoint 5: Complete
- [ ] All `SPEC.md` success criteria met
- [ ] `go test ./...`, `cd frontend && npm run build`, and desktop binary build succeed
- [ ] `CHANGELOG.md` updated and `v0.1.0` annotated Git tag created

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
