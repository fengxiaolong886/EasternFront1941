import {
  dayAt,
  lastDate,
  lastRecord,
  terminationAt,
  type Observation,
  type Unit,
} from "./history";

export const recentPositionDays = 30;

export function isOlderPosition(recordDate: string, date: string) {
  return dayAt(date) - dayAt(recordDate) > recentPositionDays;
}

export function knownPositions(
  records: readonly Observation[] | undefined,
  date: string,
) {
  return (records ?? [])
    .filter((point) => point.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function visiblePosition(
  records: Observation[] | undefined,
  date: string,
  includeOlder: boolean,
) {
  const point = lastRecord(records, date);
  if (point && (includeOlder || !isOlderPosition(point.date, date))) return point;
}

export function unitPosition(unit: Unit, date: string, includeOlder: boolean) {
  const ended = terminationAt(unit, date);
  return visiblePosition(unit.observations, ended?.date ?? date, includeOlder || !!ended);
}

export function movementSegments(unit: Unit, date: string) {
  const points = knownPositions(
    unit.observations,
    terminationAt(unit, date)?.date ?? date,
  );
  return points.slice(1).flatMap((to, i) => {
    const from = points[i]!;
    return from.point[0] === to.point[0] && from.point[1] === to.point[1]
      ? []
      : [{ unit, from, to }];
  });
}

export function recentMovements(units: Unit[], date: string, selected?: string) {
  return units
    .flatMap((unit) => {
      if (unit.id !== selected && terminationAt(unit, date)) return [];
      const segments = movementSegments(unit, date);
      if (unit.id === selected) return segments;
      const newest = segments.at(-1);
      return newest && !isOlderPosition(newest.to.date, date) ? [newest] : [];
    })
    .sort((a, b) => b.to.date.localeCompare(a.to.date));
}

export function movementDates(units: Unit[]) {
  const dates = units.flatMap((unit) => {
    const dates = movementSegments(unit, lastDate).flatMap(({ from, to }) => [
      from.date,
      to.date,
    ]);
    const ended = terminationAt(unit, lastDate);
    const lastPoint = ended && unitPosition(unit, ended.date, true);
    if (ended) dates.push(ended.date);
    if (lastPoint) dates.push(lastPoint.date);
    return dates;
  });
  return [...new Set(dates)].sort();
}
