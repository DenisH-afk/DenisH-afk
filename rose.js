// Rosa pixel 3D che nasce da una scintilla: i petali escono tutti insieme ruotando a spirale.
// Ogni fotogramma è renderizzato con uno z-buffer e diventa un gruppo SVG mostrato per un attimo (solo CSS).
// Usata da index.html; con Node genera flower.svg: node rose.js flower.svg
function buildRose(text = "I bloom for you ♥") {
  const W = 96, H = 96, CX = 48, CY = 46, S = 4.3;
  const ELEV = 40 * Math.PI / 180, CE = Math.cos(ELEV), SE = Math.sin(ELEV); // vista 3/4, un po' laterale
  const NF = 36, DT = 0.1, T0 = 1.4, END = T0 + NF * DT;
  const PAL = ["#1a0420", "#2e0730", "#460a3a", "#610f44", "#7e164e", "#9b1f5a", "#b72b66",
    "#cf3d75", "#e25587", "#f0719b", "#f891b3", "#fcb2ca", "#ffd2e0", "#fff0f5"];
  const NP = PAL.length - 1;
  const norm = v => { const n = Math.hypot(...v); return v.map(c => c / n); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const LIGHT = norm([-0.5, -0.7, 0.55]), VIEW = [0, -CE, SE];
  const HALF = norm(LIGHT.map((c, i) => c + VIEW[i]));
  const RAD = Math.PI / 180, NU = 60, NV = 26;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // anelli di petali: quanti, base, lunghezza, apertura, curvatura, punta arricciata (gradi), avvolgimento (rad), giri di spirale
  const LAYERS = [
    { n: 2, r0: 0.1, L: 4.4, a: 3, b: 8, rf: 0, wrap: 1.8, spin: 2.0 },
    { n: 3, r0: 0.25, L: 4.8, a: 7, b: 12, rf: 8, wrap: 1.45, spin: 1.8 },
    { n: 4, r0: 0.45, L: 5.1, a: 12, b: 16, rf: 14, wrap: 1.15, spin: 1.6 },
    { n: 5, r0: 0.7, L: 5.3, a: 19, b: 20, rf: 20, wrap: 0.95, spin: 1.4 },
    { n: 5, r0: 0.95, L: 5.5, a: 27, b: 22, rf: 26, wrap: 0.85, spin: 1.2 },
    { n: 6, r0: 1.2, L: 5.8, a: 37, b: 22, rf: 32, wrap: 0.72, spin: 1.0 },
    { n: 7, r0: 1.45, L: 6.1, a: 48, b: 20, rf: 36, wrap: 0.62, spin: 0.85 },
    { n: 8, r0: 1.7, L: 6.3, a: 58, b: 16, rf: 38, wrap: 0.55, spin: 0.7 },
  ];
  const NL = LAYERS.length - 1;
  const petals = [];
  LAYERS.forEach((ly, l) => {
    for (let i = 0; i < ly.n; i++) {
      petals.push({ ly, l, i, jl: 1 + 0.14 * (rnd() - 0.5), jp: 0.3 * (rnd() - 0.5), ja: 7 * (rnd() - 0.5), jr: 10 * (rnd() - 0.5) });
    }
  });

  // un fotogramma: petali campionati in 3D, z-buffer, livello di luce per pixel
  function frame(t) {
    const e = 1 - Math.pow(1 - t, 3), s = 0.05 + 0.95 * e, zc = 3.6 * e;
    const lev = new Float32Array(W * H), id = new Int16Array(W * H).fill(-1), zb = new Float64Array(W * H).fill(-1e9);
    petals.forEach((p, pid) => {
      const ly = p.ly;
      const phi = 2 * Math.PI * p.i / ly.n + p.l * 0.9 + p.jp + (1 - e) * ly.spin * 2 * Math.PI;
      const alpha = (ly.a + p.ja) * Math.pow(e, 1.2) * RAD, beta = ly.b * e * RAD, refl = Math.max(0, ly.rf + p.jr) * e * RAD;
      const Lp = ly.L * p.jl * s;
      let rho = ly.r0 * s, h = 0;
      for (let k = 0; k <= NU; k++) {
        const u = k / NU, th = alpha + beta * u * u + refl * smooth(0.55, 1, u);
        const psi = ly.wrap * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12)), 0.45);
        for (let j = -NV; j <= NV; j++) {
          const v = j / NV;
          if (u > 1 - 0.22 * v ** 4 - 0.05 * Math.exp(-((v / 0.18) ** 2))) continue; // punta tonda con piccola tacca
          const ang = phi + v * psi;
          const rr = rho + 0.6 * s * v * v * u * u, hh = h - 0.35 * s * v * v * u - zc;
          const X = rr * Math.cos(ang), Y = rr * Math.sin(ang);
          const px = Math.floor(CX + S * X), py = Math.floor(CY - S * (hh * CE + Y * SE));
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const q = py * W + px, depth = hh * SE - Y * CE;
          if (depth <= zb[q]) continue;
          let n = [-Math.cos(th) * Math.cos(ang), -Math.cos(th) * Math.sin(ang), Math.sin(th)]; // faccia interna
          const front = dot(n, VIEW) > 0;
          if (!front) n = n.map(c => -c);
          const lam = Math.max(0, dot(n, LIGHT)), spec = Math.pow(Math.max(0, dot(n, HALF)), 20);
          const ao = (0.62 + 0.38 * Math.pow(u, 0.6)) * (0.84 + 0.16 * p.l / NL);
          zb[q] = depth;
          id[q] = pid;
          lev[q] = (0.12 + 0.82 * lam) * ao * (front ? 1 : 0.82) + 0.35 * spec * (front ? 1 : 0.5)
            + 0.12 * (1 - Math.abs(dot(n, VIEW))) * u;
        }
        rho += Lp / NU * Math.sin(th);
        h += Lp / NU * Math.cos(th);
      }
    });
    // bordi: il petalo davanti prende luce sul bordo, quello dietro va in ombra, la sagoma si scurisce
    const out = new Array(W * H).fill(null);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const q = y * W + x;
        if (id[q] < 0) continue;
        let sil = false, rim = false, crev = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || id[ny * W + nx] < 0) { sil = true; continue; }
          const r = ny * W + nx;
          if (id[r] === id[q]) continue;
          if (zb[r] < zb[q] - 0.25) rim = true;
          else if (zb[r] > zb[q] + 0.25) crev = true;
        }
        let c = Math.round(lev[q] * NP);
        if (sil) c -= 3;
        else if (crev) c -= 3;
        else if (rim) c += 3;
        out[q] = Math.max(0, Math.min(NP, c));
      }
    }
    return out;
  }

  // celle -> un path per colore, con le serie orizzontali unite
  function paths(col) {
    const byColor = {};
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        const c = col[y * W + x];
        if (c === null) { x++; continue; }
        let n = 1;
        while (x + n < W && col[y * W + x + n] === c) n++;
        byColor[c] = (byColor[c] || "") + `M${x} ${y}h${n}v1h-${n}z`;
        x += n;
      }
    }
    return Object.keys(byColor).map(c => `<path fill="${PAL[c]}" d="${byColor[c]}"/>`).join("");
  }

  let frames = "", last = null;
  for (let k = 0; k < NF; k++) {
    const col = frame((k + 1) / NF);
    if (k === NF - 1) last = col;
    frames += `<g class="f${k === NF - 1 ? " z" : ""}" style="animation-delay:${(T0 + k * DT).toFixed(2)}s">${paths(col)}</g>`;
  }

  // sprite a caratteri: ogni lettera è un colore
  const sprite = (rows, cmap, ox, oy, attrs = "") => {
    const out = {};
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (cmap[ch]) out[cmap[ch]] = (out[cmap[ch]] || "") + `M${ox + i} ${oy + j}h1v1h-1z`;
    }));
    return `<g${attrs}>` + Object.keys(out).map(c => `<path fill="${c}" d="${out[c]}"/>`).join("") + "</g>";
  };
  const SC = { W: "#ffffff", y: "#ffe08a", p: "#ff8fb8" };
  const spark = sprite(["......p......", "......p......", "......y......", "......y......", ".....yWy.....", "....yWWWy....",
    "ppyyWWWWWyypp", "....yWWWy....", ".....yWy.....", "......y......", "......y......", "......p......", "......p......"], SC, CX - 6, CY - 6, ' class="sa"')
    + sprite([".............", ".p.........p.", "..p.......p..", "...y.....y...", "....y...y....", ".....yWy.....",
      ".....WWW.....", ".....yWy.....", "....y...y....", "...y.....y...", "..p.......p..", ".p.........p.", "............."], SC, CX - 6, CY - 6, ' class="sb"');

  // scintille che esplodono a spirale
  const burstCols = ["#ffe08a", "#ff8fb8", "#ffffff", "#ffc2d9"];
  let burst = "";
  for (let i = 0; i < 16; i++) {
    burst += `<g transform="rotate(${i * 22.5} ${CX} ${CY})"><rect class="b" x="${CX - 0.5}" y="${CY - 0.5}" width="1" height="1" `
      + `fill="${burstCols[i % 4]}" style="animation-delay:${(T0 + (i % 3) * 0.08).toFixed(2)}s"/></g>`;
  }

  // luccichii sui punti più chiari della rosa finita
  const bright = [];
  last.forEach((c, q) => { if (c >= NP - 1) bright.push(q); });
  bright.sort((a, b) => (a % W) - (b % W));
  let glints = "";
  for (let i = 0; i < 4 && bright.length; i++) {
    const q = bright[Math.floor((i + 0.5) / 4 * bright.length)], x = q % W, y = Math.floor(q / W);
    glints += `<path class="gl" style="animation-delay:${(END + 0.6 + i * 0.9).toFixed(1)}s" fill="#fff" d="M${x - 1} ${y}h3v1h-3zM${x} ${y - 1}h1v3h-1z"/>`;
  }

  // petali che cadono
  const PET = { p: "#e25587", P: "#f891b3", L: "#ffd2e0" };
  let falling = "";
  [[34, 1.0], [58, 3.2], [44, 5.1], [64, 6.9]].forEach(([x, dl], i) => {
    falling += sprite([".pp.", "pPLp", "pPPp", ".pp."], PET, x, CY + 6, ` class="fa" style="animation-delay:${(END + dl).toFixed(1)}s"`);
  });

  // cuori che salgono
  const HC = { X: "#ff6fa5", h: "#ffd2e0" };
  const hearts = [[10, 30], [80, 24], [46, 6], [84, 52], [8, 58]].map(([x, y], n) =>
    sprite([".XX.XX.", "XhXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."], HC, x, y,
      ` class="h" style="animation-delay:${(END + 0.4 + n * 1.3).toFixed(1)}s"`)).join("");

  // stelle e bokeh
  let stars = "";
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * (W - 2)) + 1, y = Math.floor(rnd() * (H - 10)) + 1, d = (rnd() * 4).toFixed(1);
    if (Math.hypot(x - CX, (y - CY) * 1.3) < 38) continue;
    stars += `<rect class="st" x="${x}" y="${y}" width="${rnd() < 0.2 ? 1 : 0.6}" height="${rnd() < 0.2 ? 1 : 0.6}" style="animation-delay:${d}s"/>`;
  }
  let bokeh = "";
  for (let i = 0; i < 9; i++) {
    const x = (rnd() * W).toFixed(1), y = (rnd() * (H - 12)).toFixed(1), r = (3 + rnd() * 6).toFixed(1);
    bokeh += `<circle class="bk" cx="${x}" cy="${y}" r="${r}" fill="url(#bk${i % 2})" style="animation-delay:-${(rnd() * 8).toFixed(1)}s"/>`;
  }

  const css = [
    "path,rect,g,circle{transform-box:fill-box;transform-origin:center}",
    ".f,.h,.b,.gl,.fa,text{opacity:0}",
    `.f{animation:on ${(DT + 0.02).toFixed(2)}s linear}`,
    ".f.z{animation:on .2s linear forwards}",
    "@keyframes on{0%,100%{opacity:1}}",
    `.spark,.sglow{animation:spark ${T0 + 1.0}s ease-in forwards}`,
    "@keyframes spark{0%{opacity:0;transform:scale(.2)}15%{opacity:1;transform:scale(1)}"
    + "55%{transform:scale(.8) rotate(45deg)}75%{opacity:1;transform:scale(1.6) rotate(90deg)}100%{opacity:0;transform:scale(.3) rotate(180deg)}}",
    ".sa,.sb{animation:flk .3s steps(1) infinite}.sb{animation-delay:-.15s}",
    "@keyframes flk{0%{opacity:1}50%,100%{opacity:0}}",
    `.b{transform-box:view-box;transform-origin:${CX}px ${CY}px;animation:burst 1.8s ease-out forwards}`,
    "@keyframes burst{0%{opacity:1;transform:rotate(0) translateX(0)}100%{opacity:0;transform:rotate(220deg) translateX(42px)}}",
    `.rose{transform-box:view-box;transform-origin:${CX}px ${CY}px;animation:breathe 4s ${END.toFixed(1)}s ease-in-out infinite}`,
    "@keyframes breathe{50%{transform:scale(1.025) rotate(1.2deg)}}",
    `.glow{opacity:0;animation:glow 3s ${T0}s ease-in-out infinite}`,
    "@keyframes glow{0%,100%{opacity:.5}50%{opacity:.9}}",
    ".gl{animation:tw2 3.6s ease-in-out infinite}",
    "@keyframes tw2{0%,60%,100%{opacity:0;transform:scale(.3)}75%{opacity:1;transform:scale(1)}}",
    ".fa{animation:fall 8s linear infinite}",
    "@keyframes fall{0%{opacity:0;transform:translate(0,0) rotate(0)}10%{opacity:1}90%{opacity:.8}"
    + "100%{opacity:0;transform:translate(-14px,44px) rotate(320deg)}}",
    ".h{animation:rise 6.5s ease-out infinite}",
    "@keyframes rise{0%{opacity:0;transform:translateY(0)}15%{opacity:.9}80%{opacity:.5}100%{opacity:0;transform:translateY(-16px)}}",
    ".st{fill:#ffe4f1;animation:tw 3s ease-in-out infinite}",
    "@keyframes tw{0%,100%{opacity:.15}50%{opacity:1}}",
    ".bk{animation:bk 9s ease-in-out infinite alternate}",
    "@keyframes bk{0%{opacity:.25;transform:translateY(3px)}100%{opacity:.7;transform:translateY(-4px)}}",
    `text{animation:on2 2s ${(END + 0.3).toFixed(1)}s forwards}@keyframes on2{to{opacity:1}}`,
  ].join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 4.5}" height="${H * 4.5}" shape-rendering="crispEdges">
<style>${css}</style>
<defs><linearGradient id="bg" x2="0" y2="1"><stop offset="0" stop-color="#10041a"/><stop offset=".6" stop-color="#220826"/><stop offset="1" stop-color="#3a0e30"/></linearGradient>
<radialGradient id="gr"><stop offset="0" stop-color="#ff5c9a" stop-opacity=".55"/><stop offset=".6" stop-color="#c2306e" stop-opacity=".18"/><stop offset="1" stop-color="#c2306e" stop-opacity="0"/></radialGradient>
<radialGradient id="gs"><stop offset="0" stop-color="#fff6e0" stop-opacity=".9"/><stop offset=".4" stop-color="#ff8fb8" stop-opacity=".4"/><stop offset="1" stop-color="#ff8fb8" stop-opacity="0"/></radialGradient>
<radialGradient id="bk0"><stop offset="0" stop-color="#ff7ab0" stop-opacity=".22"/><stop offset=".7" stop-color="#ff7ab0" stop-opacity=".12"/><stop offset="1" stop-color="#ff7ab0" stop-opacity="0"/></radialGradient>
<radialGradient id="bk1"><stop offset="0" stop-color="#ffb38a" stop-opacity=".18"/><stop offset=".7" stop-color="#ffb38a" stop-opacity=".1"/><stop offset="1" stop-color="#ffb38a" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" rx="3" fill="url(#bg)"/>
<g shape-rendering="auto">${bokeh}</g>
${stars}
<ellipse class="glow" cx="${CX}" cy="${CY + 2}" rx="40" ry="34" fill="url(#gr)" shape-rendering="auto"/>
<circle class="sglow" cx="${CX}" cy="${CY}" r="12" fill="url(#gs)" shape-rendering="auto"/>
<g class="rose">${frames}${glints}</g>
<g class="spark">${spark}</g>
${burst}
${falling}
${hearts}
<text x="${W / 2}" y="${H - 4}" text-anchor="middle" fill="#ffc2d9" font-family="Courier New,monospace" font-size="3" letter-spacing=".4">${text}</text>
</svg>
`;
}

if (typeof module !== "undefined" && require.main === module) {
  require("fs").writeFileSync(process.argv[2], buildRose());
}
