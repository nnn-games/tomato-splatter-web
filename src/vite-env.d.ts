// 브라우저 전역의 추가 타입.
/// <reference types="vite/client" />

interface Window {
  /** 자동 시험과 콘솔 점검용 창구. src/app/devtools.ts가 채운다 */
  __tomato?: import('./app/devtools').TomatoHook;
}
