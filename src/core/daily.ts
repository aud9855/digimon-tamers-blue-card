// 오늘의 판 (02 23절): 날짜로 정해지는 판. 게임 상태와 무관한 순수 함수
import { getTamers } from '../data/index';
import type { TamerId } from './types';

/** day(1970-01-01부터 센 날 수)의 판. 시드는 날 수 그대로, 테이머는 하루에 한 명씩 돌아감 */
export function dailyRun(day: number): { seed: number; tamerId: TamerId } {
  if (!Number.isSafeInteger(day) || day < 0) {
    throw new RangeError(`dailyRun: 날 수는 0 이상의 정수여야 합니다 (받은 값: ${day})`);
  }
  const tamers = getTamers();
  return { seed: day, tamerId: tamers[day % tamers.length]!.id };
}
