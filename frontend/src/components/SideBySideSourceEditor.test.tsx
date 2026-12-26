import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SideBySideSourceEditor } from './SideBySideSourceEditor';
import type { ValidationResult } from '../types/domain';

const basePane = {
  fileName: 'petstore_v1.yaml',
  format: 'yaml' as const,
  content: 'openapi: 3.0.3\ninfo:\n  title: Petstore\n  version: 1.0.0\npaths: {}\n',
  originalContent: 'openapi: 3.0.3\ninfo:\n  title: Petstore\n  version: 1.0.0\npaths: {}\n',
};

const targetPane = {
  fileName: 'broken.yaml',
  format: 'yaml' as const,
  content: 'openapi: 3.0.3\nbad: [unclosed\n',
  originalContent: 'openapi: 3.0.3\nbad: [unclosed\n',
};

const validResult: ValidationResult = {
  valid: true,
  syntaxValid: true,
  openApiValid: true,
  summary: {
    id: '1',
    title: 'Petstore',
    version: '1.0.0',
    openApiVersion: '3.0.3',
    format: 'yaml',
    fileName: 'petstore_v1.yaml',
    canonicalHash: 'abc',
    endpointCount: 0,
    valid: true,
    errorCount: 0,
    warningCount: 0,
    infoCount: 0,
    createdAt: '',
  },
  issues: [],
};

const invalidResult: ValidationResult = {
  valid: false,
  syntaxValid: false,
  openApiValid: false,
  summary: {
    ...validResult.summary,
    id: '2',
    fileName: 'broken.yaml',
    valid: false,
    errorCount: 1,
  },
  issues: [
    {
      severity: 'error',
      category: 'syntax',
      code: 'SYNTAX_YAML',
      message: 'Invalid YAML syntax: line 2: did not find expected node content',
      line: 2,
    },
  ],
};

describe('SideBySideSourceEditor', () => {
  it('renders fixed bottom diagnostics trays with zero issues on valid base and clickable L2 button on invalid target', () => {
    const onConvertSide = vi.fn();
    render(
      <SideBySideSourceEditor
        base={basePane}
        target={targetPane}
        baseValidation={validResult}
        targetValidation={invalidResult}
        onBaseChange={vi.fn()}
        onTargetChange={vi.fn()}
        onConvertSide={onConvertSide}
        onRevertSide={vi.fn()}
        onSaveAsSide={vi.fn()}
        onSaveSnapshotSide={vi.fn()}
        onRecompare={vi.fn()}
      />
    );

    expect(screen.getByText('Base Diagnostics')).toBeInTheDocument();
    expect(screen.getByText('Target Diagnostics')).toBeInTheDocument();
    expect(screen.getByText('0 issues')).toBeInTheDocument();
    expect(screen.getByText(/did not find expected node content/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'L2' })).toBeInTheDocument();

    const convertButtons = screen.getAllByRole('button', { name: 'To JSON' });
    fireEvent.click(convertButtons[0]);
    expect(onConvertSide).toHaveBeenCalledWith('base');
  });
});
