/* 띠아네룩북 — 손그림 SVG 아트 (월별 계절 일러스트 + 날씨 아이콘) */
(function () {
  const N = '#2E4E7E';

  /* ---------- 날씨 아이콘 ---------- */
  function weatherIcon(kind, size = 16, color = N) {
    const c = color, s = size;
    const w = (inner) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    if (kind === 'clear')
      return w(`<circle cx="12" cy="12" r="4.1" fill="#FFD75E" stroke="${c}"/>
        <path d="M12 2.4v2.1M12 19.5v2.1M2.4 12h2.1M19.5 12h2.1M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/>`);
    if (kind === 'cloudy')
      return w(`<path d="M7 18.2h9.6a3.4 3.4 0 0 0 .3-6.8 4.9 4.9 0 0 0-9.4-1.2A3.7 3.7 0 0 0 7 18.2Z"/>`);
    if (kind === 'rain')
      return w(`<path d="M7.4 14.4h9.2a3.2 3.2 0 0 0 .3-6.4A4.6 4.6 0 0 0 8 6.9a3.5 3.5 0 0 0-.6 7.5Z"/>
        <path d="M9.2 16.8l-.9 2.7M12.4 16.8l-.9 2.7M15.6 16.8l-.9 2.7"/>`);
    if (kind === 'snow')
      return w(`<path d="M7.4 14.2h9.2a3.2 3.2 0 0 0 .3-6.4A4.6 4.6 0 0 0 8 6.7a3.5 3.5 0 0 0-.6 7.5Z"/>
        <path d="M9 17.6v2M8.2 18.6h1.6M15 17.6v2M14.2 18.6h1.6M12 20.4v.1"/>`);
    return '';
  }

  function iconURL(kind, size = 96, color = N) {
    const s = weatherIcon(kind, size, color);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }

  /* ---------- 공통 조각 ---------- */
  const cloudAt = (x, y, k = 1, fill = '#fff') =>
    `<g transform="translate(${x} ${y}) scale(${k})"><path d="M3 25C-1.6 17 3 8.4 11 7.8 12 1.4 20.4 -3 26.6 1.2 31 -4 40 -2.2 42 5c7.4-.6 12.4 4.2 11.6 10C54.4 20.6 50 25 44.6 25Z" fill="${fill}" stroke="${N}" stroke-width="2.7" stroke-linejoin="round"/></g>`;

  const sunShape = (r = 15) =>
    `<circle r="${r}" fill="#FFD75E" stroke="${N}" stroke-width="2.6"/>
     <path d="M0 ${-r - 5}v-4.6M0 ${r + 5}v4.6M${-r - 5} 0h-4.6M${r + 5} 0h4.6M${(-r - 3).toFixed(1)} ${(-r - 3).toFixed(1)}l-3.2-3.2M${r + 3} ${r + 3}l3.2 3.2M${r + 3} ${(-r - 3).toFixed(1)}l3.2-3.2M${(-r - 3).toFixed(1)} ${r + 3}l-3.2 3.2" stroke="${N}" stroke-width="2.5" stroke-linecap="round"/>`;

  const rainDrops = (y0 = 40) => {
    const pts = [[36, 0], [72, 26], [118, 4], [150, 44], [236, 0], [268, 30], [312, 8], [352, 40], [96, 62], [330, 76], [22, 74], [200, 66]];
    return pts.map(([x, dy]) => `<path d="M${x} ${y0 + dy}l-8 24" stroke="#5B82BC" stroke-width="3.4" stroke-linecap="round" opacity=".85"/>`).join('');
  };

  const snowFlakes = () => {
    const pts = [[40, 30], [96, 12], [150, 46], [206, 16], [258, 52], [312, 24], [354, 62], [70, 70], [178, 78], [286, 86]];
    return pts.map(([x, y]) =>
      `<g transform="translate(${x} ${y})" stroke="#9CBCDF" stroke-width="2.4" stroke-linecap="round">
        <path d="M0 -6v12M-5.2 -3l10.4 6M-5.2 3l10.4 -6"/></g>`).join('');
  };

  const grass = (x, y, s = 1) =>
    `<g transform="translate(${x} ${y}) scale(${s})" stroke="${N}" stroke-width="2.6" stroke-linecap="round" fill="none">
      <path d="M0 0c0 -6 1 -9 3 -12M0 0c-1 -5 -3 -8 -6 -10M0 0c1 -5 3 -7 6 -8"/></g>`;

  const leafShape = (x, y, r, fill) =>
    `<path d="M${x} ${y}c-${r * 0.9} -${r * 0.7} -${r * 1.1} -${r * 1.5} -${r * 0.6} -${r * 1.9} ${r * 0.4} -${r * 0.3} ${r * 0.6} 0 ${r * 0.6} ${r * 0.2} 0 -${r * 0.2} ${r * 0.2} -${r * 0.5} ${r * 0.6} -${r * 0.2} ${r * 0.5} ${r * 0.4} ${r * 0.3} ${r * 1.2} -${r * 0.6} ${r * 1.9}z" fill="${fill}"/>`;

  function trunk(x, y, h, sw = 4.4) {
    return `<path d="M${x} ${y}C${x + 2} ${(y - h * .34).toFixed(1)} ${x + 1} ${(y - h * .7).toFixed(1)} ${x} ${(y - h).toFixed(1)}" stroke="${N}" stroke-width="${sw}" fill="none" stroke-linecap="round"/>
      <path d="M${x + 1} ${(y - h * .46).toFixed(1)}c-9 -6 -16 -13 -21 -23M${x + 1} ${(y - h * .63).toFixed(1)}c8 -6 15 -13 19 -22M${x} ${(y - h * .8).toFixed(1)}c-6 -4 -11 -10 -14 -17" stroke="${N}" stroke-width="${sw * .78}" fill="none" stroke-linecap="round"/>`;
  }

  function canopy(cx, cy, rx, ry, fill, dots) {
    let out = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
    (dots || []).forEach(([dx, dy, r, c]) => (out += `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r}" fill="${c || fill}" stroke="none"/>`));
    return out;
  }

  /* ---------- 나무들 ---------- */
  function ginkgoTree(x, y) {
    let s = trunk(x, y, 96);
    const spots = [[0, -96, 7], [-10, -88, 6], [9, -86, 6], [-21, -78, 6.5], [19, -76, 6], [-13, -104, 5.5], [14, -102, 5.5], [-2, -112, 5], [26, -66, 5.5], [-28, -66, 5.5]];
    spots.forEach(([dx, dy, r]) => (s += `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${r}" ry="${r * .82}" fill="#F6CB4E" stroke="${N}" stroke-width="2"/>`));
    s += `<path d="M${x - 4} ${y - 4}c-12 6 -18 2 -24 0M${x + 3} ${y - 2}c11 4 17 2 22 -1" stroke="${N}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    return s;
  }

  function berryTree(x, y) {
    let s = trunk(x, y, 104);
    const spots = [[-4, -100, 5], [6, -94, 4.6], [-16, -86, 5], [12, -80, 5], [-26, -70, 4.6], [20, -72, 5], [-10, -112, 4.4], [2, -76, 4.2], [26, -96, 4.6], [-30, -92, 4.2]];
    spots.forEach(([dx, dy, r]) => (s += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="#DD5B4C" stroke="${N}" stroke-width="1.9"/>`));
    return s;
  }

  function mapleTree(x, y) {
    let s = trunk(x, y, 92);
    const spots = [[0, -92, 8], [-12, -84, 7], [11, -82, 7], [-24, -72, 7], [23, -70, 6.5], [-4, -104, 6], [16, -98, 6], [-34, -60, 5.5], [32, -58, 5.5]];
    spots.forEach(([dx, dy, r]) => (s += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="#D25C4E" stroke="${N}" stroke-width="2"/>`));
    for (let i = 0; i < 4; i++) s += leafShape(x - 30 + i * 18, y - 46 - (i % 2) * 12, 5.2, '#D25C4E');
    return s;
  }

  function blossomTree(x, y) {
    let s = trunk(x, y, 96);
    const spots = [[0, -96, 9], [-14, -86, 8], [13, -86, 8], [-26, -74, 7], [26, -74, 7], [-4, -108, 6.5], [18, -102, 6], [-36, -64, 6], [36, -62, 6], [4, -76, 6]];
    spots.forEach(([dx, dy, r]) => {
      s += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="#F7C2D0" stroke="${N}" stroke-width="1.9"/>`;
      s += `<circle cx="${x + dx - r * .35}" cy="${y + dy - r * .3}" r="${r * .34}" fill="#FFF" opacity=".75"/>`;
    });
    return s;
  }

  function greenTree(x, y) {
    let s = trunk(x, y, 92);
    const spots = [[0, -92, 12], [-13, -80, 10], [13, -80, 10], [-4, -104, 8], [22, -68, 8], [-24, -68, 8]];
    spots.forEach(([dx, dy, r]) => (s += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="#9CCB84" stroke="${N}" stroke-width="2"/>`));
    return s;
  }

  function bareTree(x, y, snow) {
    let s = trunk(x, y, 100);
    s += `<path d="M${x - 1} ${y - 100}c-8 -9 -13 -18 -15 -28M${x - 1} ${y - 100}c7 -8 12 -16 14 -27" stroke="${N}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    if (snow) {
      s += `<path d="M${x - 20} ${y - 54}c-2 -3 0 -5 3 -4M${x + 18} ${y - 50}c2 -3 0 -5 -3 -4M${x - 4} ${y - 100}c-4 -4 -6 -8 -7 -12" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/>`;
      s += `<circle cx="${x - 30}" cy="${y - 40}" r="2.6" fill="#fff"/><circle cx="${x + 26}" cy="${y - 34}" r="2.4" fill="#fff"/>`;
    }
    return s;
  }

  function pineTree(x, y, k = 1) {
    return `<g transform="translate(${x} ${y}) scale(${k})" stroke="${N}" stroke-width="3" stroke-linejoin="round">
      <path d="M0 -66 22 -26H-22Z" fill="#A9C9A2"/>
      <path d="M0 -44 26 2H-26Z" fill="#A9C9A2"/>
      <path d="M0 2v12" stroke-width="4" stroke-linecap="round"/>
      <path d="M-14 -22c5 -3 9 -3 14 0M-17 -2c6 -3 11 -3 17 0" stroke="#fff" stroke-width="3.6" stroke-linecap="round" fill="none"/>
    </g>`;
  }

  function palmTree(x, y) {
    let s = `<path d="M${x} ${y}c-6 -30 -4 -60 6 -84" stroke="${N}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M${x + 6} ${y - 84}c-16 -10 -30 -12 -42 -6c14 -8 30 -8 42 6ZM${x + 6} ${y - 84}c14 -12 28 -14 40 -8c-14 -8 -30 -6 -40 8ZM${x + 6} ${y - 84}c-8 -16 -18 -26 -30 -30c10 10 20 18 30 30ZM${x + 6} ${y - 84}c10 -16 22 -24 34 -26c-12 10 -24 16 -34 26ZM${x + 6} ${y - 84}c0 -18 2 -30 8 -40c-2 14 -4 26 -8 40Z" fill="#8FC26A" stroke="${N}" stroke-width="3.2" stroke-linejoin="round"/>`;
    s += `<path d="M${x + 6} ${y - 84}c-16 -2 -30 2 -40 10M${x + 6} ${y - 84}c16 -2 28 4 36 12" stroke="#7FB25F" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    s += `<circle cx="${x + 10}" cy="${y - 78}" r="4" fill="#C98A4B" stroke="${N}" stroke-width="2"/>`;
    return s;
  }

  function xmasTree(x, y) {
    let s = `<path d="M${x} ${y}v14" stroke="${N}" stroke-width="4.5" stroke-linecap="round"/>`;
    s += `<path d="M${x} ${y - 96}L${x + 16} ${y - 62}H${x - 16}Z" fill="#8DBE8A" stroke="${N}" stroke-width="2.8" stroke-linejoin="round"/>`;
    s += `<path d="M${x} ${y - 78}L${x + 24} ${y - 34}H${x - 24}Z" fill="#8DBE8A" stroke="${N}" stroke-width="2.8" stroke-linejoin="round"/>`;
    s += `<path d="M${x} ${y - 56}L${x + 30} ${y}H${x - 30}Z" fill="#8DBE8A" stroke="${N}" stroke-width="2.8" stroke-linejoin="round"/>`;
    s += `<path d="M${x} ${y - 96}l2.4 5.4 5.8.6-4.3 4 1.2 5.8-5.1-3-5.1 3 1.2-5.8-4.3-4 5.8-.6Z" fill="#FFD75E" stroke="${N}" stroke-width="2"/>`;
    [[-8, -44, '#DD5B4C'], [8, -58, '#F0B24A'], [-6, -22, '#F0B24A'], [10, -34, '#DD5B4C'], [-12, -70, '#8FC3E8']].forEach(([dx, dy, c]) => {
      s += `<circle cx="${x + dx}" cy="${y + dy}" r="3.4" fill="${c}" stroke="${N}" stroke-width="1.6"/>`;
    });
    s += `<path d="M${x - 30} ${y}c8 -4 16 -4 24 0M${x + 6} ${y}c8 -4 16 -4 24 0" stroke="#fff" stroke-width="3.2" stroke-linecap="round" fill="none"/>`;
    return s;
  }

  /* ---------- 꽃 ---------- */
  function blossomFlower(x, y, r, c) {
    return `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) =>
      `<ellipse cx="${(Math.cos(a * Math.PI / 180) * r * .72).toFixed(1)}" cy="${(Math.sin(a * Math.PI / 180) * r * .72).toFixed(1)}" rx="${(r * .62).toFixed(1)}" ry="${(r * .48).toFixed(1)}" fill="${c}" stroke="${N}" stroke-width="1.5" transform="rotate(${a})"/>`).join('')}<circle r="${(r * .34).toFixed(1)}" fill="#F6D24D" stroke="${N}" stroke-width="1.4"/></g>`;
  }

  function hydrangea(x, y) {
    let s = `<path d="M${x} ${y}c-2 -14 0 -24 2 -32M${x} ${y - 18}c-8 -4 -12 -10 -14 -18M${x} ${y - 22}c8 -4 12 -10 14 -18" stroke="#6E9B68" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const balls = [[-16, -46, 13, '#8FB4DE'], [12, -52, 14, '#A99BDA'], [-2, -68, 12, '#C9A6D8'], [22, -38, 10, '#8FB4DE']];
    balls.forEach(([dx, dy, r, c]) => {
      s += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="${c}" opacity=".92"/>`;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        s += `<circle cx="${(x + dx + Math.cos(a) * r * .55).toFixed(1)}" cy="${(y + dy + Math.sin(a) * r * .55).toFixed(1)}" r="${(r * .28).toFixed(1)}" fill="#fff" opacity=".55"/>`;
      }
      s += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="none" stroke="${N}" stroke-width="2"/>`;
    });
    return s;
  }

  function sunflower(x, y, k = 1) {
    return `<g transform="translate(${x} ${y}) scale(${k})">
      <path d="M0 0v-78" stroke="#6E9B68" stroke-width="4" stroke-linecap="round"/>
      <path d="M0 -30c-10 -2 -14 -8 -16 -14M0 -46c10 -2 14 -8 16 -14" stroke="#6E9B68" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g transform="translate(0 -96)">
        ${[...Array(10)].map((_, i) => `<ellipse cx="0" cy="-13" rx="5" ry="11" fill="#F2C64B" stroke="${N}" stroke-width="1.7" transform="rotate(${i * 36})"/>`).join('')}
        <circle r="9" fill="#8B6A3E" stroke="${N}" stroke-width="2"/>
      </g>
    </g>`;
  }

  function cosmos(x, y, k = 1, c = '#F2A6B6') {
    return `<g transform="translate(${x} ${y}) scale(${k})">
      <path d="M0 0C-2 -18 2 -32 0 -44" stroke="#7FA468" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <g transform="translate(0 -46)">
        ${[...Array(8)].map((_, i) => `<path d="M0 -3v-8" stroke="${c}" stroke-width="3.4" stroke-linecap="round" transform="rotate(${i * 45})"/>`).join('')}
        <circle r="3.4" fill="#F6D24D" stroke="${N}" stroke-width="1.4"/>
      </g>
    </g>`;
  }

  function dandelion(x, y, k = 1) {
    return `<g transform="translate(${x} ${y}) scale(${k})">
      <path d="M0 0v-30" stroke="#7FA468" stroke-width="2.6" stroke-linecap="round"/>
      <g transform="translate(0 -32)" fill="#fff" stroke="${N}" stroke-width="1.5">
        ${[...Array(7)].map((_, i) => `<circle cx="${(Math.cos(i / 7 * 6.283) * 8).toFixed(1)}" cy="${(Math.sin(i / 7 * 6.283) * 8).toFixed(1)}" r="4.2"/>`).join('')}
        <circle r="3" fill="#F6D24D"/>
      </g>
    </g>`;
  }

  function snowman(x, y) {
    return `<g transform="translate(${x} ${y})" stroke="${N}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="0" cy="-6" rx="30" ry="10" fill="#EAF2FB" opacity=".95"/>
      <circle cx="0" cy="-26" r="21" fill="#fff"/>
      <circle cx="0" cy="-58" r="14" fill="#fff"/>
      <path d="M-15 -42c6 4 12 4 18 0" stroke="#DD5B4C" stroke-width="5" fill="none"/>
      <path d="M6 -40c6 2 8 8 6 12" stroke="#DD5B4C" stroke-width="4.4" fill="none"/>
      <circle cx="-5" cy="-60" r="1.9" fill="${N}" stroke="none"/>
      <circle cx="5" cy="-60" r="1.9" fill="${N}" stroke="none"/>
      <path d="M0 -56l9 -2" stroke="#E08A3C" stroke-width="3.2"/>
      <path d="M-16 -46l-11 4M16 -46l11 4" stroke-width="2.6"/>
      <circle cx="0" cy="-26" r="1.6" fill="${N}" stroke="none"/>
      <circle cx="0" cy="-18" r="1.6" fill="${N}" stroke="none"/>
      <path d="M-14 -72h28" stroke-width="3.4"/>
      <path d="M-10 -72v-12h20v12" fill="#4A6C9B"/>
    </g>`;
  }

  function umbrella(x, y) {
    return `<g transform="translate(${x} ${y})" stroke="${N}" stroke-width="2.4" stroke-linecap="round">
      <path d="M0 0v-44" stroke-width="3"/>
      <path d="M-26 -44c2 -14 12 -22 26 -22s24 8 26 22Z" fill="#DD5B4C"/>
      <path d="M0 -66v22M-13 -62v18M13 -62v18" stroke="#fff" stroke-width="2" opacity=".85"/>
      <path d="M0 -22c0 6 4 9 8 8" fill="none" stroke-width="3"/>
      <path d="M-8 -44c1 3 3 4 5 4s4 -1 4 -4M8 -44c0 3 2 4 4 4s4 -1 4 -4" stroke="#fff" stroke-width="1.7" fill="none" opacity=".8"/>
    </g>`;
  }

  /* ---------- 지면 ---------- */
  const GROUND = 'M-8 240C62 204 138 194 208 198C278 202 342 216 398 238L398 268L-8 268Z';
  const GROUND_LOW = 'M-8 224C70 206 150 202 226 206C296 210 348 220 398 232L398 268L-8 268Z';

  const MONTHS = {
    1: {
      hill: '#EEF4FB', line: '#CBDBEC',
      back: () => pineTree(48, 226, .92) + bareTree(336, 232, true),
      front: () => snowman(96, 232) + `<path d="M150 242c10 -9 22 -9 32 0c8 -7 18 -7 26 0Z" fill="#fff" opacity=".95"/><path d="M262 248c9 -8 20 -8 29 0Z" fill="#fff" opacity=".95"/>` +
        `<g fill="#fff" opacity=".9"><circle cx="230" cy="46" r="3"/><circle cx="262" cy="86" r="2.4"/><circle cx="150" cy="58" r="2.6"/><circle cx="300" cy="120" r="2.2"/></g>`,
      extra: () => `<g fill="#fff" opacity=".9"><ellipse cx="268" cy="240" rx="34" ry="8"/><ellipse cx="120" cy="248" rx="40" ry="8"/></g>`
    },
    2: {
      hill: '#EDF2F5', line: '#C9D7E2',
      back: () => camellia(64, 236) + bareTree(336, 234, false),
      front: () => grass(130, 248, .9) + grass(300, 252, .85) + grass(160, 254, .8),
      extra: () => ''
    },
    3: {
      hill: '#DCEBB4', line: '#B7D18A',
      back: () => forsythia(338, 230) + `<g stroke="${N}" stroke-width="2.8" fill="none" opacity=".45" stroke-linecap="round"><path d="M62 66c12 -10 28 -2 22 10s-28 6 -20 -8"/><path d="M108 42c10 -8 24 -1 18 9s-24 4 -16 -7"/></g>`,
      front: () => sprout(96, 246) + sprout(120, 252, .8) + sprout(286, 250) + sprout(310, 244, .85),
      extra: () => ''
    },
    4: {
      hill: '#E8F0C6', line: '#C3D79A',
      back: () => blossomTree(330, 234) + blossomTree(56, 236),
      front: () => `<g opacity=".95">${petals()}</g>`,
      extra: () => ''
    },
    5: {
      hill: '#CCE79E', line: '#A6CD77',
      back: () => greenTree(342, 234) + rainbow(),
      front: () => dandelion(84, 248, 1) + dandelion(112, 254, .8) + `<circle cx="300" cy="252" r="3.4" fill="#F6D24D"/><circle cx="316" cy="248" r="3" fill="#F6D24D"/>`,
      extra: () => ''
    },
    6: {
      hill: '#CFE3C3', line: '#A9C7A0',
      back: () => hydrangea(66, 238) + umbrella(316, 246),
      front: () => `<ellipse cx="180" cy="252" rx="26" ry="5" fill="#BBD8E8" opacity=".8"/><ellipse cx="266" cy="248" rx="18" ry="4" fill="#BBD8E8" opacity=".7"/>`,
      extra: () => ''
    },
    7: {
      hill: '#F6E3BB', line: '#E0C48C',
      back: () => sea() + sunflower(330, 238, 1.02),
      front: () => `<g stroke="#fff" stroke-width="2.4" fill="none" opacity=".9" stroke-linecap="round"><path d="M60 224c6 -4 12 -4 18 0s12 4 18 0"/><path d="M120 236c6 -4 12 -4 18 0s12 4 18 0"/></g>`,
      extra: () => ''
    },
    8: {
      hill: '#F2DFB2', line: '#DFC089',
      back: () => palmTree(334, 238) + `<circle cx="196" cy="44" r="40" fill="#FFE9A8" opacity=".45"/>`,
      front: () => watermelon(76, 244),
      extra: () => ''
    },
    9: {
      hill: '#EBDFAE', line: '#D3C083',
      back: () => `<circle cx="322" cy="56" r="26" fill="#FBEFC4" stroke="${N}" stroke-width="2.6"/><circle cx="312" cy="48" r="5" fill="#F3E2AE"/><circle cx="330" cy="64" r="3.6" fill="#F3E2AE"/>` + cosmos(58, 244, 1, '#F2A6B6') + cosmos(84, 250, .8, '#FFF') + cosmos(320, 248, .95, '#F2A6B6'),
      front: () => grass(140, 252, .9) + grass(266, 254, .85) + cosmos(212, 254, .7, '#FFF'),
      extra: () => ''
    },
    10: {
      hill: '#F2DA9B', line: '#DCC079',
      back: () => mapleTree(334, 234),
      front: () => grass(96, 250, .9) + `<g opacity=".95">${acorns()}</g>` + leafShape(150, 252, 4.6, '#D25C4E') + leafShape(272, 250, 4.4, '#D25C4E'),
      extra: () => ''
    },
    11: {
      hill: '#F8D95C', line: '#E0BE43',
      back: () => berryTree(56, 232) + ginkgoTree(334, 234),
      front: () => grass(112, 250, 1) + grass(148, 256, .85) + grass(268, 252, .95) + `<g opacity=".95">${ginkgoLeaves()}</g>`,
      extra: () => ''
    },
    12: {
      hill: '#F2F6FB', line: '#CBD9EA',
      back: () => xmasTree(330, 240),
      front: () => `<ellipse cx="180" cy="250" rx="36" ry="8" fill="#fff" opacity=".95"/>` + `<g>${gift(78, 250)}${gift(110, 254, .78)}</g>`,
      extra: () => ''
    }
  };

  function camellia(x, y) {
    let s = '';
    s += `<ellipse cx="${x}" cy="${y - 26}" rx="50" ry="34" fill="#4F7A55"/>`;
    s += `<ellipse cx="${x - 26}" cy="${y - 42}" rx="27" ry="20" fill="#5C8A61"/>`;
    s += `<ellipse cx="${x + 26}" cy="${y - 44}" rx="29" ry="20" fill="#5C8A61"/>`;
    s += `<ellipse cx="${x + 2}" cy="${y - 62}" rx="25" ry="18" fill="#659468"/>`;
    s += `<path d="M${x - 52} ${y - 8}c-2 -28 20 -52 52 -52s54 24 52 52" fill="none" stroke="${N}" stroke-width="2.8" stroke-linecap="round"/>`;
    [[-26, -52], [16, -68], [34, -38], [0, -30], [-40, -30], [40, -56]].forEach(([dx, dy]) => (s += blossomFlower(x + dx, y + dy, 10, '#DD5B4C')));
    s += `<path d="M${x - 30} ${y - 8}h60" stroke="${N}" stroke-width="2.2" stroke-linecap="round" opacity=".35"/>`;
    return s;
  }

  function forsythia(x, y) {
    let s = trunk(x, y, 84, 3.6);
    for (let i = 0; i < 26; i++) {
      const a = i * 1.9, r = 12 + (i % 6) * 7;
      const dx = Math.cos(a) * r, dy = -70 + Math.sin(a) * r * .7;
      s += `<circle cx="${(x + dx).toFixed(1)}" cy="${(y + dy).toFixed(1)}" r="${(3 + (i % 3) * .8).toFixed(1)}" fill="#F6C93F" stroke="${N}" stroke-width="1.3"/>`;
    }
    return s;
  }

  function sprout(x, y, k = 1) {
    return `<g transform="translate(${x} ${y}) scale(${k})" stroke="${N}" stroke-width="2.2" stroke-linecap="round">
      <path d="M0 0v-12" stroke="#6E9B68" stroke-width="2.8" fill="none"/>
      <path d="M0 -8c-6 0 -9 -3 -9 -7 5 -1 9 2 9 7Z" fill="#A8D07E"/>
      <path d="M0 -10c6 0 9 -4 9 -8-5 -1 -9 2 -9 8Z" fill="#8FC26A"/>
    </g>`;
  }

  function petals() {
    let s = '';
    [[60, 74], [96, 132], [148, 66], [250, 92], [288, 140], [196, 120], [320, 108], [118, 186], [278, 196]].forEach(([x, y], i) => {
      s += `<ellipse cx="${x}" cy="${y}" rx="4.4" ry="3" fill="#F7C2D0" stroke="${N}" stroke-width="1.2" transform="rotate(${i * 37} ${x} ${y})"/>`;
    });
    return s;
  }

  function rainbow() {
    return `<g fill="none" stroke-linecap="round" opacity=".9">
      <path d="M68 176A132 132 0 0 1 332 176" stroke="#F3A6A6" stroke-width="6"/>
      <path d="M80 176A120 120 0 0 1 320 176" stroke="#F7D97A" stroke-width="6"/>
      <path d="M92 176A108 108 0 0 1 308 176" stroke="#A8CFE8" stroke-width="6"/>
    </g>`;
  }

  function sea() {
    return `<path d="M-8 176C60 168 140 174 214 176C286 178 344 182 398 186L398 214L-8 214Z" fill="#BBDCF0" opacity=".95"/>
      <path d="M-8 176C60 168 140 174 214 176C286 178 344 182 398 186" stroke="#6FA6CE" stroke-width="3" fill="none"/>
      <g stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".9" fill="none">
        <path d="M40 192c6 -4 12 -4 18 0s12 4 18 0"/><path d="M110 200c6 -4 12 -4 18 0s12 4 18 0"/><path d="M190 190c6 -4 12 -4 18 0s12 4 18 0"/><path d="M262 202c6 -4 12 -4 18 0s12 4 18 0"/><path d="M320 190c6 -4 12 -4 18 0s12 4 18 0"/>
      </g>`;
  }

  function watermelon(x, y) {
    return `<g transform="translate(${x} ${y})" stroke="${N}" stroke-width="2.2" stroke-linejoin="round">
      <path d="M-22 0a22 22 0 0 1 44 0Z" fill="#DE6B62"/>
      <path d="M-22 0h44" stroke="#8FC26A" stroke-width="5"/>
      <g fill="#3D3A34"><ellipse cx="-8" cy="-6" rx="2" ry="3"/><ellipse cx="6" cy="-9" rx="2" ry="3"/><ellipse cx="16" cy="-4" rx="2" ry="3"/></g>
    </g>`;
  }

  function acorns() {
    return `<g stroke="${N}" stroke-width="2">
      <g transform="translate(64 246)"><path d="M-7 -6a7 6 0 0 0 14 0Z" fill="#C98A4B"/><ellipse cy="-7" rx="8" ry="3.6" fill="#8B6A3E"/><path d="M0 -10v-4" stroke-linecap="round"/></g>
      <g transform="translate(92 252) scale(.85)"><path d="M-7 -6a7 6 0 0 0 14 0Z" fill="#C98A4B"/><ellipse cy="-7" rx="8" ry="3.6" fill="#8B6A3E"/><path d="M0 -10v-4" stroke-linecap="round"/></g>
      <g transform="translate(300 250) scale(.9)"><path d="M-7 -6a7 6 0 0 0 14 0Z" fill="#C98A4B"/><ellipse cy="-7" rx="8" ry="3.6" fill="#8B6A3E"/><path d="M0 -10v-4" stroke-linecap="round"/></g>
    </g>`;
  }

  function ginkgoLeaves() {
    let s = '';
    [[84, 250], [128, 258], [176, 256], [262, 258], [300, 250], [340, 258]].forEach(([x, y], i) => {
      s += `<path d="M${x} ${y}c-6 -5 -5 -12 0 -13 5 1 6 8 0 13Z" fill="#F6CB4E" stroke="${N}" stroke-width="1.4"/>`;
    });
    return s;
  }

  function gift(x, y, k = 1) {
    return `<g transform="translate(${x} ${y}) scale(${k})" stroke="${N}" stroke-width="2.2">
      <rect x="-11" y="-20" width="22" height="20" rx="3" fill="#DD5B4C"/>
      <path d="M-11 -13h22M0 -20v20" stroke="#F6D24D" stroke-width="3"/>
      <path d="M0 -20c-6 -6 -12 -4 -10 0 2 3 8 1 10 0Zm0 0c6 -6 12 -4 10 0-2 3 -8 1 -10 0Z" fill="#F6D24D"/>
    </g>`;
  }

  /* ---------- 날씨 레이어 ---------- */
  function weatherLayer(kind, month) {
    const winterSnow = month === 1 || month === 12 || month === 2;
    let s = '';
    if (kind === 'clear') {
      s += `<g transform="translate(326 54)">${sunShape(16)}</g>`;
    } else if (kind === 'cloudy') {
      s += cloudAt(56, 36, .82) + cloudAt(238, 26, 1.05) + `<g opacity=".85">${cloudAt(320, 62, .62)}</g>`;
    } else if (kind === 'rain') {
      s += cloudAt(40, 24, .95) + cloudAt(210, 18, 1.15) + `<g opacity=".9">${cloudAt(310, 58, .72)}</g>`;
      s += rainDrops(56);
    } else if (kind === 'snow') {
      s += cloudAt(50, 26, .9) + cloudAt(232, 22, 1.05);
      s += snowFlakes();
    }
    return s;
  }

  function scene(month, weather, opts) {
    const m = MONTHS[month] || MONTHS[11];
    const groundY = month === 7 ? GROUND_LOW : GROUND;
    const extra = (m.extra && m.extra()) || '';
    return `<svg viewBox="0 0 390 262" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <g class="sky">${weatherLayer(weather || 'clear', month)}</g>
      <g class="props-back">${m.back()}</g>
      <path d="${groundY}" fill="${m.hill}"/>
      <path d="${groundY}" fill="none" stroke="${m.line}" stroke-width="2.4" opacity=".8"/>
      ${extra}
      <g class="props-front">${m.front()}</g>
    </svg>`;
  }

  window.ART = { weatherIcon, iconURL, scene };
})();
