import { GoogleCalendarAdapter, stableGoogleEventId, toGooglePayload } from './googleCalendar';
import { LosAdapter } from './los';
import { buildDemoState } from '@/data/demo';

describe('integration adapters', () => {
  it('report not connected honestly and never pretend to sync', async () => {
    const g = new GoogleCalendarAdapter();
    expect(g.state().status).toBe('not_connected');
    const res = await g.push([toGooglePayload(buildDemoState('o', 'America/Chicago').events[0]!, 'America/Chicago')]);
    expect(res[0]).toMatchObject({ ok: false, skipped: 'not_connected' });
    expect(new LosAdapter().state().status).toBe('not_connected');
  });
  it('derives stable, valid Google event ids (idempotent upserts)', () => {
    const a = stableGoogleEventId('evt_123');
    expect(a).toBe(stableGoogleEventId('evt_123'));
    expect(a).not.toBe(stableGoogleEventId('evt_124'));
    expect(a).toMatch(/^[0-9a-v]{5,1024}$/);
  });
  it('maps all-day events to exclusive end dates', () => {
    const s = buildDemoState('o', 'America/Chicago');
    const allDay = s.events.find((e) => e.allDay)!;
    const p = toGooglePayload(allDay, 'America/Chicago');
    expect(p.start.date).toBe(allDay.startDate);
    expect(p.end.date! > allDay.endDate!).toBe(true);
  });
});
