# Spec: Side-by-Side Source Viewer & Editor

## Assumptions
1. **Primary location:** Built directly into **Compare Specifications** as a switchable view tab: **Semantic Diff** (existing) vs. **Source Side-by-Side** (new), so users can both inspect semantic endpoint/schema changes and read/edit the actual YAML/JSON file contents side by side.
2. **Both sides editable (with clear dirty indicator):** Users can edit either Base (left) or Target (right) content directly in the browser/webview editor, re-run **Compare** or **Validate** against the edited buffer immediately, and save changes either as a **new Version History snapshot** (SQLite) or **back to disk / Save As** via a native save dialog.
3. **Lightweight dependency budget:** Avoid heavy editor bundles like Monaco Editor (which adds ~4–10 MB to the Wails binary). Prefer either a pure-React line-numbered split editor + Go-computed line-diff view (zero new dependencies) or lightweight `@codemirror/*` packages — see Open Question #1.
4. **No silent overwrites:** Editing a snapshot loaded from History or disk never mutates the original file or historical snapshot automatically; saving always requires an explicit user action (**Save as New Snapshot** or **Save to File**).
5. **100% offline & Wails-compatible:** All line diffing, loading, editing, and saving run locally through existing Go packages and Wails RPC bindings.

---

## 1. Objective
Developers comparing two OpenAPI YAML/JSON files without Git need to **see the raw contents of both files side by side** and **edit them directly inside OAS Guardian** to fix syntax errors, resolve breaking changes, or align YAML and JSON versions without constantly bouncing to an external text editor.

### User Stories
- As a developer comparing two specs, I want to switch to a **Source Side-by-Side** tab to read the full raw contents of Base and Target with line numbers and color-coded added/removed/changed lines.
- As a developer, I want to edit the Base or Target YAML/JSON inline, see an **Unsaved Changes** indicator, and re-run **Compare** or **Check Equivalence** immediately using the edited text.
- As a developer, I want to **save** my edited spec either as a new snapshot in local SQLite **Version History** or to a file on disk (**Save** / **Save As**).

---

## 2. Tech Stack & Backend RPC Additions

### New Backend Methods (`internal/app`)
| Method | Input | Output | Purpose |
|---|---|---|---|
| `LoadSpecContent(src domain.SpecSourceInput)` | snapshot ID, file path, or raw content | `SpecContent` (`fileName`, `filePath`, `format`, `rawContent`) | Resolve and return raw text for either Base or Target pane (works even if loaded from History or native file picker) |
| `ComputeLineDiff(baseRaw, targetRaw string)` | two raw spec strings | `[]LineDiffRow` | Pure-Go deterministic line-by-line side-by-side diff (`equal`, `added`, `removed`, `modified`) with left/right line numbers |
| `SaveSpecFile(content, filePath, defaultName, format string)` | raw text + optional target path | `string` (saved path) | Write edited spec back to disk or open native Save As dialog when `filePath` is empty |

### Extended Native Dialog Interface (`internal/app/app.go`)
- Add `SaveSpecFile(ctx context.Context, defaultFilename, format string) (string, error)` to `DialogProvider` (and implement in `main.go`).

### Frontend (`frontend/src`)
- New component: `frontend/src/components/SideBySideSourceEditor.tsx`
  - **View modes:** `Diff Highlight` (synchronized scrollable side-by-side line diff) and `Edit Side-by-Side` (two synchronized line-numbered editable panes).
  - **Toolbar actions:** Re-compare, Swap, Save to History Snapshot, Save / Save As to Disk, Revert to Loaded Content, Word Wrap toggle, and Dirty badge (`Modified`).
  - **Optional enhancement (pending Q1):** Line-level YAML/JSON syntax highlighting via lightweight CodeMirror 6 vs. zero-dependency `<textarea>` + synchronized gutter.

---

## 3. Commands

```bash
# Run Go unit & integration tests (with race detector)
go test ./internal/... -race -cover

# Frontend typecheck & production build
cd frontend && npm run build

# Development desktop window (Linux / Ubuntu 24.04 / Linux Mint 22.3)
~/go/bin/wails dev -tags webkit2_41

# Production binary (Windows)
wails build
```

---

## 4. Project Structure

```
internal/
├── domain/
│   └── models.go                 # Add SpecContent and LineDiffRow DTOs
├── differ/
│   ├── linediff.go               # Pure-Go side-by-side line diff algorithm
│   └── linediff_test.go          # Unit tests for equal, added, removed, modified, empty lines
├── app/
│   ├── app.go                    # Add SaveSpecFile to DialogProvider
│   ├── source_handlers.go        # LoadSpecContent, ComputeLineDiff, SaveSpecFile RPCs
│   └── source_handlers_test.go   # Unit tests for loading, diffing, saving, and cancel handling
frontend/src/
├── types/domain.ts               # Mirror SpecContent and LineDiffRow types
├── lib/backend.ts                # Wire loadSpecContent, computeLineDiff, saveSpecFile
├── components/
│   └── SideBySideSourceEditor.tsx # Split diff viewer + editable side-by-side panes
└── pages/
    └── Compare.tsx               # Add "Semantic Diff" | "Source Side-by-Side" tabs
main.go                           # Implement SaveSpecFile dialog filter in wailsDialogAdapter
```

---

## 5. Code Style

Follow existing repo conventions — pure Go in `internal/differ`, explicit error wrapping in `internal/app`, strict TypeScript (`strict: true`, no `any`) in `frontend/src`:

```go
// LineDiffRow aligns one row of a side-by-side raw text comparison.
type LineDiffRow struct {
	LeftLine  int    `json:"leftLine,omitempty"`
	RightLine int    `json:"rightLine,omitempty"`
	LeftText  string `json:"leftText"`
	RightText string `json:"rightText"`
	Status    string `json:"status"` // "equal" | "added" | "removed" | "modified"
}
```

---

## 6. Testing Strategy

- **Go unit tests (`internal/differ/linediff_test.go`):**
  - Identical YAML files → all rows `equal`.
  - Inserted/deleted lines → accurate `added` / `removed` alignment and line numbers.
  - Modified lines → paired `modified` status on left/right.
  - Large file sanity (2,000+ lines) finishes cleanly without OOM or quadratic stall.
- **Go handler tests (`internal/app/source_handlers_test.go`):**
  - `LoadSpecContent` works from SnapshotID (even after original file deletion), FilePath, and RawContent.
  - `SaveSpecFile` writes updated content cleanly and handles cancelled Save As dialogs without error.
  - `ComputeLineDiff` returns structured rows cleanly.
- **Frontend verification:**
  - `cd frontend && npm run build` (`tsc --noEmit && vite build`) passes cleanly.
  - Manual check: Load two specs → inspect side-by-side diff → edit Target → confirm dirty badge → re-run Compare → save as new snapshot in Version History.

---

## 7. Boundaries

- **Always:** Keep `internal/differ` free of Wails imports, preserve immutable Version History snapshots (edits save as a *new* snapshot), validate max file size (25 MB), run `go test ./internal/...` and `cd frontend && npm run build` before committing, and use atomic Conventional Commits on a short-lived `feat/side-by-side-editor` branch.
- **Ask first:** Adding any new npm or Go dependencies (e.g., CodeMirror 6 vs. zero-dependency editor).
- **Never:** Silently overwrite a user's file on disk without clicking Save, mutate existing SQLite snapshot rows in place, or commit secrets/build artifacts.

---

## 8. Success Criteria

- Users can view the full raw YAML/JSON content of both Base and Target specifications side by side inside **Compare Specifications**.
- Added, removed, and modified lines are color-coded with aligned left/right line numbers and synchronized vertical scrolling (accessible via both color and status label/icon).
- Users can edit either pane inline, see a clear **Unsaved** state, revert edits, and immediately re-run **Compare** or **Check Equivalence** using the edited content.
- Users can save edits either as a **new Version History snapshot** in SQLite or to disk via **Save / Save As**.
- All Go tests (including `-race`) and `cd frontend && npm run build` pass with zero errors.

---

## Open Questions (Resolved)
1. **Editor engine:** **CodeMirror 6** (`codemirror`, `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-yaml`, `@codemirror/lang-json`, `@codemirror/theme-one-dark`, `@codemirror/merge` or Go-backed side-by-side diff) for YAML/JSON syntax highlighting, bracket matching, line numbers, and dark/light theming.
2. **File-save behavior:** Always **Save As** via native dialog (never silently overwrite original files on disk), plus **Save as New Snapshot** in SQLite Version History.
3. **Validate screen scope:** **Yes — allow editing inside Validate Specification** as well, so users can fix YAML/JSON syntax errors or OpenAPI/codegen issues directly in CodeMirror, re-validate, save a new snapshot, or Save As.
4. **UI polish (`frontend-ui-engineering`):** Tighten visual hierarchy, spacing, accessible focus states, consistent header/toolbar layout, dark/light contrast, and full-width split-pane ergonomics across `App.tsx`, `Compare.tsx`, and `Validate.tsx`.
