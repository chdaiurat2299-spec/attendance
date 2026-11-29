import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { todayBangkok, formatThaiDate, formatThaiTime } from "@/lib/dates";
import AttendanceForm from "./AttendanceForm";

type Status = "present" | "late" | "absent" | "leave";

export default async function CheckPage({
  params,
  searchParams,
}: {
  params: Promise<{ classroomId: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { supabase, user } = await requireTeacher();
  const { classroomId: raw } = await params;
  const { saved, error } = await searchParams;

  const classroomId = Number(raw);
  if (!Number.isInteger(classroomId) || classroomId <= 0) redirect("/teacher");

  const { data: homeroom } = await supabase
    .from("classroom_teachers")
    .select("classroom_id")
    .eq("classroom_id", classroomId)
    .eq("teacher_id", user.id)
    .eq("type", "homeroom")
    .maybeSingle();
  if (!homeroom) redirect("/teacher");

  const date = todayBangkok();

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("name")
    .eq("id", classroomId)
    .single();

  const { data: students } = await supabase
    .from("students")
    .select("id, student_code, full_name")
    .eq("classroom_id", classroomId)
    .eq("active", true)
    .order("student_code");

  const list = (students ?? []).map((s) => ({
    id: s.id,
    code: s.student_code,
    name: s.full_name,
  }));
  const ids = list.map((s) => s.id);

  const { data: records } = ids.length
    ? await supabase
        .from("attendance")
        .select("student_id, status")
        .eq("date", date)
        .in("student_id", ids)
    : { data: [] as { student_id: number; status: string }[] };

  const { data: session } = await supabase
    .from("attendance_sessions")
    .select("submitted_at")
    .eq("classroom_id", classroomId)
    .eq("date", date)
    .maybeSingle();

  const initial: Record<number, Status | null> = {};
  list.forEach((s) => (initial[s.id] = null));
  (records ?? []).forEach((r) => (initial[r.student_id] = r.status as Status));

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/" className="text-sm text-blue-600">
        ← หน้าหลัก
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          เช็คชื่อ {classroom?.name}
        </h1>
        <p className="text-gray-600">{formatThaiDate(date)}</p>
        <p className="text-sm text-gray-500">
          {session
            ? `เช็คชื่อรอบแรกแล้วเมื่อ ${formatThaiTime(session.submitted_at)} น.`
            : "ยังไม่ได้เช็คชื่อวันนี้"}
        </p>
      </div>
            <Link
        href={`/teacher/${classroomId}/report`}
        className="inline-block rounded-lg border border-blue-600 px-3 py-1 text-sm font-semibold text-blue-600"
      >
        ดูรายงานและกลุ่มเสี่ยง
      </Link>

      {saved && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          บันทึกเรียบร้อยแล้ว ✅
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {session && (
        <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
          เช็คชื่อรอบแรกไปแล้ว ถ้าเปลี่ยนนักเรียนที่ขาดหรือลาเป็น &quot;มา&quot;
          ระบบจะบันทึกเป็น &quot;สาย&quot; อัตโนมัติ
        </p>
      )}

      {list.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          ห้องนี้ยังไม่มีนักเรียน ให้แอดมินนำเข้ารายชื่อก่อน
        </p>
      ) : (
        <AttendanceForm
          key={`${session?.submitted_at ?? "new"}-${JSON.stringify(initial)}`}
          classroomId={classroomId}
          students={list}
          initial={initial}
          sessionExists={!!session}
        />
      )}
    </main>
  );
}