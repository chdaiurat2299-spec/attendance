"use client";

export default function DeleteEntryButton() {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!confirm("ลบรายการนี้ใช่หรือไม่?")) e.preventDefault();
      }}
      className="text-sm text-red-600"
    >
      ลบ
    </button>
  );
}