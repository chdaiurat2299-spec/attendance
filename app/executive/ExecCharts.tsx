"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Stacked = {
  label: string;
  present: number;
  late: number;
  absent: number;
  leave: number;
};
type Rate = { label: string; rate: number };

export default function ExecCharts({
  stacked,
  stackedTitle,
  rate,
  rateTitle,
}: {
  stacked?: Stacked[];
  stackedTitle?: string;
  rate?: Rate[];
  rateTitle?: string;
}) {
  return (
    <div className="space-y-4">
      {stacked && stacked.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow">
          <h2 className="mb-3 font-semibold text-gray-800">{stackedTitle}</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stacked}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Legend />
              <Bar dataKey="present" name="มา" stackId="a" fill="#16a34a" />
              <Bar dataKey="late" name="สาย" stackId="a" fill="#eab308" />
              <Bar dataKey="absent" name="ขาด" stackId="a" fill="#dc2626" />
              <Bar dataKey="leave" name="ลา" stackId="a" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {rate && rate.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow">
          <h2 className="mb-3 font-semibold text-gray-800">{rateTitle}</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={rate}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis domain={[0, 100]} unit="%" fontSize={12} />
              <Tooltip formatter={(v) => `${v}%`} />
              <Bar dataKey="rate" name="% มาเรียน" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  );
}