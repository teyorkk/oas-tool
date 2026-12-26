# Spec: Cursor-Aware Tab Indentation & Frontend Unit Tests

## Assumptions
1. **Tab behavior inside CodeMirror:**
   - **Cursor with no selection (anywhere on a line):** Inserts 2 spaces (`"  "`) **at the cursor position**, moving the text after the cursor right (matching VS Code / standard text editors — NOT shifting the start of the line).
   - **Non-empty selection:** Indents the selected line(s) by 2 spaces (`indentMore`).
   - **`Shift+Tab`:** Dedents the current line or selected lines by 2 spaces (`indentLess`).
2. **Frontend test runner:** **Vitest** (`vitest` + `jsdom` + `@testing-library/react` + `@testing-library/jest-dom`), since the project already uses Vite 6. Adds `npm test` (run once) and `npm run test:watch` scripts in `frontend/package.json`.
3. **CI integration:** Add `npm test` to the `frontend-build` job in `.github/workflows/ci.yml` so frontend unit tests run on every push and pull request to `main`.

---

## 1. Objective
1. Fix `Tab` indentation in **CodeMirror 6** so pressing `Tab` mid-line inserts 2 spaces **at the cursor** instead of indenting the entire line from column 0.
2. Establish a lightweight, fast **frontend unit test suite** with Vitest + React Testing Library covering editor Tab behavior, badges, side-by-side diagnostics tray, and browser backend helpers.

### User Stories
- As a developer editing YAML/JSON, when my cursor is after a key (e.g., `title:| My API`) and I press `Tab`, I want 2 spaces inserted right at the cursor (`title:  | My API`) rather than shifting `title:` right.
- As a developer selecting multiple lines and pressing `Tab` (or `Shift+Tab`), I want the whole selection indented (or dedented) by 2 spaces.
- As a maintainer, I want `cd frontend && npm test` to verify core UI components and editor behaviors automatically locally and in GitHub Actions CI.

---

## 2. Tech Stack & Changes

### A. Cursor-Aware Tab Command (`frontend/src/components/CodeSpecEditor.tsx`)
Replace bare `indentWithTab` with an explicit keymap binding:
- Export a small helper `handleEditorTab(view: EditorView): boolean` (unit-testable directly against a real CodeMirror `EditorView` / `EditorState`!):
  - If **every** selection range is empty (`range.empty`), insert `'  '` at each cursor position (`state.replaceSelection('  ')`).
  - Otherwise, delegate to `indentMore` from `@codemirror/commands`.
- Bind `Shift-Tab` to `indentLess` from `@codemirror/commands`.

### B. Frontend Test Setup (`frontend/`)
Dev dependencies to install:
- `vitest`
- `jsdom`
- `@testing-library/react`
- `@testing-library/jest-dom`

Config & scripts:
- `frontend/vitest.config.ts` (`environment: 'jsdom'`, `globals: true`, `setupFiles: './src/test/setup.ts'`).
- `frontend/package.json`:
  - `"test": "vitest run"`
  - `"test:watch": "vitest"`
- Initial focused test files:
  - `frontend/src/components/CodeSpecEditor.test.ts` (cursor mid-line Tab inserts 2 spaces at cursor, NOT column 0; multi-line selection indents block; `Shift-Tab` dedents)
  - `frontend/src/components/SeverityBadge.test.tsx` (Error/Warning/Info & Breaking/Added/Modified/Removed badges)
  - `frontend/src/components/SideBySideSourceEditor.test.tsx` (bottom diagnostics tray shows 0 issues vs. error message + clickable `L{line}` button, `To JSON`/`To YAML` label)
  - `frontend/src/lib/backend.test.ts` (`computeLineDiff` browser fallback aligns equal/added/removed/modified rows)

### C. CI Workflow (`.github/workflows/ci.yml`)
- Run `npm test` before `npm run build` in the `frontend-build` job.

---

## 3. Commands

```bash
# Run frontend unit tests
cd frontend && npm test

# Run frontend unit tests in watch mode
cd frontend && npm run test:watch

# Frontend typecheck & production build
cd frontend && npm run build

# Go tests with race detector
go test ./internal/... -race -cover
```

---

## 4. Project Structure

```
frontend/
├── vitest.config.ts
├── src/
│   ├── test/setup.ts                                 # @testing-library/jest-dom matchers
│   ├── components/
│   │   ├── CodeSpecEditor.tsx                        # Export cursor-aware handleEditorTab
│   │   ├── CodeSpecEditor.test.ts                    # Unit tests for Tab & Shift+Tab
│   │   ├── SeverityBadge.test.tsx                    # Unit tests for badges
│   │   └── SideBySideSourceEditor.test.tsx           # Unit tests for fixed tray & toolbar
│   └── lib/
│       └── backend.test.ts                           # Unit tests for fallback diff helper
.github/workflows/ci.yml                              # Add `npm test` step
```

---

## 5. Code Style

```ts
export function handleEditorTab(view: EditorView): boolean {
  const allEmpty = view.state.selection.ranges.every((r) => r.empty);
  if (allEmpty) {
    view.dispatch(
      view.state.update(view.state.replaceSelection('  '), {
        scrollIntoView: true,
        userEvent: 'input',
      })
    );
    return true;
  }
  return indentMore(view);
}
```

---

## 6. Testing Strategy
- Fast `jsdom` unit & component tests using real CodeMirror `EditorState` / `EditorView` instances (no mocking CodeMirror internals).
- Verify exact cursor offsets and resulting document strings for `Tab` mid-line, `Tab` at start of line, `Tab` on multi-line selection, and `Shift-Tab` dedent.
- Verify CI runs `npm test` automatically on every push/PR.

---

## 7. Boundaries
- **Always:** Run `cd frontend && npm test` and `cd frontend && npm run build` before committing, keep changes on a short-lived `fix/cursor-tab-and-tests` branch.
- **Ask first:** Adding any production runtime dependencies (all new packages here are `devDependencies` only).
- **Never:** Modify existing Go validation/diff logic or commit `node_modules/`.

---

## 8. Success Criteria
- Pressing `Tab` in the middle of a line inserts 2 spaces **at the cursor** (does not indent the start of the whole line).
- Pressing `Tab` with text selected indents selected line(s) by 2 spaces; `Shift+Tab` dedents by 2 spaces.
- `cd frontend && npm test` passes with all 4 test files green.
- `cd frontend && npm run build` passes with strict TypeScript.
- `.github/workflows/ci.yml` executes `npm test`.

## Open Questions (Resolved)
1. **Tab on non-empty selection:** Run `indentMore` (indents selected lines by 2 spaces — standard IDE behavior).
2. **Test runner:** **Vitest** (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`).
