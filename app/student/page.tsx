import Link from "next/link";
import { requireStudent } from "@/lib/auth";
import { formatThaiDate } from "@/lib/dates";

const statusLabel: Record<string, string> = {
  present: "มา",
  late: "สาย",
  absent: "ขาด",
  leave: "ลา",
};
const statusColor: Record<string, string> = {
  late: "text-yellow-700",
  absent: "text-red-700",
  leave: "text-blue-700",
};

export default async function StudentPage() {
  const { supabase, user } = await requireStudent();

  const { data: student } = await supabase
    .from("students")
    .select("id, full_name, student_code, classrooms(name, school_year)")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!student) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <Link href="/" className="text-sm text-blue-600">
          ← หน้าหลัก
        </Link>
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          ยังไม่พบข้อมูลนักเรียนของบัญชีนี้ ให้แจ้งครูประจำชั้นหรือแอดมิน
        </p>
      </main>
    );
  }

  const room = student.classrooms as unknown as {
    name: string;
    school_year: number;
  } | null;
  const year = room?.school_year ?? 0;

  // ห้องทั้งหมดของปีการศึกษานี้ (กันกรณีย้ายห้องระหว่างปี)
  const { data: yearRooms } = await supabase
    .from("classrooms")
    .select("id")
    .eq("school_year", year);
  const roomIds = (yearRooms ?? []).map((r) => r.id);

  const { data: records } = roomIds.length
    ? await supabase
        .from("attendance")
        .select("date, status")
        .eq("student_id", student.id)
        .in("classroom_id", roomIds)
        .order("date", { ascending: false })
        .limit(500)
    : { data: [] as { date: string; status: string }[] };

  const rows = records ?? [];
  const count = (st: string) => rows.filter((r) => r.status === st).length;
  const present = count("present");
  const late = count("late");
  const absent = count("absent");
  const leave = count("leave");
  const total = rows.length;
  const pct = total > 0 ? Math.round(((present + late) / total) * 100) : null;

  const { data: settings } = await supabase.from("settings").select("key, value");
  const setting = new Map((settings ?? []).map((s) => [s.key, Number(s.value)]));
  const warn = setting.get("risk_absent_warn") ?? 5;
  const high = setting.get("risk_absent_high") ?? 10;

  const history = rows.filter((r) => r.status !== "present").slice(0, 30);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/" className="text-sm text-blue-600">
        ← หน้าหลัก
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-800">การมาเรียนของฉัน</h1>
        <p className="text-gray-700">{student.full_name}</p>
        <p className="text-sm text-gray-500">
          รหัส {student.student_code} · ห้อง {room?.name ?? "-"} · ปีการศึกษา {year}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center text-sm">
        <div className="rounded-xl bg-green-50 p-3 text-green-700">
          <p className="text-2xl font-bold">{present}</p>มา
        </div>
        <div className="rounded-xl bg-yellow-50 p-3 text-yellow-700">
          <p className="text-2xl font-bold">{late}</p>สาย
        </div>
        <div className="rounded-xl bg-red-50 p-3 text-red-700">
          <p className="text-2xl font-bold">{absent}</p>ขาด
        </div>
        <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
          <p className="text-2xl font-bold">{leave}</p>ลา
        </div>
      </div>

      <p className="rounded-xl bg-white p-4 text-gray-800 shadow">
        วันที่เช็คชื่อแล้ว {total} วัน
        {pct !== null && (
          <>
            {" "}
            · มาเรียน (รวมมาสาย) <b>{pct}%</b>
          </>
        )}
      </p>

      {absent >= high ? (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          คุณขาดเรียนแล้ว {absent} วัน ซึ่งมากแล้ว ควรปรึกษาครูประจำชั้นโดยเร็ว
        </p>
      ) : absent >= warn ? (
        <p className="rounded-xl bg-yellow-50 p-4 text-sm text-yellow-800">
          คุณขาดเรียนแล้ว {absent} วัน ระวังเวลาเรียนไม่ครบเกณฑ์
        </p>
      ) : null}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-gray-800">
          วันที่ขาด ลา หรือมาสาย
        </h2>
        {history.length === 0 ? (
          <p className="text-gray-500">ยังไม่มีรายการ 👍</p>
        ) : (
          <div className="divide-y rounded-xl bg-white shadow">
            {history.map((r) => (
              <div key={r.date} className="flex justify-between p-3 text-sm">
                <span className="text-gray-800">{formatThaiDate(r.date)}</span>
                <span className={`font-semibold ${statusColor[r.status]}`}>
                  {statusLabel[r.status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs text-gray-400">
        จำนวนวันนับตามปีการศึกษาปัจจุบัน ถ้าข้อมูลไม่ตรงกับที่ควรเป็น ให้แจ้งครูประจำชั้น
      </p>
    </main>
  );
}