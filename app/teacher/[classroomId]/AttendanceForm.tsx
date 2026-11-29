"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { saveAttendance } from "./actions";

type Status = "present" | "late" | "absent" | "leave";
type Student = { id: number; code: string; name: string };

const OPTIONS: { value: Status; label: string; active: string }[] = [
  { value: "present", label: "มา", active: "border-green-600 bg-green-600 text-white" },
  { value: "late", label: "สาย", active: "border-yellow-500 bg-yellow-500 text-white" },
  { value: "absent", label: "ขาด", active: "border-red-600 bg-red-600 text-white" },
  { value: "leave", label: "ลา", active: "border-blue-600 bg-blue-600 text-white" },
];

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white disabled:opacity-50"
    >
      {pending ? "กำลังบันทึก..." : "บันทึกการเช็คชื่อ"}
    </button>
  );
}

export default function AttendanceForm({
  classroomId,
  students,
  initial,
  sessionExists,
}: {
  classroomId: number;
  students: Student[];
  initial: Record<number, Status | null>;
  sessionExists: boolean;
}) {
  const [statuses, setStatuses] = useState<Record<number, Status | null>>(initial);

  const options = sessionExists
    ? OPTIONS
    : OPTIONS.filter((o) => o.value !== "late");
  const gridCols = sessionExists ? "grid-cols-4" : "grid-cols-3";

  const marked = students.filter((s) => statuses[s.id]).length;
  const count = (st: Status) =>
    students.filter((s) => statuses[s.id] === st).length;

  function setAllPresent() {
    const next: Record<number, Status | null> = {};
    students.forEach((s) => (next[s.id] = "present"));
    setStatuses(next);
  }

  return (
    <form action={saveAttendance} className="space-y-3">
      <input type="hidden" name="classroom_id" value={classroomId} />
      {students.map(
        (s) =>
          statuses[s.id] && (
            <input
              key={s.id}
              type="hidden"
              name={`s_${s.id}`}
              value={statuses[s.id] as string}
            />
          )
      )}

      {!sessionExists && (
        <button
          type="button"
          onClick={setAllPresent}
          className="w-full rounded-lg border border-green-600 py-2 font-semibold text-green-700"
        >
          มาทั้งหมด (แล้วแก้เฉพาะคนที่ขาด/ลา)
        </button>
      )}

      <div className="space-y-2">
        {students.map((s, i) => (
          <div key={s.id} className="rounded-xl bg-white p-3 shadow">
            <p className="mb-2 text-gray-800">
              <span className="text-gray-400">{i + 1}.</span> {s.name}{" "}
              <span className="text-sm text-gray-500">({s.code})</span>
            </p>
            <div className={`grid ${gridCols} gap-2`}>
              {options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setStatuses((p) => ({ ...p, [s.id]: o.value }))}
                  className={`rounded-lg border py-2 text-sm font-semibold ${
                    statuses[s.id] === o.value
                      ? o.active
                      : "border-gray-300 bg-white text-gray-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="sticky bottom-0 -mx-4 border-t bg-white p-3 shadow-lg">
        <p className="mb-2 text-center text-sm text-gray-700">
          เลือกแล้ว {marked}/{students.length} · มา {count("present")} · สาย{" "}
          {count("late")} · ขาด {count("absent")} · ลา {count("leave")}
        </p>
        <SubmitButton disabled={marked < students.length} />
      </div>
    </form>
  );
}