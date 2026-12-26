import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ChangeTypeBadge, SeverityBadge } from './SeverityBadge';

describe('SeverityBadge', () => {
  it('renders Error, Warning, and Info labels', () => {
    const { rerender } = render(<SeverityBadge severity="error" />);
    expect(screen.getByText('Error')).toBeInTheDocument();

    rerender(<SeverityBadge severity="warning" />);
    expect(screen.getByText('Warning')).toBeInTheDocument();

    rerender(<SeverityBadge severity="info" />);
    expect(screen.getByText('Info')).toBeInTheDocument();
  });
});

describe('ChangeTypeBadge', () => {
  it('renders Breaking badge alongside Removed change type', () => {
    render(<ChangeTypeBadge changeType="removed" breaking />);
    expect(screen.getByText('Breaking')).toBeInTheDocument();
    expect(screen.getByText('Removed')).toBeInTheDocument();
  });

  it('renders Added badge without Breaking when non-breaking', () => {
    render(<ChangeTypeBadge changeType="added" breaking={false} />);
    expect(screen.getByText('Added')).toBeInTheDocument();
    expect(screen.queryByText('Breaking')).not.toBeInTheDocument();
  });
});
