import {
  ResponsiveContainer,
  Area,
  AreaChart,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';

/**
 * @param {{ items: { label: string; value: number }[] }} props
 */
export function SkillGraph({ items }) {
  if (!items?.length) {
    return (
      <p className="text-sm text-slate-500">Map at least one skill to see the chart.</p>
    );
  }

  const data = items.map((i) => ({
    ...i,
    short: i.label.length > 14 ? `${i.label.slice(0, 12)}…` : i.label
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
          <defs>
            <linearGradient id="invisioAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ec4899" stopOpacity={0.35} />
              <stop offset="50%" stopColor="#8b5cf6" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="invisioLineStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(148, 163, 184, 0.2)" vertical={false} />
          <XAxis
            dataKey="short"
            tick={{ fill: '#64748b', fontSize: 10 }}
            interval={0}
            tickLine={false}
            axisLine={false}
            height={40}
          />
          <YAxis
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            domain={[0, 100]}
            width={40}
            tickFormatter={(v) => `${v}%`}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              background: 'rgba(255,255,255,0.95)',
              border: '1px solid rgba(226, 232, 240, 0.9)',
              borderRadius: 12,
              boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.1)',
              fontSize: 12
            }}
            labelStyle={{ color: '#334155', fontWeight: 600 }}
            formatter={(v) => [`${v}%`, 'Confidence']}
            labelFormatter={(_, p) => p?.[0]?.payload?.label}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="url(#invisioLineStroke)"
            strokeWidth={2}
            fill="url(#invisioAreaFill)"
            dot={{ r: 4, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
            activeDot={{ r: 5 }}
            name="Confidence"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
