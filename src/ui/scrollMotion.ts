/** 코드로 스크롤할 때의 움직임. 기기에서 움직임 줄이기를 켰으면 바로 옮김 */
export function scrollMotion(): ScrollBehavior {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return still ? 'auto' : 'smooth';
}
