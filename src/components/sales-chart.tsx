"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { money } from "./purchasing/shared";

type Day = { date: string; sales: number; profit: number };
const SERIES = ["sales", "profit"] as const;
const COLOR = { sales: "var(--chart-1)", profit: "var(--chart-2)" };
const W = 600;
const H = 180;

/** Sales and profit for each day, on one scale. Drawn here, so it needs no chart library. */
export function SalesChart({ days }: { days: Day[] }) {
  const t = useTranslations("dashboard");
  const [at, setAt] = useState<number>();
  const values = days.flatMap((d) => [d.sales, d.profit]);
  const top = Math.max(1, ...values);
  const bottom = Math.min(0, ...values); // a day can be sold at a loss
  const x = (i: number) => (i / (days.length - 1)) * W;
  const y = (v: number) => H - ((v - bottom) / (top - bottom)) * H;
  const line = (key: (typeof SERIES)[number]) =>
    days.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d[key])}`).join("");
  const total = (key: (typeof SERIES)[number]) => days.reduce((a, d) => a + d[key], 0);
  const short = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`;
  const shown = at === undefined ? undefined : days[at];

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-sm">
        {SERIES.map((key) => (
          <span key={key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: COLOR[key] }} />
            <span className="text-(--muted)">{t(key)}</span>
            <b>Rs {money(total(key))}</b>
          </span>
        ))}
      </div>
      <div dir="ltr" className="flex gap-2">
        <div className="flex h-45 w-14 flex-col justify-between text-end text-xs text-(--muted)">
          <span>{money(top)}</span>
          <span>{money(Math.round((top + bottom) / 2))}</span>
          <span>{money(bottom)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="relative h-45"
            onMouseMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              setAt(Math.round(((e.clientX - box.left) / box.width) * (days.length - 1)));
            }}
            onMouseLeave={() => setAt(undefined)}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="size-full overflow-visible"
              aria-hidden
            >
              {[0, H / 2, H].map((g) => (
                <line key={g} x1="0" x2={W} y1={g} y2={g} stroke="var(--line)" />
              ))}
              {SERIES.map((key) => (
                <g key={key}>
                  <path
                    d={`${line(key)}L${W},${y(0)}L0,${y(0)}Z`}
                    fill={COLOR[key]}
                    opacity="0.12"
                  />
                  <path
                    d={line(key)}
                    fill="none"
                    stroke={COLOR[key]}
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ))}
            </svg>
            {shown && (
              <>
                <div
                  className="absolute inset-y-0 w-px bg-(--muted)"
                  style={{ left: `${(at! / (days.length - 1)) * 100}%` }}
                />
                <div
                  className="card pointer-events-none absolute top-0 z-10 p-2 text-xs whitespace-nowrap"
                  style={
                    at! > days.length / 2
                      ? { right: `${100 - (at! / (days.length - 1)) * 100}%`, marginRight: 8 }
                      : { left: `${(at! / (days.length - 1)) * 100}%`, marginLeft: 8 }
                  }
                >
                  <div className="text-(--muted)">{shown.date}</div>
                  {SERIES.map((key) => (
                    <div key={key}>
                      <span style={{ color: COLOR[key] }}>● </span>
                      {t(key)}: <b>{money(shown[key])}</b>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-1 flex justify-between text-xs text-(--muted)">
            {[0, 14, days.length - 1].map((i) => (
              <span key={i}>{short(days[i]!.date)}</span>
            ))}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <th>{d.date}</th>
              <td>{money(d.sales)}</td>
              <td>{money(d.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
