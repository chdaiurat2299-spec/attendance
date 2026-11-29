import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { assignTeacher, removeAssignment } from "./actions";
import CreateStaffForm from "./CreateStaffForm";
import ResetPasswordButton from "./ResetPasswordButton";

const roleLabel: Record<string, string> = {
  teacher: "ครู",
  executive: "ผู้บริหาร",
};
const typeLabel: Record<string, string> = {
  homeroom: "ครูประจำชั้น",
  subject: "ครูผู้สอน",
};

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const { error } = await searchParams;
  const admin = createAdminClient();

  const [{ data: staff }, { data: classrooms }, { data: assignments }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, role")
        .in("role", ["teacher", "executive"])
        .order("full_name"),
      supabase
        .from("classrooms")
        .select("id, name, school_year")
        .order("school_year", { ascending: false })
        .order("name"),
      supabase.from("classroom_teachers").select("classroom_id, teacher_id, type"),
    ]);

  // ชื่อผู้ใช้ (ส่วนหน้า @school.local) ไว้ให้แอดมินดูเวลาครูลืม
  const usernames = new Map<string, string>();
  await Promise.all(
    (staff ?? []).map(async (s) => {
      const { data } = await admin.auth.admin.getUserById(s.id);
      const email = data.user?.email ?? "";
      usernames.set(s.id, email.replace("@school.local", ""));
    })
  );

  const teachers = (staff ?? []).filter((s) => s.role === "teacher");
  const teacherName = new Map((staff ?? []).map((s) => [s.id, s.full_name]));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-800">ครูและผู้บริหาร</h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">เพิ่มบัญชี</h2>
        <CreateStaffForm />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">
          รายชื่อ ({staff?.length ?? 0} คน)
        </h2>
        {(staff ?? []).length === 0 && (
          <p className="text-gray-500">ยังไม่มีครูหรือผู้บริหารในระบบ</p>
        )}
        {(staff ?? []).map((s) => (
          <div
            key={s.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-white p-4 shadow"
          >
            <div>
              <p className="font-semibold text-gray-800">{s.full_name}</p>
              <p className="text-sm text-gray-500">
                {roleLabel[s.role]} · ชื่อผู้ใช้: {usernames.get(s.id)}
              </p>
            </div>
            <ResetPasswordButton userId={s.id} name={s.full_name} />
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-800">กำหนดครูให้ห้องเรียน</h2>

        {teachers.length === 0 || (classrooms ?? []).length === 0 ? (
          <p className="text-gray-500">
            ต้องมีทั้งห้องเรียนและบัญชีครูอย่างน้อยอย่างละ 1 ก่อน
          </p>
        ) : (
          <form
            action={assignTeacher}
            className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-4"
          >
            <select
              name="classroom_id"
              required
              className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            >
              {(classrooms ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.school_year})
                </option>
              ))}
            </select>
            <select
              name="teacher_id"
              required
              className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <select
              name="type"
              className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            >
              <option value="homeroom">ครูประจำชั้น</option>
              <option value="subject">ครูผู้สอน</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 py-2 font-semibold text-white"
            >
              กำหนด
            </button>
          </form>
        )}

        <div className="space-y-2">
          {(classrooms ?? []).map((c) => {
            const rows = (assignments ?? []).filter((a) => a.classroom_id === c.id);
            return (
              <div key={c.id} className="rounded-xl bg-white p-4 shadow">
                <p className="font-semibold text-gray-800">
                  {c.name}{" "}
                  <span className="text-sm font-normal text-gray-500">
                    ({c.school_year})
                  </span>
                </p>
                {rows.length === 0 ? (
                  <p className="text-sm text-gray-400">ยังไม่ได้กำหนดครู</p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {rows.map((a) => (
                      <li
                        key={`${a.teacher_id}-${a.type}`}
                        className="flex items-center justify-between text-sm text-gray-800"
                      >
                        <span>
                          {teacherName.get(a.teacher_id) ?? "-"} ·{" "}
                          <span className="text-gray-500">{typeLabel[a.type]}</span>
                        </span>
                        <form action={removeAssignment}>
                          <input type="hidden" name="classroom_id" value={c.id} />
                          <input type="hidden" name="teacher_id" value={a.teacher_id} />
                          <input type="hidden" name="type" value={a.type} />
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
      </section>
    </div>
  );
}