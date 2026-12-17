const fanRosterId = /^fan-g(\d{3})-d(\d{2})-[1-6]$/;
const fanVictorId = /^fan-game-(\d{3})-victor-[1-2]$/;

function validYear(value: string): number | null {
  const year = Number(value);
  return year >= 1 && year <= 75 ? year : null;
}

export function fanTributeYearFromId(id: string): number | null {
  const roster = fanRosterId.exec(id);
  if (roster) {
    const district = Number(roster[2]);
    return district >= 1 && district <= 12 ? validYear(roster[1]) : null;
  }
  const victor = fanVictorId.exec(id);
  return victor ? validYear(victor[1]) : null;
}

export function fanTributeDistrictFromId(id: string): string | null {
  const match = fanRosterId.exec(id);
  if (!match || fanTributeYearFromId(id) == null) return null;
  return String(Number(match[2]));
}
