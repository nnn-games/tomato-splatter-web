// 소환 유닛의 움직임 정의. 피해·수명·최대 수는 부르는 쪽의 summon 효과가 정한다.

export interface SummonDef {
  id: string;
  name: string;
  /** 초당 스터드 */
  speed: number;
  radius: number;
  /** 공격 주기(초) */
  attackEvery: number;
  /** 공격 사거리 */
  range: number;
  /** 주인에게서 이 거리를 넘으면 돌아온다 */
  leash: number;
  /** melee: 가까운 적을 쫓아 친다. ranged: 주인 곁에서 쏜다. orbit: 주인을 돌다 사거리 안의 적을 친다. guard: 주인과 가장 가까운 적 사이에 선다 */
  style: 'melee' | 'ranged' | 'orbit' | 'guard';
  color: string;
  desc: string;
}

export const SUMMON_DEFS: Record<string, SummonDef> = {
  vineling: {
    id: 'vineling', name: '덩굴손', speed: 7, radius: 0.8, attackEvery: 1.1, range: 5, leash: 14, style: 'melee', color: '#6fbf4a',
    desc: '땅을 기어 다니며 가까운 적을 후려칩니다.',
  },
  sprite: {
    id: 'sprite', name: '불빛 정령', speed: 15, radius: 0.6, attackEvery: 1, range: 14, leash: 8, style: 'ranged', color: '#e9f28a',
    desc: '어깨 곁에 떠서 가까운 적에게 빛 씨를 쏩니다.',
  },
  golem: {
    id: 'golem', name: '과육 골렘', speed: 10, radius: 1.7, attackEvery: 1.5, range: 4.5, leash: 12, style: 'guard', color: '#c8473a',
    desc: '주인 앞을 막아서고 다가오는 적을 내려칩니다.',
  },
  spirit_blade: {
    id: 'spirit_blade', name: '칼 혼', speed: 20, radius: 0.7, attackEvery: 0.8, range: 6, leash: 6, style: 'orbit', color: '#9fc6ff',
    desc: '주인 둘레를 돌며 가까이 온 적을 벱니다.',
  },
};
