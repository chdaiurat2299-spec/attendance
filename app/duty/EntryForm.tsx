"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { saveEntry } from "./actions";

type SType = {
  id: number;
  name: string;
  description: string | null;
  is_normal: boolean;
  is_serious: boolean;
  requires_text: boolean;
};

function Submit({ disabled, label }: { disabled: boolean; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="flex-1 rounded-lg bg-blue-600 py-2 font-semibold text-white disabled:opacity-50"
    >
      {pending ? "กำลังบันทึก..." : label}
    </button>
  );
}

export default function EntryForm({
  date,
  kind,
  types,
  entry,
  cancelHref,
}: {
  date: string;
  kind: "canteen" | "daily";
  types: SType[];
  entry?: { id: number; situationIds: number[]; other: string };
  cancelHref?: string;
}) {
  const [selected, setSelected] = useState<number[]>(entry?.situationIds ?? []);
  const normalIds = types.filter((t) => t.is_normal).map((t) => t.id);

  // ถ้าเลือกสถานการณ์ที่ต้องกรอกรายละเอียด (เช่น "อื่นๆ") จะบังคับกรอก
  const needsText = types.some(
    (t) => selected.includes(t.id) && t.requires_text
  );
  // เวรโรงอาหารมีช่องข้อความไม่บังคับตลอด / เวรประจำวันแสดงช่องเมื่อจำเป็นเท่านั้น
  const showText = kind === "canteen" || needsText;

  function toggle(t: SType) {
    setSelected((prev) => {
      if (prev.includes(t.id)) return prev.filter((x) => x !== t.id);
      if (t.is_normal) return [t.id]; // เลือกปกติ แล้วยกเลิกข้ออื่น
      return [...prev.filter((x) => !normalIds.includes(x)), t.id]; // เลือกข้ออื่น แล้วยกเลิกปกติ
    });
  }

  return (
    <form action={saveEntry} className="space-y-3 rounded-xl bg-white p-4 shadow">
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="kind" value={kind} />
      {entry && <input type="hidden" name="entry_id" value={entry.id} />}

      <p className="text-sm text-gray-600">
        เลือกได้หลายข้อ (เหตุการณ์ปกติเลือกร่วมกับข้ออื่นไม่ได้)
      </p>

      <div className="space-y-2">
        {types.map((t) => (
          <label
            key={t.id}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
              selected.includes(t.id)
                ? "border-blue-600 bg-blue-50"
                : "border-gray-200"
            }`}
          >
            <input
              type="checkbox"
              name="situation"
              value={t.id}
              checked={selected.includes(t.id)}
              onChange={() => toggle(t)}
              className="mt-1 h-5 w-5"
            />
            <span className="text-gray-800">
              <span className="font-semibold">{t.name}</span>
              {t.is_serious && (
                <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                  แจ้งผู้บริหาร
                </span>
              )}
              {t.description && (
                <span className="block text-sm text-gray-500">{t.description}</span>
              )}
            </span>
          </label>
        ))}
      </div>

      {showText && (
        <div>
          <label className="mb-1 block text-sm text-gray-700">
            {needsText ? "ระบุรายละเอียด (จำเป็น)" : "อื่น ๆ (ไม่บังคับ)"}
          </label>
          <textarea
            name="other_text"
            rows={2}
            maxLength={300}
            required={needsText}
            defaultValue={entry?.other ?? ""}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
          />
          <p className="mt-1 text-xs text-gray-400">
            ไม่ต้องระบุชื่อนักเรียน
          </p>
        </div>
      )}

      <div className="flex gap-2">
        <Submit
          disabled={selected.length === 0}
          label={entry ? "บันทึกการแก้ไข" : "เพิ่มรายการ"}
        />
        {cancelHref && (
          <Link
            href={cancelHref}
            className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700"
          >
            ยกเลิก
          </Link>
        )}
      </div>
    </form>
  );
}