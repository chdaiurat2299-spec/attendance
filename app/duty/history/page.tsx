import Link from "next/link";
import { requireTeacherOrAdmin } from "@/lib/auth";
import { formatThaiDate } from "@/lib/dates";

export default async function DutyHistoryPage() {
  const { supabase } = await requireTeacherOrAdmin();

  const [{ data: days }, { data: entries }] = await Promise.all([
    supabase
      .from("duty_days")
      .select("duty_date, main_food")
      .order("duty_date", { ascending: false })
      .limit(60),
    supabase
      .from("duty_entries")
      .select("duty_date, duty_kind")
      .order("duty_date", { ascending: false })
      .limit(500),
  ]);

  const food = new Map((days ?? []).map((d) => [d.duty_date, d.main_food]));
  const canteen = new Map<string, number>();
  const daily = new Map<string, number>();
  for (const e of entries ?? []) {
    const m = e.duty_kind === "daily" ? daily : canteen;
    m.set(e.duty_date, (m.get(e.duty_date) ?? 0) + 1);
  }

  const dates = [
    ...new Set([...food.keys(), ...canteen.keys(), ...daily.keys()]),
  ]
    .sort()
    .reverse()
    .slice(0, 60);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/duty" className="text-sm text-blue-600">
        ← กลับไปหน้าบันทึกเวร
      </Link>
      <h1 className="text-2xl font-bold text-gray-800">ประวัติการบันทึกเวร</h1>
      <p className="text-sm text-gray-500">
        แสดงวันที่ที่มีการบันทึกเวรซึ่งคุณมีสิทธิ์ดู (ล่าสุด 60 วัน) เปิดดูได้อย่างเดียว
      </p>

      {dates.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-500 shadow">
          ยังไม่มีประวัติการบันทึกเวร
        </p>
      ) : (
        <div className="divide-y rounded-xl bg-white shadow">
          {dates.map((d) => (
            <Link
              key={d}
              href={`/duty?date=${d}`}
              className="block p-4 hover:bg-gray-50"
            >
              <p className="font-semibold text-gray-800">{formatThaiDate(d)}</p>
              <p className="text-sm text-gray-500">
                {food.get(d) ?? "ยังไม่ได้กรอกเมนู"} · โรงอาหาร {canteen.get(d) ?? 0}{" "}
                รายการ · ประจำวัน {daily.get(d) ?? 0} รายการ
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}