import { Domino, TrickPlay, Bid } from '../../types/game';

export type DominoCategory = 'zeroOne' | 'double' | 'nonDouble';

export function createDominoSet(): Domino[] {
  const set: Domino[] = [];
  for (let a = 0; a <= 6; a += 1) {
    for (let b = a; b <= 6; b += 1) {
      set.push({ id: `${a}-${b}`, a, b });
    }
  }
  return set;
}

export function shuffleDominoes(dominoes: Domino[], rng: () => number = Math.random): Domino[] {
  const copy = [...dominoes];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isDouble(domino: Domino): boolean {
  return domino.a === domino.b;
}

export function isZeroOne(domino: Domino): boolean {
  return (domino.a === 0 && domino.b === 1) || (domino.a === 1 && domino.b === 0);
}

export function getDominoCategory(domino: Domino): DominoCategory {
  if (isZeroOne(domino)) return 'zeroOne';
  if (isDouble(domino)) return 'double';
  return 'nonDouble';
}

function rankValue(domino: Domino): number {
  const category = getDominoCategory(domino);
  if (category === 'zeroOne') return 1000;
  if (category === 'double') return 900 + domino.a;
  return domino.a + domino.b;
}

export function compareDominoes(a: Domino, b: Domino, orderA: number, orderB: number): number {
  const catA = getDominoCategory(a);
  const catB = getDominoCategory(b);

  if (catA !== catB) {
    const priority: Record<DominoCategory, number> = { zeroOne: 3, double: 2, nonDouble: 1 };
    return priority[catA] - priority[catB];
  }

  if (catA === 'double') {
    return a.a - b.a;
  }

  if (catA === 'nonDouble') {
    const sumA = a.a + a.b;
    const sumB = b.a + b.b;
    if (sumA !== sumB) return sumA - sumB;
    return orderB - orderA;
  }

  return rankValue(a) - rankValue(b);
}

export function getLegalMoves(hand: Domino[], currentTrickPlays: TrickPlay[]): Domino[] {
  const hasDoublePlayed = currentTrickPlays.some((p) => isDouble(p.domino));
  if (!hasDoublePlayed) return hand;

  const restricted = hand.filter((d) => isDouble(d) || isZeroOne(d));
  return restricted.length > 0 ? restricted : hand;
}

export function resolveTrickWinner(trickPlays: TrickPlay[]): TrickPlay {
  if (trickPlays.length === 0) {
    throw new Error('Нельзя определить победителя пустой взятки');
  }

  return trickPlays.reduce((best, current) => {
    const cmp = compareDominoes(current.domino, best.domino, current.order, best.order);
    return cmp > 0 ? current : best;
  });
}

export function getAllowedBids(
  roundNumber: number,
  existingBids: Bid[],
  playerCount: number
): Bid[] {
  const base: Bid[] = [0];
  for (let n = 1; n <= roundNumber; n += 1) base.push(n);

  if (roundNumber < 3) return base;

  const isLastBidder = existingBids.length === playerCount - 1;
  if (!isLastBidder) return base;

  const sum = existingBids.reduce((acc, bid) => acc + bid, 0);
  return base.filter((candidate) => sum + candidate !== roundNumber);
}

export function validateBid(
  roundNumber: number,
  existingBids: Bid[],
  proposedBid: Bid,
  playerCount: number
): { ok: boolean; reason?: string } {
  const allowed = getAllowedBids(roundNumber, existingBids, playerCount);
  if (!allowed.includes(proposedBid)) {
    return { ok: false, reason: 'Недопустимая ставка для текущей позиции' };
  }
  return { ok: true };
}

export function scoreRound(roundNumber: number, bid: Bid, actual: number): number {
  if (roundNumber === 1) {
    if (bid === 1) return actual === 1 ? 40 : -40;
    return actual === 0 ? 5 : -40;
  }

  if (roundNumber === 2) {
    if (bid === 2) {
      if (actual === 2) return 40;
      if (actual === 1) return -20;
      return -40;
    }
    if (bid === 1) return actual === 1 ? 20 : -20;
    if (actual === 0) return 5;
    if (actual === 1) return -20;
    return -40;
  }

  if (bid === 0) {
    return actual === 0 ? 5 : -(actual * 10);
  }

  return actual === bid ? bid * 10 : -Math.abs(bid - actual) * 10;
}
