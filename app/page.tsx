import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const roleLabel: Record<string, string> = {
  admin: "แอดมิน",
  teacher: "ครู",
  executive: "ผู้บริหาร",
  student: "นักเรียน",
};

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user!.id)
    .single();

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-center shadow">
        <h1 className="text-xl font-bold text-gray-800">เข้าสู่ระบบสำเร็จ ✅</h1>
        {profile ? (
          <p className="text-gray-700">
            สวัสดี {profile.full_name} ({roleLabel[profile.role] ?? profile.role})
          </p>
        ) : (
          <p className="text-red-600">ไม่พบข้อมูลโปรไฟล์ของบัญชีนี้</p>
        )}

        {profile?.role === "admin" && (
          <Link
            href="/admin/classrooms"
            className="block rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white"
          >
            จัดการห้องเรียน
          </Link>
        )}

        <form action="/logout" method="post">
          <button className="rounded-lg bg-gray-800 px-4 py-2 text-white">
            ออกจากระบบ
          </button>
        </form>
      </div>
    </main>
  );
}