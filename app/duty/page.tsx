import Link from "next/link";
import { requireTeacherOrAdmin } from "@/lib/auth";
import { formatThaiDate, formatThaiTime, todayBangkok } from "@/lib/dates";
import { isRealDate } from "@/lib/validate";
import DeleteEntryButton from "./DeleteEntryButton";
import EntryForm from "./EntryForm";
import { deleteEntry, saveMenu } from "./actions";

type Kind = "canteen" | "daily";

const KIND_LABEL: Record<Kind, string> = {
  canteen: "เวรโรงอาหาร",
  daily: "เวรประจำวัน",
};

const input =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900";

export default async function DutyPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    error?: string;
    saved?: string;
    edit?: string;
    tab?: string;
  }>;
}) {
  const { supabase, profile } = await requireTeacherOrAdmin();
  const isAdmin = profile.role === "admin";
  const { date: dateParam, error, saved, edit, tab: tabParam } = await searchParams;

  const tab: Kind = tabParam === "daily" ? "daily" : "canteen";
  const today = todayBangkok();
  const date = dateParam && isRealDate(dateParam) ? dateParam : today;

  let onDuty = false;
  if (!isAdmin) {
    const { data } = await supabase.rpc("is_on_duty", { d: date });
    onDuty = data === true;
  }
  const canEdit = isAdmin || (date === today && onDuty);

  const [{ data: types }, { data: menu }, { data: entries }, { data: holiday }] =
    await Promise.all([
      supabase
        .from("situation_types")
        .select(
          "id, name, description, is_normal, is_serious, requires_text, active, duty_kind"
        )
        .order("sort_order")
        .order("id"),
      supabase
        .from("duty_days")
        .select("main_food, snack, fruit")
        .eq("duty_date", date)
        .maybeSingle(),
      supabase
        .from("duty_entries")
        .select("id, duty_kind, other_text, created_at")
        .eq("duty_date", date)
        .order("created_at"),
      supabase.from("holidays").select("name").eq("holiday_date", date).maybeSingle(),
    ]);

  const allEntries = entries ?? [];
  const entryIds = allEntries.map((e) => e.id);
  const { data: links } = entryIds.length
    ? await supabase
        .from("duty_entry_situations")
        .select("entry_id, situation_type_id")
        .in("entry_id", entryIds)
    : { data: [] as { entry_id: number; situation_type_id: number }[] };

  const allTypes = types ?? [];
  const typeById = new Map(allTypes.map((t) => [t.id, t]));
  const tabTypes = allTypes.filter((t) => t.duty_kind === tab);
  const activeTypes = tabTypes.filter((t) => t.active);

  const idsOf = (entryId: number) =>
    (links ?? [])
      .filter((l) => l.entry_id === entryId)
      .map((l) => l.situation_type_id as number);

  const countOf = (k: Kind) => allEntries.filter((e) => e.duty_kind === k).length;
  const entryRows = allEntries.filter((e) => e.duty_kind === tab);

  // รายการเมนูที่เคยกรอก (เฉพาะแท็บเวรโรงอาหาร)
  const foods: string[] = [];
  const snacks: string[] = [];
  const fruits: string[] = [];
  if (canEdit && tab === "canteen") {
    const { data } = await supabase.rpc("menu_suggestions");
    for (const r of (data ?? []) as { kind: string; item: string }[]) {
      if (r.kind === "food") foods.push(r.item);
      if (r.kind === "snack") snacks.push(r.item);
      if (r.kind === "fruit") fruits.push(r.item);
    }
  }

  // ครูที่ไม่ใช่ครูเวร และไม่มีข้อมูลให้ดู
  if (!isAdmin && !onDuty && !menu && allEntries.length === 0) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <Link href="/" className="text-sm text-blue-600">
          ← หน้าหลัก
        </Link>
        <h1 className="text-2xl font-bold text-gray-800">
          บันทึกเวรประจำวันและโรงอาหาร
        </h1>
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          {formatThaiDate(date)} ไม่ใช่เวรของคุณ ถ้าคิดว่าเป็นเวรของคุณให้แจ้งแอดมินตรวจสอบ
        </p>
        <Link href="/duty/history" className="text-sm text-blue-600">
          ดูประวัติเวรของฉัน
        </Link>
      </main>
    );
  }

  const editId = canEdit && edit ? Number(edit) : null;
  const tabHref = (k: Kind) => `/duty?date=${date}&tab=${k}`;
  const tabClass = (k: Kind) =>
    `rounded-lg px-4 py-2 text-sm font-semibold ${
      tab === k
        ? "bg-blue-600 text-white"
        : "border border-gray-300 bg-white text-gray-700"
    }`;

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-blue-600">
          ← หน้าหลัก
        </Link>
        {!isAdmin && (
          <Link href="/duty/history" className="text-sm text-blue-600">
            ประวัติเวรของฉัน
          </Link>
        )}
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          บันทึกเวรประจำวันและโรงอาหาร
        </h1>
        <p className="text-gray-600">{formatThaiDate(date)}</p>
        {holiday && (
          <p className="text-sm text-gray-500">วันหยุด: {holiday.name}</p>
        )}
      </div>

      {isAdmin && (
        <form className="flex gap-2 rounded-xl bg-white p-3 shadow">
          <input type="hidden" name="tab" value={tab} />
          <input
            type="date"
            name="date"
            defaultValue={date}
            className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
          <button type="submit" className="rounded-lg bg-gray-800 px-4 py-2 text-white">
            ดู
          </button>
        </form>
      )}

      {isAdmin && date !== today && (
        <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
          คุณกำลังแก้ไขข้อมูลย้อนหลังในฐานะแอดมิน ระบบจะบันทึกประวัติการแก้ไขไว้
        </p>
      )}
      {!canEdit && (
        <p className="rounded-lg bg-gray-100 p-3 text-sm text-gray-700">
          ดูอย่างเดียว แก้ไขได้เฉพาะภายในวันเวรนั้น
        </p>
      )}
      {saved === "menu" && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          บันทึกเมนูเรียบร้อยแล้ว ✅
        </p>
      )}
      {saved === "entry" && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          บันทึกรายการเรียบร้อยแล้ว ✅
        </p>
      )}
      {saved === "deleted" && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          ลบรายการเรียบร้อยแล้ว
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {/* ---------- แท็บ ---------- */}
      <div className="flex gap-2">
        {(["canteen", "daily"] as Kind[]).map((k) => (
          <Link key={k} href={tabHref(k)} className={tabClass(k)}>
            {KIND_LABEL[k]} ({countOf(k)})
          </Link>
        ))}
      </div>

      {/* ---------- เมนูประจำวัน (เฉพาะเวรโรงอาหาร) ---------- */}
      {tab === "canteen" && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-gray-800">เมนูประจำวัน</h2>
          <form action={saveMenu} className="rounded-xl bg-white p-4 shadow">
            <fieldset disabled={!canEdit} className="space-y-3">
              <input type="hidden" name="date" value={date} />
              <div>
                <label className="mb-1 block text-sm text-gray-700">
                  อาหารประจำวัน (จำเป็น)
                </label>
                <input
                  name="main_food"
                  list="food-list"
                  required
                  maxLength={100}
                  defaultValue={menu?.main_food ?? ""}
                  autoComplete="off"
                  className={input}
                />
                <datalist id="food-list">
                  {foods.map((i) => (
                    <option key={i} value={i} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">
                  ขนมประจำวัน (ไม่บังคับ)
                </label>
                <input
                  name="snack"
                  list="snack-list"
                  maxLength={100}
                  defaultValue={menu?.snack ?? ""}
                  autoComplete="off"
                  className={input}
                />
                <datalist id="snack-list">
                  {snacks.map((i) => (
                    <option key={i} value={i} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">
                  ผลไม้ประจำวัน (ไม่บังคับ)
                </label>
                <input
                  name="fruit"
                  list="fruit-list"
                  maxLength={100}
                  defaultValue={menu?.fruit ?? ""}
                  autoComplete="off"
                  className={input}
                />
                <datalist id="fruit-list">
                  {fruits.map((i) => (
                    <option key={i} value={i} />
                  ))}
                </datalist>
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-600 py-2 font-semibold text-white disabled:opacity-50"
              >
                บันทึกเมนู
              </button>
            </fieldset>
          </form>
          {!menu && canEdit && (
            <p className="text-sm text-yellow-700">ยังไม่ได้กรอกเมนูของวันนี้</p>
          )}
        </section>
      )}

      {/* ---------- รายการสถานการณ์ ---------- */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">
          รายการสถานการณ์ {KIND_LABEL[tab]} ({entryRows.length})
        </h2>

        {entryRows.length === 0 && (
          <p className="text-gray-500">ยังไม่มีรายการ</p>
        )}

        {entryRows.map((e) => {
          const sIds = idsOf(e.id);

          if (editId === e.id) {
            return (
              <EntryForm
                key={e.id}
                date={date}
                kind={tab}
                types={tabTypes.filter((t) => t.active || sIds.includes(t.id))}
                entry={{ id: e.id, situationIds: sIds, other: e.other_text ?? "" }}
                cancelHref={tabHref(tab)}
              />
            );
          }

          return (
            <div key={e.id} className="space-y-2 rounded-xl bg-white p-4 shadow">
              <div className="flex flex-wrap gap-2">
                {sIds.map((id) => {
                  const t = typeById.get(id);
                  if (!t) return null;
                  const color = t.is_normal
                    ? "bg-green-100 text-green-700"
                    : t.is_serious
                    ? "bg-red-100 text-red-700"
                    : "bg-gray-100 text-gray-700";
                  return (
                    <span
                      key={id}
                      className={`rounded px-2 py-1 text-sm font-semibold ${color}`}
                    >
                      {t.name}
                    </span>
                  );
                })}
              </div>
              {e.other_text && (
                <p className="text-sm text-gray-800">
                  {tab === "daily" ? "รายละเอียด" : "อื่น ๆ"}: {e.other_text}
                </p>
              )}
              <div className="flex items-center justify-between text-sm text-gray-500">
                <span>บันทึกเวลา {formatThaiTime(e.created_at)} น.</span>
                {canEdit && (
                  <span className="flex items-center gap-4">
                    <Link
                      href={`/duty?date=${date}&tab=${tab}&edit=${e.id}`}
                      className="text-blue-600"
                    >
                      แก้ไข
                    </Link>
                    <form action={deleteEntry}>
                      <input type="hidden" name="date" value={date} />
                      <input type="hidden" name="kind" value={tab} />
                      <input type="hidden" name="entry_id" value={e.id} />
                      <DeleteEntryButton />
                    </form>
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {canEdit && editId === null && (
          <div className="space-y-2">
            <h3 className="font-semibold text-gray-800">
              เพิ่มรายการสถานการณ์ ({KIND_LABEL[tab]})
            </h3>
            <EntryForm key={tab} date={date} kind={tab} types={activeTypes} />
          </div>
        )}
      </section>
    </main>
  );
}