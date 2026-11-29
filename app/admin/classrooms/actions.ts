"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";

const PAGE = "/admin/classrooms";

function fail(message: string): never {
  redirect(`${PAGE}?error=${encodeURIComponent(message)}`);
}

export async function createClassroom(formData: FormData) {
  const { supabase } = await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const grade = Number(formData.get("grade_level"));
  const year = Number(formData.get("school_year"));

  if (!name || !Number.isInteger(year) || year < 2500) {
    fail("กรอกชื่อห้องและปีการศึกษาให้ครบ (ปี พ.ศ. เช่น 2569)");
  }

  const { error } = await supabase.from("classrooms").insert({
    name,
    grade_level: Number.isInteger(grade) && grade > 0 ? grade : null,
    school_year: year,
  });

  if (error) {
    fail(
      error.code === "23505"
        ? "มีห้องชื่อนี้ในปีการศึกษานี้แล้ว"
        : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"
    );
  }

  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function deleteClassroom(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = Number(formData.get("id"));

  const { error } = await supabase.from("classrooms").delete().eq("id", id);

  if (error) {
    fail("ลบไม่ได้ ห้องนี้ยังมีนักเรียนหรือข้อมูลเช็คชื่ออยู่");
  }

  revalidatePath(PAGE);
  redirect(PAGE);
}