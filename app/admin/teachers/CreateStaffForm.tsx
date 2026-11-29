"use client";

import { useActionState } from "react";
import { createStaff, type CreateStaffState } from "./actions";

export default function CreateStaffForm() {
  const [state, formAction, pending] = useActionState<CreateStaffState, FormData>(
    createStaff,
    null
  );

  return (
    <div className="space-y-3">
      <form
        action={formAction}
        className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-3"
      >
        <div>
          <label className="mb-1 block text-sm text-gray-700">ชื่อผู้ใช้ (อังกฤษ)</label>
          <input
            name="username"
            required
            autoCapitalize="none"
            placeholder="เช่น somchai"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">ชื่อ-นามสกุล</label>
          <input
            name="full_name"
            required
            placeholder="เช่น ครูสมชาย ใจดี"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">ประเภทบัญชี</label>
          <select
            name="role"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          >
            <option value="teacher">ครู</option>
            <option value="executive">ผู้บริหาร</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-blue-600 py-2 font-semibold text-white disabled:opacity-50 sm:col-span-3"
        >
          {pending ? "กำลังสร้าง..." : "สร้างบัญชี"}
        </button>
      </form>

      {state?.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
      )}

      {state?.created && (
        <div className="space-y-1 rounded-xl bg-yellow-50 p-4 text-sm text-yellow-900">
          <p className="font-semibold">สร้างบัญชีสำเร็จ จดไว้ทันที (แสดงครั้งเดียว)</p>
          <p>ชื่อ: {state.created.name}</p>
          <p>
            ชื่อผู้ใช้: <span className="font-mono">{state.created.username}</span>
          </p>
          <p>
            รหัสผ่าน: <span className="font-mono">{state.created.password}</span>
          </p>
        </div>
      )}
    </div>
  );
}