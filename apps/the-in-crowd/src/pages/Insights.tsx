import { useMemo } from 'react';
import { useClub } from '@/data/ClubProvider';
import { CATEGORIES } from '@/data/types';
import { CATEGORY_META } from '@/lib/calendar';
import { computeInsights } from '@/data/selectors';
import { PageHeader, money } from '@/components/ui/primitives';

export default function Insights() {
  const state = useClub();
  const ins = useMemo(() => computeInsights(state), [state]);
  const maxSpend = Math.max(1, ...CATEGORIES.map((c) => ins.spendByCategory[c]));
  const maxStage = Math.max(1, ...ins.pipelineByStage.map((s) => s.count));
  const tiles = [
    { l: 'Appointments this week', v: String(ins.weekCounts.total) },
    { l: 'Appointments this month', v: String(ins.monthAppointments) },
    { l: 'Actual spend this month', v: money(ins.monthSpend), note: 'Confirmed/completed costs only' },
    { l: 'Cash paid in trades', v: money(ins.tradeCashPaid) },
    { l: 'Trade value received', v: money(ins.tradeValueReceived), note: 'Completed trades · estimate, not cash' },
    { l: 'Trade value given', v: money(ins.tradeValueGiven), note: 'Completed trades · estimate, not cash' },
    { l: 'Open obligations (me / them)', v: `${ins.openObligationsMine} / ${ins.openObligationsTheirs}` },
    { l: 'Overdue follow-ups', v: String(ins.overdueFollowUps) },
  ];
  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader title="Club Insights" subtitle="Every number here is computed from your saved data." />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.l} className="card p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-black/60">{t.l}</div>
            <div className="mt-1 text-2xl font-extrabold">{t.v}</div>
            {t.note && <div className="text-[11px] text-black/50">{t.note}</div>}
          </li>
        ))}
      </ul>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-4" aria-labelledby="spend">
          <h2 id="spend" className="mb-3 text-lg font-bold">
            Spend by category · this month
          </h2>
          <table className="w-full text-sm">
            <caption className="sr-only">Actual spend by category this month</caption>
            <tbody>
              {CATEGORIES.map((c) => (
                <tr key={c}>
                  <th scope="row" className="w-28 py-1 text-left font-medium">
                    {CATEGORY_META[c].emoji} {CATEGORY_META[c].label}
                  </th>
                  <td className="py-1">
                    <div className="h-4 rounded-full bg-white">
                      <div className="h-4 rounded-full bg-pink-hot" style={{ width: `${(ins.spendByCategory[c] / maxSpend) * 100}%` }} />
                    </div>
                  </td>
                  <td className="w-20 py-1 text-right font-semibold tabular-nums">{money(ins.spendByCategory[c])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel p-4" aria-labelledby="pipe">
          <h2 id="pipe" className="mb-3 text-lg font-bold">
            The Lineup by stage
          </h2>
          <table className="w-full text-sm">
            <caption className="sr-only">Creators per pipeline stage</caption>
            <tbody>
              {ins.pipelineByStage.map((s) => (
                <tr key={s.stage}>
                  <th scope="row" className="w-36 py-1 text-left font-medium">
                    {s.stage}
                  </th>
                  <td className="py-1">
                    <div className="h-4 rounded-full bg-white">
                      <div className="h-4 rounded-full" style={{ width: `${(s.count / maxStage) * 100}%`, background: s.color, minWidth: s.count ? 8 : 0 }} />
                    </div>
                  </td>
                  <td className="w-10 py-1 text-right font-semibold tabular-nums">{s.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <p className="mt-4 text-xs text-black/60">
        {ins.creators} creators · {ins.contentOpen} open content opportunities. Trade values are estimates and are never counted as revenue or spend.
      </p>
    </div>
  );
}
