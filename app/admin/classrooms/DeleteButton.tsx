"use client";

export default function DeleteButton({ label }: { label: string }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!confirm(`ลบห้อง ${label} ใช่หรือไม่?`)) e.preventDefault();
      }}
      className="rounded-lg border border-red-300 px-3 py-1 text-sm text-red-600"
    >
      ลบ
    </button>
  );
}