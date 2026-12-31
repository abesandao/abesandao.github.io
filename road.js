// 夜の田舎道。Blenderで描いた「電柱1本分(20m)」の連番80枚をくり返して、歩いているように見せる。
// 数字はすべてメートル。Blender側(scene.py)と同じ値にしておくこと。
{
  const $ = (id) => document.getElementById(id);
  const PERIOD = 20, FRAMES = 80, STEP = PERIOD / FRAMES;
  const CAMERA = { x: -1.9, z: 1.5 };
  const POLE_Y = 10; // 最初の電柱までの距離
  const STOP = 9;    // 電柱の何m手前で立ち止まるか(電柱と街灯が画面に収まる距離)
  const LAMP = { x: -3.1, y: 8.85, z: 5.34 };
  // 画面の端の傾き(1m先で何mずれるか)
  const SHOTS = {
    wide: { left: -.80, right: .70, up: .56, down: -.28375, ax: .1, ay: .7 },
    tall: { left: -.54, right: .08, up: .90, down: -.44, ax: .1, ay: .75 },
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const things = [...document.querySelectorAll('.thing')];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  // ---- GitHubの活動 ----
  {
    const { commits, days } = window.GITHUB;
    $('commits').textContent = commits;
    const lead = new Date(`${days[0][0]}T00:00:00Z`).getUTCDay();
    const cells = [...Array(lead).fill(null), ...days];
    const from = Math.max(0, Math.ceil(cells.length / 7) - 27) * 7;
    $('days').append(...cells.slice(from).map((cell) => Object.assign(document.createElement('i'), { className: !cell ? 'none' : cell[1] ? 'on' : '' })));
  }

  // ---- 画面の大きさ ----
  let W, H, shot, kind, scale, ox, oy;
  const road = $('road').getContext('2d');
  function resize() {
    W = innerWidth; H = innerHeight;
    const next = W / H < .8 ? 'tall' : 'wide';
    shot = SHOTS[next];
    const w = shot.right - shot.left, h = shot.up - shot.down;
    scale = Math.max(W / w, H / h); // 1mあたりのpx(1m先)
    ox = (W - w * scale) * shot.ax - shot.left * scale;
    oy = (H - h * scale) * shot.ay + shot.up * scale;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    for (const id of ['road', 'stars']) { $(id).width = W * ratio; $(id).height = H * ratio; $(id).getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0); }
    document.body.classList.toggle('tall', next === 'tall');
    $('length').style.height = `${(things.length * 1.15 + 1) * 100}vh`;
    if (kind !== next) { kind = next; loadFrames(); }
    placeStars();
    draw(true);
  }
  const screen = (x, z, d) => [ox + (x - CAMERA.x) / d * scale, oy - (z - CAMERA.z) / d * scale];

  // ---- 連番の読み込み。粗く読んでから間を埋める ----
  let frames = [];
  function loadFrames() {
    const set = frames = Array(FRAMES).fill(null);
    const first = frameOf(walk());
    const order = [first, ...[16, 8, 4, 2, 1].flatMap((n) => Array.from({ length: FRAMES / n }, (_, i) => (first + i * n) % FRAMES))];
    const list = [...new Set(order)];
    const next = async () => {
      const i = list.shift();
      if (i === undefined || set !== frames) return;
      const image = new Image();
      image.src = `images/road/${kind}-${String(i).padStart(2, '0')}.webp`;
      try { await image.decode(); if (set === frames) { set[i] = image; draw(true); } } catch { /* 読めない1枚は、近い絵で代わりにする */ }
      return next();
    };
    next().then(() => Promise.all([next(), next(), next(), next()]));
  }
  function nearest(i) {
    for (let n = 0; n <= FRAMES / 2; n++) { const f = frames[(i + n) % FRAMES] ?? frames[(i - n + FRAMES) % FRAMES]; if (f) return f; }
  }

  // ---- 歩く。街灯の下ではゆっくり、間は早足 ----
  const steps = () => clamp(scrollY / (H * 1.15), 0, things.length);
  function walk() {
    const s = steps(), i = Math.floor(s), t = s - i;
    const at = (n) => (n === 0 ? POLE_Y - 16 : POLE_Y + (n - 1) * PERIOD - STOP);
    if (i >= things.length) return at(things.length);
    const e = calm ? Math.round(t) : i === 0 ? smooth(clamp(t / .8)) : smooth(clamp((t - .2) / .6));
    return at(i) + (at(i + 1) - at(i)) * e;
  }
  const frameOf = (y) => ((Math.round(y / STEP) % FRAMES) + FRAMES) % FRAMES;

  let last;
  function draw(force) {
    const y = Math.round(walk() / STEP) * STEP;
    if (!force && y === last) return;
    last = y;
    road.clearRect(0, 0, W, H);
    const frame = nearest(frameOf(y));
    if (!frame) return;
    road.drawImage(frame, ox + shot.left * scale, oy - shot.up * scale, (shot.right - shot.left) * scale, (shot.up - shot.down) * scale);

    // 街灯のにじみと、足元へ落ちる光
    road.globalCompositeOperation = 'lighter';
    for (let k = Math.floor(y / PERIOD) + 7; k >= Math.floor(y / PERIOD) - 1; k--) {
      const d = LAMP.y + k * PERIOD - y;
      if (d < .8) continue;
      const [x, z] = screen(LAMP.x, LAMP.z, d), [, foot] = screen(0, 0, d), wide = 2.7 / d * scale;
      const ray = road.createLinearGradient(0, z, 0, foot), near = clamp((26 - d) / 18) * clamp(d / 4);
      const beam = (v) => `rgba(255,182,102,${v * near / 9})`;
      ray.addColorStop(0, beam(.4)); ray.addColorStop(.5, beam(.15)); ray.addColorStop(1, beam(0));
      road.fillStyle = ray;
      for (let n = 1; n <= 9; n++) { // 幅の違う光を重ねて、ふちをぼかす
        const s = wide * n / 9;
        road.beginPath(); road.moveTo(x - s * .05, z); road.lineTo(x + s * .05, z); road.lineTo(x + s * 1.3, foot); road.lineTo(x - s * .9, foot); road.fill();
      }
      const r = clamp(1.5 / d * scale, 9, H * .5);
      const g = road.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, 'rgba(255,196,120,.62)'); g.addColorStop(.18, 'rgba(255,170,90,.24)'); g.addColorStop(1, 'rgba(255,150,70,0)');
      road.fillStyle = g; road.fillRect(x - r, z - r, r * 2, r * 2);
    }
    road.globalCompositeOperation = 'source-over';

    // 街灯の光に入ると浮かび上がり、通り過ぎると消える
    things.forEach((el, i) => {
      const d = POLE_Y + i * PERIOD - y - STOP; // 立ち止まる所まで、あと何mか
      const on = d > 0 ? smooth(clamp(1 - d / 5)) : smooth(clamp(1 + d / 3.5));
      el.style.setProperty('--on', on.toFixed(3));
      el.style.pointerEvents = on > .6 ? 'auto' : 'none';
      const image = el.querySelector('[data-anim]');
      if (image && on > 0 && !calm) { image.src = image.dataset.anim; image.removeAttribute('data-anim'); }
    });
    $('hint').style.opacity = steps() < .12 ? 1 : 0;
  }

  // ---- 星空。星が集まって「あなたは◯人目です」になる ----
  const sky = $('stars').getContext('2d');
  let stars = [], letters = [], glow, message = '', born = 0, shooting;
  const random = ((n) => () => (n = (n * 16807) % 2147483647) / 2147483647)(20261230);
  const pool = Array.from({ length: 1500 }, () => ({ x: random(), y: random() ** 1.25, r: .35 + random() ** 5 * 1.5, p: random() * 6.28, s: .5 + random() * 1.8, c: random() }));
  const COLORS = ['#ffffff', '#dfe8ff', '#ffe9c9', '#c9d8ff'];

  function placeStars() {
    const horizon = oy + scale * .02;
    stars = pool.slice(0, clamp(Math.round(W * H / 1500), 260, 1100)).map((s) => ({ ...s, x: s.x * W, y: s.y * horizon }));
    letters = message ? writeInStars(message) : [];
  }
  function writeInStars(text) {
    const lines = kind === 'tall' ? text : [text.join('')];
    const width = kind === 'tall' ? W * .86 : Math.min(W * .47, 900);
    const c = document.createElement('canvas').getContext('2d');
    const longest = Math.max(...lines.map((l) => [...l].reduce((n, ch) => n + (/[ -~]/.test(ch) ? .62 : 1), 0)));
    const size = Math.min(width / longest, H * .13), font = `bold ${size}px "BIZ UDPGothic", sans-serif`;
    c.canvas.width = W; c.canvas.height = Math.ceil(size * 1.3 * lines.length);
    c.font = font; c.fillStyle = '#cfdcff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const cx = kind === 'tall' ? W / 2 : W * .74, top = kind === 'tall' ? H * .05 : H * .13;
    lines.forEach((l, i) => c.fillText(l, cx, size * 1.3 * (i + .5)));
    glow = { canvas: c.canvas, top };
    const { data } = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
    const gap = Math.max(2.6, size / 19), dots = [];
    for (let y = gap / 2; y < c.canvas.height; y += gap) for (let x = gap / 2; x < W; x += gap) {
      const px = x + (random() - .5) * gap * .7, py = y + (random() - .5) * gap * .7;
      if (data[(Math.floor(clamp(py, 0, c.canvas.height - 1)) * c.canvas.width + Math.floor(clamp(px, 0, W - 1))) * 4 + 3] > 120)
        dots.push({ x: px, y: top + py, fx: random() * W, fy: random() * oy, r: gap * (.24 + random() ** 3 * .28), p: random() * 6.28, s: .6 + random() * 2, c: random(), wait: random() * .45 });
    }
    return dots;
  }
  function dot(s, x, y, alpha) {
    sky.globalAlpha = alpha; sky.fillStyle = COLORS[Math.floor(s.c * 4)];
    sky.beginPath(); sky.arc(x, y, s.r, 0, 6.29); sky.fill();
    if (s.r > 1.35) { sky.globalAlpha = alpha * .14; sky.beginPath(); sky.arc(x, y, s.r * 3.4, 0, 6.29); sky.fill(); }
  }
  function drawSky(now) {
    const t = now / 1000;
    sky.clearRect(0, 0, W, H);
    for (const s of stars) dot(s, s.x, s.y, calm ? .75 : .62 + .33 * Math.sin(t * s.s + s.p));
    // 歩き出すと、文字の星は空へ散っていく
    const away = clamp((steps() - .15) / .6);
    if (letters.length && away < 1) { sky.globalAlpha = .2 * (calm ? 1 : clamp((t - born - 1.6) / 2)) * clamp(1 - away * 3); sky.drawImage(glow.canvas, 0, glow.top); }
    if (letters.length && away < 1) for (const s of letters) {
      const gather = calm ? 1 : smooth(clamp((t - born) / 2.6 - s.wait));
      const k = gather * (1 - smooth(away));
      dot(s, s.fx + (s.x - s.fx) * k, s.fy + (s.y - s.fy) * k, (calm ? .95 : .8 + .2 * Math.sin(t * s.s + s.p)) * clamp(.25 + gather) * (1 - away));
    }
    if (!calm) {
      if (!shooting || t > shooting.t + 14) shooting = { t: t + 5 + Math.random() * 6, x: W * (.45 + Math.random() * .5), y: H * Math.random() * .22 };
      const q = (t - shooting.t) / .7;
      if (q > 0 && q < 1) {
        const l = W * .16, x = shooting.x - l * 1.5 * q, y = shooting.y + l * .7 * q, g = sky.createLinearGradient(x, y, x + l * .7, y - l * .33);
        g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); sky.globalAlpha = Math.sin(q * 3.14); sky.strokeStyle = g; sky.lineWidth = 1.6;
        sky.beginPath(); sky.moveTo(x, y); sky.lineTo(x + l * .7, y - l * .33); sky.stroke();
      }
    }
    sky.globalAlpha = 1;
  }

  // ---- 何人目か。同じ人(同じブラウザ)は1回だけ数える ----
  async function visitor() {
    if (location.hostname !== 'abesandao.github.io') return 1; // 手元で見るときは数えない
    let saved;
    try { saved = localStorage.getItem('visitor'); } catch { /* 保存できない設定 */ }
    if (saved) return Number(saved);
    const response = await fetch('https://abacus.jasoncameron.dev/hit/abesandao-github-io/visitors', { signal: AbortSignal.timeout(6000) });
    const { value } = await response.json();
    if (!Number.isInteger(value)) throw new Error('数えられませんでした');
    try { localStorage.setItem('visitor', value); } catch { /* 保存できない設定 */ }
    return value;
  }
  const font = document.fonts.load('bold 40px "BIZ UDPGothic"', 'あなたは人目ですこんばん0123456789').catch(() => {});
  visitor().then((n) => ['あなたは', `${n}人目です`], () => ['こんばんは']).then(async (text) => {
    await Promise.race([font, new Promise((r) => { setTimeout(r, 3000); })]);
    message = text; born = performance.now() / 1000;
    $('hidden-count').textContent = text.join('');
    letters = writeInStars(text);
    if (calm) drawSky(performance.now());
  });

  // ---- 動かす ----
  let before = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - before < 33) return; // 星のまたたきは1秒30回で足りる
    before = now;
    drawSky(now);
  }
  addEventListener('scroll', () => { draw(); if (calm) drawSky(performance.now()); }, { passive: true });
  addEventListener('resize', resize);
  things.forEach((el, i) => el.addEventListener('focusin', () => scrollTo({ top: (i + 1) * H * 1.15 + 1, behavior: 'instant' })));
  resize();
  if (calm) drawSky(0); else requestAnimationFrame(loop);
}
