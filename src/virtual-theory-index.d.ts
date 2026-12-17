declare module 'virtual:theory-search-index' {
  type TheoryIndexRow = [title: string, id: string, question: string];
  const rows: TheoryIndexRow[];
  export default rows;
}
