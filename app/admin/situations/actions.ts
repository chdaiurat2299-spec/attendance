"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

const PAGE = "/admin/situations";

function fail(message: string): never {
  redirect(`${PAGE}?error=${encodeURIComponent(message)}`);
}

function clean(v: FormDataEntryValue | null) {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

export async function createType(formData: FormData) {
  const { supabase } = await requireAdmin();

  const name = clean(formData.get("name"));
  const description = clean(formData.get("description"));
  const sort = Number(formData.get("sort_order"));

  if (!name || name.length > 60) fail("กรอกชื่อสถานการณ์ (ไม่เกิน 60 ตัวอักษร)");
  if (description.length > 200) fail("คำอธิบายยาวเกิน 200 ตัวอักษร");

  const { error } = await supabase.from("situation_types").insert({
    name,
    description: description || null,
    is_serious: formData.get("is_serious") === "on",
    sort_order: Number.isInteger(sort) ? sort : 100,
  });
  if (error)
    fail(
      error.code === "23505"
        ? "มีชื่อสถานการณ์นี้แล้ว"
        : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"
    );

  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=1`);
}

export async function updateType(formData: FormData) {
  const { supabase } = await requireAdmin();

  const id = Number(formData.get("id"));
  const name = clean(formData.get("name"));
  const description = clean(formData.get("description"));
  const sort = Number(formData.get("sort_order"));

  if (!Number.isInteger(id) || id <= 0) fail("ข้อมูลไม่ถูกต้อง");
  if (!name || name.length > 60) fail("กรอกชื่อสถานการณ์ (ไม่เกิน 60 ตัวอักษร)");
  if (description.length > 200) fail("คำอธิบายยาวเกิน 200 ตัวอักษร");

  const { data: current } = await supabase
    .from("situation_types")
    .select("is_normal")
    .eq("id", id)
    .single();
  if (!current) fail("ไม่พบสถานการณ์นี้");

  // "เหตุการณ์ปกติ" ปิดใช้งานหรือตั้งเป็นร้ายแรงไม่ได้
  const values = current.is_normal
    ? {
        name,
        description: description || null,
        sort_order: Number.isInteger(sort) ? sort : 100,
      }
    : {
        name,
        description: description || null,
        sort_order: Number.isInteger(sort) ? sort : 100,
        is_serious: formData.get("is_serious") === "on",
        active: formData.get("active") === "on",
      };

  const { error } = await supabase
    .from("situation_types")
    .update(values)
    .eq("id", id);
  if (error)
    fail(
      error.code === "23505"
        ? "มีชื่อสถานการณ์นี้แล้ว"
        : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"
    );

  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=1`);
}