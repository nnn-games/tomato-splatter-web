// 말풍선 줄 나누기와 풍선끼리 겹치지 않게 올리기(순수 계산).

/**
 * 폭 안에 들어가게 줄을 나눈다. 띄어쓰기에서 먼저 끊고, 한 낱말이 폭보다 길면 글자 단위로 끊는다.
 * maxLines를 넘으면 마지막 줄 끝을 …로 줄인다.
 */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number, maxLines = 4): string[] {
  const lines: string[] = [];
  const words = text.trim().split(/\s+/);
  let cur = '';
  const push = (s: string): void => void lines.push(s);
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= maxWidth) { cur = next; continue; }
    if (cur) push(cur);
    cur = '';
    if (measure(word) <= maxWidth) { cur = word; continue; }
    // 긴 낱말은 글자로 자른다
    let part = '';
    for (const ch of word) {
      if (measure(part + ch) > maxWidth && part) { push(part); part = ''; }
      part += ch;
    }
    cur = part;
  }
  if (cur) push(cur);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last}…`;
  return kept;
}

export interface Box { x: number; y: number; w: number; h: number }
/**
 * 화면 상자들을 아래쪽 것부터 놓고, 겹치면 위로 올린다. 화면 밖으로 나가지 않게 가로를 붙잡는다.
 * order는 미리 잡아 둔 순서 배열(재사용)이다.
 */
export function settleBoxes(boxes: Box[], count: number, viewW: number, margin: number, order: number[]): void {
  order.length = count;
  for (let i = 0; i < count; i++) order[i] = i;
  order.sort((a, b) => boxes[b].y + boxes[b].h - (boxes[a].y + boxes[a].h));
  for (let k = 0; k < count; k++) {
    const b = boxes[order[k]];
    b.x = Math.max(margin, Math.min(viewW - margin - b.w, b.x));
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (let j = 0; j < k; j++) {
        const o = boxes[order[j]];
        if (b.x < o.x + o.w + 1 && b.x + b.w + 1 > o.x && b.y < o.y + o.h + 1 && b.y + b.h + 1 > o.y) { b.y = o.y - b.h - 2; moved = true; }
      }
      if (!moved) break;
    }
  }
}
