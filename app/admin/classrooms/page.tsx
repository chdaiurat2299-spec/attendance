import { requireAdmin } from "@/lib/auth";
import { createClassroom, deleteClassroom } from "./actions";
import DeleteButton from "./DeleteButton";

export default async function ClassroomsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const { error } = await searchParams;

  const { data: classrooms } = await supabase
    .from("classrooms")
    .select("id, name, grade_level, school_year")
    .order("school_year", { ascending: false })
    .order("name");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">จัดการห้องเรียน</h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <form
        action={createClassroom}
        className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-4"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm text-gray-700">ชื่อห้อง</label>
          <input
            name="name"
            required
            placeholder="เช่น ม.1/1"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">ระดับชั้น</label>
          <input
            name="grade_level"
            type="number"
            min={1}
            placeholder="เช่น 1"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">
            ปีการศึกษา (พ.ศ.)
          </label>
          <input
            name="school_year"
            type="number"
            required
            defaultValue={2569}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-blue-600 py-2 font-semibold text-white sm:col-span-4"
        >
          เพิ่มห้องเรียน
        </button>
      </form>

      <div className="space-y-2">
        {classrooms && classrooms.length > 0 ? (
          classrooms.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl bg-white p-4 shadow"
            >
              <div>
                <p className="font-semibold text-gray-800">{c.name}</p>
                <p className="text-sm text-gray-500">
                  ปีการศึกษา {c.school_year}
                  {c.grade_level ? ` · ระดับชั้น ${c.grade_level}` : ""}
                </p>
              </div>
              <form action={deleteClassroom}>
                <input type="hidden" name="id" value={c.id} />
                <DeleteButton label={c.name} />
              </form>
            </div>
          ))
        ) : (
          <p className="text-gray-500">ยังไม่มีห้องเรียน เพิ่มห้องแรกด้านบนได้เลย</p>
        )}
      </div>
    </div>
  );
}