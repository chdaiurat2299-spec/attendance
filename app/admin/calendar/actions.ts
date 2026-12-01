"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { addDays } from "@/lib/school";
import { isRealDate } from "@/lib/validate";

const PAGE = "/admin/calendar";

function fail(message: string): never {
  redirect(`${PAGE}?error=${encodeURIComponent(message)}`);
}

export async function addHoliday(formData: FormData) {
  const { supabase } = await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const from = String(formData.get("from") ?? "");
  const to = String(formData.get("to") ?? "") || from;

  if (!name) fail("กรอกชื่อวันหยุด");
  if (!isRealDate(from) || !isRealDate(to)) fail("วันที่ไม่ถูกต้อง");
  if (to < from) fail("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม");

  const rows: { holiday_date: string; name: string }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    rows.push({ holiday_date: d, name });
    if (rows.length > 120) fail("ช่วงวันหยุดยาวเกิน 120 วัน");
  }

  const { error } = await supabase
    .from("holidays")
    .upsert(rows, { onConflict: "holiday_date" });
  if (error) fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function deleteHoliday(formData: FormData) {
  const { supabase } = await requireAdmin();
  const date = String(formData.get("date") ?? "");
  if (!isRealDate(date)) fail("ข้อมูลไม่ถูกต้อง");

  const { error } = await supabase
    .from("holidays")
    .delete()
    .eq("holiday_date", date);
  if (error) fail("ลบไม่สำเร็จ");

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function saveTerm(formData: FormData) {
  const { supabase } = await requireAdmin();

  const year = Number(formData.get("year"));
  const semester = Number(formData.get("semester"));
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");

  if (!Number.isInteger(year) || year < 2500 || year > 2700)
    fail("ปีการศึกษาไม่ถูกต้อง (ปี พ.ศ. เช่น 2569)");
  if (semester !== 1 && semester !== 2) fail("เลือกภาคเรียนที่ 1 หรือ 2");
  if (!isRealDate(start) || !isRealDate(end)) fail("วันที่ไม่ถูกต้อง");
  if (end <= start) fail("วันปิดภาคเรียนต้องอยู่หลังวันเปิดภาคเรียน");

  const { error } = await supabase
    .from("academic_years")
    .upsert(
      { year, semester, start_date: start, end_date: end },
      { onConflict: "year,semester" }
    );
  if (error) fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function deleteTerm(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) fail("ข้อมูลไม่ถูกต้อง");

  const { error } = await supabase.from("academic_years").delete().eq("id", id);
  if (error) fail("ลบไม่สำเร็จ");

  revalidatePath(PAGE);
  redirect(PAGE);
}