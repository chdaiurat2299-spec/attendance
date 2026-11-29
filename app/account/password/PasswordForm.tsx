"use client";

import { useActionState } from "react";
import { changePassword, type PasswordState } from "./actions";

const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900";

export default function PasswordForm() {
  const [state, formAction, pending] = useActionState<PasswordState, FormData>(
    changePassword,
    null
  );

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-xl bg-white p-4 shadow"
    >
      <div>
        <label className="mb-1 block text-sm text-gray-700">รหัสผ่านปัจจุบัน</label>
        <input
          type="password"
          name="current"
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-gray-700">
          รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)
        </label>
        <input
          type="password"
          name="next"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-gray-700">
          ยืนยันรหัสผ่านใหม่
        </label>
        <input
          type="password"
          name="confirm"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.success && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          เปลี่ยนรหัสผ่านเรียบร้อยแล้ว ✅ ครั้งต่อไปให้ใช้รหัสใหม่
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-blue-600 py-2 font-semibold text-white disabled:opacity-50"
      >
        {pending ? "กำลังบันทึก..." : "เปลี่ยนรหัสผ่าน"}
      </button>
    </form>
  );
}