import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { todayBangkok } from "@/lib/dates";
import { defaultRange, termBounds, type Range } from "@/lib/report";
import type { createClient } from "@/lib/supabase/server";
import Charts from "./Charts";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Row = { student_id: number; date: string; status: string };
type Counts = { present: number; late: number; absent: number; leave: number };

const THAI_MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

const RANGE_LABEL: Record<Range, string> = {
  term1: "ภาคเรียนที่ 1",
  term2: "ภาคเรียนที่ 2",
  year: "ทั้งปีการศึกษา",
};

const MIN_DAYS_FOR_RATE = 10; // ต้องมีข้อมูลอย่างน้อยกี่วันจึงเตือนเรื่อง % ต่ำ
const MIN_RATE = 80; // เกณฑ์ขั้นต่ำ % มาเรียน

// ดึงข้อมูลทีละ 1,000 แถว (Supabase จำกัดต่อครั้ง)
async function fetchAll(
  supabase: Supabase,
  classroomId: number,
  from: string,
  to: string
): Promise<Row[]> {
  const rows: Row[] = [];
  const size = 1000;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await supabase
      .from("attendance")
      .select("student_id, date, status")
      .eq("classroom_id", classroomId)
      .gte("date", from)
      .lte("date", to)
      .order("date")
      .order("student_id")
      .range(offset, offset + size - 1);
    if (error || !data) break;
    rows.push(...(data as Row[]));
    if (data.length < size) break;
  }
  return rows;
}

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ classroomId: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { supabase, user } = await requireTeacher();
  const { classroomId: raw } = await params;
  const { range: rangeParam } = await searchParams;

  const classroomId = Number(raw);
  if (!Number.isInteger(classroomId) || classroomId <= 0) redirect("/teacher");

  // ต้องเป็นครูประจำชั้นของห้องนี้เท่านั้น
  const { data: homeroom } = await supabase
    .from("classroom_teachers")
    .select("classroom_id")
    .eq("classroom_id", classroomId)
    .eq("teacher_id", user.id)
    .eq("type", "homeroom")
    .maybeSingle();
  if (!homeroom) redirect("/teacher");

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("name, school_year")
    .eq("id", classroomId)
    .single();
  if (!classroom) redirect("/teacher");

  const range: Range =
    rangeParam === "term1" || rangeParam === "term2" || rangeParam === "year"
      ? rangeParam
      : defaultRange(todayBangkok());
    const { from, to } = await termBounds(supabase, classroom.school_year, range);

  const { data: studentRows } = await supabase
    .from("students")
    .select("id, student_code, full_name")
    .eq("classroom_id", classroomId)
    .eq("active", true)
    .order("student_code");
  const students = studentRows ?? [];
  const ids = new Set(students.map((s) => s.id));

  const { data: settingRows } = await supabase
    .from("settings")
    .select("key, value");
  const setting = new Map((settingRows ?? []).map((s) => [s.key, s.value]));
  const warn = Number(setting.get("risk_absent_warn") ?? 5);
  const high = Number(setting.get("risk_absent_high") ?? 10);
  const countLeave = setting.get("count_leave_as_absent") === "true";

  const rows = (await fetchAll(supabase, classroomId, from, to)).filter((r) =>
    ids.has(r.student_id)
  );

  // ---------- คำนวณ ----------
  const empty = (): Counts => ({ present: 0, late: 0, absent: 0, leave: 0 });
  const perStudent = new Map<number, Counts>();
  students.forEach((s) => perStudent.set(s.id, empty()));
  const byDate = new Map<string, Counts>();
  const byMonth = new Map<string, { attended: number; total: number }>();

  for (const r of rows) {
    if (!["present", "late", "absent", "leave"].includes(r.status)) continue;
    const st = r.status as keyof Counts;

    perStudent.get(r.student_id)![st]++;

    if (!byDate.has(r.date)) byDate.set(r.date, empty());
    byDate.get(r.date)![st]++;

    const month = r.date.slice(0, 7);
    const m = byMonth.get(month) ?? { attended: 0, total: 0 };
    m.total++;
    if (st === "present" || st === "late") m.attended++;
    byMonth.set(month, m);
  }

  const daily = [...byDate.keys()]
    .sort()
    .slice(-30)
    .map((d) => ({
      label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
      ...byDate.get(d)!,
    }));

  const monthly = [...byMonth.keys()].sort().map((key) => {
    const [y, m] = key.split("-").map(Number);
    const v = byMonth.get(key)!;
    return {
      label: `${THAI_MONTHS[m - 1]} ${String((y + 543) % 100)}`,
      rate: Math.round((v.attended / v.total) * 1000) / 10,
    };
  });

  const totalRecords = rows.length;
  const attendedRecords = rows.filter(
    (r) => r.status === "present" || r.status === "late"
  ).length;
  const classRate =
    totalRecords > 0
      ? Math.round((attendedRecords / totalRecords) * 1000) / 10
      : null;

  const risk = students
    .map((s) => {
      const c = perStudent.get(s.id)!;
      const days = c.present + c.late + c.absent + c.leave;
      const absentCount = c.absent + (countLeave ? c.leave : 0);
      const rate = days > 0 ? Math.round(((c.present + c.late) / days) * 1000) / 10 : null;
      const level: "high" | "warn" | null =
        absentCount >= high ? "high" : absentCount >= warn ? "warn" : null;
      const lowRate = days >= MIN_DAYS_FOR_RATE && rate !== null && rate < MIN_RATE;
      return { ...s, ...c, days, absentCount, rate, level, lowRate };
    })
    .filter((s) => s.level || s.lowRate)
    .sort((a, b) => b.absentCount - a.absentCount);

  const highCount = risk.filter((s) => s.level === "high").length;
  const warnCount = risk.filter((s) => s.level === "warn").length;

  const tab = (value: Range) =>
    `rounded-lg px-3 py-1 text-sm font-semibold ${
      range === value
        ? "bg-blue-600 text-white"
        : "border border-gray-300 bg-white text-gray-700"
    }`;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <Link href={`/teacher/${classroomId}`} className="text-sm text-blue-600">
        ← กลับไปหน้าเช็คชื่อ
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          รายงานห้อง {classroom.name}
        </h1>
        <p className="text-sm text-gray-500">
          ปีการศึกษา {classroom.school_year} · {RANGE_LABEL[range]}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["term1", "term2", "year"] as Range[]).map((r) => (
          <Link key={r} href={`?range=${r}`} className={tab(r)}>
            {RANGE_LABEL[r]}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          ยังไม่มีข้อมูลการเช็คชื่อในช่วงนี้
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-xl bg-white p-3 shadow">
              <p className="text-2xl font-bold text-gray-800">{byDate.size}</p>
              <p className="text-sm text-gray-500">วันที่เช็คชื่อ</p>
            </div>
            <div className="rounded-xl bg-white p-3 shadow">
              <p className="text-2xl font-bold text-gray-800">{classRate}%</p>
              <p className="text-sm text-gray-500">มาเรียนเฉลี่ย</p>
            </div>
            <div className="rounded-xl bg-red-50 p-3 shadow">
              <p className="text-2xl font-bold text-red-700">{highCount}</p>
              <p className="text-sm text-red-700">เสี่ยงสูง (ขาด ≥ {high})</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-3 shadow">
              <p className="text-2xl font-bold text-yellow-700">{warnCount}</p>
              <p className="text-sm text-yellow-700">เฝ้าระวัง (ขาด ≥ {warn})</p>
            </div>
          </div>

          <Charts daily={daily} monthly={monthly} />

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-gray-800">
              นักเรียนกลุ่มเสี่ยง ({risk.length} คน)
            </h2>
            <p className="text-sm text-gray-500">
              เกณฑ์: ขาด ≥ {warn} ครั้ง (เฝ้าระวัง), ขาด ≥ {high} ครั้ง (เสี่ยงสูง),
              หรือมาเรียนต่ำกว่า {MIN_RATE}% เมื่อมีข้อมูลตั้งแต่ {MIN_DAYS_FOR_RATE}{" "}
              วัน {countLeave ? "(นับ \"ลา\" เป็นวันขาด)" : "(ไม่นับ \"ลา\" เป็นวันขาด)"}
            </p>

            {risk.length === 0 ? (
              <p className="rounded-xl bg-green-50 p-4 text-sm text-green-700">
                ยังไม่มีนักเรียนที่เข้าเกณฑ์เสี่ยงในช่วงนี้ 👍
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl bg-white shadow">
                <table className="w-full text-left text-sm text-gray-800">
                  <thead>
                    <tr className="border-b">
                      <th className="p-3">นักเรียน</th>
                      <th className="p-3">ขาด</th>
                      <th className="p-3">ลา</th>
                      <th className="p-3">สาย</th>
                      <th className="p-3">% มาเรียน</th>
                      <th className="p-3">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {risk.map((s) => (
                      <tr key={s.id} className="border-b">
                        <td className="p-3">
                          {s.full_name}{" "}
                          <span className="text-gray-400">({s.student_code})</span>
                        </td>
                        <td className="p-3">{s.absent}</td>
                        <td className="p-3">{s.leave}</td>
                        <td className="p-3">{s.late}</td>
                        <td className="p-3">{s.rate ?? "-"}%</td>
                        <td className="p-3">
                          {s.level === "high" && (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                              เสี่ยงสูง
                            </span>
                          )}
                          {s.level === "warn" && (
                            <span className="rounded bg-yellow-100 px-2 py-0.5 text-xs font-semibold text-yellow-700">
                              เฝ้าระวัง
                            </span>
                          )}
                          {s.lowRate && (
                            <span className="ml-1 rounded bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                              มาเรียน &lt; {MIN_RATE}%
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
