import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayBangkok } from "@/lib/dates";
import AlertBox from "./AlertBox";

const roleLabel: Record<string, string> = {
  admin: "แอดมิน",
  teacher: "ครู",
  executive: "ผู้บริหาร",
  student: "นักเรียน",
};

const primary =
  "block rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white";
const secondary =
  "block rounded-lg border border-blue-600 px-4 py-2 font-semibold text-blue-600";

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

  // แถบเตือนครูเวร
  // แถบเตือนครูเวร
  let dutyReminder: string | null = null;
  if (profile?.role === "teacher") {
    const today = todayBangkok();
    const { data: onDuty } = await supabase.rpc("is_on_duty", { d: today });
    if (onDuty === true) {
      const [{ data: menu }, canteen, daily] = await Promise.all([
        supabase
          .from("duty_days")
          .select("duty_date")
          .eq("duty_date", today)
          .maybeSingle(),
        supabase
          .from("duty_entries")
          .select("id", { count: "exact", head: true })
          .eq("duty_date", today)
          .eq("duty_kind", "canteen"),
        supabase
          .from("duty_entries")
          .select("id", { count: "exact", head: true })
          .eq("duty_date", today)
          .eq("duty_kind", "daily"),
      ]);

      const missing: string[] = [];
      if (!menu) missing.push("เมนูโรงอาหาร");
      if (!canteen.count) missing.push("สถานการณ์เวรโรงอาหาร");
      if (!daily.count) missing.push("เวรประจำวัน");
      if (missing.length > 0)
        dutyReminder = `วันนี้คุณมีเวร ยังไม่ได้บันทึก: ${missing.join(", ")}`;
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-xl bg-white p-6 text-center shadow">
        <h1 className="text-xl font-bold text-gray-800">เข้าสู่ระบบสำเร็จ ✅</h1>
        {profile ? (
          <p className="text-gray-700">
            สวัสดี {profile.full_name} ({roleLabel[profile.role] ?? profile.role})
          </p>
        ) : (
          <p className="text-red-600">ไม่พบข้อมูลโปรไฟล์ของบัญชีนี้</p>
        )}
                {(profile?.role === "executive" || profile?.role === "admin") && (
          <AlertBox />
        )}
        {dutyReminder && (
          <Link
            href="/duty"
            className="block rounded-lg bg-yellow-50 p-3 text-sm font-semibold text-yellow-800"
          >
            ⚠️ {dutyReminder} แตะเพื่อบันทึก
          </Link>
        )}

        {profile?.role === "admin" && (
          <>
            <Link href="/admin/classrooms" className={primary}>
              ห้องเรียน
            </Link>
            <Link href="/admin/students" className={secondary}>
              นักเรียน
            </Link>
            <Link href="/admin/teachers" className={secondary}>
              ครูและผู้บริหาร
            </Link>
            <Link href="/executive" className={secondary}>
              ภาพรวมทั้งโรงเรียน
            </Link>
            <Link href="/admin/duty" className={secondary}>
              กำหนดครูเวร
            </Link>
            <Link href="/admin/calendar" className={secondary}>
              ปฏิทินโรงเรียน
            </Link>
            <Link href="/admin/situations" className={secondary}>
              ประเภทสถานการณ์เวร
            </Link>
            <Link href="/duty" className={secondary}>
              บันทึกเวร (ดู/แก้ไขย้อนหลัง)
            </Link>
                        <Link href="/executive/duty" className={secondary}>
              รายงานบันทึกเวรประจำวันและโรงอาหาร
            </Link>
          </>
        )}

        {profile?.role === "teacher" && (
          <>
            <Link href="/teacher/today" className={primary}>
              สถานะการมาเรียนวันนี้
            </Link>
            <Link href="/teacher" className={secondary}>
              เช็คชื่อ (ครูประจำชั้น)
            </Link>
            <Link href="/duty" className={secondary}>
              บันทึกเวรโรงอาหาร
            </Link>
          </>
        )}

        {profile?.role === "student" && (
          <Link href="/student" className={primary}>
            ดูการมาเรียนของฉัน
          </Link>
        )}

                {profile?.role === "executive" && (
          <>
            <Link href="/executive" className={primary}>
              ภาพรวมทั้งโรงเรียน
            </Link>
            <Link href="/executive/duty" className={secondary}>
              รายงานบันทึกเวรประจำวันและโรงอาหาร
            </Link>
          </>
        )}

        <Link
          href="/account/password"
          className="block text-sm text-gray-500 underline"
        >
          เปลี่ยนรหัสผ่าน
        </Link>

        <form action="/logout" method="post">
          <button className="rounded-lg bg-gray-800 px-4 py-2 text-white">
            ออกจากระบบ
          </button>
        </form>
      </div>
    </main>
  );
}