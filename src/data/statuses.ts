// 상태 이상 11종의 기본값과 설명. 상호작용 수치(빙결 전환·파쇄·전이·터짐·저항)는 data/actions.ts가 소유한다.
// 대체 효과(ACTIONS.control.boss)에는 bossMul을 다시 곱하지 않는다.
// power: dot = 중첩 하나의 초당 무기 피해 배율(burn은 전체) / chill·weak·mark = 비율 / shock = 전이 비율 / stun = 누적치(0이면 즉시 기절 규칙) / freeze·root·fear = 쓰지 않음(0).
// StatusApply의 power만 적은 지속 피해는 중첩을 더하지 않고 그 초당 배율 하나로 남는다(가장 센 것). stacks를 적으면 중첩을 더한다. 둘은 합해진다. power만 적은 과즙 흘림은 중첩이 없어 왈칵 터짐으로 이어지지 않는다.
// bossMul: 보스에게 곱한다. dot·shock은 피해, chill·weak·mark는 비율, stun은 누적치. 0이면 걸리지 않고 ACTIONS.control.boss의 대체 효과를 쓴다.
import type { StatusId } from '@/core/contracts';

export interface StatusDef {
  id: StatusId; name: string; desc: string; color: string; icon: string; maxStacks: number; duration: number;
  kind: 'dot' | 'control' | 'debuff'; power: number; tick?: number; bossMul: number;
}

export const STATUS_DEFS: Record<StatusId, StatusDef> = {
  bleed: {
    id: 'bleed', name: '과즙 흘림', color: '#e2413b', icon: 'bleed', kind: 'dot', maxStacks: 5, duration: 4, power: 0.08, tick: 0.5, bossMul: 1,
    desc: '4초 동안 중첩마다 초당 무기 피해 8%의 물리 피해를 줍니다. 5중첩에서 더 걸면 과즙이 왈칵 터지고 2중첩이 남습니다.',
  },
  burn: {
    id: 'burn', name: '화상', color: '#ff8a2b', icon: 'burn', kind: 'dot', maxStacks: 1, duration: 3, power: 0.3, tick: 0.5, bossMul: 1,
    desc: '3초 동안 초당 무기 피해 30%의 화염 피해를 줍니다. 겹치지 않고 가장 센 것 하나만 남습니다.',
  },
  chill: {
    id: 'chill', name: '한기', color: '#7fd3ff', icon: 'chill', kind: 'debuff', maxStacks: 5, duration: 4, power: 0.2, bossMul: 0.4,
    desc: '4초 동안 이동과 행동이 20% 느려지고 두 번째 중첩부터 5%씩 더 느려집니다. 5중첩이 되면 빙결로 바뀝니다.',
  },
  freeze: {
    id: 'freeze', name: '빙결', color: '#bfeaff', icon: 'freeze', kind: 'control', maxStacks: 1, duration: 1.2, power: 0, bossMul: 0,
    desc: '1.2초 동안 얼어붙습니다. 강공격·기술·궁극·화염 타격을 맞으면 깨지고 그 타격이 50% 더 아픕니다. 화염이 아닌 기본 공격과 휠윈드로는 깨지지 않습니다.',
  },
  shock: {
    id: 'shock', name: '감전', color: '#ffe45c', icon: 'shock', kind: 'debuff', maxStacks: 3, duration: 4, power: 0.25, bossMul: 1,
    desc: '4초 동안, 맞을 때마다 중첩 하나를 써서 반경 6스터드의 다른 적 하나에게 그 피해의 25%를 번개로 옮깁니다. 0.4초에 한 번.',
  },
  poison: {
    id: 'poison', name: '중독', color: '#8fd14f', icon: 'poison', kind: 'dot', maxStacks: 8, duration: 6, power: 0.06, tick: 0.5, bossMul: 1,
    desc: '6초 동안 중첩마다 초당 무기 피해 6%의 독 피해를 줍니다. 중독된 적은 회복을 절반만 받습니다.',
  },
  stun: {
    id: 'stun', name: '기절', color: '#f5d76e', icon: 'stun', kind: 'control', maxStacks: 1, duration: 1.1, power: 0, bossMul: 1,
    desc: '누적치가 강인함을 채우면 1.1초 동안 아무것도 하지 못합니다. 기절할 때마다 잠시 더 단단해집니다.',
  },
  weak: {
    id: 'weak', name: '취약', color: '#d98cff', icon: 'weak', kind: 'debuff', maxStacks: 1, duration: 4, power: 0.15, bossMul: 0.6,
    desc: '4초 동안 받는 피해가 15% 늘어납니다. 가장 센 것 하나만 남습니다.',
  },
  mark: {
    id: 'mark', name: '표식', color: '#ff5f9e', icon: 'mark', kind: 'debuff', maxStacks: 1, duration: 6, power: 0.1, bossMul: 0.6,
    desc: '6초 동안 이 적을 때리면 치명 확률이 10% 높습니다. 가장 센 것 하나만 남습니다.',
  },
  root: {
    id: 'root', name: '속박', color: '#5fa052', icon: 'root', kind: 'control', maxStacks: 1, duration: 1.5, power: 0, bossMul: 0,
    desc: '1.5초 동안 이동·돌진·도약·순간이동을 하지 못합니다. 제자리 공격은 할 수 있습니다.',
  },
  fear: {
    id: 'fear', name: '공포', color: '#8f7bd8', icon: 'fear', kind: 'control', maxStacks: 1, duration: 1.5, power: 0, bossMul: 0,
    desc: '1.5초 동안 공격을 멈추고 가장 가까운 영웅에게서 달아납니다.',
  },
};
