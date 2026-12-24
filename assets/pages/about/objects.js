// Teardown: the small exploded objects beside each step of the story.
// Each object is a stack of layers drawn back to front in a 240 x 240 box. z says how far a layer
// travels along the explode axis (negative = towards the back). Plain line drawings, no brands.
// A story step in the YAML names one with "figure"; a step that names none (or one that is not here)
// gets OBJECT_FOR's generic module, drawn from the step's own words so it is always the same for that step.
'use strict';
window.OBJECTS = {
  laptop: {
    alt: 'Line drawing of a laptop that comes apart into lid, screen, deck and keyboard.',
    layers: [
      { z: -2, svg: '<rect x="50" y="54" width="140" height="98" rx="7"/><path class="thin" d="M62 66h116M62 140h116"/>' },
      { z: -1, svg: '<rect x="58" y="62" width="124" height="82" rx="2"/><path class="thin" d="M70 78h38M70 88h62M78 98h44M78 108h70M70 118h30"/><path class="acc" d="M112 78h26M106 118h18"/>' },
      { z: 0, svg: '<path d="M46 156h148l20 28a4 4 0 0 1-3 6H29a4 4 0 0 1-3-6z"/><path class="thin" d="M96 156v-5h48v5"/>' },
      { z: 1, svg: '<path d="M62 162h116l8 14H54z"/><path class="thin" d="M60 166.500h120M57 171h126M76 162l-3 14M92 162l-2 14M108 162l-1 14M124 162l1 14M140 162l2 14M156 162l3 14M170 162l4 14"/>' },
      { z: 2, svg: '<rect x="104" y="179" width="32" height="7" rx="1.500"/>' }
    ],
    screws: [[38, 186], [202, 186], [56, 58], [184, 58]]
  },
  radio: {
    alt: 'Line drawing of a valve radio that comes apart into back panel, chassis with valves, cabinet, speaker, dial and knobs.',
    layers: [
      { z: -2, svg: '<rect x="44" y="76" width="152" height="92" rx="9"/><path class="thin" d="M70 96h100M70 106h100M70 116h100M70 126h100M70 136h100"/>' },
      { z: -1, svg: '<path d="M56 152h128v8H56z"/><path d="M72 152v-26a8 8 0 0 1 16 0v26M104 152v-34a8 8 0 0 1 16 0v34M136 152v-26a8 8 0 0 1 16 0v26"/><path class="acc" d="M77 132v14M83 132v14M109 126v20M115 126v20M141 132v14M147 132v14"/><rect x="160" y="130" width="18" height="22"/><path class="thin" d="M160 137h18M160 144h18"/>' },
      { z: 0, svg: '<rect x="38" y="70" width="164" height="104" rx="14"/><circle cx="90" cy="122" r="34"/><rect x="136" y="92" width="52" height="24" rx="3"/><path d="M52 174v7h18v-7M170 174v7h18v-7"/>' },
      { z: 1, svg: '<circle cx="90" cy="122" r="31"/><circle class="thin" cx="90" cy="122" r="22"/><circle class="thin" cx="90" cy="122" r="13"/><circle class="thin" cx="90" cy="122" r="4"/>' },
      { z: 1.500, svg: '<rect x="139" y="95" width="46" height="18" rx="2"/><path class="thin" d="M145 108v-5M152 108v-8M159 108v-5M166 108v-8M173 108v-5M180 108v-8"/><path class="acc" d="M163 111V97"/>' },
      { z: 2.500, svg: '<circle cx="148" cy="146" r="10"/><path class="thin" d="M148 146l5-7"/><circle cx="176" cy="146" r="10"/><path class="thin" d="M176 146l-6-6"/>' }
    ],
    screws: [[50, 82], [190, 82], [50, 162], [190, 162]]
  },
  atm: {
    alt: 'Line drawing of a cash machine that comes apart into cabinet, front panel, screen, keypad and cash tray.',
    layers: [
      { z: -1.500, svg: '<rect x="62" y="30" width="116" height="182" rx="4"/><path class="thin" d="M74 60h92M74 110h92M74 160h92"/>' },
      { z: 0, svg: '<rect x="56" y="34" width="128" height="178" rx="7"/><rect x="72" y="52" width="96" height="60" rx="3"/><rect x="74" y="126" width="48" height="42" rx="2"/><path d="M132 132h36M132 150h36"/><rect x="74" y="180" width="92" height="18" rx="2"/>' },
      { z: 1, svg: '<rect x="76" y="56" width="88" height="52" rx="2"/><path class="thin" d="M86 68h44M86 78h66M86 88h30"/><path class="acc" d="M122 88h30"/>' },
      { z: 1.500, svg: '<rect x="77" y="129" width="42" height="36" rx="2"/><g class="dots"><circle cx="86" cy="137" r="2.200"/><circle cx="98" cy="137" r="2.200"/><circle cx="110" cy="137" r="2.200"/><circle cx="86" cy="147" r="2.200"/><circle cx="98" cy="147" r="2.200"/><circle cx="110" cy="147" r="2.200"/><circle cx="86" cy="157" r="2.200"/><circle cx="98" cy="157" r="2.200"/><circle cx="110" cy="157" r="2.200"/></g>' },
      { z: 2, svg: '<rect x="130" y="128" width="40" height="8" rx="2"/><rect class="acc" x="138" y="122" width="24" height="9" rx="1"/><rect x="130" y="146" width="40" height="7" rx="2"/><path class="thin" d="M136 153v9h28v-9"/>' },
      { z: 2.500, svg: '<rect x="78" y="183" width="84" height="12" rx="1.500"/><rect class="thin" x="92" y="176" width="56" height="11"/><circle class="thin" cx="120" cy="181.500" r="3"/>' }
    ],
    screws: [[64, 42], [176, 42], [64, 204], [176, 204]]
  },
  mic: {
    alt: 'Line drawing of a desk microphone that comes apart into stand, yoke, body, band and grille.',
    layers: [
      { z: -2, svg: '<ellipse cx="120" cy="198" rx="46" ry="9"/><path d="M116 198v-40h8v40"/><path class="thin" d="M166 198c22 0 30 8 44 6"/>' },
      { z: -1, svg: '<path d="M92 104v38a14 14 0 0 0 14 14h28a14 14 0 0 0 14-14v-38h-8v36a8 8 0 0 1-8 8h-24a8 8 0 0 1-8-8v-36z"/>' },
      { z: 0, svg: '<path d="M102 70a18 18 0 0 1 36 0v60a18 18 0 0 1-36 0z"/>' },
      { z: 1, svg: '<rect x="99" y="100" width="42" height="10" rx="2"/><circle class="acc" cx="120" cy="105" r="2.400"/>' },
      { z: 2, svg: '<path d="M103 96V70a17 17 0 0 1 34 0v26z"/><path class="thin" d="M104 66h32M103 74h34M103 82h34M103 90h34M112 55v41M120 53v43M128 55v41"/>' }
    ],
    screws: [[96, 122], [144, 122], [120, 186]]
  },
  camera: {
    alt: 'Line drawing of a film camera that comes apart into back door with film, body, lens mount, barrel and glass.',
    layers: [
      { z: -2, svg: '<rect x="44" y="88" width="152" height="84" rx="8"/><rect x="58" y="110" width="124" height="40"/><g class="dots"><circle cx="66" cy="115" r="1.600"/><circle cx="78" cy="115" r="1.600"/><circle cx="90" cy="115" r="1.600"/><circle cx="102" cy="115" r="1.600"/><circle cx="114" cy="115" r="1.600"/><circle cx="126" cy="115" r="1.600"/><circle cx="138" cy="115" r="1.600"/><circle cx="150" cy="115" r="1.600"/><circle cx="162" cy="115" r="1.600"/><circle cx="174" cy="115" r="1.600"/><circle cx="66" cy="145" r="1.600"/><circle cx="78" cy="145" r="1.600"/><circle cx="90" cy="145" r="1.600"/><circle cx="102" cy="145" r="1.600"/><circle cx="114" cy="145" r="1.600"/><circle cx="126" cy="145" r="1.600"/><circle cx="138" cy="145" r="1.600"/><circle cx="150" cy="145" r="1.600"/><circle cx="162" cy="145" r="1.600"/><circle cx="174" cy="145" r="1.600"/></g><path class="thin" d="M96 120v20M144 120v20"/>' },
      { z: 0, svg: '<path d="M48 84h44l9-16h38l9 16h44a8 8 0 0 1 8 8v74a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V92a8 8 0 0 1 8-8z"/><path d="M54 84v-7h18v7M164 84v-9h22v9"/><rect x="152" y="94" width="22" height="12" rx="2"/><path class="thin" d="M40 104h160M40 160h160"/><circle class="acc" cx="62" cy="96" r="3"/>' },
      { z: 1, svg: '<circle cx="120" cy="132" r="36"/><circle class="thin" cx="120" cy="132" r="31"/>' },
      { z: 2, svg: '<circle cx="120" cy="132" r="27"/><path class="thin" d="M120 105v6M147 132h-6M120 159v-6M93 132h6M139 113l-4 4M139 151l-4-4M101 151l4-4M101 113l4 4"/>' },
      { z: 3, svg: '<circle cx="120" cy="132" r="17"/><path class="acc" d="M110 126a12 12 0 0 1 10-6"/><circle class="thin" cx="120" cy="132" r="7"/>' }
    ],
    screws: [[50, 164], [190, 164], [50, 96], [190, 112]]
  }
};

// The fallback: a small unnamed module (back plate, circuit board, case, front panel, knobs).
// Its vents, traces, chips, panel and knobs are picked from a hash of the key, so every new step
// gets its own drawing without anyone drawing one.
window.OBJECT_FOR = function (name, key) {
  if (name && Object.prototype.hasOwnProperty.call(window.OBJECTS, name)) return window.OBJECTS[name];
  let h = 2166136261; const str = String(key || name || 'module');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  // back plate with vent slots
  let back = '<rect x="56" y="62" width="128" height="126" rx="6"/>', n = ri(4, 6), d = '';
  for (let i = 0; i < n; i++) { const y = 84 + i * (82 / (n - 1)); d += 'M78 ' + y.toFixed(1) + 'h84'; }
  back += '<path class="thin" d="' + d + '"/>';
  // board: traces, chips, one accent part
  let board = '<rect x="64" y="70" width="112" height="110" rx="2"/>', tr = '';
  for (let i = 0; i < 3; i++) { const x = 74 + ri(0, 8) * 6, y = 80 + i * 30 + ri(0, 2) * 4, w = ri(4, 12) * 6, v = (r() < .5 ? -1 : 1) * ri(2, 4) * 5; tr += 'M' + x + ' ' + y + 'h' + Math.min(w, 166 - x) + 'v' + (y + v > 172 || y + v < 76 ? -v : v); }
  board += '<path class="thin" d="' + tr + '"/>';
  const chips = ri(2, 3);
  for (let i = 0; i < chips; i++) { const w = ri(3, 5) * 6, x = 72 + i * 34 + ri(0, 2) * 3, y = 92 + ((i * 37 + ri(0, 3) * 9) % 62); board += '<rect x="' + x + '" y="' + y + '" width="' + Math.min(w, 170 - x) + '" height="14" rx="1"/>'; }
  const cx = ri(84, 156), cy = ri(86, 164);
  board += r() < .5 ? '<circle class="acc" cx="' + cx + '" cy="' + cy + '" r="6"/>' : '<path class="acc" d="M' + (cx - 12) + ' ' + cy + 'h24M' + (cx - 12) + ' ' + (cy + 6) + 'h14"/>';
  // case with a window, on feet
  const kind = ri(0, 2);
  let cas = '<rect x="50" y="56" width="140" height="138" rx="10"/><path d="M64 194v7h18v-7M158 194v7h18v-7"/>', panel = '', knobs = '';
  if (kind === 0) {          // a meter window over a row of knobs
    cas += '<rect x="68" y="72" width="104" height="52" rx="3"/>';
    panel = '<rect x="72" y="76" width="96" height="44" rx="2"/><path class="thin" d="M84 112a36 36 0 0 1 72 0"/><path class="acc" d="M120 112l' + ri(-22, 22) + ' -26"/>';
    const k = ri(2, 3);
    for (let i = 0; i < k; i++) { const x = 120 + (i - (k - 1) / 2) * 38, t = r() * 6.283; knobs += '<circle cx="' + x.toFixed(1) + '" cy="156" r="12"/><path class="thin" d="M' + x.toFixed(1) + ' 156l' + (Math.cos(t) * 9).toFixed(1) + ' ' + (Math.sin(t) * 9).toFixed(1) + '"/>'; }
  } else if (kind === 1) {   // a speaker grid beside a slider
    cas += '<rect x="66" y="74" width="62" height="100" rx="3"/><rect x="142" y="74" width="30" height="100" rx="3"/>';
    let dots = '<g class="dots">';
    for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) dots += '<circle cx="' + (76 + x * 14) + '" cy="' + (84 + y * 13.4).toFixed(1) + '" r="2.200"/>';
    panel = '<rect x="69" y="77" width="56" height="94" rx="2"/>' + dots + '</g><path class="thin" d="M157 82v84"/>';
    knobs = '<rect x="147" y="' + ri(88, 146) + '" width="20" height="12" rx="2"/><rect class="acc" x="150" y="78" width="14" height="5" rx="1"/>';
  } else {                   // a small display over keys
    cas += '<rect x="66" y="72" width="108" height="46" rx="3"/>';
    let lines = ''; for (let i = 0; i < 3; i++) lines += 'M78 ' + (86 + i * 10) + 'h' + ri(3, 12) * 6;
    panel = '<rect x="70" y="76" width="100" height="38" rx="2"/><path class="thin" d="' + lines + '"/><path class="acc" d="M' + ri(130, 150) + ' 106h14"/>';
    const cols = ri(3, 4);
    for (let y = 0; y < 2; y++) for (let x = 0; x < cols; x++) knobs += '<rect x="' + (120 + (x - (cols - 1) / 2) * 26 - 9).toFixed(1) + '" y="' + (134 + y * 24) + '" width="18" height="14" rx="2"/>';
  }
  return {
    alt: 'Line drawing of a small module that comes apart into back plate, circuit board, case, front panel and controls.',
    layers: [{ z: -2, svg: back }, { z: -1, svg: board }, { z: 0, svg: cas }, { z: 1, svg: panel }, { z: 2, svg: knobs }],
    screws: [[60, 66], [180, 66], [60, 184], [180, 184]]
  };
};
