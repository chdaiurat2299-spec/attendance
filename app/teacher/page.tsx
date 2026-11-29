import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";

export default async function TeacherHome() {
  const { supabase, user } = await requireTeacher();

  const { data: rows } = await supabase
    .from("classroom_teachers")
    .select("classroom_id, classrooms(name, school_year)")
    .eq("teacher_id", user.id)
    .eq("type", "homeroom");

  const rooms = (rows ?? []).map((r) => {
    const c = r.classrooms as unknown as {
      name: string;
      school_year: number;
    } | null;
    return { id: r.classroom_id, name: c?.name ?? "-", year: c?.school_year };
  });

  if (rooms.length === 1) redirect(`/teacher/${rooms[0].id}`);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/" className="text-sm text-blue-600">
        ← หน้าหลัก
      </Link>
      <h1 className="text-2xl font-bold text-gray-800">เช็คชื่อนักเรียน</h1>

      {rooms.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-gray-600 shadow">
          คุณยังไม่ได้ถูกกำหนดเป็นครูประจำชั้นของห้องใด ให้แจ้งแอดมินกำหนดให้ก่อน
        </p>
      ) : (
        <div className="space-y-2">
          {rooms.map((r) => (
            <Link
              key={r.id}
              href={`/teacher/${r.id}`}
              className="block rounded-xl bg-white p-4 font-semibold text-gray-800 shadow"
            >
              {r.name}{" "}
              <span className="text-sm font-normal text-gray-500">
                (ปีการศึกษา {r.year})
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}