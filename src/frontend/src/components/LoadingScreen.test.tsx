import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LoadingScreen from './LoadingScreen';

describe('LoadingScreen', () => {
  it('renders the elegant white AN loading experience for the public portfolio', () => {
    render(<LoadingScreen />);

    expect(screen.getByRole('status', { name: 'Preparazione del portfolio' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveAttribute('data-variant', 'portfolio');
    expect(screen.getByTestId('loading-logo')).toHaveAttribute('src', '/brand/an-logo.svg');
    expect(screen.getByTestId('loading-ring')).toBeInTheDocument();
    expect(screen.getByTestId('loading-orbit')).toBeInTheDocument();
    expect(screen.getByText('Caricamento in corso…')).toBeInTheDocument();
    expect(screen.getByTestId('loading-progress')).toHaveAttribute('role', 'progressbar');
    expect(screen.getByTestId('loading-dots').querySelectorAll('span')).toHaveLength(3);
    expect(screen.queryByTestId('loading-profile-photo')).not.toBeInTheDocument();
  });

  it('renders the same branded loading experience for the admin area', () => {
    render(<LoadingScreen variant="admin" />);

    expect(screen.getByRole('status', { name: 'Preparazione dell’area amministrativa' })).toHaveAttribute('data-variant', 'admin');
    expect(screen.getByTestId('loading-logo')).toHaveAttribute('src', '/brand/an-logo.svg');
    expect(screen.getByTestId('loading-ring')).toBeInTheDocument();
    expect(screen.getByText('Preparazione area riservata…')).toBeInTheDocument();
  });
});
