// 여섯 카드 계열의 이름·한 줄 소개·색·대표 원소.
import type { School, SchoolDef } from '@/core/contracts';

export const SCHOOL_DEFS: Record<School, SchoolDef> = {
  blade: { id: 'blade', name: '참격', blurb: '쉬지 않고 벤다. 연속기를 끝까지 이어 마지막 타와 치명을 노립니다.', color: '#d9e2ef', element: 'physical' },
  splat: { id: 'splat', name: '파열', blurb: '모아서 터뜨린다. 표식과 과즙 흘림을 쌓아 한 번에 연쇄로 터뜨립니다.', color: '#ff4f63', element: 'physical' },
  fire: { id: 'fire', name: '화염', blurb: '태우며 밀어붙인다. 불길을 깔고 화상을 번지게 하며 앞으로 나아갑니다.', color: '#ff9a3d', element: 'fire' },
  frost: { id: 'frost', name: '서리', blurb: '멈추고 부순다. 느리게 만들고 얼린 뒤 가장 무거운 한 방을 고릅니다.', color: '#74dcf2', element: 'cold' },
  storm: { id: 'storm', name: '천둥', blurb: '움직이며 친다. 구르고 내달릴수록 감전이 이어집니다.', color: '#b596ff', element: 'lightning' },
  vine: { id: 'vine', name: '덩굴', blurb: '키우며 버틴다. 자리를 잡아 독과 소환물을 키우고 회복합니다.', color: '#7fcb58', element: 'poison' },
};
