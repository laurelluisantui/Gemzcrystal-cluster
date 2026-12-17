import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  Crown,
  Heart,
  Home,
  Images,
  LineChart,
  Menu,
  MessageCircle,
  Plus,
  Settings as SettingsIcon,
  Ticket,
  Users,
  Repeat2,
  X,
} from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import { CATEGORIES } from '@/data/types';
import { CATEGORY_META, expandOccurrences } from '@/lib/calendar';
import { Avatar, Dialog, useToast } from '@/components/ui/primitives';
import { Wordmark } from '@/components/art/Brand';
import { useEditor } from '@/components/calendar/EventEditor';
import { formatTimeIn } from '@/lib/time';

export const NAV = [
  { to: '/', label: 'Clubhouse', icon: Home, end: true },
  { to: '/agenda', label: 'Beauty Agenda', icon: CalendarDays },
  { to: '/the-girls', label: 'The Girls', icon: Users },
  { to: '/lineup', label: 'The Lineup', icon: Heart },
  { to: '/privileges', label: 'Pretty Privileges', icon: Repeat2 },
  { to: '/girl-talk', label: 'Girl Talk', icon: MessageCircle, badge: true },
  { to: '/lookbook', label: 'The Lookbook', icon: Images },
  { to: '/guest-list', label: 'The Guest List', icon: Ticket },
  { to: '/insights', label: 'Club Insights', icon: LineChart },
] as const;

function useUnread() {
  const s = useClub();
  return s.threads.reduce((n, t) => n + (t.unread > 0 ? 1 : 0), 0);
}

function SideNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const unread = useUnread();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={'end' in n ? n.end : undefined}
          onClick={onNavigate}
          title={collapsed ? n.label : undefined}
          className={({ isActive }) =>
            `group relative flex items-center gap-3 rounded-2xl text-[15px] font-medium transition ${collapsed ? 'h-12 w-12 justify-center' : 'px-4 py-2.5'} ${
              isActive ? 'bg-pink-hot text-white shadow-[0_6px_20px_-6px_rgba(215,37,112,.8)]' : 'text-white/85 hover:bg-white/10'
            }`
          }
        >
          <n.icon size={20} aria-hidden="true" />
          <span className={collapsed ? 'sr-only' : ''}>{n.label}</span>
          {'badge' in n && unread > 0 && (
            <span className={`${collapsed ? 'absolute right-0 top-0' : 'ml-auto'} inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-pink-hot px-1.5 text-xs font-bold text-white ring-2 ring-ink`} aria-label={`${unread} unread`}>
              {unread}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function ProfileRow({ collapsed }: { collapsed?: boolean }) {
  const s = useClub();
  return (
    <div className={`flex items-center gap-3 border-t border-white/10 pt-4 ${collapsed ? 'flex-col' : ''}`}>
      <Avatar name={s.settings.displayName} color="#F49AC2" size={collapsed ? 36 : 44} />
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-white">{s.settings.displayName}</div>
          <div className="truncate text-xs text-white/60">{s.settings.title}</div>
        </div>
      )}
      <NavLink to="/settings" className="btn-icon text-white/80 hover:bg-white/10 hover:text-white" aria-label="Settings & integrations">
        <SettingsIcon size={20} />
      </NavLink>
    </div>
  );
}

export function QuickAddGrid({ onPick }: { onPick?: (() => void) | undefined }) {
  const { openNew } = useEditor();
  return (
    <div className="grid grid-cols-3 gap-2">
      {CATEGORIES.map((c) => (
        <button
          key={c}
          onClick={() => {
            onPick?.();
            openNew({ category: c });
          }}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white py-3 text-sm font-semibold shadow-card ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:bg-blush"
          aria-label={`Quick add ${CATEGORY_META[c].label}`}
        >
          <span className="text-2xl" aria-hidden="true">
            {CATEGORY_META[c].emoji}
          </span>
          {CATEGORY_META[c].label}
        </button>
      ))}
    </div>
  );
}

/** Fires in-app (and, if permitted, system) reminders for upcoming appointments. */
function ReminderWatcher() {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      const tz = state.settings.timezone;
      const occ = expandOccurrences(
        state.events.filter((e) => e.status !== 'cancelled' && e.reminders?.length),
        now,
        now + 2 * 86_400_000,
        tz,
      );
      for (const o of occ) {
        for (const m of o.event.reminders) {
          const fireAt = o.start - m * 60_000;
          const key = `${o.key}::${m}`;
          if (now >= fireAt && now < o.start && !state.settings.firedReminders.includes(key)) {
            const text = `⏰ ${o.event.title} at ${formatTimeIn(new Date(o.start).toISOString(), tz)}`;
            toast(text, 'warn');
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification('The In Crowd', { body: text });
              } catch {
                /* some browsers require a service worker */
              }
            }
            store.markReminderFired(key);
          }
        }
      }
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, [state.events, state.settings.timezone, state.settings.firedReminders, store, toast]);
  return null;
}

export function AppShell() {
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const location = useLocation();
  const state = useClub();
  const unread = useUnread();
  useEffect(() => setMoreOpen(false), [location.pathname]);

  return (
    <div className="zebra-bg min-h-full lg:p-3">
      <a href="#main" className="sr-only-focusable fixed left-2 top-2 z-[100] rounded-lg bg-white px-3 py-2 font-semibold">
        Skip to content
      </a>
      <ReminderWatcher />
      <div className="mx-auto flex min-h-[100dvh] max-w-[1720px] lg:min-h-[calc(100dvh-1.5rem)] lg:overflow-hidden lg:rounded-[28px] lg:shadow-pop">
        {/* Desktop sidebar */}
        <aside className="hidden w-[248px] shrink-0 flex-col justify-between bg-ink px-4 pb-4 pt-6 lg:flex" aria-label="Sidebar">
          <div className="space-y-6">
            <Wordmark />
            <SideNav />
          </div>
          <ProfileRow />
        </aside>
        {/* Tablet icon rail */}
        <aside className="hidden w-[76px] shrink-0 flex-col items-center justify-between bg-ink py-4 md:flex lg:hidden" aria-label="Sidebar">
          <div className="flex flex-col items-center gap-4">
            <Crown className="text-pink" size={30} aria-label="The In Crowd" />
            <SideNav collapsed />
          </div>
          <ProfileRow collapsed />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col bg-blush">
          {/* Phone header */}
          <header className="sticky top-0 z-40 flex items-center justify-between bg-ink px-4 py-2.5 md:hidden">
            <div className="flex items-center gap-2">
              <Crown className="text-pink" size={22} aria-hidden="true" />
              <span className="font-hand text-xl text-pink">THE IN CROWD.</span>
            </div>
            {state.mode === 'demo' && <span className="chip bg-lime text-ink">Demo</span>}
          </header>
          <main id="main" className="min-w-0 flex-1 pb-24 md:pb-0">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Phone bottom tabs */}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-ink px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 md:hidden">
        <ul className="grid grid-cols-5 items-end">
          <TabLink to="/" label="Clubhouse" icon={<Home size={22} />} end />
          <TabLink to="/the-girls" label="The Girls" icon={<Users size={22} />} />
          <li className="flex justify-center">
            <button onClick={() => setQuickOpen(true)} className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-pink-hot text-white shadow-pop ring-4 ring-ink" aria-label="Quick add">
              <Plus size={28} />
            </button>
          </li>
          <TabLink to="/lineup" label="Lineup" icon={<Heart size={22} />} />
          <li>
            <button onClick={() => setMoreOpen(true)} className="relative flex w-full flex-col items-center gap-0.5 py-1 text-[11px] font-medium text-white/80" aria-label={`More${unread ? `, ${unread} unread threads` : ''}`}>
              <Menu size={22} aria-hidden="true" />
              More
              {unread > 0 && <span className="absolute right-4 top-0 h-2.5 w-2.5 rounded-full bg-pink-hot" aria-hidden="true" />}
            </button>
          </li>
        </ul>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
          <button className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[82%] max-w-xs flex-col justify-between bg-ink p-4">
            <div className="space-y-4">
              <div className="flex justify-end">
                <button className="btn-icon text-white hover:bg-white/10" onClick={() => setMoreOpen(false)} aria-label="Close menu">
                  <X />
                </button>
              </div>
              <Wordmark compact />
              <SideNav onNavigate={() => setMoreOpen(false)} />
            </div>
            <ProfileRow />
          </div>
        </div>
      )}

      <Dialog open={quickOpen} onClose={() => setQuickOpen(false)} title="Add to your calendar">
        <QuickAddGrid onPick={() => setQuickOpen(false)} />
      </Dialog>
    </div>
  );
}

function TabLink({ to, label, icon, end }: { to: string; label: string; icon: ReactNode; end?: boolean }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) => `flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${isActive ? 'text-pink' : 'text-white/80'}`}
      >
        <span aria-hidden="true">{icon}</span>
        {label}
      </NavLink>
    </li>
  );
}
