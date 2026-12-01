"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { UUID, isRealDate } from "@/lib/validate";

const PAGE = "/admin/duty";

function fail(message: string): never {
  redirect(`${PAGE}?error=${encodeURIComponent(message)}`);
}

export async function setDutyDay(formData: FormData) {
  const { supabase } = await requireAdmin();

  const teacherId = String(formData.get("teacher_id") ?? "");
  const weekday = Number(formData.get("weekday"));

  if (!UUID.test(teacherId) || !Number.isInteger(weekday) || weekday < 1 || weekday > 5)
    fail("เลือกครูและวันเวรให้ครบ");

  const { data: t } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", teacherId)
    .single();
  if (t?.role !== "teacher") fail("กำหนดเวรได้เฉพาะบัญชีที่เป็นครู");

  const { error } = await supabase
    .from("duty_weekdays")
    .upsert({ teacher_id: teacherId, weekday }, { onConflict: "teacher_id" });
  if (error) fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function removeDutyDay(formData: FormData) {
  const { supabase } = await requireAdmin();
  const teacherId = String(formData.get("teacher_id") ?? "");
  if (!UUID.test(teacherId)) fail("ข้อมูลไม่ถูกต้อง");

  const { error } = await supabase
    .from("duty_weekdays")
    .delete()
    .eq("teacher_id", teacherId);
  if (error) fail("ยกเลิกไม่สำเร็จ");

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function addOverride(formData: FormData) {
  const { supabase } = await requireAdmin();

  const date = String(formData.get("date") ?? "");
  const teacherId = String(formData.get("teacher_id") ?? "");
  const action = String(formData.get("action") ?? "");

  if (!isRealDate(date) || !UUID.test(teacherId) || (action !== "add" && action !== "remove"))
    fail("เลือกวันที่ ครู และประเภทให้ครบ");

  const { data: t } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", teacherId)
    .single();
  if (t?.role !== "teacher") fail("กำหนดเวรได้เฉพาะบัญชีที่เป็นครู");

  const { error } = await supabase
    .from("duty_overrides")
    .upsert(
      { duty_date: date, teacher_id: teacherId, action },
      { onConflict: "duty_date,teacher_id" }
    );
  if (error) fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");

  revalidatePath(PAGE);
  redirect(`${PAGE}?date=${date}`);
}

export async function deleteOverride(formData: FormData) {
  const { supabase } = await requireAdmin();
  const date = String(formData.get("date") ?? "");
  const teacherId = String(formData.get("teacher_id") ?? "");
  if (!isRealDate(date) || !UUID.test(teacherId)) fail("ข้อมูลไม่ถูกต้อง");

  const { error } = await supabase
    .from("duty_overrides")
    .delete()
    .eq("duty_date", date)
    .eq("teacher_id", teacherId);
  if (error) fail("ลบไม่สำเร็จ");

  revalidatePath(PAGE);
  redirect(PAGE);
}