import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Sparkles,
  FileText,
  Users,
  Building2,
  CreditCard,
  BarChart3,
  Receipt,
  UsersRound,
  Settings,
  ShieldAlert,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { clearSession, setActiveOrganization, setSession, type RootState } from '../../app/store/store';
import { baseApi } from '../../services/api';
import {
  useLogoutMutation,
  useListBusinessProfilesQuery,
  useGetPlatformStatusQuery,
} from '../../services/endpoints';
import { Badge } from '@prompttoinvoice/ui';

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const dispatch = useDispatch();
  const { user, organizations, activeOrganizationId } = useSelector((s: RootState) => s.auth);
  const [logout] = useLogoutMutation();
  const { data: businesses = [] } = useListBusinessProfilesQuery();
  const { data: platformStatus } = useGetPlatformStatusQuery(undefined, {
    pollingInterval: 30000,
    refetchOnFocus: true,
  });

  const activeOrg = organizations.find((o) => o.id === activeOrganizationId) ?? organizations[0];

  // Keep this tab synchronized if another browser tab logs in as a different user (e.g. Super Admin).
  useEffect(() => {
    const syncSession = async () => {
      try {
        const res = await fetch('/api/v1/auth/me', { credentials: 'include' });
        if (res.status === 401) {
          dispatch(baseApi.util.resetApiState());
          dispatch(clearSession());
          window.location.replace('/login');
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        const me = json?.data;
        if (me?.user?.id && me.user.id !== user?.id) {
          dispatch(baseApi.util.resetApiState());
          dispatch(setSession(me));
        }
      } catch {
        // Ignore transient network errors on tab focus
      }
    };

    window.addEventListener('focus', syncSession);
    return () => window.removeEventListener('focus', syncSession);
  }, [dispatch, user?.id]);

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // ignore
    }
    dispatch(clearSession());
    window.location.replace('/');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/ai-invoice', label: 'AI Generator', icon: Sparkles },
    { to: '/invoices', label: 'Invoices', icon: FileText },
    { to: '/clients', label: 'Clients', icon: Users },
    { to: '/businesses', label: 'Business Profiles', icon: Building2 },
    { to: '/payments', label: 'Payments', icon: Receipt },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/billing', label: 'Plans & Billing', icon: CreditCard },
    { to: '/team', label: 'Team', icon: UsersRound },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  if (user?.isPlatformAdmin) {
    navItems.push({ to: '/admin', label: 'Platform Admin', icon: ShieldAlert });
  }

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] text-[#172033]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[#14243A] text-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#356AE6]">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-bold tracking-tight">PromptToInvoice</span>
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#356AE6] text-white'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-64 flex-col bg-[#14243A] text-white">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <span className="font-bold">PromptToInvoice</span>
              <button onClick={() => setMobileOpen(false)} aria-label="Close navigation">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#356AE6] text-white' : 'text-white/75 hover:bg-white/10'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-[#E4E9F0] bg-white px-4 md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#697586] hover:bg-[#F7F9FC] md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {organizations.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs font-medium text-[#697586] sm:inline">
                  Organization:
                </span>
                <select
                  value={activeOrg?.id ?? ''}
                  onChange={(e) => {
                    dispatch(setActiveOrganization(e.target.value));
                    window.location.reload();
                  }}
                  className="h-9 rounded-lg border border-[#E4E9F0] bg-[#F7F9FC] px-3 text-sm font-medium text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  aria-label="Switch organization"
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.role})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {businesses[0] && (
              <span className="hidden rounded-lg border border-[#E4E9F0] bg-[#F7F9FC] px-2.5 py-1 text-xs font-medium text-[#697586] lg:inline">
                Profile: <strong className="text-[#172033]">{businesses[0].displayName}</strong>
              </span>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="rounded-lg p-2 text-[#697586] hover:bg-[#F7F9FC] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E4E9F0] bg-white p-4 shadow-lg z-40">
                  <p className="text-xs font-semibold text-[#14243A] mb-2">Notifications</p>
                  <p className="text-xs text-[#697586]">
                    You&apos;re all caught up. Invoice delivery and payment alerts appear here.
                  </p>
                </div>
              )}
            </div>
            {activeOrg && <Badge variant="info">{activeOrg.role}</Badge>}
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-[#172033]">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-[#697586]">{user?.email}</p>
            </div>
          </div>
        </header>

        {platformStatus?.maintenanceMode && (
          <div
            role="status"
            className="flex items-center gap-2.5 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 md:px-8"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{platformStatus.platformName || 'PromptToInvoice'} Maintenance:</strong>{' '}
              {platformStatus.maintenanceMessage}
            </span>
          </div>
        )}

        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
