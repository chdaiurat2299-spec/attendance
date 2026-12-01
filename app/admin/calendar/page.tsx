import { requireAdmin } from "@/lib/auth";
import { formatThaiDate, todayBangkok } from "@/lib/dates";
import { addHoliday, deleteHoliday, saveTerm, deleteTerm } from "./actions";

const input =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const { error } = await searchParams;
  const today = todayBangkok();

  const [{ data: holidays }, { data: terms }] = await Promise.all([
    supabase
      .from("holidays")
      .select("holiday_date, name")
      .order("holiday_date", { ascending: false })
      .limit(150),
    supabase
      .from("academic_years")
      .select("id, year, semester, start_date, end_date")
      .order("year", { ascending: false })
      .order("semester"),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-800">
        ปฏิทินโรงเรียน (วันหยุดและภาคเรียน)
      </h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {/* ---------- ภาคเรียน ---------- */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">
          วันเปิด-ปิดภาคเรียน
        </h2>
        <p className="text-sm text-gray-500">
          บันทึกซ้ำปีและภาคเรียนเดิม จะเป็นการแก้ไขวันที่ ระบบรายงานจะใช้วันที่เหล่านี้
          ถ้ายังไม่ได้กรอกจะใช้ช่วงโดยประมาณ (ภาคเรียนที่ 1: พ.ค.-ต.ค., ภาคเรียนที่ 2:
          พ.ย.-เม.ย.)
        </p>

        <form
          action={saveTerm}
          className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-4"
        >
          <div>
            <label className="mb-1 block text-sm text-gray-700">
              ปีการศึกษา (พ.ศ.)
            </label>
            <input name="year" type="number" required defaultValue={2569} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">ภาคเรียน</label>
            <select name="semester" className={input}>
              <option value="1">ภาคเรียนที่ 1</option>
              <option value="2">ภาคเรียนที่ 2</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">วันเปิดภาคเรียน</label>
            <input name="start" type="date" required className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">วันปิดภาคเรียน</label>
            <input name="end" type="date" required className={input} />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 py-2 font-semibold text-white sm:col-span-4"
          >
            บันทึกภาคเรียน
          </button>
        </form>

        <div className="space-y-2">
          {(terms ?? []).length === 0 ? (
            <p className="text-gray-500">ยังไม่ได้กรอกภาคเรียน</p>
          ) : (
            (terms ?? []).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl bg-white p-4 shadow"
              >
                <div>
                  <p className="font-semibold text-gray-800">
                    ปีการศึกษา {t.year} · ภาคเรียนที่ {t.semester}
                  </p>
                  <p className="text-sm text-gray-500">
                    {formatThaiDate(t.start_date)} ถึง {formatThaiDate(t.end_date)}
                  </p>
                </div>
                <form action={deleteTerm}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="text-sm text-red-600">ลบ</button>
                </form>
              </div>
            ))
          )}
        </div>
      </section>

      {/* ---------- วันหยุด ---------- */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">วันหยุดโรงเรียน</h2>
        <p className="text-sm text-gray-500">
          วันเสาร์-อาทิตย์ไม่ต้องกรอก ระบบถือเป็นวันหยุดอยู่แล้ว
          ถ้าเป็นวันหยุดวันเดียว ปล่อยช่อง &quot;ถึงวันที่&quot; ว่างไว้
        </p>

        <form
          action={addHoliday}
          className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-3"
        >
          <div className="sm:col-span-3">
            <label className="mb-1 block text-sm text-gray-700">ชื่อวันหยุด</label>
            <input
              name="name"
              required
              placeholder="เช่น วันมาฆบูชา"
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">เริ่มวันที่</label>
            <input name="from" type="date" required className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">
              ถึงวันที่ (ไม่บังคับ)
            </label>
            <input name="to" type="date" className={input} />
          </div>
          <button
            type="submit"
            className="self-end rounded-lg bg-blue-600 py-2 font-semibold text-white"
          >
            เพิ่มวันหยุด
          </button>
        </form>

        <div className="space-y-2">
          {(holidays ?? []).length === 0 ? (
            <p className="text-gray-500">ยังไม่มีวันหยุดที่บันทึกไว้</p>
          ) : (
            (holidays ?? []).map((h) => (
              <div
                key={h.holiday_date}
                className="flex items-center justify-between rounded-xl bg-white p-3 shadow"
              >
                <div>
                  <p className="text-gray-800">{h.name}</p>
                  <p className="text-sm text-gray-500">
                    {formatThaiDate(h.holiday_date)}
                    {h.holiday_date >= today ? "" : " (ผ่านไปแล้ว)"}
                  </p>
                </div>
                <form action={deleteHoliday}>
                  <input type="hidden" name="date" value={h.holiday_date} />
                  <button className="text-sm text-red-600">ลบ</button>
                </form>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}