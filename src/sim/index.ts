// 시뮬레이션의 공개 창구. app·render·tools·tests는 이 파일만 부른다(결정적, DOM 없음).
import type { CardDef, World } from '@/core/contracts';
import * as cards from './cards';
import { isPaused, sim, worldHash } from './internal';

export { applyLab, canRevive, continueRun, createWorld, drainEvents, giveUp, step, updateHero, useRevive, withdraw } from './world';
export type { BotSkill } from './bot';
export { botInput } from './bot';
export { worldHash };

/** 시간이 멈춰 있는가(카드 제시·갈림길·쓰러짐 선택·끝) */
export const paused = (world: World): boolean => world.offer !== null || isPaused(world.phase);

export function chooseCard(world: World, index: number): void {
  if (world.offer !== null) cards.chooseCard(sim(world), index);
}
export function rerollOffer(world: World): boolean {
  return world.offer !== null && cards.rerollOffer(sim(world));
}
/** 고르지 않고 생명력을 회복한다 */
export function skipOffer(world: World): void {
  if (world.offer !== null) cards.skipOffer(sim(world));
}
export const cardView = (world: World, id: string): { def: CardDef; rank: number } => cards.cardView(sim(world), id);
