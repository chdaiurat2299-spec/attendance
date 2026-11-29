import Link from "next/link";
import PasswordForm from "./PasswordForm";

export default function PasswordPage() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <Link href="/" className="text-sm text-blue-600">
        ← หน้าหลัก
      </Link>
      <h1 className="text-2xl font-bold text-gray-800">เปลี่ยนรหัสผ่าน</h1>
      <PasswordForm />
    </main>
  );
}