declare module "d3-dsv" {
  export function csvParse<T>(
    csv: string,
    convert: (row: Record<string, string>) => T,
  ): T[];
}
