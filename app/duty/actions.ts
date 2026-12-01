"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacherOrAdmin } from "@/lib/auth";
import { todayBangkok } from "@/lib/dates";
import { isRealDate } from "@/lib/validate";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

function clean(v: FormDataEntryValue | null): string {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

function fail(date: string, message: string): never {
  redirect(`/duty?date=${date}&error=${encodeURIComponent(message)}`);
}

// ครูใช้ได้เฉพาะ "วันนี้" และต้องเป็นครูเวรของวันนั้น / แอดมินเลือกวันที่ได้
async function context(formData: FormData) {
  const { supabase, user, profile } = await requireTeacherOrAdmin();
  const isAdmin = profile.role === "admin";
  const raw = String(formData.get("date") ?? "");
  const date = isAdmin && isRealDate(raw) ? raw : todayBangkok();

  if (!isAdmin) {
    const { data: ok } = await supabase.rpc("is_on_duty", { d: date });
    if (ok !== true) fail(date, "วันนี้ไม่ใช่เวรของคุณ");
  }
  return { supabase, user, isAdmin, date };
}

async function audit(
  supabase: Supabase,
  userId: string,
  date: string,
  isAdmin: boolean,
  action: string,
  detail: string
) {
  await supabase.from("duty_audit").insert({
    duty_date: date,
    actor_id: userId,
    action: isAdmin ? `admin_${action}` : action,
    detail,
  });
}

export async function saveMenu(formData: FormData) {
  const { supabase, user, isAdmin, date } = await context(formData);

  const food = clean(formData.get("main_food"));
  const snack = clean(formData.get("snack"));
  const fruit = clean(formData.get("fruit"));

  if (!food) fail(date, "กรอกอาหารประจำวัน");
  if (food.length > 100 || snack.length > 100 || fruit.length > 100)
    fail(date, "แต่ละช่องกรอกได้ไม่เกิน 100 ตัวอักษร");

  const { error } = await supabase.from("duty_days").upsert(
    {
      duty_date: date,
      main_food: food,
      snack: snack || null,
      fruit: fruit || null,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "duty_date" }
  );
  if (error) fail(date, "บันทึกเมนูไม่สำเร็จ (อาจไม่ใช่เวรของคุณหรือพ้นวันนั้นแล้ว)");

  await audit(supabase, user.id, date, isAdmin, "save_menu", "บันทึกเมนูประจำวัน");

  revalidatePath("/duty");
  redirect(`/duty?date=${date}&saved=menu`);
}

export async function saveEntry(formData: FormData) {
  const { supabase, user, isAdmin, date } = await context(formData);

  const entryIdRaw = String(formData.get("entry_id") ?? "");
  const entryId = entryIdRaw ? Number(entryIdRaw) : null;
  if (entryId !== null && (!Number.isInteger(entryId) || entryId <= 0))
    fail(date, "ข้อมูลไม่ถูกต้อง");

  const ids = [
    ...new Set(
      formData
        .getAll("situation")
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0)
    ),
  ];
  if (ids.length === 0) fail(date, "เลือกสถานการณ์อย่างน้อย 1 ข้อ");

  const other = clean(formData.get("other_text"));
  if (other.length > 300) fail(date, "ข้อความอื่น ๆ ยาวเกิน 300 ตัวอักษร");

  const { data: types } = await supabase
    .from("situation_types")
    .select("id, is_normal, active")
    .in("id", ids);
  const found = types ?? [];
  if (found.length !== ids.length) fail(date, "สถานการณ์ที่เลือกไม่ถูกต้อง");
  if (ids.length > 1 && found.some((t) => t.is_normal))
    fail(date, "เหตุการณ์ปกติเลือกร่วมกับสถานการณ์อื่นไม่ได้");
  const activeIds = new Set(found.filter((t) => t.active).map((t) => t.id));
  const now = new Date().toISOString();

  if (entryId === null) {
    if (ids.some((id) => !activeIds.has(id)))
      fail(date, "สถานการณ์บางข้อถูกปิดใช้งานแล้ว");

    const { data: entry, error } = await supabase
      .from("duty_entries")
      .insert({
        duty_date: date,
        created_by: user.id,
        other_text: other || null,
        updated_by: user.id,
      })
      .select("id")
      .single();
    if (error || !entry) fail(date, "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");

    const { error: linkError } = await supabase
      .from("duty_entry_situations")
      .insert(ids.map((sid) => ({ entry_id: entry.id, situation_type_id: sid })));
    if (linkError) {
      await supabase.from("duty_entries").delete().eq("id", entry.id);
      fail(date, "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    }

    await audit(supabase, user.id, date, isAdmin, "create_entry", `รายการ #${entry.id}`);
  } else {
    const { data: entry } = await supabase
      .from("duty_entries")
      .select("id, duty_date")
      .eq("id", entryId)
      .maybeSingle();
    if (!entry || entry.duty_date !== date) fail(date, "ไม่พบรายการ หรือแก้ไขไม่ได้");

    const { data: cur } = await supabase
      .from("duty_entry_situations")
      .select("situation_type_id")
      .eq("entry_id", entryId);
    const curIds = (cur ?? []).map((c) => c.situation_type_id as number);

    const toAdd = ids.filter((id) => !curIds.includes(id));
    const toRemove = curIds.filter((id) => !ids.includes(id));
    if (toAdd.some((id) => !activeIds.has(id)))
      fail(date, "สถานการณ์บางข้อถูกปิดใช้งานแล้ว");

    const { data: updated } = await supabase
      .from("duty_entries")
      .update({ other_text: other || null, updated_at: now, updated_by: user.id })
      .eq("id", entryId)
      .select("id");
    if (!updated || updated.length === 0)
      fail(date, "แก้ไขไม่ได้ (อาจพ้นวันนั้นแล้ว)");

    if (toRemove.length > 0) {
      const { error } = await supabase
        .from("duty_entry_situations")
        .delete()
        .eq("entry_id", entryId)
        .in("situation_type_id", toRemove);
      if (error) fail(date, "แก้ไขไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
    if (toAdd.length > 0) {
      const { error } = await supabase
        .from("duty_entry_situations")
        .insert(toAdd.map((sid) => ({ entry_id: entryId, situation_type_id: sid })));
      if (error) fail(date, "แก้ไขไม่สำเร็จ ลองใหม่อีกครั้ง");
    }

    await audit(supabase, user.id, date, isAdmin, "update_entry", `รายการ #${entryId}`);
  }

  revalidatePath("/duty");
  redirect(`/duty?date=${date}&saved=entry`);
}

export async function deleteEntry(formData: FormData) {
  const { supabase, user, isAdmin, date } = await context(formData);

  const entryId = Number(formData.get("entry_id"));
  if (!Number.isInteger(entryId) || entryId <= 0) fail(date, "ข้อมูลไม่ถูกต้อง");

  const { data: entry } = await supabase
    .from("duty_entries")
    .select("id, duty_date")
    .eq("id", entryId)
    .maybeSingle();
  if (!entry || entry.duty_date !== date) fail(date, "ไม่พบรายการ หรือลบไม่ได้");

  const { data: deleted } = await supabase
    .from("duty_entries")
    .delete()
    .eq("id", entryId)
    .select("id");
  if (!deleted || deleted.length === 0) fail(date, "ลบไม่ได้ (อาจพ้นวันนั้นแล้ว)");

  await audit(supabase, user.id, date, isAdmin, "delete_entry", `รายการ #${entryId}`);

  revalidatePath("/duty");
  redirect(`/duty?date=${date}&saved=deleted`);
}