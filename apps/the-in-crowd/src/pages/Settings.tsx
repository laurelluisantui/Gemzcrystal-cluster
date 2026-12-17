import { useMemo, useState } from 'react';
import { Bell, CalendarCheck2, Database, Download, Link2Off, RotateCcw, Upload } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import { GoogleCalendarAdapter } from '@/integrations/googleCalendar';
import { LosAdapter } from '@/integrations/los';
import { supabaseConfigured } from '@/data/supabase';
import { Field, PageHeader, useToast } from '@/components/ui/primitives';
import { listTimeZones, tzAbbrev } from '@/lib/time';

export default function Settings() {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const zones = useMemo(() => listTimeZones(), []);
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const google = new GoogleCalendarAdapter().state();
  const los = new LosAdapter().state();

  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader title="Settings" subtitle="Profile, timezone, integrations and your data." />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel space-y-3 p-4" aria-labelledby="prof">
          <h2 id="prof" className="text-lg font-bold">
            Profile & time
          </h2>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                store.updateSettings({
                  displayName: (f.get('dn') as string) || 'Club Founder',
                  title: (f.get('ti') as string) || '',
                  timezone: f.get('tz') as string,
                  dayStartHour: Number(f.get('ds')),
                });
                toast('Settings saved');
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Could not save', 'error');
              }
            }}
          >
            <Field label="Display name" htmlFor="s-dn">
              <input id="s-dn" name="dn" className="input" defaultValue={state.settings.displayName} />
            </Field>
            <Field label="Title" htmlFor="s-ti">
              <input id="s-ti" name="ti" className="input" defaultValue={state.settings.title} />
            </Field>
            <Field label="Timezone" htmlFor="s-tz" hint={`Now ${tzAbbrev(state.settings.timezone)}. Appointments keep their real moment in time; the grid re-renders in the new zone.`}>
              <select id="s-tz" name="tz" className="input" defaultValue={state.settings.timezone}>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Scroll calendar to" htmlFor="s-ds">
              <select id="s-ds" name="ds" className="input" defaultValue={state.settings.dayStartHour}>
                {Array.from({ length: 12 }, (_, i) => i + 5).map((h) => (
                  <option key={h} value={h}>
                    {h % 12 || 12} {h < 12 ? 'AM' : 'PM'}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <button className="btn-primary">Save</button>
            </div>
          </form>
          <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 text-sm">
            <Bell size={16} aria-hidden="true" /> Browser notifications: <strong>{notif}</strong>
            {notif === 'default' && (
              <button className="btn-soft" onClick={() => Notification.requestPermission().then(setNotif)}>
                Allow reminders
              </button>
            )}
            <span className="text-xs text-black/60">In-app reminder toasts always work while the app is open.</span>
          </div>
        </section>

        <section className="panel space-y-3 p-4" aria-labelledby="integ">
          <h2 id="integ" className="text-lg font-bold">
            Integrations
          </h2>
          <Integration icon={<CalendarCheck2 size={20} />} name="Google Calendar" state={google} />
          <Integration icon={<Link2Off size={20} />} name="L·OS" state={los} />
          <Integration
            icon={<Link2Off size={20} />}
            name="Instagram / TikTok messaging"
            state={{ status: 'not_connected', reason: 'Deep links + manual logging only. No direct messaging without an approved platform API.' }}
          />
          <Integration
            icon={<Database size={20} />}
            name="Data source"
            state={
              supabaseConfigured()
                ? { status: 'error', message: 'Supabase env detected, but the Supabase data adapter is not wired yet — still using the local demo adapter.' }
                : { status: 'not_connected', reason: 'Local demo adapter — data lives only in this browser. See README → Supabase setup.' }
            }
          />
          {state.syncLogs.length > 0 && (
            <ul className="text-xs">
              {state.syncLogs.slice(0, 10).map((l) => (
                <li key={l.id}>
                  {l.at} · {l.integration} · {l.level}: {l.message}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel space-y-3 p-4 lg:col-span-2" aria-labelledby="data">
          <h2 id="data" className="text-lg font-bold">
            Your data
          </h2>
          <p className="text-sm text-black/70">
            Mode: <strong>{state.mode === 'demo' ? 'Demo (fictional names & dates)' : 'Your data'}</strong>. Demo data is separate from real data — clearing it starts a clean, empty club.
          </p>
          {store.getPersistError() && <p className="text-sm font-semibold text-coral">Last save failed: {store.getPersistError()}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-soft"
              onClick={() => {
                if (confirm('Start fresh? This removes all data in this browser (export first if you want a copy).')) {
                  store.clearAll();
                  toast('Clean slate — welcome to your club ✨');
                }
              }}
            >
              Start with an empty club
            </button>
            <button
              className="btn-soft"
              onClick={() => {
                if (confirm('Replace everything with fresh fictional demo data?')) store.resetDemo();
              }}
            >
              <RotateCcw size={16} aria-hidden="true" /> Load demo data
            </button>
            <button
              className="btn-soft"
              onClick={() => {
                const blob = new Blob([store.exportJSON()], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `in-crowd-export-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(a.href);
              }}
            >
              <Download size={16} aria-hidden="true" /> Export JSON
            </button>
            <label className="btn-soft cursor-pointer">
              <Upload size={16} aria-hidden="true" /> Import JSON
              <input
                type="file"
                accept="application/json"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > 20 * 1024 * 1024) return toast('File too large', 'error');
                  try {
                    store.importJSON(await f.text());
                    toast('Import complete');
                  } catch (err) {
                    toast(err instanceof Error ? err.message : 'Import failed', 'error');
                  }
                }}
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}

function Integration({ icon, name, state }: { icon: React.ReactNode; name: string; state: ReturnType<GoogleCalendarAdapter['state']> }) {
  const label = state.status === 'connected' ? 'Connected' : state.status === 'error' ? 'Attention' : 'Not connected';
  const detail = state.status === 'connected' ? state.account : state.status === 'error' ? state.message : state.reason;
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/5">
      <span className="mt-0.5" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 font-semibold">
          {name}
          <span className={`chip ${state.status === 'connected' ? 'bg-lime' : state.status === 'error' ? 'bg-coral text-white' : 'bg-black/10'}`}>{label}</span>
        </div>
        <p className="text-xs text-black/60">{detail}</p>
      </div>
    </div>
  );
}
