import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  Layers,
  DollarSign,
  Receipt,
  Sparkles,
  BarChart3,
  LifeBuoy,
  FileSearch,
  ShieldCheck,
  Plug,
  Activity,
  Settings,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Bell,
} from 'lucide-react';
import { Badge } from '@prompttoinvoice/ui';
import { clearSession, setSession, type RootState } from '../../app/store/store';
import { baseApi } from '../../services/api';
import { useLogoutMutation } from '../../services/endpoints';

interface NavGroup {
  label: string;
  items: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }>; end?: boolean }>;
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Core',
    items: [
      { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/admin/organizations', label: 'Organizations', icon: Building2 },
      { to: '/admin/users', label: 'Users', icon: Users },
    ],
  },
  {
    label: 'Revenue & AI',
    items: [
      { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
      { to: '/admin/plans', label: 'Plans & Pricing', icon: Layers },
      { to: '/admin/platform-payments', label: 'Platform Payments', icon: DollarSign },
      { to: '/admin/invoice-payments', label: 'Invoice Payments', icon: Receipt },
      { to: '/admin/ai-usage', label: 'AI Usage & Costs', icon: Sparkles },
      { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/admin/support', label: 'Support Center', icon: LifeBuoy },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileSearch },
    ],
  },
  {
    label: 'System & Security',
    items: [
      { to: '/admin/security', label: 'Security & Access', icon: ShieldCheck },
      { to: '/admin/integrations', label: 'Integrations', icon: Plug },
      { to: '/admin/system-health', label: 'System Health', icon: Activity },
      { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
    ],
  },
];

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((s: RootState) => s.auth.user);
  const [logout] = useLogoutMutation();

  // Keep this tab synchronized if another browser tab logs in as a different user.
  useEffect(() => {
    const syncSession = async () => {
      try {
        const res = await fetch('/api/v1/auth/me', { credentials: 'include' });
        if (res.status === 401) {
          dispatch(baseApi.util.resetApiState());
          dispatch(clearSession());
          window.location.replace('/admin/login');
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        const me = json?.data;
        if (me?.user?.id && me.user.id !== user?.id) {
          dispatch(baseApi.util.resetApiState());
          dispatch(setSession(me));
          if (!me.user.isPlatformAdmin) {
            window.location.replace('/dashboard');
          }
        }
      } catch {
        // Ignore transient network errors on tab focus
      }
    };

    window.addEventListener('focus', syncSession);
    return () => window.removeEventListener('focus', syncSession);
  }, [dispatch, user?.id]);

  const allItems = ADMIN_NAV_GROUPS.flatMap((g) => g.items);
  const currentItem =
    allItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? allItems[0];

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // ignore
    }
    dispatch(clearSession());
    window.location.replace('/');
  };

  if (user && !user.isPlatformAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FC] p-4">
        <div className="max-w-md rounded-xl border border-[#E5EAF2] bg-white p-8 text-center space-y-4 shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#DC5555]" />
          <h1 className="text-lg font-bold text-[#101C35]">Super Admin Access Required</h1>
          <p className="text-sm text-[#68758B]">
            Your account does not have Platform Owner / Super Admin privileges.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin/login')}
            className="w-full rounded-lg bg-[#4169F5] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            Go to Super Admin Login
          </button>
        </div>
      </div>
    );
  }

  const renderSidebarNav = (isMobile = false) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {ADMIN_NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {(!collapsed || isMobile) && (
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-white/45">
              {group.label}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed && !isMobile ? item.label : undefined}
                onClick={() => isMobile && setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#4169F5] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {(!collapsed || isMobile) && <span>{item.label}</span>}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F8FC] text-[#17243B]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[#101C35] text-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4169F5]">
                <ShieldAlert className="h-4 w-4 text-white" />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-bold">PromptToInvoice</p>
                <p className="text-[10px] text-white/60">Super Admin Console</p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Toggle admin sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderSidebarNav(false)}

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-68 flex-col bg-[#101C35] text-white">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <div>
                <p className="text-sm font-bold">PromptToInvoice</p>
                <p className="text-[10px] text-white/60">Super Admin Console</p>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close drawer">
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarNav(true)}
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-white/75 hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E5EAF2] bg-white px-4 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#68758B] hover:bg-[#F6F8FC] md:hidden"
              aria-label="Open admin navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[11px] font-medium text-[#68758B]">
                Super Admin Console / {currentItem.label}
              </p>
              <h1 className="text-base font-bold text-[#101C35]">{currentItem.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant={user?.mfaEnabled ? 'success' : 'info'}>
              {user?.mfaEnabled ? 'MFA Active' : 'Platform Owner'}
            </Badge>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="rounded-lg p-2 text-[#68758B] hover:bg-[#F6F8FC] cursor-pointer"
                aria-label="Admin notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E5EAF2] bg-white p-4 shadow-lg z-40">
                  <p className="text-xs font-bold text-[#101C35] mb-1">System Notifications</p>
                  <p className="text-xs text-[#68758B]">
                    Pending subscription approvals and security events appear in Overview & Audit Logs.
                  </p>
                </div>
              )}
            </div>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[#17243B]">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-[11px] text-[#68758B]">{user?.email}</p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF2] px-3 py-1.5 text-xs font-medium text-[#17243B] hover:bg-[#F6F8FC] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
