# Spec: YAML ↔ JSON Converter, Compare Inline Diagnostics, GitHub Push & CI

## Assumptions
1. **YAML ↔ JSON conversion:** Implemented in pure Go (`internal/parser/convert.go`) using `gopkg.in/yaml.v3` and `encoding/json` so key structure and nesting are preserved deterministically without external dependencies.
2. **Conversion UX:** Exposed in **both** the **Validate Specification** editor toolbar and each pane of the **Compare Specifications → Edit Side-by-Side** toolbar as a one-click **`Convert to JSON`** / **`Convert to YAML`** button (updates the active editor buffer, format badge, filename extension `.yaml`↔`.json`, and marks the pane `Modified` so users can inspect, re-validate/compare, Save As, or Snapshot).
3. **Compare page error visibility:** Each pane (Base & Target) inside **Compare Specifications** runs live debounced validation (~400ms after editing, and immediately on load/Re-Compare) showing:
   - A compact **error/warning status badge** in the pane header (e.g. `1 error`, `Valid`, or `2 warnings`).
   - A collapsible **inline error strip** directly beneath the pane toolbar listing syntax/OpenAPI errors with clickable **`Line N`** jump buttons that focus the CodeMirror cursor on the exact line.
   - CodeMirror line highlight/marker on syntax error lines where line numbers are available.
   - When `Run Semantic Compare` fails because Base or Target has a syntax error, keep the user on **Source Side-by-Side** (or show the pane error strip) rather than hiding the problem behind a generic toast.
4. **GitHub remote & CI:** Add remote `origin` (`https://github.com/teyorkk/oas-tool.git`), push `main` (and existing tags `v0.1.0`, `v0.2.0`), and add `.github/workflows/ci.yml` running Go tests (`-race -cover`), frontend typecheck/build, and Wails cross-platform build checks (Linux with `webkit2_41` + Windows `windows/amd64`).
5. **No breaking changes to existing SQLite schema** or existing `internal/app` RPC signatures.

---

## 1. Objective
Extend **OAS Guardian** so developers can:
1. Convert any OpenAPI document between **YAML** and **JSON** in one click inside both **Validate** and **Compare** editors.
2. Immediately spot and fix **syntax and OpenAPI validation errors** directly inside the **Compare Specifications** side-by-side panes (fixing the gap seen when comparing `petstore_v1.yaml` against `invalid_syntax.yaml`).
3. Host the repository on GitHub (`https://github.com/teyorkk/oas-tool.git`) with automated **GitHub Actions CI** verifying Go tests, frontend builds, and desktop packaging on every push and pull request.

### User Stories
- As a developer, I want to click **Convert to JSON** (or **Convert to YAML**) on any open spec in **Validate** or **Compare** so I can switch formats locally without leaving the app or using online converters.
- As a developer comparing two files, I want to immediately see red syntax/OpenAPI error indicators and clickable **`Line N`** jump links directly inside the Base or Target editor pane (e.g., line 12 `bad_indent: [unclosed_bracket` in `invalid_syntax.yaml`).
- As a maintainer, I want GitHub Actions CI running Go tests, frontend typecheck/build, and Wails builds automatically on pushes and PRs to `main`.

---

## 2. Tech Stack & New Contracts

### Backend (Go)
- **`internal/parser/convert.go`**:
  - `ConvertFormat(fileName, rawContent string, targetFormat domain.SpecFormat) (convertedFileName, convertedContent string, err error)`
  - Validates syntax first; returns a clear error with line number if the input YAML/JSON is malformed (never produces broken output).
  - Pretty-prints JSON with 2-space indent (`json.MarshalIndent` / `SetEscapeHTML(false)`) and YAML with 2-space indent (`yaml.NewEncoder` with `SetIndent(2)`).
  - Swaps filename extension cleanly (`.yaml`/`.yml` ↔ `.json`).
- **`internal/app/source_handlers.go`** (new RPC):
  - `ConvertSpecFormat(fileName, rawContent, targetFormat string) (domain.SpecContent, error)`
  - Existing `ValidateRaw` or a new read-only `ValidatePreview(fileName, rawContent string) (domain.ValidationResult, error)` so **live debounced validation inside Compare does NOT spam SQLite Version History** with intermediate keystrokes!

### Frontend (React + TypeScript)
- **`frontend/src/lib/backend.ts` & `frontend/src/types/domain.ts`**:
  - Add `convertSpecFormat(fileName, rawContent, targetFormat)` and `validatePreview(fileName, rawContent)`.
- **`frontend/src/components/CodeSpecEditor.tsx`**:
  - Optional `errorLines?: number[]` prop applying a subtle red background highlight on syntax error lines inside CodeMirror 6.
- **`frontend/src/components/SideBySideSourceEditor.tsx`**:
  - Add **`To JSON` / `To YAML`** button in each pane toolbar.
  - Add compact live validation status badge + collapsible error list with clickable **`Line N`** jump buttons inside each pane (Base and Target independently).
  - Pass `errorLines` down to `CodeSpecEditor`.
- **`frontend/src/pages/Validate.tsx`**:
  - Add **`To JSON` / `To YAML`** button in the editor toolbar.

### CI/CD (`.github/workflows/ci.yml`)
- Triggers on `push` to `main` and `pull_request` to `main`.
- Jobs:
  1. **`go-test`**: Go 1.26 setup, `go vet ./internal/...`, `go test ./internal/... -race -cover`.
  2. **`frontend-build`**: Node 22/LTS setup, `npm ci`, `npm run build` (`tsc --noEmit && vite build`).
  3. **`wails-build`** (runs after `go-test` & `frontend-build`):
     - Matrix: `ubuntu-latest` (`libgtk-3-dev`, `libwebkit2gtk-4.1-dev`, `wails build -tags webkit2_41`) and `windows-latest` (`wails build`).
     - Uploads compiled desktop binaries as workflow artifacts on push/tag.

---

## 3. Commands

```bash
# Go tests with race detection & coverage
go test ./internal/... -race -cover

# Frontend typecheck & production build
cd frontend && npm run build

# Native Linux build
~/go/bin/wails build -tags webkit2_41

# Add remote, push main and tags (after CI + feature merge)
git remote add origin https://github.com/teyorkk/oas-tool.git
git push -u origin main --tags
```

---

## 4. Project Structure

```
internal/
├── parser/
│   ├── convert.go               # Pure-Go YAML <-> JSON converter
│   └── convert_test.go          # Round-trip, formatting, extension, and syntax error tests
└── app/
    ├── source_handlers.go       # Add ConvertSpecFormat and ValidatePreview (no DB write)
    └── source_handlers_test.go  # Tests verifying no snapshot spam on ValidatePreview
frontend/src/
├── lib/backend.ts               # Add convertSpecFormat and validatePreview
├── components/
│   ├── CodeSpecEditor.tsx       # Add errorLines highlight support
│   └── SideBySideSourceEditor.tsx # Add Convert button + per-pane error strip & badges
└── pages/
    ├── Compare.tsx              # Wire live per-pane validation + conversion handlers
    └── Validate.tsx             # Add Convert button
.github/
└── workflows/
    └── ci.yml                   # Go test, frontend build, Linux & Windows Wails builds
```

---

## 5. Code Style

Follow existing repo idioms:

```go
// ConvertFormat converts valid OpenAPI YAML to pretty JSON or JSON to 2-space indented YAML.
func ConvertFormat(fileName, rawContent string, target domain.SpecFormat) (string, string, error) {
	parsed := Parse(fileName, rawContent)
	if !parsed.SyntaxValid {
		return "", "", fmt.Errorf("cannot convert invalid %s: %s", parsed.Format, parsed.Issues[0].Message)
	}
	// Encode using 2-space indentation and swap extension (.yaml <-> .json).
}
```

---

## 6. Testing Strategy
- **Go unit tests (`internal/parser/convert_test.go`):**
  - YAML → JSON preserves structure, produces valid indented JSON, and swaps extension to `.json`.
  - JSON → YAML produces valid 2-space indented YAML and swaps extension to `.yaml`.
  - Round-trip YAML → JSON → YAML produces an identical `CanonicalHash`.
  - Malformed YAML (`testdata/invalid_syntax.yaml`) returns a clear error instead of corrupt output.
- **Go handler tests (`internal/app/source_handlers_test.go`):**
  - `ValidatePreview` returns accurate syntax/OpenAPI errors **without** creating a new SQLite history row.
  - `ConvertSpecFormat` converts cleanly and returns the updated `SpecContent`.
- **Frontend verification:** `cd frontend && npm run build` passes cleanly with zero TypeScript errors.
- **GitHub Actions:** `.github/workflows/ci.yml` validated with YAML syntax check (and runs live on GitHub after push).

---

## 7. Boundaries
- **Always:** Keep `ValidatePreview` read-only (never write to SQLite on keystrokes), run `go test ./internal/... -race` and `cd frontend && npm run build` before committing, keep changes on a short-lived `feat/convert-and-compare-errors` branch before merging to `main`.
- **Ask first:** Changing existing SQLite tables or adding third-party dependencies.
- **Never:** Commit secrets/tokens, bypass `.githooks` with `--no-verify`, or overwrite user disk files silently.

---

## 8. Success Criteria
- Clicking **To JSON** / **To YAML** in **Validate** or **Compare** converts valid YAML↔JSON cleanly, updates the editor syntax highlighting and file extension, and shows a clear error banner if the source has syntax errors.
- Opening `invalid_syntax.yaml` in **Compare Specifications** immediately displays a red error badge (`1 error`), lists the YAML error message with a clickable **`Line 12`** button that jumps the cursor to line 12, and highlights line 12 in CodeMirror.
- Live validation in Compare does not pollute SQLite **Version History**.
- `.github/workflows/ci.yml` exists and runs Go tests, frontend build, and Linux/Windows Wails builds.
- Repository is pushed to `https://github.com/teyorkk/oas-tool.git` (`main` + tags).

## Open Questions (Resolved)
1. **GitHub Actions release builds:** Run `go-test` and `frontend-build` on every push/PR to `main`; build & upload **Linux (`webkit2_41`) and Windows (`windows/amd64`) Wails binary artifacts only on `v*` version tags**.
2. **Auto-rename extension on convert:** **Yes** — automatically swap `.yaml`/`.yml` ↔ `.json` when converting in the editor (e.g., `petstore_v1.yaml` → `petstore_v1.json`).
