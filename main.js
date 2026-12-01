import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import * as SkeletonUtils from './lib/SkeletonUtils.js';

const $ = id => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const AR = new Intl.NumberFormat('ar-EG');
const trim = x => AR.format(Math.round(x * 100) / 100);
function fmt(n) { n = Math.floor(n); if (n >= 1e9) return trim(n / 1e9) + ' مليار'; if (n >= 1e6) return trim(n / 1e6) + ' مليون'; if (n >= 1e5) return trim(n / 1e3) + ' ألف'; return AR.format(n); }
function clockTxt(m) { const h = Math.floor(m / 60) % 24, mi = Math.floor(m % 60); const ap = h >= 12 ? 'م' : 'ص'; let h12 = h % 12; if (h12 === 0) h12 = 12; return AR.format(h12) + ':' + (mi < 10 ? '٠' : '') + AR.format(mi) + ' ' + ap; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================= GAME DATA (same economy as the 2D version) ================= */
const DAY_START = 300, DAY_END = 1440, MPS = 5.0, DAY_LEN = DAY_END - DAY_START;
const BIZ = [
  { n: 'كشك صغير', base: 2500, prof: 400, w: 1, i: '🛒' },
  { n: 'محل', base: 20000, prof: 2500, w: 3, i: '🏪' },
  { n: 'ورشة', base: 120000, prof: 12000, w: 8, i: '🔧' },
  { n: 'مصنع', base: 800000, prof: 70000, w: 40, i: '🏭' },
  { n: 'شركة', base: 6000000, prof: 500000, w: 200, i: '🏢' },
  { n: 'مجموعة شركات', base: 60000000, prof: 6000000, w: 2000, i: '🌆' }
];
const FIRST = ['أول مشروع ليك! كشك صغير وعامل معاك. أمك دعتلك من قلبها 🤲', 'بقى عندك محل بجد، والناس بدأت تعرفك باسمك.', 'ورشة بصنايعية بيشتغلوا عندك. بقيت بتأكل بيوت غير بيتك.', 'مصنع! أبوك كان يتمنى يشوفك كده. عشرات العمال بيتكلوا على رزقك.', 'شركة باسمك. مهندسين ومحاسبين وعمال، كلهم رزقهم على الله ثم عليك.', 'مجموعة شركات كاملة. مين كان يصدق إن الولد اللي كان بيشتغل بيومية يوصل لكده؟'];
const SKILLS = ['تعلّم الحساب والدفاتر', 'تعلّم فن البيع والإقناع', 'تعلّم الإنجليزي للتجارة', 'تعلّم التسويق', 'تعلّم الإدارة', 'تعلّم التفاوض مع الموردين', 'تعلّم القيادة', 'تعلّم التخطيط الاستراتيجي'];
const PR = [{ n: 'الفجر', a: 300, b: 400 }, { n: 'الظهر', a: 720, b: 830 }, { n: 'العصر', a: 930, b: 1030 }, { n: 'المغرب', a: 1065, b: 1160 }, { n: 'العشاء', a: 1170, b: 1290 }];
const SCENES = {
  intro: { ic: '🌅', lines: ['صوت أذان الفجر بيعلى. صحيت من النوم على صوت أمك بتبكي في المطبخ.', 'أبوك مات من شهر، وانت الكبير في البيت. إخواتك الصغيرين محتاجين أكل ومدارس، والإيجار على الأبواب.', 'مفيش وقت للحزن. انزل الشغل، يمكن ربنا يفتحها.'], btn: 'ابدأ يومك 💪' },
  blocked: { ic: '🚫', lines: ['بقالك أيام بتشتغل وتلم قرشين، لكن الناس مش سايباك في حالك.', 'صاحب المحل قالك: «ما تقفش قدام محلي يا ابن الغلبانة».', 'الجيران بيضحكوا: «ده لسه عيل، هيعمل إيه؟»', 'واحد خد مكانك في السوق وقفل الباب في وشك. مفيش حد سند.'], btn: 'كمّل' },
  breakdown: { ic: '💔', dark: true, lines: ['قعدت على الرصيف ودموعك نزلت. أول مرة تبكي من يوم ما أبوك مات.', '«يا رب أنا تعبت. أبويا مش هنا، وكل الأبواب مقفولة في وشي.»', 'حسيت إن خلاص مفيش فايدة. بس فاكر وصية أبوك: «الصلاة يا ابني، هي سندك».'], btn: 'قوم صلّي 🤲' },
  pray: { ic: '🕌', lines: ['قمت توضيت وجهّزت نفسك للصلاة.', 'مشيت للمسجد ووقفت على سجادتك…', 'حسيت بسكينة في قلبك، والنور رجع لقلبك 🤍', 'قمت من السجدة وانت إنسان تاني. «حسبي الله ونعم الوكيل».'], btn: 'ارجع للشغل بعزيمة جديدة 🔥' },
  end: { ic: '🏆', lines: ['وقفت قدام مكتبك في أعلى برج في المدينة وبصيت على الناس اللي بتشتغل عندك.', 'آلاف الأسر بتاكل عيش بسببك. وإخواتك اتعلموا واتجوزوا وبقوا سندك.', 'أمك بتدعيلك كل صلاة. وأبوك لو شافك كان قال: «ربنا يبارك فيك يا ابني».', 'الرحلة خلصت، بس تقدر تكمّل وتكبّر أكتر.'], btn: 'كمّل اللعب' }
};
const EVENTS = [
  { id: 'tax', t: 'جاك مفتش وطلب منك غرامة مفاجئة.', o: [['ادفع وخلّص (-١٠٪ من فلوسك)', s => { s.money *= 0.9; return 'دفعت وريحت دماغك.'; }], ['ناقش بهدوء (-٥٪ وتعب في البيت)', s => { s.money *= 0.95; s.mood = Math.max(0, s.mood - 10); return 'خفّضوا المبلغ، بس اتأخرت عن البيت.'; }]] },
  { id: 'loan', t: 'عامل عندك جالك ودموعه في عينيه: محتاج سلفة لعلاج ابنه.', o: [['ساعده (-٥٪ من فلوسك)', s => { s.money *= 0.95; s.loyal *= 1.05; return 'ساعدته، والعمال بقوا بيشتغلوا بحب أكتر. دخلك +٥٪ دايمًا.'; }], ['اعتذر', () => 'اعتذرت. الشغل شغل.']] },
  { id: 'rival', t: 'منافس بيقول عنك كلام وحش في السوق عشان يوقّعك.', o: [['اصبر واشتغل بجودة (دخل ×١٫٥ ليومين)', s => { s.boost = s.clock + 2200; return 'الجودة اتكلمت والناس رجعتلك.'; }], ['رد عليه وخاصمه (-١٠٪)', s => { s.money *= 0.9; return 'ضيّعت وقت وفلوس في خناقة.'; }]] },
  { id: 'doors', t: 'ناس كتير قالولك مش هتكبر أكتر من كده، وباب اتقفل في وشك تاني.', o: [['صلّي وكمّل (دخل ×١٫٥ ليوم)', s => { s.boost = s.clock + 1140; s.mood = Math.min(100, s.mood + 10); return 'اتوكلت على الله وكمّلت.'; }], ['زعل واقعد شوية (-١٥ في راحة البيت)', s => { s.mood = Math.max(0, s.mood - 15); return 'اتعبت نفسيًا. فكّر في أهلك وقوم.'; }]] },
  { id: 'deal', t: 'تاجر كبير عرض عليك شراكة في صفقة.', o: [['اقبل (مكسب نص يوم من دخلك)', s => { const g = Math.max(300, perDay(s) * 0.5); s.money += g; s.total += g; return 'الصفقة نجحت وكسبت ' + fmt(g) + ' جنيه.'; }], ['ارفض', () => 'رفضت، ربنا يسهّل.']] },
  { id: 'mom', t: 'أمك تعبانة وبتحتاج دكتور وعلاج.', o: [['خدها للدكتور (-٦٪ من فلوسك)', s => { s.money = Math.max(0, s.money - Math.max(250, s.money * 0.06)); s.mood = Math.min(100, s.mood + 12); return 'الحمد لله، أمك بقت أحسن ودعتلك.'; }], ['استنى لبكرة (-٢٠ في راحة البيت)', s => { s.mood = Math.max(0, s.mood - 20); return 'أمك تعبت أكتر، وقلبك واجعك.'; }]] },
  { id: 'supp', t: 'المورّد رفع الأسعار عليك فجأة.', o: [['اتفاوض معاه (-٣٪ ومهارة)', s => { s.money *= 0.97; s.loyal *= 1.02; return 'اتفقتوا على سعر أحسن. دخلك +٢٪ دايمًا.'; }], ['اقبل السعر (-٨٪)', s => { s.money *= 0.92; return 'قبلت وكمّلت.'; }]] }
];
const RANKS = ['عامل يومية', 'صاحب كشك', 'صاحب محل', 'صاحب ورشة', 'صاحب مصنع', 'صاحب شركة', 'رجل أعمال كبير'];

let s;
const fresh = () => ({ day: 1, min: DAY_START, clock: DAY_START, money: 0, total: 0, earnedToday: 0, energy: 100, mood: 80, skill: 0, own: [0, 0, 0, 0, 0, 0], grit: false, loyal: 1, boost: 0, barakah: 0, scene: 'intro', si: 0, beat: 1, event: null, eventAt: 0, summary: null, prayed: {}, won: false, log: [], seen: Date.now(), toast: '' });
function load() { try { const r = localStorage.getItem('kifah.v3') || localStorage.getItem('kifah.v2'); if (r) { const o = JSON.parse(r); if (o && o.own) return Object.assign(fresh(), o, { scene: o.scene || null }); } } catch (e) { } return fresh(); }
function save() { if (!s) return; s.seen = Date.now(); try { localStorage.setItem('kifah.v3', JSON.stringify(s)); } catch (e) { } }
const mult = g => (g.grit ? 1.4 : 1) * g.loyal * (g.barakah > g.clock ? 1.1 : 1) * (g.boost > g.clock ? 1.5 : 1) * (g.mood < 20 ? 0.6 : 1);
const perDay = g => { let p = 0; for (let i = 0; i < 6; i++) p += g.own[i] * BIZ[i].prof; return p * (1 + 0.05 * g.skill) * mult(g); };
const taskPay = g => (20 + g.skill * 10) * (g.grit ? 1.5 : 1) * (g.boost > g.clock ? 1.5 : 1) * (g.barakah > g.clock ? 1.1 : 1) * (g.mood < 20 ? 0.6 : 1);
const workers = g => { let w = 0; for (let i = 0; i < 6; i++) w += g.own[i] * BIZ[i].w; return w; };
const expenses = (g, d) => Math.round(200 + Math.min(d - 1, 60) * 8 + (d % 7 === 0 ? 1200 : 0));
const cost = (i, n) => Math.floor(BIZ[i].base * Math.pow(1.15, n));
const skillCost = l => Math.floor(200 * Math.pow(2.1, l));
const rankIdx = g => { let k = 0; for (let i = 0; i < 6; i++) if (g.own[i] > 0) k = i + 1; return k; };
const eatCost = () => 25 + Math.floor(perDay(s) * 0.005);
const log = t => { s.log.unshift('اليوم ' + AR.format(s.day) + ': ' + t); s.log = s.log.slice(0, 8); };
const paused = () => !!(s.scene || s.event || s.summary);

/* ================= AUDIO ================= */
let sound = true, actx = null;
function beep(f, d, type) { if (!sound) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.value = 0.05; o.connect(g); g.connect(actx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d); o.stop(actx.currentTime + d); } catch (e) { } }

/* ================= THREE SETUP ================= */
const canvas = $('gl');
const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd0f5);
scene.fog = new THREE.Fog(0x9fd0f5, 7, 18);
const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 40);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7a8a6a, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.2); sun.position.set(3, 6, 2); scene.add(sun); scene.add(sun.target);
const heroLight = new THREE.PointLight(0xffd9a0, 0, 2.2, 1.5); scene.add(heroLight);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 56 : 46; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: 0x86b86a }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.004; scene.add(ground);

/* ================= ASSETS ================= */
const KITS = {
  'mini-characters': ['character-male-b', 'character-male-c', 'character-male-d', 'character-male-e', 'character-male-f', 'character-female-a', 'character-female-c'],
  'city-roads': ['road-straight', 'road-crossroad', 'light-square', 'light-curved', 'construction-cone'],
  'city-suburban': ['building-type-a', 'building-type-b', 'building-type-c', 'building-type-d', 'building-type-e', 'building-type-f', 'building-type-g', 'building-type-h', 'building-type-i', 'building-type-j', 'building-type-k', 'building-type-l', 'tree-large', 'tree-small', 'fence', 'planter'],
  'city-commercial': ['building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'building-h', 'building-i', 'building-skyscraper-a', 'building-skyscraper-b', 'building-skyscraper-c', 'detail-awning-wide', 'detail-parasol-a'],
  'city-industrial': ['building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'chimney-large', 'chimney-medium', 'detail-tank'],
  'car': ['sedan', 'taxi', 'van', 'truck', 'suv', 'delivery', 'hatchback-sports', 'garbage-truck']
};
const models = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const jobs = []; let done = 0, total = 0;
  for (const kit in KITS) for (const m of KITS[kit]) { total++; jobs.push(loader.loadAsync(`assets/${kit}/${m}.glb`).then(g => { models[kit + '/' + m] = g; done++; $('ldBar').style.width = (done / total * 100) + '%'; })); }
  await Promise.all(jobs);
}
const M = (kit, name) => models[kit + '/' + name];
function inst(kit, name) { return M(kit, name).scene.clone(true); }

/* ================= WORLD ================= */
const colliders = [];
const world = new THREE.Group(); scene.add(world);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function place(kit, name, x, z, rotY = 0, sc = 1, collide = true) {
  const o = inst(kit, name); o.scale.setScalar(sc); o.position.set(x, 0, z); o.rotation.y = rotY; world.add(o);
  if (collide) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); colliders.push({ minx: b.min.x + 0.04, maxx: b.max.x - 0.04, minz: b.min.z + 0.04, maxz: b.max.z - 0.04 }); }
  return o;
}
const S = Math.PI;
function labelSprite(text, color = '#ffffff', bg = 'rgba(10,14,26,0.78)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.font = '700 54px Cairo, sans-serif'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(text).width + 50);
  g.fillStyle = bg; const x = (512 - w) / 2; g.beginPath(); if (g.roundRect) g.roundRect(x, 18, w, 92, 30); else g.rect(x, 18, w, 92); g.fill();
  g.fillStyle = color; g.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  sp.scale.set(0.62, 0.155, 1); return sp;
}
function setLabel(sp, text, color, bg) { const n = labelSprite(text, color, bg); sp.material.map.dispose(); sp.material.map = n.material.map; sp.material.needsUpdate = true; }

const LOC = { homeDoor: { x: -3, z: -0.2 }, work: { x: 3.0, z: -0.2 }, mat: { x: -3.0, z: 1.15 }, market: { x: 3.05, z: 0.5 } };
const bizSlots = [
  { kit: 'city-commercial', name: 'building-c', x: -4.15, z: 4.2, rot: 0, sc: 0.62 },
  { kit: 'city-commercial', name: 'building-a', x: -2.4, z: 4.0, rot: 0, sc: 0.95 },
  { kit: 'city-industrial', name: 'building-d', x: 2.5, z: 4.0, rot: 0, sc: 0.95 },
  { kit: 'city-industrial', name: 'building-a', x: -3.1, z: 6.45, rot: S, sc: 0.95 },
  { kit: 'city-commercial', name: 'building-skyscraper-a', x: -1.2, z: 6.5, rot: S, sc: 0.9 },
  { kit: 'city-commercial', name: 'building-skyscraper-b', x: 2.2, z: 6.5, rot: S, sc: 0.9 }
];
const bizObjs = [], bizLabels = [], lotObjs = [];
const reserved = [];
const reserve = (x, z, hw, hd) => reserved.push({ x, z, hw, hd });
const isReserved = (x, z, hw = 0.5, hd = 0.5) => reserved.some(r => Math.abs(x - r.x) < r.hw + hw && Math.abs(z - r.z) < r.hd + hd);

function buildWorld() {
  for (const z of [0, 5]) for (let x = -6; x <= 6; x++) { const cross = (x === -5 || x === 0 || x === 5); place('city-roads', cross ? 'road-crossroad' : 'road-straight', x, z, 0, 1, false); }
  for (const x of [-5, 0, 5]) for (let z = -4; z <= 9; z++) { if (z === 0 || z === 5) continue; place('city-roads', 'road-straight', x, z, Math.PI / 2, 1, false); }
  reserve(-5, 2.5, 0.8, 99); reserve(0, 2.5, 0.8, 99); reserve(5, 2.5, 0.8, 99);
  // home
  place('city-suburban', 'building-type-c', -3, -1.0, 0, 1.0); reserve(-3, -1, 0.7, 0.6);
  place('city-suburban', 'fence', -3.9, -0.35, 0, 1.2, false); place('city-suburban', 'fence', -2.1, -0.35, 0, 1.2, false);
  const hl = labelSprite('🏠 البيت'); hl.position.set(-3, 0.95, -0.7); world.add(hl);
  // workplace
  place('city-industrial', 'building-e', 3.05, -1.0, 0, 0.9); reserve(3.05, -1, 0.9, 0.65);
  const wl = labelSprite('ورشة الأسطى 🔨'); wl.position.set(3.05, 0.95, -0.8); world.add(wl);
  // mosque
  const court = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.3), new THREE.MeshLambertMaterial({ color: 0xe9dcc0 })); court.rotation.x = -Math.PI / 2; court.position.set(-3, 0.003, 1.2); world.add(court);
  place('city-commercial', 'building-e', -3, 2.35, S, 1.0);
  const domeMat = new THREE.MeshLambertMaterial({ color: 0x2f9e6e }), gold = new THREE.MeshLambertMaterial({ color: 0xe8c14a }), cream = new THREE.MeshLambertMaterial({ color: 0xf2e8d0 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.position.set(-3, 0.88, 2.35); world.add(dome);
  const dtop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), gold); dtop.position.set(-3, 1.28, 2.35); world.add(dtop);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 16, Math.PI * 1.5), gold); crescent.position.set(-3, 1.38, 2.35); crescent.rotation.z = Math.PI * 0.75; world.add(crescent);
  const min = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.25, 12), cream); min.position.set(-3.95, 0.62, 2.0); world.add(min);
  const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.05, 12), new THREE.MeshLambertMaterial({ color: 0xd8c8a0 })); bal.position.set(-3.95, 1.05, 2.0); world.add(bal);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 12), domeMat); cap.position.set(-3.95, 1.4, 2.0); world.add(cap);
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 14, Math.PI * 1.5), gold); tip.position.set(-3.95, 1.6, 2.0); tip.rotation.z = Math.PI * 0.75; world.add(tip);
  colliders.push({ minx: -4.06, maxx: -3.86, minz: 1.9, maxz: 2.1 });
  const ml = labelSprite('🕌 المسجد'); ml.position.set(-3, 1.55, 1.85); world.add(ml);
  reserve(-3, 1.2, 1.2, 1.5); reserve(-3, 2.35, 1.2, 0.7);
  const mc = document.createElement('canvas'); mc.width = 128; mc.height = 256; const mg = mc.getContext('2d');
  mg.fillStyle = '#1e7a58'; mg.fillRect(0, 0, 128, 256); mg.strokeStyle = '#f0e2b0'; mg.lineWidth = 8; mg.strokeRect(8, 8, 112, 240);
  mg.beginPath(); mg.moveTo(30, 200); mg.lineTo(30, 110); mg.quadraticCurveTo(64, 40, 98, 110); mg.lineTo(98, 200); mg.stroke();
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.3), new THREE.MeshLambertMaterial({ map: mt })); mat.rotation.x = -Math.PI / 2; mat.position.set(LOC.mat.x, 0.006, LOC.mat.z); world.add(mat);
  // market
  place('city-commercial', 'building-c', 3.0, 2.2, S, 1.0); reserve(3, 2.2, 0.8, 0.6);
  const pav = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshLambertMaterial({ color: 0xd9cfba })); pav.rotation.x = -Math.PI / 2; pav.position.set(3, 0.003, 1.15); world.add(pav);
  const stallColors = [0xd9534f, 0xf0ad4e, 0x5cb85c, 0x428bca], fruit = [0xe74c3c, 0xf39c12, 0x27ae60, 0xe67e22];
  for (let k = 0; k < 4; k++) {
    const sx = 2.25 + k * 0.5, sz = 1.0;
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.2), new THREE.MeshLambertMaterial({ color: 0x8a6b45 })); tb.position.set(sx, 0.07, sz); world.add(tb);
    for (const dx of [-0.15, 0.15]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 5), new THREE.MeshLambertMaterial({ color: 0x6b5030 })); p.position.set(sx + dx, 0.13, sz - 0.08); world.add(p); }
    const aw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.015, 0.28), new THREE.MeshLambertMaterial({ color: stallColors[k] })); aw.position.set(sx, 0.27, sz - 0.02); aw.rotation.x = 0.18; world.add(aw);
    for (let q = 0; q < 5; q++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 6), new THREE.MeshLambertMaterial({ color: fruit[k] })); f.position.set(sx - 0.12 + q * 0.06, 0.125, sz + 0.02); world.add(f); }
  }
  colliders.push({ minx: 2.0, maxx: 4.0, minz: 0.9, maxz: 1.12 });
  const mk = labelSprite('🍞 السوق'); mk.position.set(3, 0.9, 1.0); world.add(mk);
  reserve(3, 1.2, 1.3, 1.1);
  // business lots
  bizSlots.forEach((b, i) => {
    reserve(b.x, b.z, i >= 3 ? 1.2 : 0.8, 0.75);
    const lot = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshLambertMaterial({ color: 0xb9ad8f })); pad.rotation.x = -Math.PI / 2; pad.position.set(b.x, 0.004, b.z); lot.add(pad);
    for (const dx of [-0.5, 0.5]) { const cn = inst('city-roads', 'construction-cone'); cn.scale.setScalar(3.2); cn.position.set(b.x + dx, 0, b.z + (b.rot ? -0.4 : 0.4)); lot.add(cn); }
    world.add(lot); lotObjs.push(lot);
    const lb = labelSprite('للبيع: ' + BIZ[i].n, '#ffe58a'); lb.position.set(b.x, 0.5, b.z); world.add(lb); bizLabels.push(lb); bizObjs.push(null);
  });
  // filler buildings
  const sub = 'abcdefghijkl'.split('').map(k => ['city-suburban', 'building-type-' + k]);
  const com = 'abcdefghi'.split('').map(k => ['city-commercial', 'building-' + k]);
  const sky = [['city-commercial', 'building-skyscraper-a'], ['city-commercial', 'building-skyscraper-b'], ['city-commercial', 'building-skyscraper-c']];
  const pick = a => a[Math.floor(rnd() * a.length)];
  const rows = [{ z: -1.0, rot: 0, set: sub }, { z: -2.35, rot: 0, set: com }, { z: -3.7, rot: 0, set: sky.concat(com) }, { z: 1.0, rot: S, set: sub }, { z: 4.0, rot: 0, set: com }, { z: 6.45, rot: S, set: com }, { z: 7.9, rot: S, set: sky.concat(com) }];
  for (const row of rows) for (let x = -5.75; x <= 5.8; x += 1.38) {
    if (Math.abs(x + 5) < 0.85 || Math.abs(x) < 0.85 || Math.abs(x - 5) < 0.85) continue;
    const [k, n] = pick(row.set); if (isReserved(x, row.z, 0.6, 0.55)) continue;
    place(k, n, x + (rnd() - 0.5) * 0.12, row.z, row.rot, 0.95 + rnd() * 0.12);
  }
  for (const z of [0, 5]) for (const side of [-1]) for (let x = -5.8; x <= 5.8; x += 0.9) {
    if (Math.abs(x + 5) < 0.5 || Math.abs(x) < 0.5 || Math.abs(x - 5) < 0.5) continue;
    if (Math.abs(x - LOC.mat.x) < 0.25 && z === 0 && side === 1) continue;
    const zz = z + side * 0.43, k = Math.round((x + 6) / 0.9);
    if (k % 3 === 0) { const t = inst('city-suburban', rnd() > 0.5 ? 'tree-large' : 'tree-small'); t.scale.setScalar(1.3); t.position.set(x, 0, zz); world.add(t); }
    else if (k % 3 === 1) { const l = inst('city-roads', rnd() > 0.5 ? 'light-square' : 'light-curved'); l.scale.setScalar(1.1); l.position.set(x, 0, zz + (side > 0 ? 0.08 : -0.08)); l.rotation.y = side > 0 ? Math.PI : 0; world.add(l); }
  }
  for (let i = 0; i < 18; i++) { const x = -5.4 + rnd() * 10.8, z = 2.9 + rnd() * 0.5; if (Math.abs(x + 5) < 0.6 || Math.abs(x) < 0.6 || Math.abs(x - 5) < 0.6 || isReserved(x, z, 0.1, 0.1)) continue; const t = inst('city-suburban', rnd() > 0.4 ? 'tree-large' : 'tree-small'); t.scale.setScalar(2.0 + rnd() * 0.8); t.position.set(x, 0, z); world.add(t); }
}
function bizBuilt(i, popAnim) {
  const b = bizSlots[i], n = s.own[i];
  lotObjs[i].visible = n === 0;
  if (n === 0) { bizLabels[i].visible = true; return; }
  if (!bizObjs[i]) {
    const grp = new THREE.Group(); grp.add(inst(b.kit, b.name)); grp.position.set(b.x, 0, b.z); grp.rotation.y = b.rot; world.add(grp);
    if (i === 3) { const ch = inst('city-industrial', 'chimney-large'); ch.scale.setScalar(0.7); ch.position.set(0.55, 0, -0.1); grp.add(ch); const tk = inst('city-industrial', 'detail-tank'); tk.position.set(-0.7, 0, 0.6); grp.add(tk); }
    if (i === 2) { const ch = inst('city-industrial', 'chimney-medium'); ch.scale.setScalar(0.6); ch.position.set(0.5, 0, -0.35); grp.add(ch); }
    if (i === 1) { const aw = inst('city-commercial', 'detail-awning-wide'); aw.position.set(0, 0.18, 0.5); grp.add(aw); }
    if (i === 5) { const o2 = inst('city-commercial', 'building-skyscraper-c'); o2.position.set(1.45, 0, 0); o2.scale.setScalar(0.95); grp.add(o2); const o3 = inst('city-commercial', 'building-skyscraper-a'); o3.position.set(-1.45, 0, 0); grp.add(o3); }
    bizObjs[i] = grp; grp.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(grp);
    colliders.push({ minx: bb.min.x + 0.05, maxx: bb.max.x - 0.05, minz: bb.min.z + 0.05, maxz: bb.max.z - 0.05 });
  }
  const g = bizObjs[i]; const target = b.sc * (1 + Math.min(n - 1, 12) * 0.035);
  g.userData.target = target; if (popAnim || g.userData.cur === undefined) { g.userData.cur = popAnim ? 0.01 : target; g.scale.setScalar(g.userData.cur); }
  setLabel(bizLabels[i], BIZ[i].n + ' ×' + AR.format(n), '#9fffc9'); bizLabels[i].position.set(b.x, 1.1 + (i >= 4 ? 1.3 : i === 3 ? 0.4 : 0), b.z + (b.rot ? -0.35 : 0.35));
}

/* ================= CHARACTERS ================= */
class Char {
  constructor(name, scale) {
    const g = M('mini-characters', name);
    this.obj = SkeletonUtils.clone(g.scene); this.obj.scale.setScalar(scale);
    this.holder = new THREE.Group(); this.holder.add(this.obj); scene.add(this.holder);
    this.mixer = new THREE.AnimationMixer(this.obj); this.actions = {};
    g.animations.forEach(c => { this.actions[c.name] = this.mixer.clipAction(c); });
    this.cur = null; this.nodes = {};
    this.obj.traverse(n => { if (n.name) this.nodes[n.name] = n; });
    this.rest = {}; for (const k of ['root', 'leg-left', 'leg-right', 'torso', 'arm-left', 'arm-right', 'head']) if (this.nodes[k]) this.rest[k] = { q: this.nodes[k].quaternion.clone(), p: this.nodes[k].position.clone() };
    this.manual = false;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.008; this.holder.add(sh);
    this.play('idle');
  }
  play(n, fade = 0.2, speed = 1) {
    if (this.manual) return; const a = this.actions[n]; if (!a) return;
    if (this.cur === n) { a.timeScale = speed; return; }
    const prev = this.cur && this.actions[this.cur]; a.reset().setEffectiveWeight(1).play(); a.timeScale = speed; if (prev) prev.crossFadeTo(a, fade, false); this.cur = n;
  }
  update(dt) { if (!this.manual) this.mixer.update(dt); }
  setManual(on) {
    if (on === this.manual) return; this.manual = on;
    if (on) { for (const k in this.actions) this.actions[k].stop(); this.cur = null; this.resetPose(); }
    else { this.resetPose(); this.play('idle', 0); }
  }
  resetPose() { for (const k in this.rest) { this.nodes[k].quaternion.copy(this.rest[k].q); this.nodes[k].position.copy(this.rest[k].p); } }
  rot(k, x, y, z) { const n = this.nodes[k]; if (!n) return; n.quaternion.copy(this.rest[k].q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'))); }
}
const poseLerp = (a, b, t) => { const r = {}; for (const k in a) r[k] = a[k] + (b[k] - a[k]) * t; return r; };
const POSES = {
  qiyam: { tx: 0, hy: 0, lg: 0, ax: -0.1, ay: 0, az: 1.25, hd: 0.15 },
  ruku: { tx: 1.5, hy: 0, lg: 0, ax: -0.1, ay: 0, az: 1.25, hd: -0.3 },
  qiyam2: { tx: 0, hy: 0, lg: 0, ax: -0.1, ay: 0, az: 1.25, hd: 0.1 },
  sujood: { tx: 1.9, hy: -0.12, lg: -1.2, ax: 0.9, ay: 0, az: 0.3, hd: -0.2 },
  sit: { tx: 0.25, hy: -0.1, lg: -1.2, ax: 0.1, ay: 0, az: 1.0, hd: 0.2 }
};
function applyPose(ch, p) {
  ch.resetPose();
  ch.rot('torso', p.tx, 0, 0); ch.rot('head', p.hd, 0, 0);
  ch.rot('leg-left', p.lg, 0, 0); ch.rot('leg-right', p.lg, 0, 0);
  ch.rot('arm-left', p.ax, p.ay, -p.az); ch.rot('arm-right', p.ax, -p.ay, p.az);
  const r = ch.nodes['root']; if (r) r.position.y = ch.rest['root'].p.y + p.hy;
}

let hero, npcs = [], blockers = [], cars = [];
function buildPeople() {
  hero = new Char('character-male-f', 0.6); hero.x = LOC.homeDoor.x; hero.z = LOC.homeDoor.z + 0.1; hero.yaw = 0; hero.path = null; hero.onArrive = null;
  const names = ['character-male-b', 'character-male-d', 'character-male-e', 'character-female-a', 'character-female-c', 'character-male-c'];
  for (let i = 0; i < 6; i++) {
    const c = new Char(names[i], 0.42); c.x = -5 + rnd() * 10; c.z = (i === 2 || i === 3) ? 5.46 : (i % 2 ? 0.46 : -0.46); c.dir = rnd() > 0.5 ? 1 : -1; c.v = 0.2 + rnd() * 0.12; c.play('walk', 0, 0.8); npcs.push(c);
  }
  const cn = ['taxi', 'sedan', 'van', 'truck', 'suv', 'delivery', 'hatchback-sports', 'garbage-truck'];
  for (let i = 0; i < 8; i++) {
    const o = inst('car', cn[i]); o.scale.setScalar(0.19); const holder = new THREE.Group(); holder.add(o); scene.add(holder);
    const lane = i % 2 === 0 ? 0 : 5, east = (i % 4) < 2;
    holder.userData = { lane, east, x: -6.5 + (i * 1.7) % 13, v: 0.38 + (i % 3) * 0.06 };
    holder.position.set(holder.userData.x, 0, lane + (east ? 0.17 : -0.17)); holder.rotation.y = east ? Math.PI / 2 : -Math.PI / 2; cars.push(holder);
  }
}

/* ================= MOVEMENT ================= */
const NODES = [], edges = {};
const nodeKey = (x, z) => x + ',' + z;
function addLine(pts) { for (let i = 0; i < pts.length; i++) { const k = nodeKey(pts[i][0], pts[i][1]); if (!edges[k]) { edges[k] = []; NODES.push({ x: pts[i][0], z: pts[i][1], k }); } if (i > 0) { const a = nodeKey(pts[i - 1][0], pts[i - 1][1]); edges[k].push(a); edges[a].push(k); } } }
function initGraph() { const xs = [-5.8, -5, -3, 0, 3, 5, 5.8]; addLine(xs.map(x => [x, 0])); addLine(xs.map(x => [x, 5])); for (const x of [-5, 0, 5]) addLine([[x, 0], [x, 2.5], [x, 5]]); }
function nearestNode(x, z) { let b = null, d = 1e9; for (const n of NODES) { const dd = (n.x - x) ** 2 + (n.z - z) ** 2; if (dd < d) { d = dd; b = n; } } return b; }
function route(fx, fz, tx, tz) {
  const A = nearestNode(fx, fz), B = nearestNode(tx, tz); const dist = {}, prev = {}, q = new Set(NODES.map(n => n.k)), byK = {};
  NODES.forEach(n => { dist[n.k] = 1e9; byK[n.k] = n; }); dist[A.k] = 0;
  while (q.size) { let u = null; q.forEach(k => { if (u === null || dist[k] < dist[u]) u = k; }); q.delete(u); if (u === B.k) break; for (const v of edges[u]) { const w = Math.hypot(byK[u].x - byK[v].x, byK[u].z - byK[v].z); if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } } }
  const path = []; let c = B.k; while (c) { path.unshift([byK[c].x, byK[c].z]); c = prev[c]; }
  path.push([tx, tz]); return path;
}
function segBlocked(ax, az, bx, bz) { for (let i = 0; i <= 14; i++) { const x = ax + (bx - ax) * i / 14, z = az + (bz - az) * i / 14; for (const c of colliders) if (x > c.minx - 0.05 && x < c.maxx + 0.05 && z > c.minz - 0.05 && z < c.maxz + 0.05) return true; } return false; }
function collide(p, r = 0.07) {
  for (const c of colliders) {
    if (p.x > c.minx - r && p.x < c.maxx + r && p.z > c.minz - r && p.z < c.maxz + r) {
      const dl = p.x - (c.minx - r), dr = (c.maxx + r) - p.x, dt = p.z - (c.minz - r), db = (c.maxz + r) - p.z, m = Math.min(dl, dr, dt, db);
      if (m === dl) p.x = c.minx - r; else if (m === dr) p.x = c.maxx + r; else if (m === dt) p.z = c.minz - r; else p.z = c.maxz + r;
    }
  }
  p.x = clamp(p.x, -6.2, 6.2); p.z = clamp(p.z, -3.8, 8.4);
}
function goTo(tx, tz, cb, viaRoad = true) {
  let pts;
  if (!viaRoad && !segBlocked(hero.x, hero.z, tx, tz)) pts = [[tx, tz]]; else pts = route(hero.x, hero.z, tx, tz);
  hero.path = pts; hero.onArrive = cb || null;
}

/* ================= STATE MACHINE ================= */
const act = { k: 'free', t: 0, prev: null, scene: false, done: 0 };
const keys = {}; let jx = 0, jz = 0;
function setStatus(t) { const e = $('status'); e.textContent = t || ''; e.classList.toggle('on', !!t); }
function showToast(t) { s.toast = t; $('toast').textContent = t; }
function activePrayer() { for (let k = 0; k < PR.length; k++) if (s.min >= PR[k].a && s.min <= PR[k].b && s.prayed[k] !== s.day) return k; return -1; }
function cancelAct() { if (act.k === 'resting') hero.holder.visible = true; if (act.k === 'praying') hero.setManual(false); act.k = 'free'; hero.path = null; hero.onArrive = null; setStatus(''); }

function doWork() {
  if (paused() || act.k === 'praying' || act.k === 'resting') return;
  if (s.energy < 4) { showToast('تعبان! ارتاح الأول 😴'); return; }
  cancelAct(); act.k = 'goWork'; setStatus('رايح الشغل…');
  goTo(LOC.work.x, LOC.work.z, () => { act.k = 'working'; act.t = 1.2; setStatus('بتشتغل… الفلوس شغالة'); });
}
function doRest() {
  if (paused() || act.k === 'praying') return; cancelAct(); act.k = 'goHome'; setStatus('راجع البيت…');
  goTo(LOC.homeDoor.x, LOC.homeDoor.z, () => { act.k = 'resting'; act.t = 0; act.done = 0; hero.holder.visible = false; setStatus('😴 بترتاح في البيت…'); });
}
function doEat() {
  if (paused() || act.k === 'praying' || act.k === 'resting') return; const c = eatCost();
  if (s.money < c) { showToast('معاكش فلوس للأكل!'); return; }
  cancelAct(); act.k = 'goMarket'; setStatus('رايح السوق…');
  goTo(LOC.market.x, LOC.market.z, () => { act.k = 'eating'; act.t = 0; setStatus('بتشتري أكل…'); hero.yaw = Math.PI; });
}
function doPray(fromScene) {
  if (paused() && !fromScene) return; if (act.k === 'praying' || act.k === 'resting') return;
  if (!fromScene && activePrayer() < 0) { const nx = PR.find(p => p.a > s.min); showToast(nx ? 'الصلاة الجاية: ' + nx.n + ' الساعة ' + clockTxt(nx.a) : 'صلاة العشاء خلصت، الفجر بكرة.'); return; }
  const wasWork = act.k === 'working' || act.k === 'goWork';
  cancelAct(); act.prev = wasWork ? 'work' : null; act.k = 'goMosque'; setStatus('رايح المسجد…');
  goTo(LOC.mat.x, LOC.mat.z, () => { act.k = 'praying'; act.t = 0; act.scene = !!fromScene; hero.yaw = 0; hero.vy = 0; hero.setManual(true); setStatus('🤲 بتصلي…'); });
}
const PRAY_SEQ = [['qiyam', 2.6], ['ruku', 2.2], ['qiyam2', 1.6], ['sujood', 2.4], ['sit', 1.6], ['sujood', 2.4], ['qiyam', 2.0]];
const PRAY_LEN = PRAY_SEQ.reduce((a, b) => a + b[1], 0);
function prayPoseAt(t) {
  let acc = 0, prevName = 'qiyam';
  for (const [n, d] of PRAY_SEQ) { if (t < acc + d) { const k = clamp(((t - acc) / d) * 3, 0, 1); return poseLerp(POSES[prevName], POSES[n], k * k * (3 - 2 * k)); } acc += d; prevName = n; }
  return POSES.qiyam;
}
function finishPray() {
  hero.setManual(false); setStatus(''); act.k = 'free';
  let k = -1; for (let i = 0; i < PR.length; i++) if (s.min >= PR[i].a - 5 && s.min <= PR[i].b + 60 && s.prayed[i] !== s.day) { k = i; break; }
  if (k >= 0) s.prayed[k] = s.day;
  s.mood = Math.min(100, s.mood + 6); s.barakah = s.clock + 180; showToast('تقبّل الله. ارتاح قلبك وفي بركة في الدخل ٣ ساعات.'); beep(440, 0.4);
  if (act.scene) { act.scene = false; s.si = 2; ui(); return; }
  if (act.prev === 'work' && s.energy >= 4) { act.prev = null; doWork(); }
}

function advance(dmin) {
  let left = dmin;
  while (left > 0 && !paused()) {
    const step = Math.min(left, DAY_END - s.min), inc = perDay(s) / DAY_LEN * step;
    s.money += inc; s.total += inc; s.earnedToday += inc; s.min += step; s.clock += step; left -= step; s.energy = Math.min(100, s.energy + 0.016 * step);
    if (s.min >= DAY_END) { endDay(); break; }
  }
  if (!paused()) {
    if (s.beat === 1 && s.total >= 1500) { s.scene = 'blocked'; s.si = 0; s.beat = 2; log('الناس وقفت في وشك'); onSceneStart(); }
    else if (s.beat === 5 && !s.won && s.own[5] >= 1) { s.scene = 'end'; s.si = 0; s.won = true; log('وصلت لمجموعة شركات!'); onSceneStart(); }
    else if (s.beat === 5 && s.clock >= s.eventAt) { s.event = EVENTS[Math.floor(Math.random() * EVENTS.length)].id; }
  }
}
function endDay() {
  const e = expenses(s, s.day), paid = Math.min(s.money, e), full = s.money >= e; s.money -= paid;
  s.mood = full ? Math.min(100, s.mood + 6) : Math.max(0, s.mood - 20);
  s.summary = { day: s.day, earned: s.earnedToday, exp: e, paid, full, bal: s.money, w: workers(s), weekly: s.day % 7 === 0 };
  s.day++; s.min = DAY_START; s.earnedToday = 0; s.energy = s.mood >= 50 ? 100 : 80; s.prayed = {};
  if (!s.eventAt || s.eventAt < s.clock) s.eventAt = s.clock + 1200 + Math.random() * 900;
  log(full ? 'غطيت مصاريف البيت' : 'ماقدرتش أغطي كل المصاريف');
  cancelAct(); hero.x = LOC.homeDoor.x; hero.z = LOC.homeDoor.z + 0.1; hero.holder.visible = true; save();
}

function onSceneStart() {
  const sc = s.scene; cancelAct();
  if (sc === 'blocked') spawnBlockers();
  if (sc === 'breakdown') { hero.setManual(true); applyPose(hero, POSES.sit); }
}
function spawnBlockers() {
  clearBlockers(); const n = ['character-male-c', 'character-male-b', 'character-male-d', 'character-female-a'];
  for (let i = 0; i < 4; i++) { const c = new Char(n[i], 0.42); const a = -0.9 + i * 0.6; const r = 0.28; c.x = hero.x + Math.sin(a) * r; c.z = hero.z + Math.abs(Math.cos(a)) * r * 0.8 + 0.06; c.holder.position.set(c.x, 0, c.z); c.holder.rotation.y = Math.atan2(hero.x - c.x, hero.z - c.z); c.play(i % 2 ? 'emote-no' : 'idle'); blockers.push(c); }
}
function clearBlockers() { blockers.forEach(c => scene.remove(c.holder)); blockers = []; }

/* ================= UI ================= */
const ov = $('overlay'), subs = $('subs');
function renderOverlay() {
  if (s.scene) {
    ov.hidden = true; ov.dataset.k = ''; ov.innerHTML = '';
    const busy = s.scene === 'pray' && s.si === 1 && act.k !== 'free';
    const k2 = s.scene + s.si + (busy ? 'b' : 'f'); if (subs.dataset.k === k2) return; subs.dataset.k = k2; subs.hidden = false; subs.innerHTML = '';
    const sc = SCENES[s.scene]; const box = document.createElement('div'); box.className = 'subbox' + (sc.dark ? ' dark' : '');
    const p = document.createElement('p'); p.textContent = sc.ic + ' ' + sc.lines[s.si]; box.appendChild(p);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = s.si < sc.lines.length - 1 ? 'كمّل ←' : sc.btn; b.onclick = sceneNext;
    if (busy) { b.disabled = true; b.textContent = 'بتصلي…'; }
    box.appendChild(b); subs.appendChild(box); return;
  }
  subs.hidden = true; subs.dataset.k = ''; subs.innerHTML = '';
  const key = s.event ? 'e:' + s.event : s.summary ? 'm:' + s.summary.day : '';
  if (!key) { ov.hidden = true; ov.dataset.k = ''; ov.innerHTML = ''; return; }
  if (ov.dataset.k === key) return; ov.dataset.k = key; ov.hidden = false; ov.innerHTML = '';
  const m = document.createElement('div');
  if (s.event) {
    const e = EVENTS.find(x => x.id === s.event); m.className = 'modal ev'; m.innerHTML = '<div class="m-ic">⚡</div><p class="m-tx" style="min-height:0;font-weight:800"></p>'; m.querySelector('.m-tx').textContent = e.t;
    e.o.forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn alt'; b.textContent = o[0]; b.onclick = () => { showToast(o[1](s)); s.event = null; s.eventAt = s.clock + 1200 + Math.random() * 900; save(); ui(); }; m.appendChild(b); });
  } else {
    const u = s.summary; m.className = 'modal sum';
    let h = '<div class="m-ic" style="text-align:center">🌙</div><h3 style="text-align:center;margin:0">نهاية اليوم ' + AR.format(u.day) + '</h3>';
    h += '<div class="sumrow"><span>اللي كسبته النهاردة</span><b>' + fmt(u.earned) + ' ج</b></div>';
    h += '<div class="sumrow"><span>مصاريف البيت (أكل وفواتير' + (u.weekly ? ' وإيجار ومدارس' : '') + ')</span><b>-' + fmt(u.paid) + ' ج</b></div>';
    h += '<div class="sumrow"><span>رصيدك</span><b>' + fmt(u.bal) + ' ج</b></div>';
    if (u.w > 0) h += '<div class="sumrow"><span>عمال بيشتغلوا معاك</span><b>' + AR.format(u.w) + '</b></div>';
    h += '<p style="margin:4px 0;text-align:center;font-size:14px;color:' + (u.full ? '#8fe0b0' : '#ff9d8f') + '">' + (u.full ? 'غطيت المصاريف والبيت مرتاح.' : 'مقدرتش تغطي المصاريف كلها، والبيت زعلان.') + '</p>';
    m.innerHTML = h; const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = 'يوم جديد ☀️'; b.onclick = () => { s.summary = null; showToast('صباح الخير. يوم جديد وفرصة جديدة.'); save(); ui(); }; m.appendChild(b);
  }
  ov.appendChild(m);
}
function sceneNext() {
  const sc = SCENES[s.scene];
  if (s.scene === 'pray' && s.si === 1 && act.k !== 'free') return;
  if (s.si < sc.lines.length - 1) { s.si++; if (s.scene === 'pray' && s.si === 1) doPray(true); beep(300, 0.05); return ui(); }
  if (s.scene === 'intro') { s.scene = null; s.si = 0; }
  else if (s.scene === 'blocked') { s.scene = 'breakdown'; s.si = 0; clearBlockers(); onSceneStart(); }
  else if (s.scene === 'breakdown') { s.scene = 'pray'; s.si = 0; hero.setManual(false); }
  else if (s.scene === 'pray') { s.scene = null; s.si = 0; s.beat = 5; s.grit = true; s.eventAt = s.clock + 1200; s.mood = Math.min(100, s.mood + 15); s.energy = 100; showToast('عزيمة جديدة! شغلك وأرباحك زادت للأبد.'); log('رجعت أقوى بعد الصلاة'); }
  else { s.scene = null; s.si = 0; }
  save(); ui();
}

let bizEls = [], skillEl = null;
function mkCard(icon) { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.innerHTML = '<span class="ic"></span><span class="tx"><b></b><small></small></span><span class="pr"></span>'; b.querySelector('.ic').textContent = icon; return b; }
function setCard(el, ic, name, sub, price, dis, lock) { el.querySelector('.ic').textContent = ic; el.querySelector('b').textContent = name; el.querySelector('small').textContent = sub; el.querySelector('.pr').textContent = price; el.disabled = dis; el.classList.toggle('lock', !!lock); }
function buildMenu() {
  BIZ.forEach((b, i) => { const el = mkCard(b.i); el.onclick = () => buy(i); $('bizList').appendChild(el); bizEls.push(el); });
  skillEl = mkCard('📚'); skillEl.onclick = learn; $('skillList').appendChild(skillEl);
  const note = document.createElement('p'); note.style.cssText = 'font-size:12px;color:#9fb0cc;margin:4px 2px'; note.textContent = 'كل مهارة بتزوّد أجرك في الشغلانة ٥ جنيه وأرباح مشاريعك ٥٪.'; $('skillList').appendChild(note);
  $('bMenu').onclick = () => { $('sheet').hidden = false; ui(); }; $('sheetX').onclick = () => { $('sheet').hidden = true; };
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); ['biz', 'skill', 'life'].forEach(k => $('p-' + k).classList.toggle('on', k === b.dataset.t)); });
}
let camFocus = null;
function buy(i) {
  if (paused()) return; const c = cost(i, s.own[i]); if (s.money < c) return;
  s.money -= c; s.own[i]++; showToast(s.own[i] === 1 ? FIRST[i] : 'اشتريت ' + BIZ[i].n + ' جديد، وفيه ناس اتشغلت.'); if (s.own[i] === 1) log('فتحت ' + BIZ[i].n);
  bizBuilt(i, true); camFocus = { x: bizSlots[i].x, z: bizSlots[i].z + (bizSlots[i].rot ? -0.2 : 0.4), t: 3.2 }; $('sheet').hidden = true; beep(660, 0.15, 'square'); ui();
}
function learn() { if (paused() || s.skill >= SKILLS.length) return; const c = skillCost(s.skill); if (s.money < c) return; s.money -= c; s.skill++; showToast('اتعلمت حاجة جديدة. شغلك وأرباحك زادت.'); log('اتعلمت: ' + SKILLS[s.skill - 1]); beep(700, 0.2, 'square'); ui(); }

function ui() {
  if (!s) return;
  $('dayTxt').textContent = 'اليوم ' + AR.format(s.day); $('clockTxt').textContent = clockTxt(s.min); $('money').textContent = fmt(s.money);
  $('enBar').style.width = s.energy + '%'; $('enTxt').textContent = AR.format(Math.floor(s.energy));
  $('moodBar').style.width = s.mood + '%'; $('moodTxt').textContent = (s.mood < 20 ? '⚠️ ' : '') + AR.format(Math.floor(s.mood));
  $('moodBar').style.background = s.mood < 20 ? 'linear-gradient(90deg,#c0392b,#e66)' : '';
  const ri = rankIdx(s); $('rankTag').textContent = RANKS[ri]; $('toast').textContent = s.toast || '';
  const k = activePrayer(); $('prayBanner').hidden = !(k >= 0) || paused(); if (k >= 0) $('prayTxt').textContent = '🕌 حان وقت صلاة ' + PR[k].n;
  $('bPray').classList.toggle('on', k >= 0 && !paused());
  $('bWork').disabled = paused(); $('bRest').disabled = paused(); $('bEat').disabled = paused();
  if (!$('sheet').hidden) {
    for (let i = 0; i < 6; i++) { const c = cost(i, s.own[i]), lock = s.own[i] === 0 && s.total < BIZ[i].base * 0.25 && s.money < BIZ[i].base * 0.25;
      if (lock) setCard(bizEls[i], '🔒', '؟؟؟', 'اشتغل وكبّر فلوسك عشان تفتحه', '', true, true);
      else setCard(bizEls[i], BIZ[i].i, BIZ[i].n + (s.own[i] ? ' ×' + AR.format(s.own[i]) : ''), '+' + fmt(BIZ[i].prof) + ' جنيه/يوم • بيشغّل ' + AR.format(BIZ[i].w), fmt(c) + ' ج', s.money < c); }
    if (s.skill >= SKILLS.length) setCard(skillEl, '🎓', 'خلّصت كل المهارات', 'أنت دلوقتي خبير', 'تم', true); else setCard(skillEl, '📚', SKILLS[s.skill], 'المستوى ' + AR.format(s.skill + 1) + ' من ' + AR.format(SKILLS.length), fmt(skillCost(s.skill)) + ' ج', s.money < skillCost(s.skill));
    const lb = $('lifeBox'); const rows = [['الرتبة', RANKS[ri]], ['دخلك في اليوم', fmt(perDay(s)) + ' ج'], ['مصاريف البيت يوميًا', fmt(expenses(s, s.day)) + ' ج'], ['الأيام اللي عدّت', AR.format(s.day - 1)], ['إجمالي اللي كسبته', fmt(s.total) + ' ج'], ['العمال اللي بتأكّلهم', AR.format(workers(s))]];
    const sig = rows.map(r => r.join('')).join('|') + s.log.join('|');
    if (lb.dataset.sig !== sig) { lb.dataset.sig = sig; lb.innerHTML = ''; rows.forEach(r => { const d = document.createElement('div'); d.className = 'row'; d.innerHTML = '<span></span><b></b>'; d.children[0].textContent = r[0]; d.children[1].textContent = r[1]; lb.appendChild(d); }); const ph = document.createElement('p'); ph.textContent = s.log.length ? 'سجل رحلتك:' : 'رحلتك لسه بتبدأ.'; lb.appendChild(ph); s.log.forEach(t => { const q = document.createElement('p'); q.textContent = '• ' + t; lb.appendChild(q); }); const cr = document.createElement('p'); cr.style.fontSize = '11px'; cr.textContent = 'المجسمات: Kenney.nl (CC0) • الخط: Cairo • Three.js'; lb.appendChild(cr); }
  }
  renderOverlay();
}

let marker;
function showMarker(x, z) { if (!marker) { marker = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.075, 24), new THREE.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0.9, depthWrite: false })); marker.rotation.x = -Math.PI / 2; scene.add(marker); } marker.position.set(x, 0.012, z); marker.userData.t = 1.2; marker.visible = true; }
function initInput() {
  const joy = $('joy'), knob = $('knob'); let jid = null, cx = 0, cy = 0; const R = 44;
  const mv = e => { let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > R) { dx = dx / l * R; dy = dy / l * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; jx = dx / R; jz = dy / R; };
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; mv(e); e.preventDefault(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === jid) mv(e); });
  const end = e => { if (e.pointerId === jid) { jid = null; jx = jz = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; }); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  let down = null; const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!down || paused() || act.k === 'praying' || act.k === 'resting') { down = null; return; }
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || performance.now() - down.t > 500) { down = null; return; } down = null;
    v2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera);
    const t = -ray.ray.origin.y / ray.ray.direction.y; if (t <= 0) return; const p = ray.ray.at(t, new THREE.Vector3());
    if (p.x < -6.1 || p.x > 6.1 || p.z < -3.7 || p.z > 8.3) return;
    cancelAct(); act.k = 'tap'; goTo(p.x, p.z, () => { act.k = 'free'; }, false); showMarker(p.x, p.z);
  });
  $('bWork').onclick = doWork; $('bPray').onclick = () => doPray(false); $('bRest').onclick = doRest; $('bEat').onclick = doEat;
  $('snd').onclick = () => { sound = !sound; $('snd').textContent = sound ? '🔊' : '🔇'; };
}

/* ================= MAIN LOOP ================= */
const clock = new THREE.Clock(); let lastSave = 0, uiT = 0;
const camPos = new THREE.Vector3(0, 2, 2), camLook = new THREE.Vector3();
const skyKeys = [[0, [11, 16, 48], [28, 42, 90]], [5, [40, 50, 100], [250, 150, 110]], [7, [110, 180, 240], [255, 220, 170]], [12, [80, 165, 240], [190, 230, 255]], [16, [110, 175, 235], [255, 210, 150]], [18, [255, 130, 90], [120, 60, 120]], [20, [22, 26, 70], [60, 50, 110]], [24, [11, 16, 48], [28, 42, 90]]];
function skyAt(m) { const h = m / 60; for (let i = 0; i < skyKeys.length - 1; i++) { if (h >= skyKeys[i][0] && h <= skyKeys[i + 1][0]) { const t = (h - skyKeys[i][0]) / (skyKeys[i + 1][0] - skyKeys[i][0]); const L = (a, b) => a.map((v, j) => v + (b[j] - v) * t); return [L(skyKeys[i][1], skyKeys[i + 1][1]), L(skyKeys[i][2], skyKeys[i + 1][2])]; } } return [skyKeys[0][1], skyKeys[0][2]]; }
function lighting() {
  const h = s.min / 60; const bot = skyAt(s.min)[1]; const c = new THREE.Color(`rgb(${bot.map(Math.round).join(',')})`);
  scene.background.copy(c); scene.fog.color.copy(c);
  const f = clamp(Math.sin(Math.PI * (h - 5.5) / 13), 0, 1), night = 1 - clamp(f * 2.2, 0, 1);
  hemi.intensity = 0.55 + 0.9 * f; hemi.color.set(night > 0.5 ? 0x7a8cc8 : 0xffffff);
  sun.intensity = 0.15 + 2.2 * f; const ang = Math.PI * (h - 6) / 12; sun.position.set(hero.x + Math.cos(ang) * 6, 3 + 4 * Math.max(0.2, Math.sin(ang)), hero.z + 2.5);
  const warm = (h > 16.5 && h < 19) || (h > 5 && h < 7); sun.color.set(warm ? 0xffb072 : (night > 0.5 ? 0x7f95d8 : 0xfff2d6));
  heroLight.intensity = night * 1.4;
  ground.material.color.setRGB(0.53 - night * 0.3, 0.72 - night * 0.38, 0.42 - night * 0.18);
}
function stepHero(dt) {
  let moving = false, speed = 1.1;
  const ix = (jx || 0) + ((keys['d'] || keys['arrowright']) ? 1 : 0) - ((keys['a'] || keys['arrowleft']) ? 1 : 0);
  const iz = (jz || 0) + ((keys['s'] || keys['arrowdown']) ? 1 : 0) - ((keys['w'] || keys['arrowup']) ? 1 : 0);
  const mag = Math.hypot(ix, iz);
  const locked = paused() || act.k === 'praying' || act.k === 'resting';
  const canPath = hero.path && hero.path.length && (!s.scene || s.scene === 'pray');
  if (mag > 0.12 && !locked) {
    if (act.k !== 'free') cancelAct();
    const m = Math.min(1, mag), dx = ix / mag, dz = iz / mag; hero.x += dx * speed * m * dt; hero.z += dz * speed * m * dt; hero.yaw = Math.atan2(dx, dz); moving = true;
  } else if (canPath && act.k !== 'praying') {
    const [tx, tz] = hero.path[0]; const dx = tx - hero.x, dz = tz - hero.z, d = Math.hypot(dx, dz);
    if (d < 0.035) { hero.path.shift(); if (!hero.path.length) { const cb = hero.onArrive; hero.path = null; hero.onArrive = null; if (cb) cb(); } }
    else { const st = Math.min(d, speed * dt); hero.x += dx / d * st; hero.z += dz / d * st; hero.yaw = Math.atan2(dx, dz); moving = true; }
  }
  const p = { x: hero.x, z: hero.z }; collide(p); hero.x = p.x; hero.z = p.z;
  if (act.k === 'working') hero.yaw = Math.PI;
  if (hero.vy === undefined) hero.vy = hero.yaw;
  let dy = hero.yaw - hero.vy; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); hero.vy += dy * Math.min(1, dt * 12);
  hero.holder.position.set(hero.x, 0, hero.z); hero.holder.rotation.y = hero.vy;
  if (!hero.manual) {
    if (moving) hero.play("walk", 0.15, 2.2);
    else if (act.k === 'working') hero.play('interact-right', 0.2, 1.1);
    else if (act.k === 'eating') hero.play('pick-up', 0.2, 1); else hero.play('idle', 0.25, 1);
  }
  hero.update(dt);
  if (hero.manual && act.k === 'praying') applyPose(hero, prayPoseAt(act.t));
  if (hero.manual && s.scene === 'breakdown') applyPose(hero, POSES.sit);
}
function stepAct(dt) {
  if (act.k === 'working' && !paused()) {
    act.t -= dt; if (act.t <= 0) {
      if (s.energy < 4) { showToast('تعبان! ارتاح الأول 😴'); cancelAct(); return; }
      const v = taskPay(s); s.energy -= 4; s.money += v; s.total += v; s.earnedToday += v; act.t = 2.0; popText('+' + fmt(v)); beep(520 + Math.random() * 80, 0.08, 'triangle'); advance(2);
    }
  } else if (act.k === 'resting') {
    const d = dt / 2.6; act.done += d; s.energy = Math.min(100, s.energy + 25 * d); advance(60 * d);
    if (act.done >= 1) { hero.holder.visible = true; hero.x = LOC.homeDoor.x; hero.z = LOC.homeDoor.z + 0.2; act.k = 'free'; setStatus(''); showToast('ارتحت ساعة وطاقتك رجعت شوية.'); }
  } else if (act.k === 'eating') {
    act.t += dt; if (act.t > 1.6) { const c = eatCost(); if (s.money >= c) { s.money -= c; s.energy = Math.min(100, s.energy + 15); s.mood = Math.min(100, s.mood + 2); advance(30); showToast('أكلت وارتحت.'); } act.k = 'free'; setStatus(''); }
  } else if (act.k === 'praying') { act.t += dt; if (act.t >= PRAY_LEN) finishPray(); }
}
const pops = [];
function popText(t) { const sp = labelSprite(t, '#ffe58a', 'rgba(10,14,26,0.0)'); sp.scale.set(0.34, 0.085, 1); sp.position.set(hero.x, 0.5, hero.z); scene.add(sp); pops.push({ sp, t: 0 }); }
function stepWorld(dt) {
  for (const p of npcs) { p.x += p.dir * p.v * dt; if (p.x > 5.8) p.dir = -1; if (p.x < -5.8) p.dir = 1; p.holder.position.set(p.x, 0, p.z); p.holder.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2; p.update(dt); }
  for (const c of blockers) c.update(dt);
  for (const car of cars) { const u = car.userData; u.x += (u.east ? 1 : -1) * u.v * dt; if (u.x > 6.8) u.x = -6.8; if (u.x < -6.8) u.x = 6.8; car.position.x = u.x; }
  for (let i = 0; i < 6; i++) { const g = bizObjs[i]; if (g && g.userData.cur !== g.userData.target) { g.userData.cur += (g.userData.target - g.userData.cur) * Math.min(1, dt * 5); if (Math.abs(g.userData.cur - g.userData.target) < 0.002) g.userData.cur = g.userData.target; g.scale.setScalar(g.userData.cur); } }
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; p.sp.position.y = 0.5 + p.t * 0.25; p.sp.material.opacity = Math.max(0, 1 - p.t); if (p.t > 1) { scene.remove(p.sp); pops.splice(i, 1); } }
  if (marker && marker.visible) { marker.userData.t -= dt; marker.material.opacity = Math.max(0, marker.userData.t); if (marker.userData.t <= 0) marker.visible = false; }
}
function stepCamera(dt) {
  let tx = hero.x, tz = hero.z; if (camFocus) { camFocus.t -= dt; tx = camFocus.x; tz = camFocus.z; if (camFocus.t <= 0) camFocus = null; }
  const portrait = innerWidth / innerHeight < 0.8, hgt = portrait ? 1.75 : 1.6, back = portrait ? 1.05 : 1.0;
  const want = new THREE.Vector3(tx, hgt + (camFocus ? 0.5 : 0), tz + ((act.k === 'praying' || act.k === 'goMosque') && !camFocus ? -back * 1.2 : back + (camFocus ? 0.4 : 0)));
  camPos.lerp(want, Math.min(1, dt * 4.5)); camera.position.copy(camPos);
  camLook.lerp(new THREE.Vector3(tx, 0.16, tz - 0.12), Math.min(1, dt * 6)); camera.lookAt(camLook);
  heroLight.position.set(hero.x, 0.5, hero.z + 0.15); sun.target.position.set(hero.x, 0, hero.z);
}
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  if (s) {
    if (!paused()) advance(dt * MPS);
    stepAct(dt); stepHero(dt); stepWorld(dt); lighting(); stepCamera(dt);
    uiT += dt; if (uiT > 0.2) { uiT = 0; ui(); }
    const n = performance.now(); if (n - lastSave > 4000) { lastSave = n; save(); }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ================= BOOT ================= */
async function boot() {
  try { await document.fonts.load('700 40px Cairo'); } catch (e) { }
  await loadAll();
  s = QS.get('fresh') ? fresh() : load();
  if (!s.scene && !s.summary && !s.event) { const away = Math.min(3600, Math.max(0, (Date.now() - s.seen) / 1000)); const g = perDay(s) / DAY_LEN * MPS * away * 0.5; if (g > 5) { s.money += g; s.total += g; s.toast = 'وانت غايب اشتغلوا لحسابك وكسبت ' + fmt(g) + ' جنيه.'; } }
  if (!s.eventAt) s.eventAt = s.clock + 1200;
  if (QS.get('min')) { s.min = +QS.get('min'); s.clock = s.min; }
  if (QS.get('money')) { s.money = +QS.get('money'); s.total = Math.max(s.total, s.money); }
  if (QS.get('own')) { s.own = QS.get('own').split(',').map(Number); }
  if (QS.has('scene')) { s.scene = QS.get('scene') || null; s.si = +(QS.get('si') || 0); }
  initGraph(); buildWorld(); buildPeople(); buildMenu(); initInput();
  for (let i = 0; i < 6; i++) bizBuilt(i, false);
  if (QS.get('pos')) { const [px, pz] = QS.get('pos').split(',').map(Number); hero.x = px; hero.z = pz; }
  hero.holder.position.set(hero.x, 0, hero.z);
  camPos.set(hero.x, 3.3, hero.z + 2.3); camLook.set(hero.x, 0.1, hero.z);
  $('loading').style.display = 'none'; $('hud').hidden = false;
  if (s.scene && s.scene !== 'intro') onSceneStart();
  const dq = QS.get('do');
  if (dq === 'work') setTimeout(doWork, 300); if (dq === 'pray') { s.min = 730; setTimeout(() => doPray(false), 300); } if (dq === 'rest') setTimeout(doRest, 300); if (dq === 'eat') setTimeout(doEat, 300);
  if (QS.get('pose')) { hero.setManual(true); applyPose(hero, POSES[QS.get('pose')]); }
  ui(); frame();
  window.__dbg = { doWork, doPray, doRest, doEat, hero, act, advance, s: () => s, buy, sceneNext, THREE, camera, scene };
}
boot().catch(e => { document.querySelector('.ld-t').textContent = 'حصل خطأ في التحميل: ' + e.message; console.error(e); });
