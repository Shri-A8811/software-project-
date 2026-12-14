import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Notification, UserRole } from '../types';
import {
  Sprout,
  LayoutDashboard,
  CalendarCheck,
  Calendar,
  Cpu,
  Wrench,
  BarChart3,
  Settings,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ShieldCheck,
  Activity,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function getNavItemsForRole(role?: UserRole | string): NavItem[] {
  if (role === 'farmer') {
    return [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'harvests', label: 'My Harvests', icon: Sprout },
      { id: 'bookings', label: 'Delivery Slots', icon: CalendarCheck },
      { id: 'tracker', label: 'Processing', icon: Activity },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ];
  }
  if (role === 'maintenance') {
    return [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'maintenance', label: 'Work Queue', icon: Wrench },
      { id: 'equipment', label: 'Equipment', icon: Cpu },
      { id: 'machine_slots', label: 'Machine Load', icon: Calendar },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ];
  }
  return [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'harvests', label: 'Harvests', icon: Sprout },
    { id: 'bookings', label: 'Delivery Slots', icon: CalendarCheck },
    { id: 'scheduling', label: 'Scheduler', icon: Calendar },
    { id: 'equipment', label: 'Equipment', icon: Cpu },
    { id: 'maintenance', label: 'Maintenance', icon: Wrench },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'governance', label: 'Governance', icon: ShieldCheck },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  pageTitle?: string;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  activeTab,
  setActiveTab,
  pageTitle,
}) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const navItems = getNavItemsForRole(user?.role);
  const allowedIds = new Set(navItems.map((n) => n.id));

  const fetchNotifications = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try {
      const feed = await api.getNotificationFeed();
      setNotifications(feed.items);
      setUnreadCount(feed.unread_count);
    } catch {
      // ignore silent poll errors
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    const onVis = () => {
      if (!document.hidden) fetchNotifications();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKey);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onKey);
    };
  }, [user?.id, fetchNotifications]);

  const handleNotificationClick = async (notif: Notification) => {
    try {
      if (!notif.is_read) {
        await api.markNotificationRead(notif.id);
        setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      if (notif.link_url) {
        const cleanTab = notif.link_url.replace(/^\//, '');
        if (allowedIds.has(cleanTab)) {
          setActiveTab(cleanTab);
          setShowNotifications(false);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (e) {
      console.error(e);
    }
  };

  const roleConfig: Record<
    string,
    { title: string; badgeCls: string; activeBorder: string; dot: string }
  > = {
    farmer: {
      title: 'Registered Farmer',
      badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      activeBorder: 'border-l-emerald-400',
      dot: 'bg-emerald-600',
    },
    factory_manager: {
      title: 'Factory Operations Lead',
      badgeCls: 'bg-amber-50 text-amber-900 border-amber-200',
      activeBorder: 'border-l-amber-400',
      dot: 'bg-amber-600',
    },
    maintenance: {
      title: 'Maintenance Team',
      badgeCls: 'bg-blue-50 text-blue-800 border-blue-200',
      activeBorder: 'border-l-sky-400',
      dot: 'bg-blue-600',
    },
  };

  const currentRole = user?.role
    ? roleConfig[user.role]
    : {
        title: 'User',
        badgeCls: 'bg-stone-100 text-stone-700 border-stone-200',
        activeBorder: 'border-l-emerald-400',
        dot: 'bg-stone-500',
      };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between px-4 h-14 bg-[var(--surface-rail)] text-white sticky top-0 z-50 border-b border-emerald-950">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center border border-emerald-400/30">
            <Sprout className="w-4 h-4 text-emerald-300" aria-hidden="true" />
          </div>
          <span className="font-bold text-base tracking-tight">AgroFlow</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-lg bg-white/10 text-white"
            aria-label="Toggle notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-amber-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold tabular-data">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg bg-white/10 text-white"
            aria-label="Toggle menu"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[260px] bg-[var(--surface-rail)] text-[var(--ink-on-dark)] flex flex-col border-r border-emerald-950 transition-transform duration-200 ease-out md:translate-x-0 md:static shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="px-5 h-16 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <Sprout className="w-5 h-5 text-emerald-300" aria-hidden="true" />
            </div>
            <h1 className="font-bold text-base tracking-tight text-white">AgroFlow</h1>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-white/70 hover:text-white p-1"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Identity Pill */}
        <div className="mx-3.5 mt-4 mb-2 p-3.5 rounded-xl bg-white/[0.06] border border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-800/80 flex items-center justify-center font-bold text-sm text-emerald-200 border border-emerald-500/30 shrink-0">
              {user?.full_name ? user.full_name[0].toUpperCase() : 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate text-white">{user?.full_name || 'Loading...'}</p>
              <p className="text-[11px] text-[var(--ink-on-dark-muted)] truncate">{currentRole.title}</p>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Role Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-all border-l-[3px] ${
                  isActive
                    ? `bg-[var(--surface-rail-active)] text-white ${currentRole.activeBorder}`
                    : 'border-l-transparent text-[var(--ink-on-dark-muted)] hover:bg-[var(--surface-rail-hover)] hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-300' : 'text-emerald-300/60'}`} aria-hidden="true" />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-emerald-300/80 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/10">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-500/15 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 text-red-300" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Ceramic Topbar */}
        <header className="hidden md:flex items-center justify-between px-10 h-14 bg-[var(--surface-paper)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] sticky top-0 z-30">
          <h2 className="text-sm font-semibold text-[var(--ink-secondary)]">
            {pageTitle || navItems.find((n) => n.id === activeTab)?.label || 'Overview'}
          </h2>

          <div className="flex items-center gap-2.5">
            <div className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-2 ${currentRole.badgeCls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${currentRole.dot}`} aria-hidden="true" />
              <span>{currentRole.title}</span>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowProfileMenu(false);
                }}
                className="p-2 rounded-xl text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors relative border border-[var(--border-subtle)]"
                aria-label="Open notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-600 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold tabular-data">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-96 bg-[var(--surface-paper)] rounded-2xl shadow-xl border border-[var(--border-subtle)] py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-[var(--ink-primary)]">Notifications</h4>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-[var(--ink-muted)] text-xs">No notifications yet.</div>
                    ) : (
                      notifications.slice(0, 8).map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => handleNotificationClick(notif)}
                          className={`w-full text-left p-3.5 hover:bg-[var(--surface-canvas)] transition-colors block ${
                            !notif.is_read ? 'bg-emerald-50/45' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className={`text-xs font-semibold ${!notif.is_read ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'}`}>
                              {notif.title}
                            </span>
                            {!notif.is_read && <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0 mt-1" />}
                          </div>
                          <p className="text-xs text-[var(--ink-secondary)] mt-1 line-clamp-2">{notif.message}</p>
                          <span className="text-[11px] tabular-data text-[var(--ink-muted)] mt-1 block">
                            {new Date(notif.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifications(false);
                }}
                aria-label="Account menu"
                className="p-1 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)] transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-[var(--surface-rail)] text-white font-bold text-xs flex items-center justify-center">
                  {user?.full_name ? user.full_name[0].toUpperCase() : 'U'}
                </div>
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-[var(--surface-paper)] rounded-xl shadow-xl border border-[var(--border-subtle)] py-1.5 z-50">
                  <div className="px-4 py-2 border-b border-[var(--border-subtle)]">
                    <p className="text-[11px] text-[var(--ink-muted)]">Signed in as</p>
                    <p className="text-xs font-bold text-[var(--ink-primary)] truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('settings');
                      setShowProfileMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] flex items-center gap-2"
                  >
                    <Settings className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
                    <span>Account Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-2 border-t border-[var(--border-subtle)]"
                  >
                    <LogOut className="w-4 h-4 text-red-600" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="p-5 sm:p-8 lg:px-10 lg:py-8 flex-1 max-w-[1360px] mx-auto w-full">{children}</main>
      </div>
    </div>
  );
};
