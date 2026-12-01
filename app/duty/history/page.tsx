import Link from "next/link";
import { requireTeacherOrAdmin } from "@/lib/auth";
import { formatThaiDate } from "@/lib/dates";

export default async function DutyHistoryPage() {
  const { supabase } = await requireTeacherOrAdmin();

  const { data: days } = await supabase
    .from("duty_days")
    .select("duty_date, main_food")
    .order("duty_date", { ascending: false })
    .limit(60);

  const dates = (days ?? []).map((d) => d.duty_date);
  const { data: entries } = dates.length
    ? await supabase.from("duty_entries").select("duty_date").in("duty_date", dates)
    : { data: [] as { duty_date: string }[] };

  const countOf = new Map<string, number>();
  for (const e of entries ?? [])
    countOf.set(e.duty_date, (countOf.get(e.duty_date) ?? 0) + 1);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/duty" className="text-sm text-blue-600">
        ← กลับไปหน้าบันทึกเวร
      </Link>
      <h1 className="text-2xl font-bold text-gray-800">ประวัติการบันทึกเวร</h1>
      <p className="text-sm text-gray-500">
        แสดงวันที่ที่มีการบันทึกเวรซึ่งคุณมีสิทธิ์ดู (ล่าสุด 60 วัน) เปิดดูได้อย่างเดียว
      </p>

      {(days ?? []).length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-500 shadow">
          ยังไม่มีประวัติการบันทึกเวร
        </p>
      ) : (
        <div className="divide-y rounded-xl bg-white shadow">
          {(days ?? []).map((d) => (
            <Link
              key={d.duty_date}
              href={`/duty?date=${d.duty_date}`}
              className="block p-4 hover:bg-gray-50"
            >
              <p className="font-semibold text-gray-800">
                {formatThaiDate(d.duty_date)}
              </p>
              <p className="text-sm text-gray-500">
                {d.main_food} · {countOf.get(d.duty_date) ?? 0} รายการสถานการณ์
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}