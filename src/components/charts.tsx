"use client";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { name: string; value: number };
type DualRow = { name: string; a: number; b: number };

export function Chart({ data, label, line, color }: { data: Row[]; label: string; line?: boolean; color?: string }) {
  const C = line ? LineChart : BarChart;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <C data={data} margin={{ left: -10, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
        <XAxis dataKey="name" interval={0} angle={data.length > 4 ? -25 : 0} textAnchor={data.length > 4 ? "end" : "middle"} height={data.length > 4 ? 70 : 30} tick={{ fontSize: 11, fill: "currentColor" }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "currentColor" }} />
        <Tooltip contentStyle={{ color: "#0B1530" }} />
        {line
          ? <Line dataKey="value" name={label} stroke={color ?? "#D4AF37"} strokeWidth={2} />
          : <Bar dataKey="value" name={label} fill={color ?? "#3B82F6"} radius={[4, 4, 0, 0]} />}
      </C>
    </ResponsiveContainer>
  );
}

export function DualChart({
  data,
  labelA,
  labelB,
  colorA = "#10B981",
  colorB = "#EF4444",
}: {
  data: DualRow[];
  labelA: string;
  labelB: string;
  colorA?: string;
  colorB?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 0, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "currentColor" }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "currentColor" }} />
        <Tooltip contentStyle={{ color: "#0B1530" }} />
        <Legend />
        <Bar dataKey="a" name={labelA} fill={colorA} radius={[4, 4, 0, 0]} />
        <Bar dataKey="b" name={labelB} fill={colorB} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
