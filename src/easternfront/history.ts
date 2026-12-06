export type Point = [number, number];
export interface Evidence {
  source: string;
  locator: string;
  grade: string;
  estimate?: boolean;
  uncertainty?: "estimate" | "unconfirmed";
  note?: string;
}
export interface DatedEvidence extends Evidence {
  date: string;
}
export interface Observation extends DatedEvidence {
  point: Point;
  place: string;
}
export interface Strength extends DatedEvidence {
  name: string;
  value: number;
  kind: string;
  dateBasis?: "reference";
}
export interface UnitTermination extends DatedEvidence {
  status: "destroyed" | "disbanded" | "withdrawn" | "sunk";
  administrativeEnd?: DatedEvidence;
}
export interface Unit extends DatedEvidence {
  id: string;
  name: string;
  parent?: string;
  country: string;
  level: string;
  role: string;
  observations?: Observation[];
  strength?: Strength[];
  supply?: (DatedEvidence & { detail: string })[];
  termination?: UnitTermination;
  changes?: (DatedEvidence & { name?: string; parent?: string; detail: string })[];
}
export interface Campaign extends DatedEvidence {
  id: string;
  title: string;
  detail: string;
  point: Point;
  place: string;
  units?: string[];
}
export interface Commander extends Evidence {
  unit: string;
  name: string;
  rank: string;
  start: string;
  end?: string;
  bio: string;
  photo?: string;
  photoSource?: string;
  photoCredit?: string;
}
export interface Source {
  id: string;
  title: string;
  url: string;
  kind: string;
  note: string;
}
export interface Loss {
  id: string;
  start: string;
  end: string;
  country: string;
  campaign: string;
  level: string;
  category: string;
  unit?: string;
  metric: string;
  basis: string;
  period?: "monthly";
  count: string;
  source: string;
  locator: string;
  grade: string;
  estimate: string;
  note: string;
}

const day = 86_400_000;
export const firstDate = "1941-06-22";
export const lastDate = "1942-01-07";
export const dayAt = (date: string) => (Date.parse(date) - Date.parse(firstDate)) / day;
export const lastDay = dayAt(lastDate);
export function dateAt(offset: number) {
  const clamped = Math.max(0, Math.min(lastDay, offset));
  return new Date(Date.parse(firstDate) + clamped * day).toISOString().slice(0, 10);
}

export function lastRecord<T extends { date: string }>(
  records: T[] | undefined,
  date: string,
) {
  return records?.reduce<T | undefined>(
    (latest, record) =>
      record.date <= date && (!latest || record.date >= latest.date) ? record : latest,
    undefined,
  );
}

export const evidenceGrades: Record<string, string> = {
  A: "一手档案",
  B: "可靠研究",
  C: "估计",
  U: "未证实或有争议",
};

export function evidenceUncertainty(record: Evidence) {
  if (record.uncertainty) return record.uncertainty;
  if (record.grade === "U") return "unconfirmed";
  if (record.estimate || record.grade === "C") return "estimate";
}

export function strengthAsOf(records: Strength[] | undefined, date: string) {
  const eligible = (records ?? []).filter((record) => record.date <= date);
  const byMetric = new Map<string, Strength>();
  const weight = (record: Strength) => {
    const uncertainty = evidenceUncertainty(record);
    return uncertainty === "unconfirmed" ? 0 : uncertainty === "estimate" ? 1 : 2;
  };
  for (const record of eligible) {
    const key = record.kind + ":" + record.name;
    const previous = byMetric.get(key);
    if (
      !previous ||
      weight(record) > weight(previous) ||
      (weight(record) === weight(previous) &&
        (record.date > previous.date ||
          (record.date === previous.date && record.grade < previous.grade)))
    ) {
      byMetric.set(key, record);
    }
  }
  const current = [...byMetric.values()];
  const main = new Set(current);
  const archive = eligible
    .filter((item) => !main.has(item))
    .sort(
      (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, "zh-CN"),
    );
  return { current, archive };
}

export const unitTerminationLabel: Record<UnitTermination["status"], string> = {
  destroyed: "被歼",
  sunk: "沉没",
  disbanded: "撤销编制",
  withdrawn: "调离东线",
};

export function terminationGlyph(status: UnitTermination["status"]) {
  return status === "withdrawn" ? "↗" : "×";
}

export function terminationAt(unit: Unit | undefined, date: string) {
  const record = unit?.termination;
  if (record && record.date <= date) return record;
}

type LossFilters = Partial<
  Pick<Loss, "country" | "campaign" | "level" | "unit" | "category" | "metric" | "basis">
>;
export function visibleLosses(
  rows: Loss[],
  end: string,
  filters: LossFilters,
  start = firstDate,
) {
  return rows.filter(
    (row) =>
      row.start >= start &&
      row.end <= end &&
      Object.entries(filters).every(
        ([key, value]) => !value || row[key as keyof LossFilters] === value,
      ),
  );
}

export function groupLossSeries(rows: readonly Loss[]) {
  const groups = new Map<string, [Loss, ...Loss[]]>();
  for (const row of rows) {
    const key = JSON.stringify([
      row.country,
      row.campaign,
      row.level,
      row.unit,
      row.category,
      row.metric,
      row.basis,
      row.source,
      row.period,
      row.period === "monthly" ? undefined : row.start,
    ]);
    const series = groups.get(key);
    if (series) series.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()].map((series) =>
    series.sort((a, b) => a.end.localeCompare(b.end)),
  );
}

export function unitAt(unit: Unit, date: string) {
  const changes = (unit.changes ?? []).filter((change) => change.date <= date).reverse();
  const reassignment = changes.find((change) => change.parent !== undefined);
  return {
    ...unit,
    name: changes.find((change) => change.name)?.name ?? unit.name,
    parent: reassignment ? reassignment.parent || undefined : unit.parent,
  };
}

export const echelon: Record<string, string> = {
  集团军群: "24",
  方面军: "24",
  集团军: "23",
  装甲集群: "23",
  军区: "18",
  航空队: "17",
  舰队: "18",
  舰艇: "00",
  防御区: "17",
  军: "22",
  师: "21",
  旅: "18",
  团: "17",
  营: "16",
};
export function symbolCode(unit: Unit) {
  const identity = unit.country === "苏联" ? "6" : "3";
  if (unit.role === "航空兵") return `100${identity}0100001101000000`;
  if (unit.role === "海军" && ["舰队", "舰艇"].includes(unit.level))
    return `100${identity}3000001202000000`;
  const entity =
    unit.role.includes("装甲") || unit.role.includes("机械化") ? "120500" : "121100";
  return (
    "10" + "0" + identity + "10" + "00" + (echelon[unit.level] ?? "00") + entity + "0000"
  );
}
