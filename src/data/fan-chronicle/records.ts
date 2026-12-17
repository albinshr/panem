import type { FanChronicle } from './schema';

export interface FanTributeRecord {
  id: string;
  name: string;
  district: number | null;
  age: number | null;
  placement: number | null;
  placementRange?: [number, number];
}

export function fanVictorFallbackId(entry: FanChronicle, index: number): string {
  return `${entry.id}-victor-${index + 1}`;
}

export function fanTributeRecords(entry: FanChronicle): FanTributeRecord[] {
  const rostered = new Set(entry.roster.map(tribute => tribute.name));
  return [
    ...entry.roster.map(tribute => ({
      id: tribute.id,
      name: tribute.name,
      district: tribute.district,
      age: tribute.age ?? null,
      placement: tribute.placement ?? null,
      ...(tribute.placementRange ? { placementRange: [tribute.placementRange[0]!, tribute.placementRange[1]!] as [number, number] } : {}),
    })),
    ...entry.victors.flatMap((name, index) => rostered.has(name) ? [] : [{
      id: fanVictorFallbackId(entry, index),
      name,
      district: null,
      age: null,
      placement: 1,
    }]),
  ];
}

export const findFanTributeRecord = (entry: FanChronicle, id: string) => fanTributeRecords(entry).find(tribute => tribute.id === id);
