"use server";

import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string; success?: boolean } | null;

export async function changePassword(
  _prev: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return { error: "กรุณาเข้าสู่ระบบใหม่" };

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < 8) return { error: "รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร" };
  if (next !== confirm) return { error: "รหัสผ่านใหม่สองช่องไม่ตรงกัน" };
  if (next === current) return { error: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม" };

  // ยืนยันรหัสเดิมก่อน
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: current,
  });
  if (verifyError) return { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" };

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: "เปลี่ยนรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้ง" };

  return { success: true };
}