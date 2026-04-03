export function getNextSeat(seatIndex: number, playerCount: number): number {
  return (seatIndex + 1) % playerCount;
}

export function getNextRoundStarter(currentStarterSeat: number, playerCount: number): number {
  return getNextSeat(currentStarterSeat, playerCount);
}
