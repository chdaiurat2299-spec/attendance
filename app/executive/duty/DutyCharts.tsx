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

type Series = { key: string; name: string; color: string };

export default function DutyCharts({
  daily,
  series,
  compare,
  currentLabel,
  previousLabel,
}: {
  daily: Record<string, string | number>[];
  series: Series[];
  compare: { name: string; current: number; previous: number }[];
  currentLabel: string;
  previousLabel: string;
}) {
  return (
    <div className="space-y-4">
      {daily.length > 0 && series.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow">
          <h2 className="mb-1 font-semibold text-gray-800">
            รายวัน: สถานการณ์ที่เกิดขึ้นในแต่ละวัน
          </h2>
          <p className="mb-3 text-sm text-gray-500">
            แกนนอนคือวันที่ในเดือน แท่งซ้อนตามประเภทสถานการณ์
          </p>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  stackId="a"
                  fill={s.color}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {compare.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow">
          <h2 className="mb-1 font-semibold text-gray-800">
            สรุปเดือน: เทียบกับเดือนก่อน
          </h2>
          <p className="mb-3 text-sm text-gray-500">
            จำนวนครั้งของแต่ละประเภทสถานการณ์ (แสดงเฉพาะประเภทที่เกิดขึ้น)
          </p>
          <ResponsiveContainer
            width="100%"
            height={Math.max(260, compare.length * 56)}
          >
            <BarChart data={compare} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} fontSize={12} />
              <YAxis
                type="category"
                dataKey="name"
                width={140}
                fontSize={11}
              />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="previous" name={previousLabel} fill="#94a3b8" />
              <Bar dataKey="current" name={currentLabel} fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  );
}