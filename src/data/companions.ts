// 동료 AI 40명의 이름·외형·무기·투표 성향과 성격(style)별 문구. 로비를 돌아다니는 사람도 여기서 뽑는다.
import type { AllySetup, Look, WeaponClass } from '@/core/contracts';

export type AllyStyle = AllySetup['style'];
/** deep: 후보 중 가장 깊은 전장 · match: 자기 레벨에 가까운 전장 · fresh: 플레이어가 가장 적게 간 전장 · lead: 플레이어가 고른 곳(고르지 않았으면 match) · whim: 아무 곳이나 */
export type VoteLean = 'deep' | 'match' | 'fresh' | 'lead' | 'whim';
export interface CompanionDef { id: string; name: string; style: AllyStyle; weapon: WeaponClass; look: Look; vote: VoteLean; /** 후보에 있으면 절반 확률로 먼저 고른다 */ love: string; /** 자기소개 겸 로비 혼잣말 */ motto: string }

type Row = readonly [name: string, style: AllyStyle, weapon: WeaponClass, look: readonly [number, number, number, number, number], vote: VoteLean, love: string, motto: string];
const ROWS: readonly Row[] = [
  // 앞장서는 사람 (bold)
  ['고랑', 'bold', 'axe2h', [2, 1, 0, 3, 1], 'deep', 'T01', '앞이 제일 잘 보이는 자리야.'],
  ['냉이왕', 'bold', 'sword2h', [1, 3, 2, 5, 0], 'deep', 'T08', '왕관은 없어도 칼은 길지.'],
  ['낫질꾼', 'bold', 'sword1h', [3, 5, 1, 1, 2], 'match', 'T03', '하루에 세 이랑. 토마토는 별도.'],
  ['돌담', 'bold', 'mace2h', [4, 0, 0, 2, 3], 'deep', 'T06', '내가 막는 게 아니라 쟤들이 부딪히는 거야.'],
  ['갈퀴손', 'bold', 'axe1h', [0, 4, 4, 6, 1], 'whim', 'T07', '긁어모으는 건 자신 있어.'],
  ['벌초꾼', 'bold', 'axe2h', [2, 6, 1, 0, 4], 'match', 'T05', '명절 전에 끝내자.'],
  ['장작', 'bold', 'axe1h', [3, 2, 0, 4, 5], 'fresh', 'T01', '쪼개면 따뜻해져.'],
  ['밤송이', 'bold', 'mace1h', [1, 7, 3, 7, 2], 'deep', 'T12', '만지면 따가워. 나도, 쟤들도.'],
  ['들깨', 'bold', 'sword1h', [0, 1, 5, 2, 0], 'whim', 'T10', '고소하게 볶아 보자.'],
  ['대파', 'bold', 'sword2h', [1, 5, 6, 5, 3], 'match', 'T02', '길고 매운 쪽이 나야.'],
  ['천둥호박', 'bold', 'mace2h', [2, 0, 4, 1, 1], 'deep', 'T10', '크게 한 번. 그게 전부야.'],
  ['소쿠리', 'bold', 'axe2h', [4, 3, 2, 6, 4], 'fresh', 'T13', '담을 데는 많아. 터뜨리기나 해.'],
  ['쑥대머리', 'bold', 'sword1h', [3, 6, 5, 3, 5], 'whim', 'T11', '빗질할 시간에 하나 더 벤다.'],
  ['멍석', 'bold', 'mace1h', [0, 2, 1, 0, 2], 'lead', 'T04', '누울 자리는 내가 깐다.'],
  ['산비탈', 'bold', 'sword2h', [2, 4, 0, 7, 0], 'deep', 'T15', '내려가는 게 빠르지, 무섭긴 해도.'],
  // 조심하는 사람 (careful)
  ['이슬비', 'careful', 'sword1h', [0, 2, 3, 4, 1], 'match', 'T09', '젖지 않게, 다치지 않게.'],
  ['서리태', 'careful', 'sword2h', [1, 0, 0, 1, 4], 'match', 'T02', '한 알씩 세면서 가자.'],
  ['호밀', 'careful', 'axe1h', [2, 7, 4, 3, 0], 'lead', 'T03', '바람 부는 쪽부터 보고 가.'],
  ['마른잎', 'careful', 'sword1h', [3, 1, 2, 6, 3], 'match', 'T07', '바스락 소리만 나도 구른다.'],
  ['찬바람', 'careful', 'mace1h', [1, 4, 5, 0, 5], 'fresh', 'T08', '등 뒤를 비우지 마.'],
  ['짚신', 'careful', 'axe1h', [4, 3, 1, 2, 2], 'lead', 'T14', '발이 빨라야 오래 산다.'],
  ['고사리', 'careful', 'sword2h', [0, 5, 6, 7, 1], 'fresh', 'T05', '말려 있을 땐 건드리지 않는 게 예의지.'],
  ['개구리밥', 'careful', 'axe2h', [2, 6, 3, 5, 4], 'match', 'T09', '물 위에 떠 있는 게 제일 안전해.'],
  ['씀바귀', 'careful', 'mace2h', [3, 0, 2, 4, 0], 'whim', 'T15', '쓴맛은 미리 보는 게 낫더라.'],
  ['반달콩', 'careful', 'sword1h', [1, 2, 4, 1, 3], 'lead', 'T14', '반만 보여도 반은 보이는 거야.'],
  ['가랑잎', 'careful', 'axe1h', [0, 7, 0, 3, 5], 'match', 'T04', '가볍게 치고 가볍게 빠진다.'],
  ['외양간', 'careful', 'mace2h', [4, 1, 1, 6, 2], 'match', 'T06', '소 잃기 전에 고치는 편이야.'],
  ['여물통', 'careful', 'axe2h', [2, 4, 5, 2, 1], 'whim', 'T11', '배부터 채우고 천천히.'],
  // 돕는 사람 (support)
  ['새참', 'support', 'mace1h', [0, 0, 2, 5, 3], 'lead', 'T13', '밥 먹고 해. 물약도 밥이야.'],
  ['달래', 'support', 'sword1h', [1, 6, 5, 7, 0], 'lead', 'T05', '넘어지면 내가 있어.'],
  ['보리차', 'support', 'mace1h', [2, 3, 4, 0, 4], 'lead', 'T04', '식혀 뒀으니까 천천히 마셔.'],
  ['솔방울', 'support', 'axe1h', [3, 5, 0, 2, 1], 'match', 'T08', '굴러서라도 간다.'],
  ['물레', 'support', 'sword2h', [4, 2, 3, 4, 5], 'lead', 'T06', '천천히 감으면 다 이어져.'],
  ['누룽지', 'support', 'mace2h', [0, 4, 1, 1, 2], 'whim', 'T01', '밑바닥이 제일 맛있는 법이지.'],
  ['모종삽', 'support', 'axe1h', [1, 7, 6, 6, 3], 'fresh', 'T12', '심는 마음으로 파낸다.'],
  ['반딧불', 'support', 'sword1h', [2, 1, 5, 3, 0], 'lead', 'T14', '어두우면 나를 봐.'],
  ['엿기름', 'support', 'mace1h', [3, 0, 3, 5, 4], 'match', 'T15', '천천히 삭아야 달지.'],
  ['메주', 'support', 'mace2h', [4, 6, 0, 0, 1], 'lead', 'T11', '생긴 건 이래도 속은 든든해.'],
  ['텃새', 'support', 'sword1h', [0, 3, 4, 7, 5], 'match', 'T07', '이 동네는 내가 잘 알아.'],
  ['두렁길', 'support', 'axe2h', [1, 5, 2, 2, 2], 'lead', 'T03', '좁은 길은 둘이 걸어야 안 심심해.'],
];

/** look 값은 그림 쪽의 가짓수로 나눈 나머지를 쓴다 */
export const COMPANIONS: CompanionDef[] = ROWS.map(([name, style, weapon, look, vote, love, motto], i): CompanionDef => ({
  id: `AL${String(i + 1).padStart(2, '0')}`, name, style, weapon, look: { skin: look[0], hair: look[1], hairColor: look[2], top: look[3], bottom: look[4] }, vote, love, motto,
}));

export interface StyleLines {
  name: string; blurb: string;
  join: string[]; /** {arena} */ vote: string[]; /** 투표 결과가 자기 표와 다를 때 */ outvoted: string[]; start: string[]; wave: string[]; elite: string[]; /** {boss} */ boss: string[]; bossDown: string[];
  kill: string[]; hurt: string[]; down: string[]; raised: string[]; raising: string[]; /** {hero} */ heroDown: string[]; heroLow: string[]; card: string[]; loot: string[]; goOn: string[]; leave: string[]; lobby: string[];
}
/** {arena} 전장 이름 · {boss} 보스 이름 · {hero} 플레이어 이름 */
export const STYLE_LINES: Record<AllyStyle, StyleLines> = {
  bold: {
    name: '앞장', blurb: '먼저 달려들고 크게 휘두릅니다. 자주 다칩니다.',
    join: ['나도 간다. 자리 있지?', '네 번째 칼 왔다.', '기다리는 건 질색이야. 어서 가자.', '토마토 냄새 맡고 왔어.', '오늘은 어디를 적실까?', '내 앞만 비워 둬.'],
    vote: ['{arena}. 거기 놈들이 무르더라.', '난 {arena}. 깊을수록 좋아.', '{arena} 아니면 심심한데.', '{arena} 가자. 지난번 빚이 있어.'],
    outvoted: ['뭐, 터지는 건 똑같지.', '좋아. 다음은 내 차례다.', '거기도 나쁘진 않아.'],
    start: ['첫 놈은 내 거야.', '문 닫지 마. 다 나올 때까지.', '장화 끈 묶었지? 간다!'],
    wave: ['더 나와 봐!', '아직 손도 안 풀렸어.', '다음 줄!'],
    elite: ['저놈 빛난다. 내가 잡는다.', '큰 놈이다. 즙도 많겠지.', '저거 먼저!'],
    boss: ['{boss}? 이름값 좀 보자.', '드디어 씹을 맛이 있는 놈이네.', '꼭지부터 노려!'],
    bossDown: ['봤지? 봤어?', '수레 가져와. 큰 걸로!', '하하! 온몸이 과즙이야.'],
    kill: ['하나!', '터졌다!', '다음!', '시원하네.', '줄을 서라, 줄을.'],
    hurt: ['따끔한데?', '이 정도야 뭐.', '나 때린 놈 누구야!', '조금 아프다. 조금.'],
    down: ['잠깐만... 눕는 것뿐이야.', '발이 미끄러졌어. 과즙 때문이야.', '누가 손 좀!', '내 무기는 안 놓았어.'],
    raised: ['이제 진짜로 한다.', '빚졌다. 열 마리로 갚지.', '좋아, 두 번째 판.'],
    raising: ['일어나, 아직 남았어!', '누워서 이기는 싸움은 없어.', '손 줘. 세게 당긴다!'],
    heroDown: ['{hero}! 잠깐 버텨!', '{hero} 쪽으로 뚫는다!'],
    heroLow: ['물약 마셔, 앞은 내가 막을게.', '뒤로 빠져!'],
    card: ['센 걸로 골라.', '크게 터지는 쪽!', '고민은 짧게!'],
    loot: ['오, 번쩍인다!', '내 것도 좋은 거 나왔어.', '이건 팔지 마.'],
    goOn: ['당연히 더 가지?', '아직 배 안 고파.', '돌아가긴 일러!'],
    leave: ['재밌었다. 또 불러.', '다음엔 더 깊이 가자.', '나 먼저 간다. 씻어야 돼.'],
    lobby: ['포탈 언제 섞여?', '허수아비가 자꾸 쓰러지네.', '누가 나랑 깊이 내기할래?', '칼 갈 시간에 한 판 더 하지.'],
  },
  careful: {
    name: '조심', blurb: '예고를 보고 물러섰다가 빈틈에 벱니다. 잘 쓰러지지 않습니다.',
    join: ['같이 가도 될까?', '넷이면 좀 낫겠지.', '물약은 챙겼어?', '천천히 준비해. 기다릴게.', '나도 낄게. 뒤쪽 자리로.', '지도는 외워 왔어.'],
    vote: ['{arena}이 우리한테 맞아 보여.', '{arena}. 무리하지 말자.', '나는 {arena}. 길이 익숙해.', '{arena}에 한 표.'],
    outvoted: ['알겠어. 대신 조심하자.', '거긴 바닥을 잘 봐야 해.', '그래, 같이 가면 되지.'],
    start: ['주변부터 보자.', '벽을 등지지 마.', '첫 줄은 가볍게.'],
    wave: ['온다. 왼쪽부터.', '숨 고르고.', '모이면 빠지자.'],
    elite: ['저건 같이 치자.', '빛나는 놈, 거리 두고.', '먼저 움직임을 봐.'],
    boss: ['{boss}야. 예고가 보이면 굴러.', '한 번 피하고 한 번 치자.', '욕심내지 말고.'],
    bossDown: ['후... 끝났다.', '다들 괜찮아?', '서두르지 않으니까 되네.'],
    kill: ['하나 줄었어.', '정리.', '뒤도 확인.', '됐다.', '깔끔하게.'],
    hurt: ['방심했다.', '거리를 벌릴게.', '물약 하나 쓸게.', '저 공격 빨라. 조심해.'],
    down: ['미안, 예고를 놓쳤어.', '무리하지 말고 와 줘.', '여기야, 기둥 옆.', '조금만 버텨 볼게.'],
    raised: ['고마워. 이번엔 안 놓쳐.', '덕분이야.', '다시 천천히.'],
    raising: ['가만히 있어, 금방이야.', '주위 봐 줘. 일으킬게.', '괜찮아. 다친 데만 없으면.'],
    heroDown: ['{hero}, 움직이지 마. 간다.', '{hero} 쪽에 놈들이 많아. 돌아서 갈게.'],
    heroLow: ['지금은 빠지는 게 이기는 거야.', '물약 남았어?'],
    card: ['지금 가진 것과 맞는 걸로.', '하나만 파는 게 낫더라.', '회복도 생각해 봐.'],
    loot: ['이름부터 읽어 봐.', '궁극이 뭐야?', '챙겨 두면 쓸 데가 있어.'],
    goOn: ['게이지도 찼는데, 돌아갈까?', '물약 세어 보고 정하자.', '무리면 여기까지도 좋아.'],
    leave: ['무사히 끝나서 다행이야.', '푹 쉬어.', '다음에도 조심히 보자.'],
    lobby: ['저 전장은 바닥에서 불이 나와.', '물약 값이 또 올랐나?', '구르기 연습 중이야.', '기록판에 넘어진 자리까지 적혀 있더라.'],
  },
  support: {
    name: '돌봄', blurb: '곁에 붙어 싸우고 쓰러진 사람을 먼저 일으킵니다.',
    join: ['도울 손 하나 왔어.', '혼자 가면 심심하잖아.', '업을 사람 있으면 내가 업을게.', '다들 안녕. 잘 부탁해.', '나 있으면 덜 아플걸.', '같이 가자!'],
    vote: ['다들 좋다면 {arena}.', '{arena}은 어때?', '네가 가는 데로 갈게. {arena}.', '{arena}에 필요한 거 있지 않았어?'],
    outvoted: ['그래, 거기로 가자.', '어디든 같이면 돼.', '좋아. 짐은 내가 들게.'],
    start: ['흩어지지 말자.', '아프면 바로 말해.', '내 옆으로 와도 돼.'],
    wave: ['모두 괜찮지?', '잘하고 있어.', '곁에 있을게.'],
    elite: ['저거 힘을 나눠 주는 놈이야. 먼저 치자.', '내가 붙잡아 둘게.', '다 같이!'],
    boss: ['{boss}다. 붙어 있지 말고 나눠 서.', '쓰러지면 내가 간다.', '할 수 있어.'],
    bossDown: ['우리가 해냈어!', '다들 정말 잘했어.', '상자 열기 전에 숨부터 쉬어.'],
    kill: ['도왔어!', '방금 거 봤어?', '잘 맞았다.', '여긴 됐어.', '옳지!'],
    hurt: ['나 괜찮아.', '조금 긁혔어.', '아야.', '괜찮아, 계속해.'],
    down: ['나는 나중에 일으켜도 돼.', '괜찮아, 먼저 정리해.', '아이고, 내가 누우면 안 되는데.', '잠깐만 쉬고 있을게.'],
    raised: ['고마워! 나도 갚을게.', '역시 같이 오길 잘했어.', '다시 가자!'],
    raising: ['내가 왔어. 이제 괜찮아.', '하나, 둘, 일어나자!', '푹 쉬었지? 가자.'],
    heroDown: ['{hero}! 지금 가고 있어!', '아무도 {hero}한테 못 가게 막아!'],
    heroLow: ['내 뒤로 와.', '조금만 쉬어, 내가 볼게.'],
    card: ['네가 좋아하는 걸로 골라.', '다 같이 좋은 것도 있더라.', '뭘 골라도 잘할 거야.'],
    loot: ['축하해!', '그거 너한테 딱이다.', '다들 뭐 나왔어?'],
    goOn: ['네가 정해. 나는 따라갈게.', '더 갈 힘 있어?', '조금만 더 해 볼까?'],
    leave: ['오늘 즐거웠어!', '다음에도 불러 줘.', '잘 자고, 물도 마시고.'],
    lobby: ['누구 같이 갈 사람?', '넘어진 사람 일으킨 게 오늘 다섯 번이야.', '새참 먹을 사람!', '처음이면 내가 같이 가 줄게.'],
  },
};

export interface AllyRules {
  /** 동료 레벨 = 플레이어 레벨 + [최소, 최대] */ levelOffset: readonly [number, number];
  /** 동료 장비: 그 레벨의 기준 한 타 대비 배율. 동료 하나가 같은 레벨 플레이어의 절반 안팎이다(적도 보스도 인원에 따라 강해지지 않는다) */ power: Record<AllyStyle, number>; life: Record<AllyStyle, number>;
  /** 적이 표적을 고를 때 이 동료까지의 거리에 곱한다(1보다 작으면 더 잘 물린다) */ aggroDist: Record<AllyStyle, number>;
  /** 쓰러진 사람에게 가기 시작하는 거리와 우선도 */ reviveSeek: Record<AllyStyle, number>;
  /** 같은 사람이 말하는 최소 간격과 파티 전체의 최소 간격(초) */ talkGap: number; partyTalkGap: number; talkChance: number;
  /** 같은 유형 무기가 한 파티에 둘을 넘지 않게 뽑는다 */ maxSameWeapon: number;
  /** 최근 만난 동료를 이 수만큼 덜 뽑는다 */ recentAvoid: number; roblox: string;
}
export const ALLY_RULES: AllyRules = {
  levelOffset: [-1, 1],
  power: { bold: 0.6, careful: 0.44, support: 0.46 },
  aggroDist: { bold: 0.85, careful: 1, support: 0.9 },
  life: { bold: 1.25, careful: 1.05, support: 1.2 },
  reviveSeek: { bold: 16, careful: 22, support: 40 },
  talkGap: 14, partyTalkGap: 5, talkChance: 0.35,
  maxSameWeapon: 2, recentAvoid: 6,
  roblox: '본 게임의 동료는 실제 사람이다. 이 표는 혼자 켠 시험판의 대역이며 이름과 문구는 빠른 채팅 문장과 빈 서버의 안내용 NPC에만 옮긴다.',
};

/** 실험실의 "사람 넷 대역". 동료가 성격 대신 이 값으로 싸운다. 카드를 고르지 않으므로 10웨이브 무렵 카드 한 벌의 평균 몫을 피해에 넣었다 */
export interface HumanProxyRules { power: number; life: number; aggroDist: number; roblox: string }
export const HUMAN_PROXY: HumanProxyRules = {
  power: 1.35, life: 1, aggroDist: 1,
  roblox: '사람 넷의 파티를 어림하는 시험값이다. 본 게임에는 옮기지 않고 보스 시간과 게이지를 재는 데만 쓴다. 이 값으로 적이나 보스를 강하게 하지 않는다. 새 모션은 없다.',
};
