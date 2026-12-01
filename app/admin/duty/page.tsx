import { requireAdmin } from "@/lib/auth";
import { formatThaiDate, todayBangkok } from "@/lib/dates";
import { isRealDate, isoWeekday } from "@/lib/validate";
import { addOverride, deleteOverride, removeDutyDay, setDutyDay } from "./actions";

const input =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900";

const DAYS = [
  { n: 1, label: "จันทร์" },
  { n: 2, label: "อังคาร" },
  { n: 3, label: "พุธ" },
  { n: 4, label: "พฤหัสบดี" },
  { n: 5, label: "ศุกร์" },
];

export default async function DutyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; date?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const { error, date: dateParam } = await searchParams;

  const today = todayBangkok();
  const date = dateParam && isRealDate(dateParam) ? dateParam : today;
  const weekday = isoWeekday(date);

  const [
    { data: teacherRows },
    { data: dutyRows },
    { data: upcoming },
    { data: dateOverrides },
    { data: holiday },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "teacher")
      .eq("active", true)
      .order("full_name"),
    supabase.from("duty_weekdays").select("teacher_id, weekday"),
    supabase
      .from("duty_overrides")
      .select("duty_date, teacher_id, action")
      .gte("duty_date", today)
      .order("duty_date"),
    supabase
      .from("duty_overrides")
      .select("teacher_id, action")
      .eq("duty_date", date),
    supabase.from("holidays").select("name").eq("holiday_date", date).maybeSingle(),
  ]);

  const teachers = teacherRows ?? [];
  const name = new Map(teachers.map((t) => [t.id, t.full_name]));
  const dayOf = new Map((dutyRows ?? []).map((d) => [d.teacher_id, d.weekday]));
  const unassigned = teachers.filter((t) => !dayOf.has(t.id));

  // ครูเวรของวันที่เลือก
  const isWeekend = weekday > 5;
  let onDuty: string[] = [];
  if (!isWeekend && !holiday) {
    const set = new Set(
      (dutyRows ?? []).filter((d) => d.weekday === weekday).map((d) => d.teacher_id)
    );
    for (const o of dateOverrides ?? []) {
      if (o.action === "remove") set.delete(o.teacher_id);
      if (o.action === "add") set.add(o.teacher_id);
    }
    onDuty = [...set]
      .map((id) => name.get(id))
      .filter((n): n is string => !!n)
      .sort((a, b) => a.localeCompare(b, "th"));
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-800">กำหนดครูเวรโรงอาหาร</h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {/* ---------- ตรวจครูเวรของวันที่ ---------- */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">ตรวจครูเวรของวันที่</h2>
        <form className="flex gap-2 rounded-xl bg-white p-4 shadow">
          <input
            type="date"
            name="date"
            defaultValue={date}
            className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
          <button
            type="submit"
            className="rounded-lg bg-gray-800 px-4 py-2 text-white"
          >
            ดู
          </button>
        </form>
        <div className="rounded-xl bg-white p-4 shadow">
          <p className="font-semibold text-gray-800">{formatThaiDate(date)}</p>
          {isWeekend ? (
            <p className="text-gray-500">วันหยุดสุดสัปดาห์ ไม่มีเวร</p>
          ) : holiday ? (
            <p className="text-gray-500">วันหยุด: {holiday.name} ไม่มีเวร</p>
          ) : onDuty.length === 0 ? (
            <p className="text-yellow-700">ยังไม่มีครูเวรในวันนี้</p>
          ) : (
            <ul className="mt-1 list-disc pl-5 text-gray-800">
              {onDuty.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ---------- เวรประจำสัปดาห์ ---------- */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">
          เวรประจำสัปดาห์ (ซ้ำทุกสัปดาห์)
        </h2>

        {teachers.length === 0 ? (
          <p className="text-gray-500">ยังไม่มีบัญชีครูในระบบ</p>
        ) : (
          <form
            action={setDutyDay}
            className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-3"
          >
            <select name="teacher_id" required className={input}>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <select name="weekday" className={input}>
              {DAYS.map((d) => (
                <option key={d.n} value={d.n}>
                  เวรวัน{d.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 py-2 font-semibold text-white"
            >
              กำหนด / ย้ายวันเวร
            </button>
          </form>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {DAYS.map((d) => {
            const list = teachers.filter((t) => dayOf.get(t.id) === d.n);
            return (
              <div key={d.n} className="rounded-xl bg-white p-4 shadow">
                <p className="font-semibold text-gray-800">
                  วัน{d.label}{" "}
                  <span className="text-sm font-normal text-gray-500">
                    ({list.length} คน)
                  </span>
                </p>
                {list.length === 0 ? (
                  <p className="text-sm text-gray-400">ยังไม่มีครูเวร</p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {list.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center justify-between text-sm text-gray-800"
                      >
                        <span>{t.full_name}</span>
                        <form action={removeDutyDay}>
                          <input type="hidden" name="teacher_id" value={t.id} />
                          <button className="text-red-600">ยกเลิก</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {unassigned.length > 0 && (
          <div className="rounded-xl bg-yellow-50 p-4 text-sm text-yellow-800">
            <p className="font-semibold">
              ครูที่ยังไม่ได้กำหนดเวร ({unassigned.length} คน)
            </p>
            <p>{unassigned.map((t) => t.full_name).join(", ")}</p>
          </div>
        )}
      </section>

      {/* ---------- ยกเว้นเฉพาะวัน ---------- */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">
          เพิ่ม/ยกเลิกครูเวรเฉพาะวัน
        </h2>
        <p className="text-sm text-gray-500">
          ใช้เมื่อครูลาหรือต้องเปลี่ยนตัว &quot;ยกเลิกเวรวันนั้น&quot; ให้ครูที่ลา และ
          &quot;เพิ่มเวรวันนั้น&quot; ให้ครูที่มาแทน (ไม่กระทบเวรประจำสัปดาห์)
        </p>

        {teachers.length > 0 && (
          <form
            action={addOverride}
            className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-4"
          >
            <input type="date" name="date" required defaultValue={date} className={input} />
            <select name="teacher_id" required className={input}>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <select name="action" className={input}>
              <option value="remove">ยกเลิกเวรวันนั้น</option>
              <option value="add">เพิ่มเวรวันนั้น</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 py-2 font-semibold text-white"
            >
              บันทึก
            </button>
          </form>
        )}

        <div className="space-y-2">
          {(upcoming ?? []).length === 0 ? (
            <p className="text-gray-500">ไม่มีรายการยกเว้นที่กำลังจะถึง</p>
          ) : (
            (upcoming ?? []).map((o) => (
              <div
                key={`${o.duty_date}-${o.teacher_id}`}
                className="flex items-center justify-between rounded-xl bg-white p-3 shadow"
              >
                <div className="text-sm text-gray-800">
                  <p>{formatThaiDate(o.duty_date)}</p>
                  <p className="text-gray-500">
                    {name.get(o.teacher_id) ?? "-"} ·{" "}
                    {o.action === "add" ? "เพิ่มเวรวันนั้น" : "ยกเลิกเวรวันนั้น"}
                  </p>
                </div>
                <form action={deleteOverride}>
                  <input type="hidden" name="date" value={o.duty_date} />
                  <input type="hidden" name="teacher_id" value={o.teacher_id} />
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