import Link from "next/link";
import { requireExecutive } from "@/lib/auth";
import { formatThaiDate, formatThaiTime, todayBangkok } from "@/lib/dates";
import {
  addMonths,
  isMonth,
  monthBounds,
  recentMonths,
  thaiMonthName,
} from "@/lib/month";
import DutyCharts from "./DutyCharts";

type Kind = "canteen" | "daily";

type EntryRow = {
  entry_id: number;
  duty_date: string;
  duty_kind: Kind;
  other_text: string | null;
  created_at: string;
  situation_ids: number[];
};
type MenuRow = {
  duty_date: string;
  main_food: string;
  snack: string | null;
  fruit: string | null;
};
type CountRow = {
  duty_date: string;
  duty_kind: Kind;
  situation_type_id: number;
  cnt: number | string;
};
type SType = {
  id: number;
  name: string;
  is_normal: boolean;
  is_serious: boolean;
  active: boolean;
  duty_kind: Kind;
};

const KIND_LABEL: Record<Kind, string> = {
  canteen: "เวรโรงอาหาร",
  daily: "เวรประจำวัน",
};

const SERIOUS_COLORS = ["#dc2626", "#ea580c", "#9f1239", "#c2410c", "#be123c"];
const OTHER_COLORS = [
  "#eab308", "#2563eb", "#7c3aed", "#0891b2", "#64748b",
  "#a16207", "#db2777", "#4f46e5", "#0d9488", "#84cc16",
];

const select =
  "rounded-lg border border-gray-300 px-3 py-2 text-gray-900";

export default async function DutyReportPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; type?: string; kind?: string }>;
}) {
  const { supabase } = await requireExecutive();
  const { month: monthParam, type: typeParam, kind: kindParam } =
    await searchParams;

  const kind: Kind = kindParam === "daily" ? "daily" : "canteen";

  const today = todayBangkok();
  const currentMonth = today.slice(0, 7);
  const month = monthParam && isMonth(monthParam) ? monthParam : currentMonth;
  const prevMonth = addMonths(month, -1);

  const cur = monthBounds(month);
  const prev = monthBounds(prevMonth);

  const [entriesRes, menuRes, countsRes, prevCountsRes, typesRes] =
    await Promise.all([
      supabase.rpc("duty_report_entries", { p_from: cur.from, p_to: cur.to }),
      supabase.rpc("duty_report_menu", { p_from: cur.from, p_to: cur.to }),
      supabase.rpc("duty_report_counts", { p_from: cur.from, p_to: cur.to }),
      supabase.rpc("duty_report_counts", { p_from: prev.from, p_to: prev.to }),
      supabase
        .from("situation_types")
        .select("id, name, is_normal, is_serious, active, duty_kind")
        .order("sort_order")
        .order("id"),
    ]);

  const allEntries = (entriesRes.data ?? []) as EntryRow[];
  const entries = allEntries.filter((e) => e.duty_kind === kind);
  const menu = kind === "canteen" ? ((menuRes.data ?? []) as MenuRow[]) : [];
  const counts = ((countsRes.data ?? []) as CountRow[]).filter(
    (c) => c.duty_kind === kind
  );
  const prevCounts = ((prevCountsRes.data ?? []) as CountRow[]).filter(
    (c) => c.duty_kind === kind
  );
  const types = ((typesRes.data ?? []) as SType[]).filter(
    (t) => t.duty_kind === kind
  );

  const typeById = new Map(types.map((t) => [t.id, t]));

  const typeNum = Number(typeParam);
  const typeId =
    Number.isInteger(typeNum) && typeById.has(typeNum) ? typeNum : null;

  const entryCountOf = (k: Kind) =>
    allEntries.filter((e) => e.duty_kind === k).length;

  // สีของแต่ละประเภท (คงที่ทุกเดือน)
  const colorOf = new Map<number, string>();
  let si = 0;
  let oi = 0;
  for (const t of types) {
    if (t.is_normal) colorOf.set(t.id, "#16a34a");
    else if (t.is_serious)
      colorOf.set(t.id, SERIOUS_COLORS[si++ % SERIOUS_COLORS.length]);
    else colorOf.set(t.id, OTHER_COLORS[oi++ % OTHER_COLORS.length]);
  }

  // ---------- ตัวเลขสรุป ----------
  const menuDates = new Set(menu.map((m) => m.duty_date));
  const recordedDays = new Set([
    ...menuDates,
    ...entries.map((e) => e.duty_date),
  ]).size;
  const seriousEntries = entries.filter((e) =>
    e.situation_ids.some((id) => typeById.get(id)?.is_serious)
  ).length;
  const normalEntries = entries.filter((e) =>
    e.situation_ids.some((id) => typeById.get(id)?.is_normal)
  ).length;

  // ---------- ข้อมูลกราฟ ----------
  const totalCur = new Map<number, number>();
  const totalPrev = new Map<number, number>();
  const byDate = new Map<string, Map<number, number>>();
  for (const c of counts) {
    const n = Number(c.cnt);
    totalCur.set(c.situation_type_id, (totalCur.get(c.situation_type_id) ?? 0) + n);
    const m = byDate.get(c.duty_date) ?? new Map<number, number>();
    m.set(c.situation_type_id, n);
    byDate.set(c.duty_date, m);
  }
  for (const c of prevCounts) {
    totalPrev.set(
      c.situation_type_id,
      (totalPrev.get(c.situation_type_id) ?? 0) + Number(c.cnt)
    );
  }

  const presentTypeIds = types.filter((t) => (totalCur.get(t.id) ?? 0) > 0);
  const series = presentTypeIds.map((t) => ({
    key: `t${t.id}`,
    name: t.name,
    color: colorOf.get(t.id) ?? "#64748b",
  }));

  const chartDates = [...new Set([...menuDates, ...byDate.keys()])].sort();
  const daily = chartDates.map((d) => {
    const row: Record<string, string | number> = { label: d.slice(8, 10) };
    for (const t of presentTypeIds)
      row[`t${t.id}`] = byDate.get(d)?.get(t.id) ?? 0;
    return row;
  });

  const compare = types
    .filter((t) => (totalCur.get(t.id) ?? 0) > 0 || (totalPrev.get(t.id) ?? 0) > 0)
    .map((t) => ({
      name: t.name,
      current: totalCur.get(t.id) ?? 0,
      previous: totalPrev.get(t.id) ?? 0,
    }));

  // ---------- รายการ ----------
  const entriesByDate = new Map<string, EntryRow[]>();
  for (const e of entries) {
    const list = entriesByDate.get(e.duty_date) ?? [];
    list.push(e);
    entriesByDate.set(e.duty_date, list);
  }
  const menuByDate = new Map(menu.map((m) => [m.duty_date, m]));

  const listDates = [
    ...new Set([...entries.map((e) => e.duty_date), ...menu.map((m) => m.duty_date)]),
  ]
    .sort()
    .reverse()
    .filter((d) =>
      typeId === null
        ? true
        : (entriesByDate.get(d) ?? []).some((e) => e.situation_ids.includes(typeId))
    );

  const monthOptions = recentMonths(currentMonth, 24);
  if (!monthOptions.includes(month)) monthOptions.push(month);

  const exportHref = `/executive/duty/export?month=${month}&kind=${kind}${
    typeId ? `&type=${typeId}` : ""
  }`;
  const exportAllHref = `/executive/duty/export?month=${month}&kind=all`;

  const tabHref = (k: Kind) => `/executive/duty?kind=${k}&month=${month}`;
  const tabClass = (k: Kind) =>
    `rounded-lg px-4 py-2 text-sm font-semibold ${
      kind === k
        ? "bg-blue-600 text-white"
        : "border border-gray-300 bg-white text-gray-700"
    }`;

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4">
      <Link href="/" className="text-sm text-blue-600">
        ← หน้าหลัก
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          รายงานบันทึกเวรประจำวันและโรงอาหาร
        </h1>
        <p className="text-sm text-gray-500">
          รายงานไม่แสดงชื่อครูผู้บันทึก เพื่อให้ดูภาพรวมของสถานการณ์ ไม่ใช่รายบุคคล
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["canteen", "daily"] as Kind[]).map((k) => (
          <Link key={k} href={tabHref(k)} className={tabClass(k)}>
            {KIND_LABEL[k]} ({entryCountOf(k)})
          </Link>
        ))}
      </div>

      <form className="flex flex-wrap items-end gap-2 rounded-xl bg-white p-4 shadow">
        <input type="hidden" name="kind" value={kind} />
        <div>
          <label className="mb-1 block text-sm text-gray-700">เดือน</label>
          <select name="month" defaultValue={month} className={select}>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {thaiMonthName(m)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">
            กรองรายการตามสถานการณ์
          </label>
          <select name="type" defaultValue={typeId ?? ""} className={select}>
            <option value="">ทุกประเภท</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.active ? "" : " (ปิดใช้งาน)"}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-gray-800 px-4 py-2 text-white">
          ดู
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <a
          href={exportHref}
          className="rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600"
        >
          ส่งออก CSV ({KIND_LABEL[kind]})
        </a>
        <a
          href={exportAllHref}
          className="rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600"
        >
          ส่งออก CSV (ทั้งสองเวร)
        </a>
      </div>

      <h2 className="text-lg font-semibold text-gray-800">
        {KIND_LABEL[kind]} · {thaiMonthName(month)}
      </h2>

      <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div className="rounded-xl bg-white p-3 shadow">
          <p className="text-2xl font-bold text-gray-800">{recordedDays}</p>
          <p className="text-sm text-gray-500">วันที่มีบันทึก</p>
        </div>
        <div className="rounded-xl bg-white p-3 shadow">
          <p className="text-2xl font-bold text-gray-800">{entries.length}</p>
          <p className="text-sm text-gray-500">รายการทั้งหมด</p>
        </div>
        <div className="rounded-xl bg-green-50 p-3 shadow">
          <p className="text-2xl font-bold text-green-700">{normalEntries}</p>
          <p className="text-sm text-green-700">เหตุการณ์ปกติ</p>
        </div>
        <div className="rounded-xl bg-red-50 p-3 shadow">
          <p className="text-2xl font-bold text-red-700">{seriousEntries}</p>
          <p className="text-sm text-red-700">เหตุการณ์ร้ายแรง</p>
        </div>
      </div>

      {recordedDays === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          ยังไม่มีบันทึก{KIND_LABEL[kind]}ในเดือนนี้
        </p>
      ) : (
        <>
          <DutyCharts
            daily={daily}
            series={series}
            compare={compare}
            currentLabel={thaiMonthName(month)}
            previousLabel={thaiMonthName(prevMonth)}
          />

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-gray-800">
              รายการย้อนหลัง
              {typeId && typeById.get(typeId)
                ? ` (กรอง: ${typeById.get(typeId)!.name})`
                : ""}
            </h2>

            {listDates.length === 0 ? (
              <p className="text-gray-500">ไม่มีรายการตรงตามตัวกรอง</p>
            ) : (
              listDates.map((d) => {
                const m = menuByDate.get(d);
                const shown = (entriesByDate.get(d) ?? []).filter((e) =>
                  typeId === null ? true : e.situation_ids.includes(typeId)
                );
                return (
                  <div key={d} className="space-y-2 rounded-xl bg-white p-4 shadow">
                    <p className="font-semibold text-gray-800">{formatThaiDate(d)}</p>
                    {m && (
                      <p className="text-sm text-gray-600">
                        อาหาร: {m.main_food}
                        {m.snack ? ` · ขนม: ${m.snack}` : ""}
                        {m.fruit ? ` · ผลไม้: ${m.fruit}` : ""}
                      </p>
                    )}
                    {shown.length === 0 && (
                      <p className="text-sm text-gray-400">
                        ยังไม่มีรายการสถานการณ์
                      </p>
                    )}
                    {shown.map((e) => (
                      <div
                        key={e.entry_id}
                        className="rounded-lg border border-gray-100 p-2"
                      >
                        <div className="flex flex-wrap gap-2">
                          {e.situation_ids.map((id) => {
                            const t = typeById.get(id);
                            if (!t) return null;
                            const color = t.is_normal
                              ? "bg-green-100 text-green-700"
                              : t.is_serious
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-100 text-gray-700";
                            return (
                              <span
                                key={id}
                                className={`rounded px-2 py-1 text-sm font-semibold ${color}`}
                              >
                                {t.name}
                              </span>
                            );
                          })}
                        </div>
                        {e.other_text && (
                          <p className="mt-1 text-sm text-gray-800">
                            {kind === "daily" ? "รายละเอียด" : "อื่น ๆ"}:{" "}
                            {e.other_text}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-gray-400">
                          เวลา {formatThaiTime(e.created_at)} น.
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })
            )}
          </section>
        </>
      )}
    </main>
  );
}