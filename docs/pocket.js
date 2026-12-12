export const $ = (() => {
  const elements = new Map(Array.from(document.querySelectorAll('[id]'), el => [el.id, el]));
  return id => elements.get(id);
})();

export const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const preference = window.matchMedia('(prefers-color-scheme: dark)');
const pickers = [...document.querySelectorAll('[data-theme-picker]')];
function applyTheme(){
  const choice = localStorage.duetTheme || 'system';
  const dark = choice === 'system' ? preference.matches : choice === 'dark';
  for(const doc of new Set([document, $('player').ownerDocument])){
    doc.documentElement.dataset.theme = dark ? 'dark' : 'light';
    doc.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#18201d':'#f6f5ee');
  }
  pickers.forEach(p => p.value = choice);
}
pickers.forEach(p => p.onchange = () => {localStorage.duetTheme=p.value;applyTheme()});
preference.addEventListener('change',applyTheme);
applyTheme();

export function setupPocket(player, bindView, visibility) {
  const deck = $('player'), button = $('pocket'), home = deck.parentNode;
  const dialogs = [$('controls'), $('conflict')];
  let pocket;
  button.hidden = isMobile;
  let padSpace=0, removedSpace=0;
  function measurePad(){
    const pad=$('gamepad');
    if (!pad.hidden) padSpace=pad.offsetHeight+(parseFloat(pocket.getComputedStyle(deck).rowGap)||0);
    return padSpace;
  }
  deck.addEventListener('padchange',()=>{
    if (!pocket || pocket.closed || pocket.document.fullscreenElement) return;
    const minHeight=deck.dataset.layout==='stack'?pocket.innerWidth+1:175;
    if ($('gamepad').hidden) removedSpace=Math.min(padSpace,Math.max(0,pocket.innerHeight-minHeight));
    if (!$('gamepad').hidden) measurePad();
    const change=$('gamepad').hidden ? -removedSpace : removedSpace;
    pocket.resizeBy(0,change);
  });

  function returnGame() {
    if (!pocket) return;
    const old = pocket;
    pocket = null;
    deck.classList.remove('expanded');
    $('full').textContent = 'Fullscreen';
    home.insertBefore(deck, $('dockNotice'));
    document.body.append(...dialogs);
    $('dockNotice').hidden = true;
    button.textContent = 'Pop out';
    bindView(window);
    player.schedule?.();
    if (!old.closed) old.close();
  }
  $('dockBack').onclick = returnGame;
  button.onclick = () => {
    if (pocket) { returnGame(); return; }
    const height = Math.min(840, Math.max(400, screen.availHeight - 100));
    const width = Math.max(320,Math.min(430, Math.round(height * .53)));
    const initialHeight = $('gamepad').hidden ? height - Math.round(Math.min(64,(width-122)/5.36)*2.68 + 13) : height;
    removedSpace=height-Math.max(width+6,initialHeight);
    const win = window.open('', '_blank', 'popup=yes,width='+width+',height='+Math.max(width+6,initialHeight)+',resizable=yes');
    if (!win) { $('status').textContent = 'Allow pop-ups for Duet to open the handheld window.'; return; }
    pocket = win;
    const doc = win.document;
    doc.open();
    doc.write('<!doctype html><html lang="en"><head><title>Duet DS</title></head><body></body></html>');
    doc.close();
    doc.title = $('playing').textContent + ' · Duet DS';
    const css = doc.createElement('style');
    const sheet = document.querySelector('link[rel=stylesheet]').sheet;
    css.textContent = Array.from(sheet.cssRules,rule=>rule.cssText).join('\n');
    doc.head.append(css);
    if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
    deck.classList.remove('expanded');
    $('full').textContent = 'Fullscreen';
    doc.body.append(deck, ...dialogs);
    applyTheme();
    measurePad();
    $('dockNotice').hidden = false;
    button.textContent = 'Dock';
    bindView(win);
    doc.addEventListener('visibilitychange', visibility);
    win.addEventListener('pagehide', returnGame, {once:true});
    win.focus();
    player.schedule?.();
  };
  window.addEventListener('pagehide', returnGame);
  return returnGame;
}



