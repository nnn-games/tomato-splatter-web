// 소리의 입구. createAudio는 AudioApi에 강도·먹먹함 같은 선택 기능을 더한 것을 돌려준다.
import { createEngine, type GameAudio } from './engine';

export type { AudioStats, GameAudio } from './engine';
export { runIntensity, soundsFor, type SoundContext, type SoundCue } from './events';
export { ARENA_MUSIC, MUSIC_IDS, SFX, SFX_IDS, resolveMusic, resolveSfx, type MusicId, type SfxId } from './ids';

/** WebAudio가 없는 곳(Node·시험)에서도 안전하다. 첫 사용자 입력에서 unlock()을 부른다 */
export function createAudio(): GameAudio {
  return createEngine();
}
