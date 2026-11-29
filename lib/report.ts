export type Range = "term1" | "term2" | "year";

// เดือน พ.ค.-ต.ค. = ภาคเรียน 1, เดือนอื่น = ภาคเรียน 2
export function defaultRange(today: string): Range {
  const m = Number(today.slice(5, 7));
  return m >= 5 && m <= 10 ? "term1" : "term2";
}

// schoolYearBE = ปีการศึกษา พ.ศ. (เช่น 2569 -> เริ่มพฤษภาคม ค.ศ. 2026)
export function rangeBounds(schoolYearBE: number, range: Range) {
  const y = schoolYearBE - 543;
  if (range === "term1") return { from: `${y}-05-01`, to: `${y}-10-31` };
  if (range === "term2") return { from: `${y}-11-01`, to: `${y + 1}-04-30` };
  return { from: `${y}-05-01`, to: `${y + 1}-04-30` };
}