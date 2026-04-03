export function buildRoundSequence(playerCount: number): number[] {
  if (playerCount === 4) {
    return [1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1];
  }
  if (playerCount === 3) {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  }
  throw new Error('Поддерживаются только 3 или 4 игрока');
}
