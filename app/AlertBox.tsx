import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatThaiDate } from "@/lib/dates";
import { ackAlert, ackAll } from "./alerts/actions";

type Kind = "canteen" | "daily";

type Alert = {
  entry_id: number;
  duty_date: string;
  duty_kind: Kind;
  other_text: string | null;
  situation_ids: number[];
};

const KIND_LABEL: Record<Kind, string> = {
  canteen: "เวรโรงอาหาร",
  daily: "เวรประจำวัน",
};

export default async function AlertBox() {
  const supabase = await createClient();

  const [{ data: alertRows }, { data: typeRows }] = await Promise.all([
    supabase.rpc("duty_serious_alerts"),
    supabase.from("situation_types").select("id, name, is_serious"),
  ]);

  const alerts = (alertRows ?? []) as Alert[];
  if (alerts.length === 0) return null;

  const typeById = new Map(
    ((typeRows ?? []) as { id: number; name: string; is_serious: boolean }[]).map(
      (t) => [t.id, t]
    )
  );

  return (
    <div className="space-y-2 rounded-lg border border-red-300 bg-red-50 p-3 text-left">
      <p className="font-semibold text-red-700">
        ⚠️ เหตุการณ์ร้ายแรงที่ยังไม่รับทราบ ({alerts.length})
      </p>

      {alerts.map((a) => {
        const serious = a.situation_ids
          .map((id) => typeById.get(id))
          .filter((t) => t?.is_serious)
          .map((t) => t!.name);
        return (
          <div
            key={a.entry_id}
            className="space-y-1 rounded-lg bg-white p-2 text-sm text-gray-800"
          >
            <p className="font-semibold">{formatThaiDate(a.duty_date)}</p>
            <p>
              <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                {KIND_LABEL[a.duty_kind] ?? "เวร"}
              </span>
            </p>
            <p className="text-red-700">{serious.join(" · ")}</p>
            {a.other_text && (
              <p className="text-gray-600">
                {a.duty_kind === "daily" ? "รายละเอียด" : "อื่น ๆ"}: {a.other_text}
              </p>
            )}
            <div className="flex items-center justify-between pt-1">
              <Link
                href={`/executive/duty?kind=${a.duty_kind}&month=${a.duty_date.slice(0, 7)}`}
                className="text-blue-600"
              >
                ดูรายงาน
              </Link>
              <form action={ackAlert}>
                <input type="hidden" name="entry_id" value={a.entry_id} />
                <button className="rounded bg-red-600 px-3 py-1 text-white">
                  รับทราบ
                </button>
              </form>
            </div>
          </div>
        );
      })}

      {alerts.length > 1 && (
        <form action={ackAll}>
          <button className="w-full rounded border border-red-600 py-1 text-sm font-semibold text-red-700">
            รับทราบทั้งหมด
          </button>
        </form>
      )}
    </div>
  );
}