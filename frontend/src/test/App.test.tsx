import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import App from '../App';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../components/ToastContext';
import { getNavItemsForRole } from '../layouts/DashboardLayout';

describe('AgroFlow Frontend Workflows & 3-Role Isolation', () => {
  it('renders landing page with title and role sandbox triggers', () => {
    render(<App />);
    expect(screen.getByText(/Optimizing Agro-Processing to/i)).toBeInTheDocument();
    expect(screen.getByText(/Farmer Portal/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Factory Manager/i)[0]).toBeInTheDocument();
    expect(screen.getByText(/Maintenance Tech/i)).toBeInTheDocument();
  });

  it('renders login page with credentials form and pre-fill options', () => {
    const handleSuccess = vi.fn();
    const handleRegister = vi.fn();
    const handleHome = vi.fn();

    render(
      <ToastProvider>
        <AuthProvider>
          <LoginPage
            onSuccess={handleSuccess}
            onNavigateRegister={handleRegister}
            onNavigateHome={handleHome}
          />
        </AuthProvider>
      </ToastProvider>
    );

    expect(screen.getByText(/Sign In to Your Account/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/name@agroflow.io/i)).toBeInTheDocument();
    expect(screen.getByText(/farmer@agroflow.io/i)).toBeInTheDocument();

    const farmerFillBtn = screen.getByText(/farmer@agroflow.io/i);
    fireEvent.click(farmerFillBtn);

    const emailInput = screen.getByPlaceholderText(/name@agroflow.io/i) as HTMLInputElement;
    expect(emailInput.value).toBe('farmer@agroflow.io');
  });

  it('renders register page with dynamic role-specific fields', () => {
    const handleSuccess = vi.fn();
    const handleLogin = vi.fn();
    const handleHome = vi.fn();

    render(
      <ToastProvider>
        <AuthProvider>
          <RegisterPage
            onSuccess={handleSuccess}
            onNavigateLogin={handleLogin}
            onNavigateHome={handleHome}
          />
        </AuthProvider>
      </ToastProvider>
    );

    expect(screen.getByText(/Create an Account/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e.g. Sunny Ridge Farm/i)).toBeInTheDocument();

    const managerTab = screen.getByText(/Manager/i);
    fireEvent.click(managerTab);
    expect(screen.getByPlaceholderText(/e.g. Processing Scheduling & Operations/i)).toBeInTheDocument();

    const techTab = screen.getByText(/Technician/i);
    fireEvent.click(techTab);
    expect(screen.getByPlaceholderText(/e.g. Milling Turbines, Cold Press Hydraulics, Boilers/i)).toBeInTheDocument();
  });

  it('enforces strict 3-role navigation boundaries without cross-role feature leakage', () => {
    const farmerTabs = getNavItemsForRole('farmer').map((t) => t.id);
    expect(farmerTabs).toEqual(['dashboard', 'harvests', 'bookings', 'tracker', 'analytics', 'settings']);
    expect(farmerTabs).not.toContain('equipment');
    expect(farmerTabs).not.toContain('maintenance');
    expect(farmerTabs).not.toContain('governance');
    expect(farmerTabs).not.toContain('scheduling');

    const maintTabs = getNavItemsForRole('maintenance').map((t) => t.id);
    expect(maintTabs).toEqual(['dashboard', 'maintenance', 'equipment', 'machine_slots', 'analytics', 'settings']);
    expect(maintTabs).not.toContain('harvests');
    expect(maintTabs).not.toContain('bookings');
    expect(maintTabs).not.toContain('governance');
    expect(maintTabs).not.toContain('scheduling');

    const managerTabs = getNavItemsForRole('factory_manager').map((t) => t.id);
    expect(managerTabs).toContain('governance');
    expect(managerTabs).toContain('scheduling');
    expect(managerTabs).toContain('harvests');
    expect(managerTabs).toContain('bookings');
    expect(managerTabs).toContain('equipment');
    expect(managerTabs).toContain('maintenance');
  });
});
