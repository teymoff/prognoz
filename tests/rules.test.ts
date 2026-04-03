import { describe, expect, it } from 'vitest';
import {
  compareDominoes,
  getLegalMoves,
  resolveTrickWinner,
  scoreRound,
  validateBid
} from '../lib/domino/rules';
import { buildRoundSequence } from '../lib/utils/round';
import { getNextRoundStarter } from '../lib/utils/seat';

describe('домино ранжирование', () => {
  it('0/1 сильнее всего', () => {
    expect(compareDominoes({ id: '0-1', a: 0, b: 1 }, { id: '6-6', a: 6, b: 6 }, 0, 1)).toBeGreaterThan(0);
  });

  it('дубль сильнее не-дубля', () => {
    expect(compareDominoes({ id: '2-2', a: 2, b: 2 }, { id: '6-3', a: 6, b: 3 }, 0, 1)).toBeGreaterThan(0);
  });

  it('порядок дублей по значению', () => {
    expect(compareDominoes({ id: '6-6', a: 6, b: 6 }, { id: '5-5', a: 5, b: 5 }, 0, 1)).toBeGreaterThan(0);
  });

  it('не-дубли по сумме', () => {
    expect(compareDominoes({ id: '6-3', a: 6, b: 3 }, { id: '4-2', a: 4, b: 2 }, 0, 1)).toBeGreaterThan(0);
  });

  it('равная сумма не-дублей — раньше сыгранный сильнее', () => {
    expect(compareDominoes({ id: '4-2', a: 4, b: 2 }, { id: '5-1', a: 5, b: 1 }, 0, 1)).toBeGreaterThan(0);
  });
});

describe('легальные ходы после дубля', () => {
  it('после дубля доступны только дубли и 0/1', () => {
    const hand = [
      { id: '2-2', a: 2, b: 2 },
      { id: '0-1', a: 0, b: 1 },
      { id: '6-3', a: 6, b: 3 }
    ];
    const legal = getLegalMoves(hand, [{ playerId: 'p', domino: { id: '4-4', a: 4, b: 4 }, order: 0, seatIndex: 0 }]);
    expect(legal.map((d) => d.id)).toEqual(['2-2', '0-1']);
  });

  it('если нет дубля и 0/1 — можно любую', () => {
    const hand = [{ id: '6-3', a: 6, b: 3 }];
    const legal = getLegalMoves(hand, [{ playerId: 'p', domino: { id: '4-4', a: 4, b: 4 }, order: 0, seatIndex: 0 }]);
    expect(legal).toEqual(hand);
  });
});

describe('ставки и подсчет', () => {
  it('ограничение раунда 3+ на последнего игрока', () => {
    const validation = validateBid(3, [1, 1], 1, 3);
    expect(validation.ok).toBe(false);
  });

  it('очки раунда 1', () => {
    expect(scoreRound(1, 1, 1)).toBe(40);
    expect(scoreRound(1, 0, 1)).toBe(-40);
  });

  it('очки раунда 2 включая ставку 1', () => {
    expect(scoreRound(2, 1, 1)).toBe(20);
    expect(scoreRound(2, 1, 2)).toBe(-20);
  });

  it('очки раунда 3+', () => {
    expect(scoreRound(3, 0, 2)).toBe(-20);
    expect(scoreRound(4, 4, 2)).toBe(-20);
  });
});

describe('поток раундов', () => {
  it('победитель взятки определяется корректно', () => {
    const winner = resolveTrickWinner([
      { playerId: 'a', domino: { id: '6-3', a: 6, b: 3 }, order: 0, seatIndex: 0 },
      { playerId: 'b', domino: { id: '4-4', a: 4, b: 4 }, order: 1, seatIndex: 1 }
    ]);
    expect(winner.playerId).toBe('b');
  });

  it('стартер раунда вращается по часовой', () => {
    expect(getNextRoundStarter(1, 4)).toBe(2);
  });

  it('последовательность раундов для 3 игроков', () => {
    expect(buildRoundSequence(3)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it('последовательность раундов для 4 игроков', () => {
    expect(buildRoundSequence(4)).toEqual([1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1]);
  });
});
