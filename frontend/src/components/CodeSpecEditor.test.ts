import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { indentLess } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { handleEditorTab } from './CodeSpecEditor';

function createView(doc: string, anchor: number, head = anchor): EditorView {
  return new EditorView({
    state: EditorState.create({
      doc,
      selection: { anchor, head },
      extensions: [EditorState.tabSize.of(2), indentUnit.of('  ')],
    }),
  });
}

describe('CodeSpecEditor Tab behavior', () => {
  it('inserts 2 spaces at the cursor when mid-line instead of indenting the whole line', () => {
    const view = createView('title: My API', 6); // right after "title:"
    const handled = handleEditorTab(view);

    expect(handled).toBe(true);
    expect(view.state.doc.toString()).toBe('title:   My API');
    expect(view.state.selection.main.head).toBe(8);
    view.destroy();
  });

  it('inserts 2 spaces at column 0 when cursor is at start of line', () => {
    const view = createView('name: pet', 0);
    handleEditorTab(view);

    expect(view.state.doc.toString()).toBe('  name: pet');
    expect(view.state.selection.main.head).toBe(2);
    view.destroy();
  });

  it('indents all selected lines by 2 spaces when text is selected', () => {
    const doc = 'name: pet\ntag: dog';
    const view = createView(doc, 0, doc.length);
    handleEditorTab(view);

    expect(view.state.doc.toString()).toBe('  name: pet\n  tag: dog');
    view.destroy();
  });

  it('dedents lines by 2 spaces on Shift+Tab (indentLess)', () => {
    const doc = '  name: pet\n  tag: dog';
    const view = createView(doc, 0, doc.length);
    indentLess(view);

    expect(view.state.doc.toString()).toBe('name: pet\ntag: dog');
    view.destroy();
  });
});
