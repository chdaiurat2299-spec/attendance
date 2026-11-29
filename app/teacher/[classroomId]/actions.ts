"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { todayBangkok } from "@/lib/dates";

type Status = "present" | "absent" | "leave" | "late";
const ALLOWED: Status[] = ["present", "absent", "leave", "late"];

function fail(classroomId: number, message: string): never {
  redirect(`/teacher/${classroomId}?error=${encodeURIComponent(message)}`);
}

export async function saveAttendance(formData: FormData) {
  const { supabase, user } = await requireTeacher();

  const classroomId = Number(formData.get("classroom_id"));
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

  const date = todayBangkok(); // วันที่กำหนดที่เซิร์ฟเวอร์เท่านั้น

  const { data: students } = await supabase
    .from("students")
    .select("id")
    .eq("classroom_id", classroomId)
    .eq("active", true);
  if (!students || students.length === 0)
    fail(classroomId, "ห้องนี้ยังไม่มีนักเรียน");

  const ids = students.map((s) => s.id);

  const { data: existing } = await supabase
    .from("attendance")
    .select("student_id, status")
    .eq("date", date)
    .in("student_id", ids);
  const prev = new Map(
    (existing ?? []).map((r) => [r.student_id, r.status as Status])
  );

  const { data: session } = await supabase
    .from("attendance_sessions")
    .select("submitted_at")
    .eq("classroom_id", classroomId)
    .eq("date", date)
    .maybeSingle();
  const sessionExists = !!session;

  const now = new Date().toISOString();
  const rows: {
    student_id: number;
    classroom_id: number;
    date: string;
    status: Status;
    checked_by: string;
    checked_at: string;
  }[] = [];

  for (const s of students) {
    const raw = String(formData.get(`s_${s.id}`) ?? "");
    if (!ALLOWED.includes(raw as Status))
      fail(classroomId, "ยังเลือกสถานะไม่ครบทุกคน");

    let status = raw as Status;
    const before = prev.get(s.id);

    if (!sessionExists) {
      // เช็คชื่อรอบแรก: ยังไม่มี "สาย"
      if (status === "late") status = "present";
    } else if (
      status === "present" &&
      (before === undefined || before === "absent" || before === "leave")
    ) {
      // เช็คชื่อหลังรอบแรก: ขาด/ลา/ยังไม่มีสถานะ แล้วมา = สาย
      status = "late";
    }

    if (before === status) continue; // ไม่เปลี่ยน ไม่ต้องเขียนซ้ำ

    rows.push({
      student_id: s.id,
      classroom_id: classroomId,
      date,
      status,
      checked_by: user.id,
      checked_at: now,
    });
  }

  if (rows.length > 0) {
    const { error } = await supabase
      .from("attendance")
      .upsert(rows, { onConflict: "student_id,date" });
    if (error) fail(classroomId, "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
  }

  if (!sessionExists) {
    const { error } = await supabase.from("attendance_sessions").upsert(
      { classroom_id: classroomId, date, submitted_by: user.id },
      { onConflict: "classroom_id,date", ignoreDuplicates: true }
    );
    if (error) fail(classroomId, "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
  }

  revalidatePath(`/teacher/${classroomId}`);
  redirect(`/teacher/${classroomId}?saved=1`);
}