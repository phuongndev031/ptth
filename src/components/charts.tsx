"use client";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { short, vnd } from "@/lib/format";
import { CountUp } from "./count-up";

const PALETTE = ["var(--jade)", "var(--gold)", "#4fc3a1", "var(--jade-deep)", "#8fb8a6", "#a7a089"];

export function RevenueChart({ data }: { data: { label: string; revenue: number; profit: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--jade)" stopOpacity={0.45} />
              <stop offset="1" stopColor="var(--jade)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted)" }} minTickGap={24} />
          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted)" }} tickFormatter={short} width={52} />
          <Tooltip
            formatter={(v, n) => [vnd(Number(v)), n === "revenue" ? "Doanh thu" : "Lợi nhuận"]}
            contentStyle={{ borderRadius: 12, border: "1px solid var(--line)", background: "var(--surface)", color: "var(--ink)" }}
          />
          <Area type="monotone" dataKey="revenue" stroke="var(--jade)" strokeWidth={2.5} fill="url(#rev)" />
          <Area type="monotone" dataKey="profit" stroke="var(--gold)" strokeWidth={2} fill="none" strokeDasharray="4 4" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <p className="py-10 text-center text-sm text-muted">Chưa có dữ liệu</p>;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-8 lg:flex-col lg:gap-5">
      <div className="relative h-44 w-44 shrink-0">
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="tnum text-lg font-bold leading-none"><CountUp value={total} fmt="short" /></p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">Doanh thu</p>
          </div>
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
            <Pie data={data} dataKey="value" innerRadius="68%" outerRadius="96%" paddingAngle={data.length > 1 ? 3 : 0} cornerRadius={6} stroke="none">
              {data.map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => vnd(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid var(--line)", background: "var(--surface)", color: "var(--ink)" }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="legend-item flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className="min-w-0 flex-1 truncate">{d.name}</span>
            <span className="tnum shrink-0 text-muted"><CountUp value={d.value} fmt="short" /></span>
            <span className="tnum w-11 shrink-0 text-right font-semibold"><CountUp value={Math.round((d.value / total) * 100)} />%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
