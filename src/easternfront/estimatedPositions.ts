import { unitAt, type Observation, type Unit } from "./history";
import { knownPositions, unitPosition } from "./movements";

export interface PositionEstimate {
  basis: Unit;
  scope: Unit;
  record: Observation;
  historical: boolean;
}

interface Candidate {
  unit: Unit;
  record: Observation;
  depth: number;
}

function lineage(unit: Unit, lookup: (id: string) => Unit | undefined) {
  const chain: Unit[] = [];
  const seen = new Set<string>();
  let entry: Unit | undefined = unit;
  while (entry && !seen.has(entry.id)) {
    seen.add(entry.id);
    chain.push(entry);
    entry = entry.parent ? lookup(entry.parent) : undefined;
  }
  return chain;
}

function recordAlongChain(
  index: Map<string, Candidate>,
  chain: Unit[],
  unit: Unit,
  record: Observation,
) {
  chain.forEach((entry, depth) => {
    const previous = index.get(entry.id);
    if (
      !previous ||
      depth < previous.depth ||
      (depth === previous.depth && record.date > previous.record.date)
    ) {
      index.set(entry.id, { unit, record, depth });
    }
  });
}

export function estimatedPositions(archive: readonly Unit[], date: string) {
  const originals = new Map(archive.map((unit) => [unit.id, unit]));
  const units = archive
    .filter((unit) => unit.date <= date)
    .map((unit) => unitAt(unit, date));
  const active = new Map(units.map((unit) => [unit.id, unit]));
  const direct = new Map<string, Observation>();
  const currentBranches = new Map<string, Candidate>();
  const pastBranches = new Map<string, Candidate>();
  for (const unit of units) {
    const record = unitPosition(unit, date, true);
    if (!record) continue;
    direct.set(unit.id, record);
    recordAlongChain(
      currentBranches,
      lineage(unit, (id) => active.get(id)),
      unit,
      record,
    );
    const original = originals.get(unit.id)!;
    for (const point of knownPositions(original.observations, record.date)) {
      const lookup = (id: string) => {
        const entry = originals.get(id);
        return entry && entry.date <= point.date ? unitAt(entry, point.date) : undefined;
      };
      const basis = unitAt(original, point.date);
      recordAlongChain(pastBranches, lineage(basis, lookup), basis, point);
    }
  }

  const estimates = new Map<string, PositionEstimate>();
  for (const unit of units) {
    if (direct.has(unit.id)) continue;
    const chain = lineage(unit, (id) => active.get(id));
    for (const scope of chain) {
      const current = currentBranches.get(scope.id);
      const match = current ?? pastBranches.get(scope.id);
      if (!match) continue;
      estimates.set(unit.id, {
        basis: match.unit,
        scope,
        record: match.record,
        historical: !current,
      });
      break;
    }
  }
  return estimates;
}

export interface EstimateGroup {
  key: string;
  basis: Unit;
  record: Observation;
  units: Unit[];
}

export function groupEstimates(
  units: readonly Unit[],
  estimates: ReadonlyMap<string, PositionEstimate>,
) {
  const result = new Map<string, EstimateGroup>();
  for (const unit of units) {
    const estimate = estimates.get(unit.id);
    if (!estimate) continue;
    const { basis, record } = estimate;
    const key = basis.id + ":" + record.date + ":" + record.point.join(",");
    let group = result.get(key);
    if (!group) {
      group = { key, basis, record, units: [] };
      result.set(key, group);
    }
    group.units.push(unit);
  }
  return result;
}
