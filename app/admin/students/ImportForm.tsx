"use client";

import { useActionState } from "react";
import { importStudents, type ImportResult } from "./actions";

function downloadCsv(rows: NonNullable<ImportResult>["created"]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const body = rows
    .map((r) => [r.code, r.name, r.classroom, r.password].map(esc).join(","))
    .join("\n");
  const blob = new Blob(
    ["\uFEFFstudent_code,full_name,classroom,password\n" + body],
    { type: "text/csv;charset=utf-8" }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "student-passwords.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function ImportForm() {
  const [state, formAction, pending] = useActionState<ImportResult, FormData>(
    importStudents,
    null
  );

  return (
    <div className="space-y-4">
      <form
        action={formAction}
        className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-3"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm text-gray-700">
            ไฟล์ CSV (UTF-8)
          </label>
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="w-full text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">
            ปีการศึกษา (พ.ศ.)
          </label>
          <input
            name="school_year"
            type="number"
            defaultValue={2569}
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-blue-600 py-2 font-semibold text-white disabled:opacity-50 sm:col-span-3"
        >
          {pending ? "กำลังนำเข้า (อย่าปิดหน้านี้)..." : "นำเข้านักเรียน"}
        </button>
      </form>

      {state?.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
      )}

      {state && state.created.length > 0 && (
        <div className="space-y-3 rounded-xl bg-white p-4 shadow">
          <p className="font-semibold text-gray-800">
            สร้างบัญชีสำเร็จ {state.created.length} คน
          </p>
          <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
            รหัสผ่านด้านล่างแสดงครั้งเดียวเท่านั้น (ระบบไม่เก็บไว้ในรูปที่อ่านได้) กด
            ดาวน์โหลดเก็บไว้ทันที แจกให้นักเรียนเป็นการส่วนตัว แล้วลบไฟล์ทิ้งเมื่อแจกเสร็จ
          </p>
          <button
            type="button"
            onClick={() => downloadCsv(state.created)}
            className="rounded-lg bg-gray-800 px-4 py-2 text-white"
          >
            ดาวน์โหลดรายชื่อและรหัสผ่าน (CSV)
          </button>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-800">
              <thead>
                <tr className="border-b">
                  <th className="p-2">รหัส</th>
                  <th className="p-2">ชื่อ</th>
                  <th className="p-2">ห้อง</th>
                  <th className="p-2">รหัสผ่าน</th>
                </tr>
              </thead>
              <tbody>
                {state.created.map((r) => (
                  <tr key={r.code} className="border-b">
                    <td className="p-2">{r.code}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.classroom}</td>
                    <td className="p-2 font-mono">{r.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {state && state.skipped.length > 0 && (
        <div className="space-y-2 rounded-xl bg-red-50 p-4">
          <p className="font-semibold text-red-700">
            ข้ามไป {state.skipped.length} แถว
          </p>
          <ul className="list-disc pl-5 text-sm text-red-700">
            {state.skipped.map((s, i) => (
              <li key={i}>
                แถวที่ {s.line} {s.code && `(${s.code})`}: {s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}