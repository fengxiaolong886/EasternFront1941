import type { Evidence, Unit } from "./history";

export type FrontFrame = Evidence & {
  id: string;
  date: string;
  title: string;
  mapUrl?: string;
  geometry: GeoJSON.MultiLineString;
};

export function frontForDate<T extends { date: string }>(
  frames: readonly T[],
  date: string,
): {
  current?: T;
  previous?: T;
} {
  const nextIndex = frames.findIndex((frame) => frame.date > date);
  const index = (nextIndex < 0 ? frames.length : nextIndex) - 1;
  if (index < 0) return {};
  return index === 0
    ? { current: frames[index] }
    : { current: frames[index], previous: frames[index - 1] };
}

export function nextFrontDate(frames: readonly { date: string }[], date: string) {
  return frames.find((frame) => frame.date > date)?.date;
}

const echelonPriorities: Record<string, number> = {
  集团军群: 5,
  方面军: 5,
  军区: 5,
  航空队: 4,
  舰队: 4,
  防御区: 3,
  舰艇: 2,
  装甲集群: 4,
  集团军: 4,
  军: 3,
  师: 2,
  旅: 1.5,
  团: 1,
  营: 0,
};

export function echelonPriority(level: string) {
  return echelonPriorities[level] ?? 0;
}
const headquarters: Record<string, string> = {
  北方集团军群: "北方",
  中央集团军群: "中央",
  南方集团军群: "南方",
  西北方面军: "西北",
  西方面军: "西方",
  西南方面军: "西南",
  南方面军: "南方",
  列宁格勒方面军: "列宁",
  加里宁方面军: "加里宁",
  沃尔霍夫方面军: "沃尔霍夫",
  红旗波罗的海舰队: "波罗的海",
  黑海舰队: "黑海",
  平斯克区舰队: "平斯克",
  西北方面军航空兵: "西北",
  西方面军航空兵: "西方",
  西南方面军航空兵: "西南",
  喀琅施塔得海军要塞: "喀琅施塔得",
};

export function unitBadge(unit: Pick<Unit, "name" | "role" | "level" | "country">) {
  const number = unit.name.match(/^第(\d+)/)?.[1];
  const role = () => {
    if (unit.role === "航空兵") return "aviation";
    if (unit.role === "海军") return "naval";
    if (unit.role.includes("装甲")) return "armour";
    if (/机械化|摩托化/.test(unit.role)) return "mobile";
    if (unit.role.includes("步兵")) return "infantry";
    if (unit.role === "骑兵") return "cavalry";
    if (unit.role === "空降") return "airborne";
    if (/炮兵|反坦克/.test(unit.role)) return "artillery";
    return "command";
  };
  return {
    title:
      number ??
      headquarters[unit.name] ??
      (unit.level === "舰艇" ? unit.name.match(/^.+?号/)?.[0] : undefined) ??
      unit.name,
    echelon: unit.level,
    role: role(),
    side: unit.country === "苏联" ? "soviet" : "axis",
  };
}

export function unitVisibleAtZoom(level: string, zoom: number) {
  const minimumZoom: Record<string, number> = {
    军: 5.15,
    师: 6.15,
    旅: 6.6,
    舰艇: 6.15,
    团: 7.1,
    营: 8,
  };
  return zoom >= (minimumZoom[level] ?? 0);
}

export function subordinateUnitIds(
  units: readonly Pick<Unit, "id" | "parent">[],
  id?: string,
) {
  const result = new Set<string>();
  if (!id) return result;
  const children = new Map<string, string[]>();
  for (const unit of units) {
    if (!unit.parent) continue;
    const branch = children.get(unit.parent) ?? [];
    branch.push(unit.id);
    children.set(unit.parent, branch);
  }
  const pending = [...(children.get(id) ?? [])];
  while (pending.length) {
    const next = pending.pop()!;
    if (next === id || result.has(next)) continue;
    result.add(next);
    pending.push(...(children.get(next) ?? []));
  }
  return result;
}
