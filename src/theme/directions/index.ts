import { clarity } from './clarity';
import { heritage } from './heritage';
import { signature } from './signature';
import type { Direction } from './types';

export const DIRECTIONS: readonly Direction[] = [heritage, clarity, signature];

export function findDirection(id: string | undefined): Direction {
  return DIRECTIONS.find((direction) => direction.id === id) ?? heritage;
}

export type { ColorScheme, Direction, Palette } from './types';
