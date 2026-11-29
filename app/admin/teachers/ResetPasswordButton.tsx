"use client";

import { useActionState } from "react";
import { resetPassword, type ResetState } from "./actions";

export default function ResetPasswordButton({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const [state, formAction, pending] = useActionState<ResetState, FormData>(
    resetPassword,
    null
  );

  return (
    <div className="space-y-1">
      <form action={formAction}>
        <input type="hidden" name="user_id" value={userId} />
        <button
          type="submit"
          disabled={pending}
          onClick={(e) => {
            if (!confirm(`รีเซ็ตรหัสผ่านของ ${name} ใช่หรือไม่? รหัสเดิมจะใช้ไม่ได้ทันที`))
              e.preventDefault();
          }}
          className="rounded-lg border border-gray-300 px-3 py-1 text-sm text-gray-700 disabled:opacity-50"
        >
          {pending ? "กำลังรีเซ็ต..." : "รีเซ็ตรหัสผ่าน"}
        </button>
      </form>
      {state?.password && (
        <p className="rounded bg-yellow-50 p-2 text-sm text-yellow-900">
          รหัสใหม่ (แสดงครั้งเดียว):{" "}
          <span className="font-mono">{state.password}</span>
        </p>
      )}
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
    </div>
  );
}