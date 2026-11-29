"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const PAGE = "/admin/teachers";
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function randomPassword(length = 10) {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

function fail(message: string): never {
  redirect(`${PAGE}?error=${encodeURIComponent(message)}`);
}

// ---------- สร้างบัญชีครู/ผู้บริหาร ----------
export type CreateStaffState = {
  error?: string;
  created?: { username: string; name: string; password: string };
} | null;

export async function createStaff(
  _prev: CreateStaffState,
  formData: FormData
): Promise<CreateStaffState> {
  await requireAdmin();

  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const name = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "");

  if (!/^[a-z0-9._-]{3,30}$/.test(username))
    return { error: "ชื่อผู้ใช้ต้องเป็นอังกฤษพิมพ์เล็กหรือตัวเลข 3-30 ตัว (ใช้ . _ - ได้)" };
  if (!name) return { error: "กรอกชื่อ-นามสกุล" };
  if (role !== "teacher" && role !== "executive")
    return { error: "เลือกประเภทบัญชี" };

  const admin = createAdminClient();
  const password = randomPassword();

  const { data, error } = await admin.auth.admin.createUser({
    email: `${username}@school.local`,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    const duplicate =
      error?.code === "email_exists" || error?.message.includes("already");
    return { error: duplicate ? "มีชื่อผู้ใช้นี้แล้ว" : "สร้างบัญชีไม่สำเร็จ" };
  }

  const { error: pErr } = await admin
    .from("profiles")
    .insert({ id: data.user.id, full_name: name, role });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id); // ย้อนกลับ ไม่ให้เหลือบัญชีกำพร้า
    return { error: "บันทึกข้อมูลไม่สำเร็จ" };
  }

  revalidatePath(PAGE);
  return { created: { username, name, password } };
}

// ---------- รีเซ็ตรหัสผ่าน (ครู/ผู้บริหาร/นักเรียน ยกเว้นแอดมิน) ----------
export type ResetState = { error?: string; password?: string } | null;

export async function resetPassword(
  _prev: ResetState,
  formData: FormData
): Promise<ResetState> {
  await requireAdmin();

  const id = String(formData.get("user_id") ?? "");
  if (!UUID.test(id)) return { error: "ข้อมูลไม่ถูกต้อง" };

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", id)
    .single();
  if (!target || target.role === "admin")
    return { error: "ไม่สามารถรีเซ็ตบัญชีนี้ได้" };

  const password = randomPassword();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: "รีเซ็ตไม่สำเร็จ" };

  return { password };
}

// ---------- กำหนด/ยกเลิก ครูประจำชั้น-ครูผู้สอน ----------
export async function assignTeacher(formData: FormData) {
  const { supabase } = await requireAdmin();

  const classroomId = Number(formData.get("classroom_id"));
  const teacherId = String(formData.get("teacher_id") ?? "");
  const type = String(formData.get("type") ?? "");

  if (
    !Number.isInteger(classroomId) ||
    classroomId <= 0 ||
    !UUID.test(teacherId) ||
    (type !== "homeroom" && type !== "subject")
  ) {
    fail("เลือกห้อง ครู และประเภทให้ครบ");
  }

  const { data: t } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", teacherId)
    .single();
  if (t?.role !== "teacher") fail("กำหนดได้เฉพาะบัญชีที่เป็นครู");

  const { error } = await supabase
    .from("classroom_teachers")
    .insert({ classroom_id: classroomId, teacher_id: teacherId, type });
  if (error) {
    fail(
      error.code === "23505"
        ? "ครูคนนี้ถูกกำหนดในห้องนี้ด้วยประเภทเดียวกันแล้ว"
        : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"
    );
  }

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function removeAssignment(formData: FormData) {
  const { supabase } = await requireAdmin();

  const classroomId = Number(formData.get("classroom_id"));
  const teacherId = String(formData.get("teacher_id") ?? "");
  const type = String(formData.get("type") ?? "");

  if (!UUID.test(teacherId) || (type !== "homeroom" && type !== "subject"))
    fail("ข้อมูลไม่ถูกต้อง");

  const { error } = await supabase
    .from("classroom_teachers")
    .delete()
    .eq("classroom_id", classroomId)
    .eq("teacher_id", teacherId)
    .eq("type", type);
  if (error) fail("ยกเลิกไม่สำเร็จ");

  revalidatePath(PAGE);
  redirect(PAGE);
}