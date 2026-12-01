export type Range = "term1" | "term2" | "year";

// เดือน พ.ค.-ต.ค. = ภาคเรียน 1, เดือนอื่น = ภาคเรียน 2
export function defaultRange(today: string): Range {
  const m = Number(today.slice(5, 7));
  return m >= 5 && m <= 10 ? "term1" : "term2";
}

// schoolYearBE = ปีการศึกษา พ.ศ. (เช่น 2569 -> เริ่มพฤษภาคม ค.ศ. 2026)
export function rangeBounds(schoolYearBE: number, range: Range) {
  const y = schoolYearBE - 543;
  if (range === "term1") return { from: `${y}-05-01`, to: `${y}-10-31` };
  if (range === "term2") return { from: `${y}-11-01`, to: `${y + 1}-04-30` };
  return { from: `${y}-05-01`, to: `${y + 1}-04-30` };
}
import type { createClient } from "@/lib/supabase/server";

// อ่านวันเปิด-ปิดภาคเรียนที่แอดมินกรอก ถ้ายังไม่ได้กรอกใช้ช่วงโดยประมาณ
export async function termBounds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  schoolYearBE: number,
  range: Range
) {
  const fallback = rangeBounds(schoolYearBE, range);
  const { data } = await supabase
    .from("academic_years")
    .select("semester, start_date, end_date")
    .eq("year", schoolYearBE);

  const rows = data ?? [];
  const t1 = rows.find((r) => r.semester === 1);
  const t2 = rows.find((r) => r.semester === 2);

  if (range === "term1")
    return t1 ? { from: t1.start_date, to: t1.end_date } : fallback;
  if (range === "term2")
    return t2 ? { from: t2.start_date, to: t2.end_date } : fallback;
  return {
    from: t1?.start_date ?? fallback.from,
    to: t2?.end_date ?? fallback.to,
  };
}