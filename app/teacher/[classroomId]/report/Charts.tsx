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

type Daily = {
  label: string;
  present: number;
  late: number;
  absent: number;
  leave: number;
};
type Monthly = { label: string; rate: number };

export default function Charts({
  daily,
  monthly,
}: {
  daily: Daily[];
  monthly: Monthly[];
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white p-4 shadow">
        <h2 className="mb-3 font-semibold text-gray-800">
          รายวัน (30 วันเช็คชื่อล่าสุด)
        </h2>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={daily}>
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

      <section className="rounded-xl bg-white p-4 shadow">
        <h2 className="mb-3 font-semibold text-gray-800">
          รายเดือน (% มาเรียน รวมมาสาย)
        </h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis domain={[0, 100]} unit="%" fontSize={12} />
            <Tooltip formatter={(v) => `${v}%`} />
            <Bar dataKey="rate" name="% มาเรียน" fill="#2563eb" />
          </BarChart>
        </ResponsiveContainer>
      </section>
    </div>
  );
}