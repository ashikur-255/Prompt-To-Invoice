import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './app/store/store';
import { LandingPage } from './features/marketing/LandingPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';

describe('PromptToInvoice Frontend (React Testing Library)', () => {
  it('renders LandingPage and updates interactive deterministic preview on discount toggle', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(
      screen.getByText(/Turn Your Work Into Professional Invoices — Just by Describing It/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText('$1,425.00').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: '10% Discount' }));
    expect(screen.getByText('$1,350.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+ 10% Tax/i }));
    expect(screen.getByText('$1,485.00')).toBeInTheDocument();
  });

  it('renders LoginPage with email, password, and forgot password link', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText(/Sign in to PromptToInvoice/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Work Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('renders RegisterPage with required onboarding fields', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText(/Create your account/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/First Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Last Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Organization \/ Business Name/i)).toBeInTheDocument();
  });
});
