import { firstDate, type Evidence, type Unit } from "./history";

interface Profile {
  title: string;
  evidence: Evidence;
  人员?: Record<string, string>;
  装备?: Record<string, string>;
}
const soviet = [
  {
    through: "1941-07-28",
    title: "苏军步兵师 · 1941 年 4 月战时编制",
    locator: "第 264 页，4 月与 7 月编制对照及注 80",
    人员: { 编制人数: "14,483 人" },
    装备: {
      轻机枪: "392 挺",
      "45 毫米反坦克炮": "54 门",
      "122 毫米榴弹炮": "32 门",
      卡车: "564 辆",
    },
  },
  {
    through: "1941-12-05",
    title: "苏军步兵师 · 1941 年 7 月编制 04/600–616",
    locator: "第 263–265 页，7 月 29 日新编制及注 80",
    人员: { 编制人数: "10,790 人" },
    装备: {
      轻机枪: "162 挺",
      "45 毫米反坦克炮": "18 门",
      "122 毫米榴弹炮": "8 门",
      卡车: "196 辆",
    },
  },
  {
    through: "1942-01-07",
    title: "苏军步兵师 · 1941 年 12 月编制 04/750–769",
    locator: "第 272 页，12 月 6 日新编制及注 84",
    人员: { 编制人数: "约 11,700 人" },
    装备: {
      轻机枪: "244 挺",
      "45 毫米反坦克炮": "30 门",
      "122 毫米榴弹炮": "8 门",
      卡车: "195 辆",
    },
  },
];
const german = {
  步兵: {
    title: "德军典型步兵师 · 1941 年 6 月基准",
    evidence: {
      source: "fugate-formations41",
      locator: "附录 B，第一部分，第 344–346 页",
      grade: "B",
      note: "人员为典型师的编制基准；各动员批次和各师实到兵力有差异。",
    },
    人员: { 编制人数: "17,734 人" },
  },
  装甲: {
    title: "德军典型装甲师 · 1941 年基准",
    evidence: {
      source: "fugate-formations41",
      locator: "附录 B，第一部分，典型装甲师",
      grade: "B",
      note: "各师实际车辆与人员到位情况因日期而异。",
    },
    人员: { 编制人数: "约 15,600 人" },
  },
} satisfies Record<string, Profile>;
const districts: Record<string, { title: string; mean: number }> = {
  snw: { title: "波罗的海特别军区", mean: 8712 },
  sw: { title: "西部特别军区", mean: 9327 },
  ssw: { title: "基辅特别军区", mean: 8792 },
  so: { title: "敖德萨军区", mean: 8400 },
};

const rifleRegiment = [
  {
    through: "1941-07-28",
    title: "苏军步兵团 · 4 月标准",
    count: "3,182 人",
    locator: "第 264 页，4 月与 7 月编制对照，注 80",
  },
  {
    through: "1941-12-05",
    title: "苏军步兵团 · 7 月标准",
    count: "2,695 人",
    locator: "第 264 页，7 月 29 日新编制，注 80",
  },
  {
    through: "1942-01-07",
    title: "苏军步兵团 · 12 月标准",
    count: "2,957 人",
    locator: "第 272 页，12 月 6 日新编制，注 84",
  },
];

const additionalProfiles: Partial<Record<string, Profile>> = {
  "苏联/军/机械化": {
    title: "苏军机械化军 · 1941 年 6 月纸面编制",
    evidence: {
      source: "askey-rifle-toe41",
      locator: "第 289、341 页，机械化军编制与装备汇总",
      grade: "B",
      note: "研究不同章节汇总的人数略有差异，取约数。编制包含两个坦克师、一个机械化师和军直属单位，多数部队开战时缺编。",
    },
    人员: { 编制人数: "约 36,000 人" },
    装备: { 编制坦克: "1,031 辆", 编制装甲汽车: "256 辆", 编制汽车: "4,941 辆" },
  },
  "苏联/师/装甲": {
    title: "苏军坦克师 · 1941 年 6 月纸面编制",
    evidence: {
      source: "sov-armour-1983",
      locator: "注 3，1941 年坦克师与摩托化师表列数字",
      grade: "B",
      note: "按开战初期坦克师满编规模列示，实际可用车辆需按部队与日期查验。此处取总数口径。",
    },
    人员: { 编制人数: "约 11,000 人" },
    装备: { 编制坦克: "375 辆" },
  },
  "苏联/师/机械化": {
    title: "苏军机械化师 · 1941 年 6 月纸面编制",
    evidence: {
      source: "askey-rifle-toe41",
      locator: "第 322–330 页，机械化师；参照《Armor》1983 年 11–12 月号注 3",
      grade: "B",
      note: "适用于机械化军下属的开战编成。许多师在开战时缺少坦克和运输车，实到量因师而异。",
    },
    人员: { 编制人数: "约 11,600 人" },
    装备: { 编制坦克及超轻型坦克: "275 辆" },
  },
  "苏联/师/山地步兵": {
    title: "苏军山地步兵师 · 1941 年 6 月编制",
    evidence: {
      source: "askey-rifle-toe41",
      locator: "第 360–362 页，山地步兵师开战编制",
      grade: "B",
      note: "所列为山地师口径。西部军区的山地师在开战时多处于改编阶段，实到装备待核。",
    },
    装备: { 编制步兵团: "4 个", "45 毫米反坦克炮": "8 门", 重型山地迫击炮: "12 门" },
  },
  "苏联/师/骑兵": {
    title: "苏军骑兵师 · 开战编制重建",
    evidence: {
      source: "askey-rifle-toe41",
      locator: "第 345–347 页，骑兵师开战编制与注 118",
      grade: "C",
      uncertainty: "estimate",
      note: "研究者依据战前编制和 1940–1941 年调整重建。缺少完整的 1941 年正式编制表，所选骑兵师的实有数量仍待核。",
    },
    人员: { 编制人数: "约 9,200 人" },
    装备: { 编制坦克: "64 辆", 编制装甲汽车: "18 辆", "45 毫米反坦克炮": "16 门" },
  },
  "德国/师/摩托化步兵": {
    title: "德军典型摩托化步兵师 · 1941 年基准",
    evidence: {
      source: "fugate-formations41",
      locator: "附录 B 第一部分，典型摩托化步兵师",
      grade: "B",
      note: "这是典型师的人员基准。各师具体编制和当日实到兵力有差异。",
    },
    人员: { 编制人数: "约 16,400 人" },
  },
  "德国/师/装甲": {
    title: "德军典型装甲师 · 1941 年夏季装备编制",
    evidence: {
      source: "askey-rifle-toe41",
      locator: "第 303–304 页，装甲师和坦克师编制的步兵火力对照",
      grade: "B",
      note: "该数值是典型装甲师的机枪编制限额。各师坦克实有数量单列在装备档案里。",
    },
    装备: { "MG 34（通用机枪编制）": "414 挺", 中型机枪编制: "74 挺" },
  },
};
additionalProfiles["苏联/师/摩托化"] = additionalProfiles["苏联/师/机械化"];

function openingEstimate(
  unit: Unit,
  units: ReadonlyMap<string, Unit>,
): Profile | undefined {
  let current: Unit | undefined = unit;
  while (current) {
    const district = districts[current.id];
    if (district) {
      const low = Math.round((district.mean + 100) / 100) * 100;
      const high = Math.round((district.mean + 300) / 100) * 100;
      return {
        title: district.title + " · 开战日同类师估计",
        evidence: {
          source: "askey-rifle-opening",
          locator: "第 2 页，6 月 1 日各军区师均值与注 2",
          grade: "C",
          uncertainty: "estimate",
          note: "以该军区 6 月 1 日步兵师均值为基数，按研究所述到 22 日预计每师增加约 100–300 人，四舍五入至百位。区间反映估计的师均水平，单个师的实到人数仍待核。",
        },
        人员: {
          同类师平均人员: `约 ${low.toLocaleString("zh-CN")}–${high.toLocaleString("zh-CN")} 人`,
        },
      };
    }
    current = current.parent ? units.get(current.parent) : undefined;
  }
}

export function strengthReferences(
  unit: Unit | undefined,
  kind: string,
  date: string,
  units: ReadonlyMap<string, Unit>,
) {
  if (!unit || unit.date > date || (kind !== "人员" && kind !== "装备")) return [];
  const profiles: Profile[] = [];
  if (unit.country === "苏联" && unit.role === "步兵" && unit.level === "团") {
    const phase = rifleRegiment.find((entry) => date <= entry.through);
    if (phase)
      profiles.push({
        title: phase.title,
        evidence: {
          source: "askey-rifle-toe41",
          locator: phase.locator,
          grade: "B",
          note: "按同期步兵师所属步兵团的纸面编制。所属师及各团更新编制的时间、实到兵力待核。",
        },
        人员: { 编制人数: phase.count },
      });
  }
  if (unit.country === "苏联" && unit.role === "步兵" && unit.level === "师") {
    const phase = soviet.find((profile) => date <= profile.through);
    if (phase)
      profiles.push({
        ...phase,
        evidence: {
          source: "askey-rifle-toe41",
          locator: phase.locator,
          grade: "B",
          note: "按同期步兵师通用编制表列示。新编与整补部队启用新编制的日期、该师实际到位数量仍待核。",
        },
      });
    if (kind === "人员" && date === firstDate) {
      const regional = openingEstimate(unit, units);
      if (regional) profiles.unshift(regional);
    }
  }
  if (
    unit.country === "德国" &&
    unit.level === "师" &&
    (unit.role === "步兵" || unit.role === "装甲")
  ) {
    profiles.push(german[unit.role]);
    if (unit.role === "步兵")
      profiles.push({
        title: "德军标准步兵师 · 炮兵编制基准",
        evidence: {
          source: "cmh-german-infantry-profile",
          locator: "第七章，师级编制比较，1939–1943 年标准步兵师",
          grade: "B",
          note: "以标准师属炮兵团的编制列示。实际炮兵装备随部队与批次而异。",
        },
        装备: { 师属炮兵火炮合计: "48 门" },
      });
  }
  const additional = additionalProfiles[[unit.country, unit.level, unit.role].join("/")];
  if (additional) profiles.push(additional);
  if (
    kind === "人员" &&
    date === firstDate &&
    unit.country === "苏联" &&
    unit.level === "师" &&
    unit.role === "骑兵"
  )
    profiles.unshift({
      title: "苏军骑兵师 · 1941 年 6 月 22 日平均兵力",
      evidence: {
        source: "askey-rifle-toe41",
        locator: "第 346–347 页，开战日骑兵师师均兵力",
        grade: "C",
        uncertainty: "estimate",
        note: "研究所给同类师平均值，反映开战日的总体规模。该师实到人数待核。",
      },
      人员: { 同类师平均人员: "约 6,030 人" },
    });
  return profiles.flatMap((profile) =>
    profile[kind]
      ? [
          {
            title: profile.title,
            evidence: profile.evidence,
            rows: Object.entries(profile[kind]),
          },
        ]
      : [],
  );
}
