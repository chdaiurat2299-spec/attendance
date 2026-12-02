import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { todayBangkok, formatThaiDate, formatThaiTime } from "@/lib/dates";
import AutoRefresh from "./AutoRefresh";

type Student = {
  id: number;
  full_name: string;
  student_code: string;
  classroom_id: number;
};

export default async function TodayPage() {
  const { supabase, user } = await requireTeacher();
  const date = todayBangkok();

  const { data: links } = await supabase
    .from("classroom_teachers")
    .select("classroom_id, type, classrooms(name, school_year)")
    .eq("teacher_id", user.id);

  const roomMap = new Map<
    number,
    { id: number; name: string; year: number; homeroom: boolean }
  >();
  for (const l of links ?? []) {
    const c = l.classrooms as unknown as {
      name: string;
      school_year: number;
    } | null;
    if (!c) continue;
    const existing = roomMap.get(l.classroom_id);
    if (existing) {
      existing.homeroom = existing.homeroom || l.type === "homeroom";
    } else {
      roomMap.set(l.classroom_id, {
        id: l.classroom_id,
        name: c.name,
        year: c.school_year,
        homeroom: l.type === "homeroom",
      });
    }
  }

  const all = [...roomMap.values()];
  const latestYear = Math.max(0, ...all.map((r) => r.year));
  const rooms = all
    .filter((r) => r.year === latestYear)
    .sort((a, b) => a.name.localeCompare(b.name, "th"));
  const roomIds = rooms.map((r) => r.id);

  const students: Student[] = roomIds.length
    ? ((
        await supabase
          .from("students")
          .select("id, full_name, student_code, classroom_id")
          .in("classroom_id", roomIds)
          .eq("active", true)
          .order("student_code")
      ).data ?? [])
    : [];

  const studentIds = students.map((s) => s.id);

  const records: { student_id: number; status: string }[] = studentIds.length
    ? ((
        await supabase
          .from("attendance")
          .select("student_id, status")
          .eq("date", date)
          .in("student_id", studentIds)
      ).data ?? [])
    : [];

  const sessions: { classroom_id: number; submitted_at: string }[] = roomIds.length
    ? ((
        await supabase
          .from("attendance_sessions")
          .select("classroom_id, submitted_at")
          .eq("date", date)
          .in("classroom_id", roomIds)
      ).data ?? [])
    : [];

  const statusOf = new Map(records.map((r) => [r.student_id, r.status]));
  const submittedAt = new Map(
    sessions.map((s) => [s.classroom_id, s.submitted_at])
  );

  const cards = rooms.map((room) => {
    const list = students.filter((s) => s.classroom_id === room.id);
    const pick = (st: string) => list.filter((s) => statusOf.get(s.id) === st);
    return {
      room,
      total: list.length,
      submitted: submittedAt.get(room.id),
      absent: pick("absent"),
      leave: pick("leave"),
      late: pick("late"),
      present: pick("present").length,
      notChecked: list.filter((s) => !statusOf.has(s.id)).length,
    };
  });

  const totalAbsent = cards.reduce((n, c) => n + c.absent.length, 0);

  const NameList = ({
    title,
    color,
    items,
  }: {
    title: string;
    color: string;
    items: Student[];
  }) =>
    items.length > 0 ? (
      <div className="mt-3">
        <p className={`text-sm font-semibold ${color}`}>
          {title} ({items.length})
        </p>
        <ul className="mt-1 space-y-0.5 text-sm text-gray-800">
          {items.map((s) => (
            <li key={s.id}>
              {s.full_name}{" "}
              <span className="text-gray-400">({s.student_code})</span>
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
            <AutoRefresh seconds={300} />

      <Link href="/" className="text-sm text-blue-600">
        ← หน้าหลัก
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          สถานะการมาเรียนวันนี้
        </h1>
        <p className="text-gray-600">{formatThaiDate(date)}</p>
        <p className="text-sm text-gray-500">
          ข้อมูลอัปเดตอัตโนมัติทุก 1 นาที · นักเรียนขาดรวมทุกห้องของคุณ{" "}
          {totalAbsent} คน
        </p>
      </div>

      {cards.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          คุณยังไม่ได้ถูกกำหนดให้ดูแลห้องใด ให้แจ้งแอดมินกำหนดให้ก่อน
        </p>
      ) : (
        cards.map((c) => (
          <section key={c.room.id} className="rounded-xl bg-white p-4 shadow">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-gray-800">
                {c.room.name}
                {c.room.homeroom && (
                  <span className="ml-2 rounded bg-blue-100 px-2 py-0.5 text-xs font-normal text-blue-700">
                    ครูประจำชั้น
                  </span>
                )}
              </h2>
              <span className="text-sm text-gray-500">
                นักเรียน {c.total} คน
              </span>
            </div>

            {!c.submitted ? (
              <p className="mt-2 rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                ยังไม่ได้เช็คชื่อวันนี้
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-gray-500">
                  เช็คชื่อรอบแรกเมื่อ {formatThaiTime(c.submitted)} น.
                </p>
                <div className="mt-3 grid grid-cols-4 gap-2 text-center text-sm">
                  <div className="rounded-lg bg-green-50 p-2 text-green-700">
                    <p className="text-xl font-bold">{c.present}</p>มา
                  </div>
                  <div className="rounded-lg bg-yellow-50 p-2 text-yellow-700">
                    <p className="text-xl font-bold">{c.late.length}</p>สาย
                  </div>
                  <div className="rounded-lg bg-red-50 p-2 text-red-700">
                    <p className="text-xl font-bold">{c.absent.length}</p>ขาด
                  </div>
                  <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                    <p className="text-xl font-bold">{c.leave.length}</p>ลา
                  </div>
                </div>
                {c.notChecked > 0 && (
                  <p className="mt-2 text-sm text-gray-500">
                    ยังไม่มีสถานะ {c.notChecked} คน
                  </p>
                )}
                <NameList title="ขาด" color="text-red-700" items={c.absent} />
                <NameList title="ลา" color="text-blue-700" items={c.leave} />
                <NameList title="สาย" color="text-yellow-700" items={c.late} />
              </>
            )}
          </section>
        ))
      )}
    </main>
  );
}
