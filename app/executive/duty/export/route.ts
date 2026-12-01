import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatThaiTime, todayBangkok } from "@/lib/dates";
import { isMonth, monthBounds } from "@/lib/month";

type EntryRow = {
  entry_id: number;
  duty_date: string;
  other_text: string | null;
  created_at: string;
  situation_ids: number[];
};
type MenuRow = {
  duty_date: string;
  main_food: string;
  snack: string | null;
  fruit: string | null;
};

// กันสูตร Excel (ข้อความที่ขึ้นต้นด้วย = + - @) และครอบด้วยเครื่องหมายคำพูด
function cell(value: string | null | undefined): string {
  let s = value ?? "";
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!profile || (profile.role !== "executive" && profile.role !== "admin"))
    return new NextResponse("Forbidden", { status: 403 });

  const params = request.nextUrl.searchParams;
  const monthParam = params.get("month") ?? "";
  const month = isMonth(monthParam) ? monthParam : todayBangkok().slice(0, 7);
  const typeNum = Number(params.get("type"));
  const typeId = Number.isInteger(typeNum) && typeNum > 0 ? typeNum : null;
  const { from, to } = monthBounds(month);

  const [entriesRes, menuRes, typesRes] = await Promise.all([
    supabase.rpc("duty_report_entries", { p_from: from, p_to: to }),
    supabase.rpc("duty_report_menu", { p_from: from, p_to: to }),
    supabase.from("situation_types").select("id, name"),
  ]);

  const entries = (entriesRes.data ?? []) as EntryRow[];
  const menu = (menuRes.data ?? []) as MenuRow[];
  const typeName = new Map(
    ((typesRes.data ?? []) as { id: number; name: string }[]).map((t) => [t.id, t.name])
  );

  const entriesBy = new Map<string, EntryRow[]>();
  for (const e of entries) {
    const list = entriesBy.get(e.duty_date) ?? [];
    list.push(e);
    entriesBy.set(e.duty_date, list);
  }
  const menuBy = new Map(menu.map((m) => [m.duty_date, m]));
  const dates = [...new Set([...entriesBy.keys(), ...menuBy.keys()])].sort();

  const lines: string[] = [
    ["วันที่", "สถานการณ์", "อื่นๆ", "เวลาบันทึก", "อาหาร", "ขนม", "ผลไม้"]
      .map(cell)
      .join(","),
  ];

  for (const date of dates) {
    const m = menuBy.get(date);
    const list = (entriesBy.get(date) ?? []).filter((e) =>
      typeId === null ? true : e.situation_ids.includes(typeId)
    );
    if (typeId !== null && list.length === 0) continue;

    const menuCols = [m?.main_food, m?.snack, m?.fruit];
    if (list.length === 0) {
      lines.push([date, "", "", "", ...menuCols].map(cell).join(","));
      continue;
    }
    for (const e of list) {
      lines.push(
        [
          date,
          e.situation_ids.map((id) => typeName.get(id) ?? `#${id}`).join(" | "),
          e.other_text,
          formatThaiTime(e.created_at),
          ...menuCols,
        ]
          .map(cell)
          .join(",")
      );
    }
  }

  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="duty-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}