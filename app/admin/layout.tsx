import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-4 p-4">
          <Link href="/" className="font-bold text-gray-800">
            หน้าหลัก
          </Link>
          <Link href="/admin/classrooms" className="text-blue-600">
            ห้องเรียน
          </Link>
                    <Link href="/admin/students" className="text-blue-600">
            นักเรียน
            
          </Link>
                    <Link href="/admin/teachers" className="text-blue-600">
            ครูและผู้บริหาร
          </Link>
                    <Link href="/admin/duty" className="text-blue-600">
            ครูเวร
          </Link>
          <Link href="/admin/calendar" className="text-blue-600">
            ปฏิทิน
          </Link>
                    <Link href="/admin/situations" className="text-blue-600">
            สถานการณ์เวร
          </Link>
          <Link href="/executive/duty" className="text-blue-600">
            รายงานเวร
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-4">{children}</main>
    </div>
  );
}