"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireExecutive } from "@/lib/auth";

export async function ackAlert(formData: FormData) {
  const { supabase, user } = await requireExecutive();
  const entryId = Number(formData.get("entry_id"));

  if (Number.isInteger(entryId) && entryId > 0) {
    // ถ้ากดซ้ำ (มีแถวอยู่แล้ว) ไม่ต้องสนใจ
    await supabase
      .from("duty_alert_acks")
      .insert({ entry_id: entryId, user_id: user.id });
  }

  revalidatePath("/");
  redirect("/");
}

export async function ackAll() {
  const { supabase, user } = await requireExecutive();

  const { data } = await supabase.rpc("duty_serious_alerts");
  const rows = (data ?? []) as { entry_id: number }[];
  if (rows.length > 0) {
    await supabase
      .from("duty_alert_acks")
      .insert(rows.map((r) => ({ entry_id: r.entry_id, user_id: user.id })));
  }

  revalidatePath("/");
  redirect("/");
}