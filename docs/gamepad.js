const standardButtons = [15,14,13,12,8,9,0,1,2,3,4,5];
const deadZone = 0.45;

export function controllerMask(pad) {
  if (!pad) return 0;
  let mask = 0;
  for (let bit=0; bit<standardButtons.length; bit++) {
    if (pad.buttons[standardButtons[bit]]?.pressed) mask |= 1 << bit;
  }
  const [x=0,y=0] = pad.axes;
  if (x > deadZone) mask |= 1;
  if (x < -deadZone) mask |= 2;
  if (y > deadZone) mask |= 4;
  if (y < -deadZone) mask |= 8;
  return mask;
}

export function controllerReader(view, status) {
  let lastStatus, blocked=false;
  function describe(message) {
    if (message!==lastStatus) { status.textContent=message; lastStatus=message }
  }
  return () => {
    if (blocked) return null;
    if (!view.navigator.getGamepads) {
      describe('Controller input is unavailable in this browser.');
      return null;
    }
    try {
      const pads=view.navigator.getGamepads();
      let unrecognized=false;
      for(const pad of pads) {
        if (!pad?.connected) continue;
        if (pad.mapping==='standard') { describe(pad.id || 'Controller connected'); return pad }
        unrecognized=true;
      }
      describe(unrecognized?'This controller has no standard button mapping.':'Pair your controller, then press a button here.');
    } catch {
      blocked=true;
      describe('Controller access is unavailable here. Open Duet in a browser window.');
    }
    return null;
  };
}
