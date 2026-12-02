"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

const PAGE = "/admin/situations";

type Kind = "canteen" | "daily";

function asKind(v: FormDataEntryValue | null): Kind {
  return v === "daily" ? "daily" : "canteen";
}

function fail(kind: Kind, message: string): never {
  redirect(`${PAGE}?kind=${kind}&error=${encodeURIComponent(message)}`);
}

function clean(v: FormDataEntryValue | null) {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

export async function createType(formData: FormData) {
  const { supabase } = await requireAdmin();

  const kind = asKind(formData.get("kind"));
  const name = clean(formData.get("name"));
  const description = clean(formData.get("description"));
  const sort = Number(formData.get("sort_order"));

  if (!name || name.length > 60)
    fail(kind, "กรอกชื่อสถานการณ์ (ไม่เกิน 60 ตัวอักษร)");
  if (description.length > 200) fail(kind, "คำอธิบายยาวเกิน 200 ตัวอักษร");

  const { error } = await supabase.from("situation_types").insert({
    duty_kind: kind,
    name,
    description: description || null,
    is_serious: formData.get("is_serious") === "on",
    requires_text: formData.get("requires_text") === "on",
    sort_order: Number.isInteger(sort) ? sort : 100,
  });
  if (error)
    fail(
      kind,
      error.code === "23505"
        ? "มีชื่อสถานการณ์นี้ในเวรนี้แล้ว"
        : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"
    );

  revalidatePath(PAGE);
  redirect(`${PAGE}?kind=${kind}&saved=1`);
}

export async function updateType(formData: FormData) {
  const { supabase } = await requireAdmin();

  const id = Number(formData.get("id"));
  const name = clean(formData.get("name"));
  const description = clean(formData.get("description"));
  const sort = Number(formData.get("sort_order"));
  const fallbackKind = asKind(formData.get("kind"));

  if (!Number.isInteger(id) || id <= 0) fail(fallbackKind, "ข้อมูลไม่ถูกต้อง");

  const { data: current } = await supabase
    .from("situation_types")
    .select("is_normal, duty_kind")
    .eq("id", id)
    .single();
  if (!current) fail(fallbackKind, "ไม่พบสถานการณ์นี้");

  const kind = asKind(current.duty_kind);

  if (!name || name.length > 60)
    fail(kind, "กรอกชื่อสถานการณ์ (ไม่เกิน 60 ตัวอักษร)");
  if (description.length > 200) fail(kind, "คำอธิบายยาวเกิน 200 ตัวอักษร");

  const base = {
    name,
    description: description || null,
    sort_order: Number.isInteger(sort) ? sort : 100,
  };

  // "เหตุการณ์ปกติ" ปิดใช้งาน ตั้งเป็นร้ายแรง หรือบังคับกรอกรายละเอียดไม่ได้
  const values = current.is_normal
    ? base
    : {
        ...base,
        is_serious: formData.get("is_serious") === "on",
        requires_text: formData.get("requires_text") === "on",
        active: formData.get("active") === "on",
      };

  const { error } = await supabase
    .from("situation_types")
    .update(values)
    .eq("id", id);
  if (error)
    fail(
      kind,
      error.code === "23505"
        ? "มีชื่อสถานการณ์นี้ในเวรนี้แล้ว"
        : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"
    );

  revalidatePath(PAGE);
  redirect(`${PAGE}?kind=${kind}&saved=1`);
}