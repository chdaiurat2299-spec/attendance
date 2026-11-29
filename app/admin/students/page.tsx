import { requireAdmin } from "@/lib/auth";
import ImportForm from "./ImportForm";

export default async function StudentsPage() {
  const { supabase } = await requireAdmin();

  const { data: students } = await supabase
    .from("students")
    .select("id, student_code, full_name, classrooms(name)")
    .order("student_code")
    .limit(500);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">จัดการนักเรียน</h1>

      <div className="space-y-2 rounded-xl bg-white p-4 text-sm text-gray-700 shadow">
        <p className="font-semibold">วิธีเตรียมไฟล์</p>
        <p>
          ใน Excel ใช้ 3 คอลัมน์ แถวแรกเป็นหัวตาราง จากนั้นบันทึกเป็น{" "}
          <b>CSV UTF-8 (Comma delimited)</b> (ถ้าไม่เลือก UTF-8 ภาษาไทยจะเพี้ยน)
        </p>
        <pre className="overflow-x-auto rounded bg-gray-100 p-2">
{`student_code,full_name,classroom
12345,เด็กชายสมชาย ใจดี,ม.1/1
12346,เด็กหญิงสมหญิง รักเรียน,ม.1/1`}
        </pre>
        <p>
          ชื่อห้องต้องตรงกับที่สร้างไว้ในหน้า "ห้องเรียน" เป๊ะ ๆ และนำเข้าได้ไม่เกิน
          100 คนต่อครั้ง
        </p>
      </div>

      <ImportForm />

      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-gray-800">
          นักเรียนในระบบ ({students?.length ?? 0} คน)
        </h2>
        <div className="overflow-x-auto rounded-xl bg-white shadow">
          <table className="w-full text-left text-sm text-gray-800">
            <thead>
              <tr className="border-b">
                <th className="p-3">รหัส</th>
                <th className="p-3">ชื่อ</th>
                <th className="p-3">ห้อง</th>
              </tr>
            </thead>
            <tbody>
              {(students ?? []).map((s) => (
                <tr key={s.id} className="border-b">
                  <td className="p-3">{s.student_code}</td>
                  <td className="p-3">{s.full_name}</td>
                  <td className="p-3">
                    {(s.classrooms as unknown as { name: string } | null)?.name ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}