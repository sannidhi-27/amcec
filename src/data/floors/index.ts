import groundRaw from './ground.json';
import firstRaw from './first.json';
import secondRaw from './second.json';
import thirdRaw from './third.json';
import fourthRaw from './fourth.json';
import fifthRaw from './fifth.json';
import sixthRaw from './sixth.json';
import { FloorPlanFile, FloorPlanFileSchema } from '../schema';

const rawFloors = [groundRaw, firstRaw, secondRaw, thirdRaw, fourthRaw, fifthRaw, sixthRaw];

export const FLOOR_PLANS: Record<number, FloorPlanFile> = {};

for (const item of rawFloors) {
  const parsed = FloorPlanFileSchema.safeParse(item);
  if (parsed.success) {
    FLOOR_PLANS[parsed.data.floor] = parsed.data;
  } else {
    console.warn(`Invalid floor JSON for floor ${(item as any)?.floor}:`, parsed.error);
    FLOOR_PLANS[(item as any).floor] = item as unknown as FloorPlanFile;
  }
}

export function getFloorPlan(floor: number): FloorPlanFile | undefined {
  return FLOOR_PLANS[floor];
}
