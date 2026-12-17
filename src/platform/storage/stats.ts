// Local-only play statistics (no accounts, no network). Stored in IndexedDB store "stats", keyed by game ID.
import { idbDelete, idbGet, idbKeys, idbPut, idbValues } from './db';

export interface GameStats {
  gameId: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number; // current win streak
  bestStreak: number;
  lastPlayed: string;
}

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function applyResult(prev: GameStats | undefined, gameId: string, result: 'win' | 'loss' | 'draw', now = new Date()): GameStats {
  const s: GameStats = prev ?? { gameId, played: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, lastPlayed: '' };
  const streak = result === 'win' ? s.streak + 1 : 0;
  return {
    gameId,
    played: s.played + 1,
    wins: s.wins + (result === 'win' ? 1 : 0),
    losses: s.losses + (result === 'loss' ? 1 : 0),
    draws: s.draws + (result === 'draw' ? 1 : 0),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    lastPlayed: now.toISOString(),
  };
}

export async function recordResult(gameId: string, result: 'win' | 'loss' | 'draw'): Promise<void> {
  if (!ID_RE.test(gameId)) throw new Error('invalid game id');
  const prev = await idbGet<GameStats>('stats', gameId);
  await idbPut('stats', gameId, applyResult(prev, gameId, result));
}

export const getStats = (gameId: string) => idbGet<GameStats>('stats', gameId);
export const allStats = () => idbValues<GameStats>('stats');

export async function clearStats(): Promise<void> {
  for (const k of await idbKeys('stats')) await idbDelete('stats', k);
}
