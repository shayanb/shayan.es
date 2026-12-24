// Peeled: the arcade cabinet around Shayan's Crypto Space Invaders.
// The game's own code is in game/ and is not changed here. This file only decides when it runs:
// it starts on the Start button, listens to the keyboard only while it is the live game on screen,
// pauses when the cabinet scrolls out of view, adds touch buttons that press the same keys,
// and stops the loop once the game is over so "Play again" can start a fresh one.
'use strict';
(function () {
  const $ = s => document.querySelector(s);
  const cab = $('#cab'), canvas = $('#gameCanvas'), attract = $('#attract'), over = $('#over'), paused = $('#paused'), soundBtn = $('#sound');
  if (!cab || !canvas || typeof CryptoSpaceInvaders === 'undefined') return;
  let game = null, audio = null, soundOn = false, inView = false;

  class Cabinet extends CryptoSpaceInvaders {
    // the same keys as the original, but only for the game that is being played and can be seen
    setupEventListeners() {
      document.addEventListener('keydown', e => {
        if (!this.live || !inView) return;
        const tag = e.target && e.target.tagName; if (e.code === 'Space' && tag === 'A') return;
        this.keys[e.key.toLowerCase()] = true; this.keys[e.code] = true;
        if (e.key >= '1' && e.key <= '4') { this.weaponType = parseInt(e.key) - 1; this.updateUI(); }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      });
      document.addEventListener('keyup', e => { if (!this.live) return; this.keys[e.key.toLowerCase()] = false; this.keys[e.code] = false; });
      this.canvas.addEventListener('contextmenu', e => { if (this.live) e.preventDefault(); });
      this.live = true; this.updateUI(); sync();
    }
    gameLoop() {
      if (this.ended) return;
      if (this.paused) { this.waiting = true; return; }
      super.gameLoop();
    }
    resume() { this.paused = false; if (this.waiting) { this.waiting = false; this.gameLoop(); } }
    gameOver() {
      if (this.ended) return;                 // the original can call this once per frame, and once per invader
      super.gameOver(); this.ended = true; this.live = false; this.keys = {};
      over.hidden = false; paused.hidden = true; $('#replay').focus({ preventScroll: true });
    }
    updateUI() { super.updateUI(); document.querySelectorAll('.weapon-item').forEach(b => b.classList.toggle('sel', +b.dataset.w === this.weaponType)); }
  }

  function start() {
    attract.hidden = true; over.hidden = true;
    game = new Cabinet();
    // one audio system for every round, silent until Sound is switched on
    if (audio) { try { game.audioSystem.audioContext && game.audioSystem.audioContext.close(); } catch (_) {} game.audioSystem = audio; } else audio = game.audioSystem;
    audio.enabled = soundOn && !!audio.audioContext;
    canvas.focus({ preventScroll: true });
    sync();
  }
  function sync() { if (!game || game.ended) { paused.hidden = true; return; } if (inView && !document.hidden) { paused.hidden = true; game.resume(); } else { game.paused = true; game.keys = {}; paused.hidden = false; } }
  $('#start').addEventListener('click', start);
  $('#replay').addEventListener('click', start);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { inView = es[0].isIntersecting && es[0].intersectionRatio > .3; sync(); }, { threshold: [0, .3, .6] }).observe($('#crt'));
  else inView = true;
  document.addEventListener('visibilitychange', sync);

  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.textContent = soundOn ? 'Sound: on' : 'Sound: off';
    if (audio) { audio.enabled = soundOn && !!audio.audioContext; if (soundOn) audio.resume(); }
  });

  // weapons can be picked with a finger too; the number keys still work
  document.querySelectorAll('.weapon-item').forEach(b => b.addEventListener('click', () => { if (game && game.live) { game.weaponType = +b.dataset.w; game.updateUI(); canvas.focus({ preventScroll: true }); } }));

  // touch pad: each button holds down the key the game already listens for
  document.querySelectorAll('.pk').forEach(b => {
    const set = on => {
      b.classList.toggle('on', on); if (!game || !game.live) return;
      if (b.dataset.k === 'laser') { game.keys['shift'] = on; game.keys[' '] = on; } else game.keys[b.dataset.k] = on;
    };
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, () => set(false)));
    b.addEventListener('contextmenu', e => e.preventDefault());
    // keyboard users on the pad: Enter or Space taps the key briefly
    b.addEventListener('click', e => { if (e.detail === 0) { set(true); setTimeout(() => set(false), 140); } });
  });
})();
