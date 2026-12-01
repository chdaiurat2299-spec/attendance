import { requireAdmin } from "@/lib/auth";
import { createType, updateType } from "./actions";

const input =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900";

export default async function SituationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const { error, saved } = await searchParams;

  const { data: types } = await supabase
    .from("situation_types")
    .select("id, name, description, is_normal, is_serious, active, sort_order")
    .order("sort_order")
    .order("id");

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-800">
        ประเภทสถานการณ์ของบันทึกเวร
      </h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {saved && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          บันทึกเรียบร้อยแล้ว ✅
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">เพิ่มสถานการณ์ใหม่</h2>
        <form
          action={createType}
          className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-4"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm text-gray-700">ชื่อ</label>
            <input name="name" required maxLength={60} className={input} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm text-gray-700">
              คำอธิบาย (ไม่บังคับ)
            </label>
            <input name="description" maxLength={200} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">ลำดับแสดง</label>
            <input
              name="sort_order"
              type="number"
              defaultValue={100}
              className={input}
            />
          </div>
          <label className="flex items-center gap-2 self-end text-sm text-gray-800 sm:col-span-2">
            <input type="checkbox" name="is_serious" />
            เหตุการณ์ร้ายแรง (แจ้งเตือนผู้บริหาร)
          </label>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 py-2 font-semibold text-white"
          >
            เพิ่ม
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">
          รายการที่มีอยู่ ({types?.length ?? 0})
        </h2>
        <p className="text-sm text-gray-500">
          ลบไม่ได้เพราะอาจมีรายการเก่าอ้างอิงอยู่ ให้ปิดใช้งานแทน (ปิดแล้วจะไม่แสดงให้ครู
          เลือก แต่รายการเก่ายังแสดงตามเดิม)
        </p>

        {(types ?? []).map((t) => (
          <form
            key={t.id}
            action={updateType}
            className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-4"
          >
            <input type="hidden" name="id" value={t.id} />
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm text-gray-700">
                ชื่อ{" "}
                {t.is_normal && (
                  <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">
                    เหตุการณ์ปกติ
                  </span>
                )}
              </label>
              <input
                name="name"
                defaultValue={t.name}
                required
                maxLength={60}
                className={input}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm text-gray-700">คำอธิบาย</label>
              <input
                name="description"
                defaultValue={t.description ?? ""}
                maxLength={200}
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-700">ลำดับแสดง</label>
              <input
                name="sort_order"
                type="number"
                defaultValue={t.sort_order}
                className={input}
              />
            </div>
            {t.is_normal ? (
              <p className="self-end text-sm text-gray-500 sm:col-span-2">
                ปิดใช้งานหรือตั้งเป็นร้ายแรงไม่ได้
              </p>
            ) : (
              <div className="flex flex-wrap items-end gap-4 text-sm text-gray-800 sm:col-span-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="is_serious"
                    defaultChecked={t.is_serious}
                  />
                  ร้ายแรง
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="active" defaultChecked={t.active} />
                  เปิดใช้งาน
                </label>
              </div>
            )}
            <button
              type="submit"
              className="rounded-lg border border-blue-600 py-2 font-semibold text-blue-600"
            >
              บันทึก
            </button>
          </form>
        ))}
      </section>
    </div>
  );
}