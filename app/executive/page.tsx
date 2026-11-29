import Link from "next/link";
import { requireExecutive } from "@/lib/auth";
import { todayBangkok, formatThaiDate } from "@/lib/dates";
import { rangeBounds } from "@/lib/report";
import { addDays, monthLabel, schoolYearOf } from "@/lib/school";
import ExecCharts from "./ExecCharts";

type View = "day" | "month" | "year";

type Counts = {
  present_count: number;
  late_count: number;
  absent_count: number;
  leave_count: number;
};
type DailyRow = Counts & { day: string };
type MonthlyRow = Counts & { month_start: string };
type RoomRow = Counts & {
  classroom_id: number;
  classroom_name: string;
  school_year: number;
};

const TAB_LABEL: Record<View, string> = {
  day: "รายวัน",
  month: "รายเดือน",
  year: "รายปี",
};

const num = (v: unknown) => Number(v ?? 0);
const sum = (c: Counts) =>
  num(c.present_count) + num(c.late_count) + num(c.absent_count) + num(c.leave_count);
const pct = (c: Counts) => {
  const total = sum(c);
  return total > 0
    ? Math.round(((num(c.present_count) + num(c.late_count)) / total) * 1000) / 10
    : null;
};
const stackedOf = (label: string, c: Counts) => ({
  label,
  present: num(c.present_count),
  late: num(c.late_count),
  absent: num(c.absent_count),
  leave: num(c.leave_count),
});

export default async function ExecutivePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { supabase } = await requireExecutive();
  const { view: viewParam } = await searchParams;
  const view: View =
    viewParam === "month" || viewParam === "year" ? viewParam : "day";

  const today = todayBangkok();
  const currentYear = schoolYearOf(today);
  const yearBounds = rangeBounds(currentYear, "year");

  // ---------- วันนี้ ----------
  const { data: todayRoomsRaw } = await supabase.rpc("school_by_classroom", {
    p_from: today,
    p_to: today,
  });
  const todayRooms = (todayRoomsRaw ?? []) as RoomRow[];
  const todayTotal: Counts = {
    present_count: todayRooms.reduce((n, r) => n + num(r.present_count), 0),
    late_count: todayRooms.reduce((n, r) => n + num(r.late_count), 0),
    absent_count: todayRooms.reduce((n, r) => n + num(r.absent_count), 0),
    leave_count: todayRooms.reduce((n, r) => n + num(r.leave_count), 0),
  };

  const [{ data: sessions }, { data: currentRooms }] = await Promise.all([
    supabase.from("attendance_sessions").select("classroom_id").eq("date", today),
    supabase
      .from("classrooms")
      .select("id, name")
      .eq("school_year", currentYear)
      .order("name"),
  ]);
  const checked = new Set((sessions ?? []).map((s) => s.classroom_id));
  const unchecked = (currentRooms ?? []).filter((c) => !checked.has(c.id));

  // ---------- ตามแท็บ ----------
  let stacked: ReturnType<typeof stackedOf>[] | undefined;
  let stackedTitle = "";
  let rate: { label: string; rate: number }[] | undefined;
  let rateTitle = "";
  let rooms: RoomRow[] = [];
  let roomsTitle = "";

  if (view === "day") {
    const { data } = await supabase.rpc("school_daily", {
      p_from: addDays(today, -45),
      p_to: today,
    });
    stacked = ((data ?? []) as DailyRow[])
      .slice(-30)
      .map((d) => stackedOf(`${d.day.slice(8, 10)}/${d.day.slice(5, 7)}`, d));
    stackedTitle = "รวมทั้งโรงเรียน (30 วันเช็คชื่อล่าสุด)";
    rooms = todayRooms;
    roomsTitle = `สถานะรายห้อง วันนี้ (${formatThaiDate(today)})`;
  }

  if (view === "month") {
    const [{ data: monthly }, { data: roomsData }] = await Promise.all([
      supabase.rpc("school_monthly", {
        p_from: yearBounds.from,
        p_to: yearBounds.to,
      }),
      supabase.rpc("school_by_classroom", {
        p_from: yearBounds.from,
        p_to: yearBounds.to,
      }),
    ]);
    const m = (monthly ?? []) as MonthlyRow[];
    rate = m
      .filter((r) => sum(r) > 0)
      .map((r) => ({ label: monthLabel(r.month_start), rate: pct(r) ?? 0 }));
    rateTitle = `% มาเรียนรายเดือน ปีการศึกษา ${currentYear}`;
    stacked = m.map((r) => stackedOf(monthLabel(r.month_start), r));
    stackedTitle = `จำนวนครั้งรายเดือน ปีการศึกษา ${currentYear}`;
    rooms = (roomsData ?? []) as RoomRow[];
    roomsTitle = `สรุปรายห้อง ปีการศึกษา ${currentYear} (สะสมถึงวันนี้)`;
  }

  if (view === "year") {
    const { data } = await supabase.rpc("school_monthly", {
      p_from: "2000-01-01",
      p_to: today,
    });
    const byYear = new Map<number, Counts>();
    for (const r of (data ?? []) as MonthlyRow[]) {
      const y = schoolYearOf(r.month_start);
      const c = byYear.get(y) ?? {
        present_count: 0,
        late_count: 0,
        absent_count: 0,
        leave_count: 0,
      };
      c.present_count += num(r.present_count);
      c.late_count += num(r.late_count);
      c.absent_count += num(r.absent_count);
      c.leave_count += num(r.leave_count);
      byYear.set(y, c);
    }
    const years = [...byYear.keys()].sort();
    rate = years.map((y) => ({ label: String(y), rate: pct(byYear.get(y)!) ?? 0 }));
    rateTitle = "% มาเรียนรายปีการศึกษา";
    stacked = years.map((y) => stackedOf(String(y), byYear.get(y)!));
    stackedTitle = "จำนวนครั้งรายปีการศึกษา";
  }

  const todayRate = pct(todayTotal);
  const tab = (v: View) =>
    `rounded-lg px-3 py-1 text-sm font-semibold ${
      view === v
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
          ภาพรวมการมาเรียนทั้งโรงเรียน
        </h1>
        <p className="text-gray-600">
          วันนี้ {formatThaiDate(today)} · ปีการศึกษา {currentYear}
        </p>
      </div>

      <section className="space-y-2">
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
          <div className="rounded-xl bg-green-50 p-3">
            <p className="text-2xl font-bold text-green-700">
              {todayTotal.present_count}
            </p>
            <p className="text-sm text-green-700">มา</p>
          </div>
          <div className="rounded-xl bg-yellow-50 p-3">
            <p className="text-2xl font-bold text-yellow-700">
              {todayTotal.late_count}
            </p>
            <p className="text-sm text-yellow-700">สาย</p>
          </div>
          <div className="rounded-xl bg-red-50 p-3">
            <p className="text-2xl font-bold text-red-700">
              {todayTotal.absent_count}
            </p>
            <p className="text-sm text-red-700">ขาด</p>
          </div>
          <div className="rounded-xl bg-blue-50 p-3">
            <p className="text-2xl font-bold text-blue-700">
              {todayTotal.leave_count}
            </p>
            <p className="text-sm text-blue-700">ลา</p>
          </div>
          <div className="col-span-2 rounded-xl bg-white p-3 shadow sm:col-span-1">
            <p className="text-2xl font-bold text-gray-800">
              {todayRate === null ? "-" : `${todayRate}%`}
            </p>
            <p className="text-sm text-gray-500">มาเรียนวันนี้</p>
          </div>
        </div>

        {unchecked.length > 0 && (
          <p className="rounded-xl bg-yellow-50 p-3 text-sm text-yellow-800">
            ห้องที่ยังไม่ได้เช็คชื่อวันนี้ ({unchecked.length} ห้อง):{" "}
            {unchecked.map((c) => c.name).join(", ")}
          </p>
        )}
        {(currentRooms ?? []).length === 0 && (
          <p className="rounded-xl bg-white p-3 text-sm text-gray-600 shadow">
            ยังไม่มีห้องเรียนของปีการศึกษา {currentYear} ในระบบ
          </p>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        {(["day", "month", "year"] as View[]).map((v) => (
          <Link key={v} href={`?view=${v}`} className={tab(v)}>
            {TAB_LABEL[v]}
          </Link>
        ))}
      </div>

      {(stacked?.length ?? 0) === 0 && (rate?.length ?? 0) === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          ยังไม่มีข้อมูลการเช็คชื่อในช่วงนี้
        </p>
      ) : (
        <ExecCharts
          stacked={stacked}
          stackedTitle={stackedTitle}
          rate={rate}
          rateTitle={rateTitle}
        />
      )}

      {view !== "year" && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-gray-800">{roomsTitle}</h2>
          {rooms.length === 0 ? (
            <p className="text-gray-500">ยังไม่มีข้อมูล</p>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-white shadow">
              <table className="w-full text-left text-sm text-gray-800">
                <thead>
                  <tr className="border-b">
                    <th className="p-3">ห้อง</th>
                    <th className="p-3">มา</th>
                    <th className="p-3">สาย</th>
                    <th className="p-3">ขาด</th>
                    <th className="p-3">ลา</th>
                    <th className="p-3">% มาเรียน</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((r) => (
                    <tr key={r.classroom_id} className="border-b">
                      <td className="p-3 font-semibold">{r.classroom_name}</td>
                      <td className="p-3">{num(r.present_count)}</td>
                      <td className="p-3">{num(r.late_count)}</td>
                      <td className="p-3">{num(r.absent_count)}</td>
                      <td className="p-3">{num(r.leave_count)}</td>
                      <td className="p-3">{pct(r) ?? "-"}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <p className="text-xs text-gray-400">
        % มาเรียน = (มา + สาย) ÷ จำนวนครั้งที่มีสถานะทั้งหมด
        ตัวเลขนับจากข้อมูลที่ครูประจำชั้นบันทึกไว้
      </p>
    </main>
  );
}