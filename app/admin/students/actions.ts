"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type ImportResult = {
  error?: string;
  created: { code: string; name: string; classroom: string; password: string }[];
  skipped: { line: number; code: string; reason: string }[];
} | null;

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // ไม่มีตัวที่สับสนง่าย เช่น l 1 o 0

function randomPassword(length = 8) {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const pushRow = () => {
    row.push(cell);
    cell = "";
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      pushRow();
    } else cell += ch;
  }
  pushRow();
  return rows;
}

export async function importStudents(
  _prev: ImportResult,
  formData: FormData
): Promise<ImportResult> {
  await requireAdmin();

  const empty = { created: [], skipped: [] };
  const file = formData.get("file");
  const year = Number(formData.get("school_year"));

  if (!(file instanceof File) || file.size === 0)
    return { error: "เลือกไฟล์ CSV ก่อน", ...empty };
  if (file.size > 200_000)
    return { error: "ไฟล์ใหญ่เกินไป", ...empty };
  if (!Number.isInteger(year) || year < 2500)
    return { error: "ปีการศึกษาไม่ถูกต้อง (เช่น 2569)", ...empty };

  const rows = parseCsv(await file.text()).slice(1); // ข้ามแถวหัวตาราง
  if (rows.length === 0)
    return { error: "ไม่พบรายชื่อในไฟล์ (ต้องมีแถวหัวตารางอยู่แถวแรก)", ...empty };
  if (rows.length > 100)
    return { error: "นำเข้าได้ไม่เกิน 100 คนต่อครั้ง ให้แบ่งไฟล์เป็นห้อง ๆ", ...empty };

  const admin = createAdminClient();

  const { data: classrooms } = await admin
    .from("classrooms")
    .select("id, name")
    .eq("school_year", year);
  const classroomId = new Map((classrooms ?? []).map((c) => [c.name.trim(), c.id]));

  const codes = rows.map((r) => (r[0] ?? "").trim().toLowerCase()).filter(Boolean);
  const { data: existing } = await admin
    .from("students")
    .select("student_code")
    .in("student_code", codes);
  const taken = new Set((existing ?? []).map((s) => s.student_code.toLowerCase()));

  const result: NonNullable<ImportResult> = { created: [], skipped: [] };
  const seen = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const line = i + 2;
    const code = (rows[i][0] ?? "").trim().toLowerCase();
    const name = (rows[i][1] ?? "").trim();
    const room = (rows[i][2] ?? "").trim();
    const skip = (reason: string) => result.skipped.push({ line, code, reason });

    if (!/^[a-z0-9]{3,20}$/.test(code))
      { skip("รหัสนักเรียนต้องเป็นตัวอักษรอังกฤษหรือตัวเลข 3-20 ตัว"); continue; }
    if (!name) { skip("ไม่มีชื่อ"); continue; }
    const cid = classroomId.get(room);
    if (!cid) { skip(`ไม่พบห้อง "${room}" ในปีการศึกษา ${year}`); continue; }
    if (seen.has(code)) { skip("รหัสซ้ำกันในไฟล์"); continue; }
    if (taken.has(code)) { skip("มีรหัสนี้ในระบบแล้ว"); continue; }
    seen.add(code);

    const password = randomPassword();
    const { data: created, error: authError } = await admin.auth.admin.createUser({
      email: `${code}@school.local`,
      password,
      email_confirm: true,
    });
    if (authError || !created.user) { skip("สร้างบัญชีไม่สำเร็จ"); continue; }

    const userId = created.user.id;
    const { error: pErr } = await admin
      .from("profiles")
      .insert({ id: userId, full_name: name, role: "student" });
    const { error: sErr } = pErr
      ? { error: pErr }
      : await admin.from("students").insert({
          profile_id: userId,
          student_code: code,
          full_name: name,
          classroom_id: cid,
        });

    if (pErr || sErr) {
      await admin.auth.admin.deleteUser(userId); // ย้อนกลับ ไม่ให้เหลือบัญชีกำพร้า
      skip("บันทึกข้อมูลไม่สำเร็จ");
      continue;
    }
    result.created.push({ code, name, classroom: room, password });
  }

  revalidatePath("/admin/students");
  return result;
}