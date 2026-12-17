declare module 'virtual:fan-search-index' {
  type FanIndexRow = [name: string, year: number, district: number | null, victor: 0 | 1, id?: string];
  const rows: FanIndexRow[];
  export default rows;
}
