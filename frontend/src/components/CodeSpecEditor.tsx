import { useEffect, useRef, useState } from 'react';
import { basicSetup } from 'codemirror';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { oneDark } from '@codemirror/theme-one-dark';
import type { SpecFormat } from '../types/domain';

interface CodeSpecEditorProps {
  value: string;
  format: SpecFormat;
  onChange?: (next: string) => void;
  onSubmitShortcut?: () => void;
  readOnly?: boolean;
  wordWrap?: boolean;
  jumpToLine?: number;
  jumpRevision?: number;
  minHeightClass?: string;
  ariaLabel: string;
}

const baseStructureTheme = EditorView.theme({
  '&': {
    fontSize: '12.5px',
    height: '100%',
  },
  '.cm-scroller': {
    fontFamily:
      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    lineHeight: '1.55',
    overflow: 'auto',
  },
  '.cm-gutters': {
    borderRight: '1px solid rgba(148, 163, 184, 0.2)',
  },
});

const lightSurfaceTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#ffffff',
      color: '#0f172a',
    },
    '.cm-gutters': {
      backgroundColor: '#f8fafc',
      color: '#64748b',
    },
    '.cm-activeLine': {
      backgroundColor: '#f1f5f980',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#e2e8f080',
      color: '#0f172a',
    },
  },
  { dark: false }
);

export function CodeSpecEditor({
  value,
  format,
  onChange,
  onSubmitShortcut,
  readOnly = false,
  wordWrap = false,
  jumpToLine,
  jumpRevision = 0,
  minHeightClass = 'h-[480px]',
  ariaLabel,
}: CodeSpecEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmitShortcut);

  const langCompartment = useRef(new Compartment());
  const themeCompartment = useRef(new Compartment());
  const wrapCompartment = useRef(new Compartment());
  const readOnlyCompartment = useRef(new Compartment());

  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  onChangeRef.current = onChange;
  onSubmitRef.current = onSubmitShortcut;

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hostRef.current) return;

    const initialState = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        baseStructureTheme,
        EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              onSubmitRef.current?.();
              return true;
            },
          },
        ]),
        langCompartment.current.of(format === 'json' ? json() : yaml()),
        themeCompartment.current.of(isDark ? oneDark : lightSurfaceTheme),
        wrapCompartment.current.of(wordWrap ? EditorView.lineWrapping : []),
        readOnlyCompartment.current.of(EditorState.readOnly.of(readOnly)),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current?.(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state: initialState,
      parent: hostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Editor instance mounts once per container; compartments update dynamic props below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentText = view.state.doc.toString();
    if (currentText !== value) {
      view.dispatch({
        changes: { from: 0, to: currentText.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: langCompartment.current.reconfigure(format === 'json' ? json() : yaml()),
    });
  }, [format]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeCompartment.current.reconfigure(isDark ? oneDark : lightSurfaceTheme),
    });
  }, [isDark]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: wrapCompartment.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    });
  }, [wordWrap]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: readOnlyCompartment.current.reconfigure(EditorState.readOnly.of(readOnly)),
    });
  }, [readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !jumpToLine || jumpToLine < 1) return;
    const safeLine = Math.min(jumpToLine, view.state.doc.lines);
    const lineInfo = view.state.doc.line(safeLine);
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    });
    view.focus();
  }, [jumpToLine, jumpRevision]);

  return (
    <div
      ref={hostRef}
      className={`w-full ${minHeightClass} overflow-hidden bg-white dark:bg-[#282c34]`}
    />
  );
}
