// Keyboard and mouse input: a live set of held keys, edge-triggered presses,
// and click-to-fly autopilot targets. Arrow keys and space never scroll the
// page while the game has focus.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;

  const keyName = (e) => e.key.toLowerCase();

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyName(e));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  // pointerdown (not click) so the autopilot responds on the press, and so
  // touch taps work the same way as mouse clicks.
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 720;
    click = { x, y };
  });

  return {
    keys,
    // True once for the frame after the key went down, then consumed.
    wasPressed(k) {
      return pressed.has(k);
    },
    // The latest click point in game coordinates, or null.
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    // Call at the end of each frame so presses do not linger.
    endFrame() {
      pressed.clear();
    },
  };
}
