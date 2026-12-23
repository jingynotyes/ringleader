/** True in the iPhone app, false on the website. Fixed when the game is built (`npm run app`), so the website carries none of the app's code. */
export const APP = import.meta.env.MODE === 'app';

export const PRIVACY = 'https://jingynotyes.github.io/ringleader/privacy.html';

/** A knock in the hand: hard when a hat is lost, light for a great ring. Browsers only do the hard one, and iPhone's browser neither. */
export function buzz(how: 'hard' | 'light') {
  if (APP) void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: how === 'hard' ? ImpactStyle.Heavy : ImpactStyle.Light })).catch(() => {});
  else if (how === 'hard') navigator.vibrate?.(60);
}

/** How far the notch, the rounded corners and the home bar reach into the screen. */
export function insets(): { top: number; right: number; bottom: number; left: number } {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const s = getComputedStyle(probe), px = (v: string) => parseFloat(v) || 0;
  const r = { top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft) };
  probe.remove();
  return r;
}
