# Spec: Editor Tab Indentation & Zero-Layout-Shift Compare Layout

## Assumptions
1. **Tab inserts 2 spaces** (standard OpenAPI YAML and JSON indentation) using CodeMirror's official `indentWithTab` command from `@codemirror/commands` (already installed via `codemirror` transitive deps) plus `Shift+Tab` to dedent.
2. **Escape / focus trap safety:** Pressing `Esc` then `Tab` (or clicking outside) still lets keyboard users leave the editor naturally if needed.
3. **Zero layout shift while typing in Compare:** Both Base and Target CodeMirror editors keep their **top Y position completely fixed** regardless of whether live validation finds 0 errors, 1 error, or 20 warnings.
4. **No new npm or Go dependencies required** — `@codemirror/commands` and `@codemirror/language` are already bundled with `codemirror`.

---

## 1. Objective
Fix two editing friction bugs in **OAS Guardian**:
1. Pressing `Tab` inside the CodeMirror editor currently moves focus to the next button instead of indenting YAML/JSON lines.
2. Typing inside **Compare Specifications → Edit Side-by-Side** causes the editor panes to jump up and down whenever validation badges, inline error banners, or toolbar buttons wrap/appear/disappear.

### User Stories
- As a developer editing YAML or JSON in **Compare** or **Validate**, I want `Tab` to indent by 2 spaces (and `Shift+Tab` to dedent) without losing focus from the editor.
- As a developer typing in **Compare Specifications**, I want the editors to stay completely still with **zero vertical jumping** when errors appear, change, or get fixed.

---

## 2. Design & Changes

### A. CodeMirror Tab Support (`frontend/src/components/CodeSpecEditor.tsx`)
- Import `indentWithTab` from `@codemirror/commands` and `indentUnit` from `@codemirror/language`.
- Add `indentWithTab` to `keymap.of([...])` alongside `Mod-Enter`.
- Add `EditorState.tabSize.of(2)` and `indentUnit.of('  ')` so `Tab` inserts 2 spaces (and indents multi-line selections cleanly).
- Applies automatically to **both** **Compare Specifications** and **Validate Specification** editors.

### B. Zero-Layout-Shift Compare Layout (`frontend/src/components/SideBySideSourceEditor.tsx` & `Compare.tsx`)
1. **Move live error/warning strip BELOW each CodeMirror editor** (docked footer panel with fixed/capped height) instead of inserting it *above* the editor.
   - Top of both editors never moves when errors appear or resolve!
   - Keep a **fixed-height status footer** (`h-[120px]` or clean fixed-row summary bar + scrollable list) when expanded, OR always reserve a compact `h-8` status bar below each editor that expands downward cleanly.
   - Remove the auto-expand `useEffect` above the editor that forced the editor to jump mid-keystroke.
2. **Lock pane toolbar height (`h-11`, no vertical wrapping):**
   - Put the filename, format badge, live validation badge, and `Modified` dot in a clean single-row left/right layout (`whitespace-nowrap`, `min-w-0 truncate` on filename) so adding/removing `Modified` or `1 error` never wraps the toolbar to 2 lines.
3. **Keep Compare global banners calm & non-shifting:**
   - Move transient `statusMsg` / `errorMsg` feedback below the editor or into a compact fixed-height slot so triggering Compare/Convert/Save doesn't push the editor grid around.

---

## 3. Commands

```bash
# Frontend typecheck & production build
cd frontend && npm run build

# Go tests (sanity check)
go test ./internal/... -race

# Native Linux desktop binary
~/go/bin/wails build -tags webkit2_41
```

---

## 4. Project Structure

```
frontend/src/
├── components/
│   ├── CodeSpecEditor.tsx         # Add indentWithTab, tabSize(2), indentUnit('  ')
│   └── SideBySideSourceEditor.tsx # Single-row locked toolbar + bottom-docked error strip
└── pages/
    └── Compare.tsx                # Stable layout when errors/banners appear
```

---

## 5. Code Style

```ts
import { indentWithTab } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';

// Inside EditorState.create extensions:
EditorState.tabSize.of(2),
indentUnit.of('  '),
keymap.of([
  indentWithTab,
  {
    key: 'Mod-Enter',
    run: () => {
      onSubmitRef.current?.();
      return true;
    },
  },
]),
```

---

## 6. Testing Strategy
- Typecheck & bundle: `cd frontend && npm run build` (`tsc --noEmit && vite build`).
- Manual verification:
  - Open **Compare** with `petstore_v1.yaml` and `invalid_syntax.yaml`.
  - Press `Tab` and `Shift+Tab` on single and multi-line selections in both **Compare** and **Validate** → indents/dedents by 2 spaces without leaving the editor.
  - Type invalid YAML (e.g. `[unclosed`) and fix it repeatedly → verify the **top edge and height of both CodeMirror editors stay completely stationary** (0px vertical shift).

---

## 7. Boundaries
- **Always:** Keep edits minimal and scoped to the two UX issues, run `cd frontend && npm run build` before committing, work on a short-lived `fix/editor-tab-and-layout` branch.
- **Ask first:** Adding any new third-party dependencies.
- **Never:** Modify existing Go storage/validation logic or suppress TypeScript errors.

---

## 8. Success Criteria
- Pressing `Tab` indents by 2 spaces and `Shift+Tab` dedents inside both **Compare** and **Validate** CodeMirror editors.
- Live validation errors/warnings appear cleanly **below** each Compare editor with clickable **`L{line}`** jump buttons and red line highlights inside CodeMirror, causing **zero vertical movement** of the editor while typing.
- Pane toolbars stay a single fixed height regardless of `Modified` / `N error` / `N warn` badges.
- `cd frontend && npm run build` passes cleanly.

## Open Questions
1. Do you prefer **2 spaces** per `Tab` (standard for OpenAPI YAML/JSON) or **4 spaces**?
2. Should the bottom-docked error strip **always stay visible** as a compact fixed-height tray below each editor (so zero jump ever occurs), or be collapsed to a thin `h-8` status bar by default?
