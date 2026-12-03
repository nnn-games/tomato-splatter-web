// 소리와 음악의 id 목록. 다른 모듈은 여기 적힌 id만 쓴다. 다른 이름이 들어오면 resolveSfx가 가장 가까운 소리를 찾는다.

/** id 규칙: 묶음.이름[.갈래]. 값은 한 줄 설명 */
export const SFX = {
  // 휘두르기
  'swing.sword1h': '한손검 휘두르기. 가볍고 높은 바람',
  'swing.sword2h': '양손검 휘두르기. 길고 넓은 바람',
  'swing.axe1h': '한손도끼 휘두르기. 짧고 둔한 바람',
  'swing.axe2h': '양손도끼 휘두르기. 크게 쓸어 가는 바람',
  'swing.mace1h': '한손둔기 휘두르기. 묵직한 바람',
  'swing.mace2h': '양손둔기 휘두르기. 낮게 웅웅대는 바람',
  'swing.thrust': '찌르기. 곧게 뻗는 쇳소리',
  'swing.finish.light': '한손 무기 연속기 마지막 휘두르기',
  'swing.finish.heavy': '양손 무기 연속기 마지막 휘두르기',
  // 타격
  'hit.slash': '베기 타격',
  'hit.chop': '찍기 타격',
  'hit.smash': '둔기 타격',
  'hit.slash.heavy': '강하게 베기 타격',
  'hit.chop.heavy': '강하게 찍기 타격',
  'hit.smash.heavy': '강하게 둔기 타격',
  'hit.crit.slash': '치명 베기',
  'hit.crit.chop': '치명 찍기',
  'hit.crit.smash': '치명 둔기',
  'hit.finish.slash': '마무리 베기',
  'hit.finish.chop': '마무리 찍기',
  'hit.finish.smash': '마무리 둔기',
  'hit.guard': '적 껍질에 막힘',
  'hit.boss': '보스 몸통 타격에 덧붙는 저음',
  // 강공격·휠윈드·구르기
  'heavy.sword1h': '한손검 강공격',
  'heavy.sword2h': '양손검 강공격. 돌진 베기',
  'heavy.axe1h': '한손도끼 강공격. 내려찍기',
  'heavy.axe2h': '양손도끼 강공격. 대회전',
  'heavy.mace1h': '한손둔기 강공격. 방패 밀치기',
  'heavy.mace2h': '양손둔기 강공격. 지면 강타',
  'whirl.start': '휠윈드 시작',
  'whirl.loop': '휠윈드 도는 중. 약 0.22초마다 이어 부른다(더 자주 불러도 겹치지 않음)',
  'whirl.hit': '휠윈드 타격',
  'whirl.end': '휠윈드 끝',
  'dodge.roll': '구르기',
  'dodge.perfect': '완벽 구르기. 시간이 늘어지는 느낌',
  'dodge.land': '구르기 착지',
  // 토마토와 과즙
  'pop.small': '작은 토마토 터짐',
  'pop.big': '큰 토마토 터짐',
  'pop.elite': '정예 토마토 터짐',
  'pop.boss': '보스 토마토 터짐',
  'pop.fire': '불로 터짐. 지글거리는 과육',
  'pop.cold': '얼어 터짐. 얼음 조각',
  'pop.lightning': '감전되어 터짐',
  'pop.poison': '독으로 터짐. 거품',
  'juice.splash': '과즙 튐',
  'juice.drip': '과즙 방울',
  'juice.squish': '과즙 밟음·과육 짓눌림',
  'seed.scatter': '씨앗 흩어짐',
  'seed.bounce': '씨앗 튕김',
  'seed.spit': '씨앗 뱉기',
  // 계열별 시전·타격
  'cast.blade': '참격 시전',
  'cast.splat': '파열 시전',
  'cast.fire': '화염 시전',
  'cast.frost': '서리 시전',
  'cast.storm': '천둥 시전',
  'cast.vine': '덩굴 시전',
  'impact.blade': '참격 타격',
  'impact.splat': '파열 타격. 과즙 폭발',
  'impact.fire': '화염 타격',
  'impact.frost': '서리 타격',
  'impact.storm': '천둥 타격',
  'impact.vine': '덩굴 타격',
  'zone.fire': '불바닥 생김',
  'zone.frost': '얼음 바닥 생김',
  'zone.storm': '번개 구역 생김',
  'zone.vine': '덩굴밭 생김',
  'beam.loop': '광선 조각. 약 0.25초마다 이어 부른다',
  'summon.spawn': '소환수 나타남',
  'summon.end': '소환수 사라짐',
  // 상태 이상
  'status.bleed': '과즙 흘림',
  'status.burn': '화상',
  'status.chill': '한기',
  'status.freeze': '빙결',
  'status.shock': '감전',
  'status.poison': '중독',
  'status.stun': '기절',
  'status.weak': '취약',
  'status.mark': '표식',
  'status.root': '속박',
  'status.fear': '공포',
  'status.shatter': '얼어붙은 적이 깨짐',
  // 영웅
  'hero.block': '방패로 막기',
  'hero.blockPerfect': '딱 맞춘 막기',
  'hero.hurt': '맞음',
  'hero.hurtHeavy': '크게 맞음',
  'hero.lowLife': '생명력 위험. 심장 소리',
  'hero.heal': '회복',
  'hero.shield': '보호막',
  'hero.shieldBreak': '보호막 깨짐',
  'hero.down': '쓰러짐',
  'hero.dead': '완전히 쓰러짐',
  'hero.revive': '부활',
  'hero.reviveTick': '일으키는 중',
  'hero.potion': '물약 마심',
  'hero.noMana': '기력 부족',
  'hero.swap': '무기 세트 교체',
  'hero.buff': '강화 얻음',
  // 발소리
  'step.stone': '돌 발소리',
  'step.grass': '풀 발소리',
  'step.sand': '모래 발소리',
  'step.ice': '얼음 발소리',
  'step.wood': '나무 발소리',
  'step.metal': '쇠 발소리',
  'step.water': '물 발소리',
  // 카드
  'card.offer': '카드 등장',
  'card.hover': '카드 가리킴',
  'card.pick': '카드 고름',
  'card.school': '첫 카드로 주 방향을 정함',
  'card.rankUp': '가진 카드의 등급이 오름',
  'card.reroll': '카드 다시 뽑기',
  'card.skip': '카드 건너뜀',
  'card.resonance2': '공명 2단계',
  'card.resonance4': '공명 4단계',
  'card.resonance6': '공명 6단계',
  'card.fusion': '융합 카드',
  // 성장
  'level.hero': '캐릭터 레벨업',
  'level.weapon': '무기 레벨업',
  'ult.unlock': '궁극 개방',
  'ult.ready': '궁극 다시 준비됨',
  'ult.cast': '궁극 시전(물리)',
  'ult.cast.fire': '궁극 시전(화염)',
  'ult.cast.cold': '궁극 시전(냉기)',
  'ult.cast.lightning': '궁극 시전(번개)',
  'ult.cast.poison': '궁극 시전(독)',
  'skill.ready': '전장 기술 다시 준비됨',
  // 전리품
  'drop.normal': '일반 장비 떨어짐. 툭',
  'drop.magic': '매직 장비 떨어짐. 맑은 두 음',
  'drop.rare': '희귀 장비 떨어짐. 세 음이 오름',
  'drop.unique': '전장 고유 떨어짐. 종과 화음이 길게 울림',
  'drop.set': '세트 떨어짐. 하프가 흘러내림',
  'drop.runeword': '룬워드 떨어짐. 낮은 합창과 금빛 울림',
  'drop.rune': '룬 떨어짐. 돌에 새기는 공명',
  'drop.gem': '보석 떨어짐. 유리 구슬',
  'drop.gold': '골드 떨어짐',
  'drop.potion': '물약 떨어짐',
  'pick.gold': '골드 주움. 이어 주우면 음이 오름',
  'pick.rune': '룬 주움',
  'pick.gem': '보석 주움',
  'pick.item': '장비 주움',
  'pick.potion': '물약 주움',
  'pick.heart': '하트 주움',
  'pick.xp': '경험치 주움. 이어 주우면 음이 오름',
  'chest.land': '수확 상자 내려앉음',
  'chest.open': '수확 상자 열림',
  // 로비
  'portal.hum': '포탈 곁 울림. 약 1초마다 이어 부른다',
  'portal.open': '포탈 열림·섞임',
  'portal.enter': '포탈로 들어감',
  'queue.join': '모집 참가',
  'queue.leave': '모집 나감',
  'queue.ally': '동료 합류',
  'queue.tick': '모집 카운트다운',
  'queue.last': '모집 마지막 5초',
  'queue.go': '출발',
  'vote.cast': '투표',
  'vote.result': '투표 결과',
  'train.slash': '허수아비 베기',
  'train.chop': '허수아비 찍기',
  'train.smash': '허수아비 둔기',
  'train.cap': '훈련 상한 도달',
  // 화면
  'ui.move': '커서 이동',
  'ui.ok': '확인',
  'ui.back': '취소',
  'ui.open': '창 열기',
  'ui.close': '창 닫기',
  'ui.tab': '탭 바꿈',
  'ui.toggle': '켜고 끄기',
  'ui.slider': '슬라이더',
  'ui.error': '할 수 없음',
  'ui.toast': '알림',
  'ui.equip': '장착',
  'ui.unequip': '해제',
  'ui.drag': '아이템 집기',
  'ui.drop': '아이템 놓기',
  'ui.sell': '판매',
  'ui.buy': '구매',
  'ui.lock': '잠금',
  'ui.socket': '소켓에 박기',
  'ui.punch': '소켓 뚫기',
  'ui.combine': '룬·보석 합성',
  'ui.craft': '룬워드 조립',
  'ui.point': '능력치 찍기',
  'ui.achieve': '업적',
  'ui.start': '게임 시작',
  // 웨이브
  'wave.start': '웨이브 시작',
  'wave.clear': '웨이브 완료',
  'wave.gauge': '카드 게이지 참',
  'wave.checkpoint': '계속·귀환 갈림길',
  'wave.harvest': '수확 게이지 가득 참',
  'run.win': '판 마침(귀환)',
  'run.lose': '판 마침(쓰러짐)',
  // 보스
  'boss.intro': '보스 등장',
  'boss.roar': '보스 포효',
  'boss.phase': '보스 국면 바뀜',
  'boss.slam': '보스 내려찍기',
  'boss.down': '보스 처치',
  // 적
  'enemy.spawn': '적 나타남',
  'enemy.windup': '적 공격 예고',
  'enemy.bite': '적 물기',
  'enemy.shot': '적 쏘기',
  'enemy.lob': '적 던지기',
  'enemy.leap': '적 뛰기',
  'enemy.charge': '적 돌진',
  'enemy.burrow': '적 땅속 이동',
  'enemy.summon': '적 부르기',
  'enemy.nova': '적 둥근 폭발',
  'enemy.beam': '적 광선',
  'enemy.fuse': '폭탄 토마토 심지',
  'enemy.blink': '적 순간 이동',
  'enemy.buff': '적 강화·치유',
  'enemy.elite': '정예 등장',
  'enemy.prism': '프리즘 토마토 등장',
  'enemy.laugh': '토마토의 비웃음',
  // 전장 규칙
  'arena.vent.warn': '용암 분출 예고',
  'arena.vent.burst': '용암 분출',
  'arena.ice.crack': '얼음 금 감',
  'arena.ice.break': '얼음 깨짐',
  'arena.sand.storm': '모래폭풍',
  'arena.crystal.hit': '수정 맞음',
  'arena.crystal.break': '수정 깨짐',
  'arena.regrow.sprout': '씨앗 싹틈',
  'arena.regrow.bloom': '되살아남',
  'arena.gear.turn': '톱니 돎',
  'arena.gear.hit': '톱니에 맞음',
  'arena.moon.rise': '붉은 달 뜸',
  'arena.moon.fall': '붉은 달 짐',
  'arena.gust.warn': '돌풍 예고',
  'arena.gust.blow': '돌풍',
  'arena.tide.in': '밀물',
  'arena.tide.out': '썰물',
  'arena.bolt.warn': '번개 예고',
  'arena.bolt.strike': '번개 떨어짐',
  'arena.bones.rise': '뼈 일어남',
  'arena.rift.open': '균열 열림',
  'arena.rift.pass': '균열 통과',
  'arena.tome.open': '책장 펼쳐짐',
  'arena.tome.page': '책장 넘김. 축복 얻음',
  'arena.star.fall': '별똥별 떨어지는 중',
  'arena.star.land': '별똥별 떨어짐',
  'arena.brew.bubble': '물약 웅덩이 끓음',
  'arena.brew.burst': '물약 웅덩이 터짐',
} as const;

export type SfxId = keyof typeof SFX;
export const SFX_IDS = Object.keys(SFX) as SfxId[];

export const ARENA_MUSIC = ['forge', 'ice', 'desert', 'crystal', 'forest', 'brass', 'gothic', 'sky', 'coral', 'storm', 'crypt', 'rift', 'library', 'astral', 'alchemy'] as const;
export const MUSIC_IDS = ['title', 'lobby', 'boss', 'result', ...ARENA_MUSIC] as const;
export type MusicId = (typeof MUSIC_IDS)[number];

/** 음악 id의 다른 이름. 전장 번호와 규칙 이름도 받는다 */
const MUSIC_ALIAS: Record<string, MusicId> = {
  t01: 'forge', t02: 'ice', t03: 'desert', t04: 'crystal', t05: 'forest', t06: 'brass', t07: 'gothic', t08: 'sky', t09: 'coral', t10: 'storm', t11: 'crypt', t12: 'rift', t13: 'library', t14: 'astral', t15: 'alchemy',
  vents: 'forge', sand: 'desert', crystals: 'crystal', regrowth: 'forest', gears: 'brass', bloodmoon: 'gothic', gusts: 'sky', tide: 'coral', lightning: 'storm', bones: 'crypt', rifts: 'rift', tomes: 'library', stars: 'astral', brew: 'alchemy',
  menu: 'title', town: 'lobby', create: 'title', victory: 'result', clear: 'result',
};
export function resolveMusic(id: string): MusicId | null {
  const key = id.toLowerCase().replace(/^music[./_-]/, '');
  if ((MUSIC_IDS as readonly string[]).includes(key)) return key as MusicId;
  const alias = MUSIC_ALIAS[key];
  if (alias) return alias;
  // 'boss_king', 'T01_forge'처럼 이름이 섞여 있으면 그 안에서 찾는다.
  return MUSIC_IDS.find((m) => key.includes(m)) ?? null;
}

/** 다른 모듈이 쓸 법한 이름들. 정확한 id가 없을 때만 본다 */
const ALIAS: Record<string, SfxId> = {
  hit: 'hit.slash', crit: 'hit.crit.slash', swing: 'swing.sword1h', pop: 'pop.small', kill: 'pop.small', splat: 'impact.splat', explode: 'impact.splat', explosion: 'impact.splat',
  evade: 'dodge.roll', roll: 'dodge.roll', dodge: 'dodge.roll', 'evade.perfect': 'dodge.perfect', whirl: 'whirl.loop', whirlwind: 'whirl.loop',
  block: 'hero.block', hurt: 'hero.hurt', heal: 'hero.heal', shield: 'hero.shield', potion: 'hero.potion', swap: 'hero.swap', down: 'hero.down', dead: 'hero.dead', death: 'hero.dead', revive: 'hero.revive', nomana: 'hero.noMana', lowlife: 'hero.lowLife', buff: 'hero.buff',
  bleed: 'status.bleed', burn: 'status.burn', chill: 'status.chill', freeze: 'status.freeze', shock: 'status.shock', stun: 'status.stun', weak: 'status.weak', mark: 'status.mark', root: 'status.root', fear: 'status.fear', shatter: 'status.shatter',
  levelup: 'level.hero', level: 'level.hero', weaponlevel: 'level.weapon', ultimate: 'ult.cast', ult: 'ult.cast', 'ultimate.open': 'ult.unlock', 'ult.cast.physical': 'ult.cast',
  gold: 'pick.gold', rune: 'pick.rune', gem: 'pick.gem', item: 'pick.item', heart: 'pick.heart', xp: 'pick.xp', pickup: 'pick.item', drop: 'drop.normal', loot: 'drop.normal', chest: 'chest.open',
  portal: 'portal.enter', countdown: 'queue.tick', queue: 'queue.join', go: 'queue.go', vote: 'vote.cast', join: 'queue.ally', dummy: 'train.slash', training: 'train.slash',
  cursor: 'ui.move', hover: 'ui.move', click: 'ui.ok', confirm: 'ui.ok', ok: 'ui.ok', select: 'ui.ok', cancel: 'ui.back', back: 'ui.back', open: 'ui.open', close: 'ui.close', error: 'ui.error', deny: 'ui.error', equip: 'ui.equip', unequip: 'ui.unequip', sell: 'ui.sell', buy: 'ui.buy', craft: 'ui.craft', socket: 'ui.socket', combine: 'ui.combine', achievement: 'ui.achieve', toast: 'ui.toast',
  card: 'card.offer', reroll: 'card.reroll', resonance: 'card.resonance2', fusion: 'card.fusion',
  wave: 'wave.start', waveclear: 'wave.clear', checkpoint: 'wave.checkpoint', boss: 'boss.intro', roar: 'boss.roar', bossdown: 'boss.down', bossintro: 'boss.intro', bossphase: 'boss.phase',
  step: 'step.stone', footstep: 'step.stone', spawn: 'enemy.spawn', bite: 'enemy.bite', shot: 'enemy.shot', lob: 'enemy.lob', leap: 'enemy.leap', charge: 'enemy.charge', burrow: 'enemy.burrow', summon: 'enemy.summon', nova: 'enemy.nova', beam: 'enemy.beam', blink: 'enemy.blink', fuse: 'enemy.fuse', elite: 'enemy.elite', prism: 'enemy.prism', laugh: 'enemy.laugh',
  vents: 'arena.vent.burst', vent: 'arena.vent.burst', eruption: 'arena.vent.burst', ice: 'arena.ice.crack', crack: 'arena.ice.crack', sand: 'arena.sand.storm', sandstorm: 'arena.sand.storm', crystal: 'arena.crystal.break', crystals: 'arena.crystal.break', regrowth: 'arena.regrow.bloom', sprout: 'arena.regrow.sprout', gears: 'arena.gear.turn', gear: 'arena.gear.turn', bloodmoon: 'arena.moon.rise', moon: 'arena.moon.rise', gusts: 'arena.gust.blow', gust: 'arena.gust.blow', wind: 'arena.gust.blow', tide: 'arena.tide.in', lightning: 'arena.bolt.strike', bolt: 'arena.bolt.strike', thunder: 'arena.bolt.strike', bones: 'arena.bones.rise', rifts: 'arena.rift.pass', rift: 'arena.rift.pass', tomes: 'arena.tome.page', tome: 'arena.tome.page', book: 'arena.tome.open', stars: 'arena.star.land', star: 'arena.star.land', meteor: 'arena.star.land', brew: 'arena.brew.burst', pool: 'arena.brew.bubble',
  juice: 'juice.splash', seed: 'seed.scatter', frost: 'impact.frost', cold: 'impact.frost', fire: 'impact.fire', storm: 'impact.storm', poison: 'impact.vine', vine: 'impact.vine', blade: 'impact.blade', physical: 'impact.blade',
};

const known = new Set<string>(SFX_IDS);
const cache = new Map<string, SfxId | null>();
/** 정확한 id → 다른 이름 → 낱말 겹침 순서로 찾는다. 없으면 null */
export function resolveSfx(id: string): SfxId | null {
  if (known.has(id)) return id as SfxId;
  const hit = cache.get(id);
  if (hit !== undefined) return hit;
  const flat = id.replace(/^(sfx|sound)[./_:-]/, '').replace(/[/_:-]/g, '.').toLowerCase();
  let found: SfxId | null = SFX_IDS.find((s) => s.toLowerCase() === flat) ?? ALIAS[flat] ?? ALIAS[flat.replace(/\./g, '')] ?? null;
  if (!found) {
    // 예: 'arena.vents.warn' → 'arena.vent.warn'. 묶음이 같고 겹친 낱말이 많은 것.
    const words = flat.split('.').map((w) => w.replace(/s$/, ''));
    let best = 0;
    for (const s of SFX_IDS) {
      const parts = s.toLowerCase().split('.').map((w) => w.replace(/s$/, ''));
      let score = 0;
      for (const w of words) if (parts.includes(w)) score += 1;
      if (score > 0 && parts[0] === words[0]) score += 0.5;
      score -= Math.abs(parts.length - words.length) * 0.1;
      if (score > best) {
        best = score;
        found = s;
      }
    }
    if (best < 1.3) found = null;
    if (!found) for (const w of flat.split('.').reverse()) if (ALIAS[w]) { found = ALIAS[w]; break; }
  }
  cache.set(id, found);
  return found;
}
