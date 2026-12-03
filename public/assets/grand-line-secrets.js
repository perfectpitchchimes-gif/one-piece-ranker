/* Grand Line Secrets & Easter Eggs Engine
   - Strictly additive localStorage key (op-grand-line-secrets-v1); never touches op-tier-v5 saves
   - Deadpan, understated One Piece lore details (spoiler-safe through Ep. 1138 / Ch. 1104)
   - Respects prefers-reduced-motion and never blocks rapid ranking
*/
(function (global) {
  'use strict';

  const STORAGE_KEY = 'op-grand-line-secrets-v1';
  const AGENDA_IDS = new Set([7, 17, 20, 21, 41, 68, 83]); // Woop Slap, Richie, Chouchou, Gaimon, Batchee, Laboon, Karoo
  const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // 636 verified official Oda character birthdays ("month-day")
  const BIRTHDAYS = Object.freeze({"0":"5-5","1":"3-9","2":"11-9","3":"7-6","4":"8-2","5":"11-18","6":"2-23","7":"2-28","8":"9-14","9":"11-11","10":"5-13","11":"7-16","12":"4-13","13":"6-18","14":"11-15","15":"8-8","16":"10-1","17":"7-23","18":"9-8","19":"1-16","20":"11-22","21":"8-5","23":"5-17","24":"7-3","25":"4-1","26":"8-24","27":"4-22","28":"12-28","29":"4-19","30":"2-7","31":"1-22","32":"2-2","33":"4-10","34":"4-9","35":"12-17","36":"3-2","37":"4-2","38":"3-12","39":"2-9","40":"9-19","41":"7-1","42":"4-7","43":"6-1","44":"11-10","45":"11-12","46":"9-7","47":"3-9","48":"5-3","49":"8-8","50":"10-25","51":"5-23","52":"12-2","53":"8-14","54":"12-3","55":"7-25","56":"6-17","57":"12-12","58":"3-14","59":"10-6","60":"10-5","63":"3-14","64":"1-31","65":"5-4","66":"9-17","67":"6-4","68":"9-16","69":"12-6","70":"9-27","71":"1-24","73":"6-21","74":"2-2","75":"7-26","76":"2-14","77":"5-17","78":"1-21","79":"10-2","80":"2-1","81":"3-3","82":"4-29","83":"11-8","84":"8-9","85":"7-20","86":"1-26","87":"12-24","90":"6-10","92":"9-5","93":"2-6","94":"1-1","95":"7-30","96":"8-15","97":"6-19","98":"12-25","99":"1-4","100":"8-23","101":"4-26","102":"2-13","104":"5-26","105":"6-17","107":"8-17","109":"10-10","110":"1-8","111":"4-12","112":"4-8","113":"11-23","114":"5-1","121":"3-3","122":"9-21","123":"8-7","124":"7-12","125":"9-11","127":"10-9","128":"10-4","129":"3-4","130":"5-8","131":"8-3","132":"10-18","133":"4-16","134":"10-5","135":"12-25","136":"3-13","137":"8-18","138":"1-3","139":"5-20","140":"8-17","142":"12-22","143":"10-8","144":"5-6","145":"10-3","146":"3-25","147":"11-7","148":"3-10","149":"8-10","150":"9-20","151":"2-3","152":"3-10","153":"3-10","154":"2-9","155":"7-10","156":"10-10","157":"7-7","160":"3-10","161":"12-31","162":"5-13","163":"4-4","164":"11-16","165":"2-22","166":"5-1","167":"5-25","168":"1-11","169":"1-9","171":"10-2","173":"1-3","174":"10-20","175":"2-10","176":"7-8","177":"1-6","179":"8-7","180":"4-23","181":"6-2","182":"8-10","183":"4-20","184":"10-5","185":"6-2","186":"2-8","188":"3-16","189":"3-9","190":"9-1","191":"1-7","192":"3-8","195":"8-6","196":"8-6","199":"1-22","201":"3-25","202":"5-2","203":"9-10","204":"3-11","205":"4-28","206":"6-5","207":"2-20","208":"6-29","209":"1-26","211":"1-6","212":"4-1","213":"2-6","215":"3-6","216":"1-19","217":"2-9","218":"5-9","219":"9-6","220":"6-7","221":"9-4","222":"12-19","223":"5-4","224":"12-30","228":"4-3","230":"10-4","232":"12-16","233":"2-21","235":"5-8","236":"11-3","237":"9-21","238":"8-11","239":"6-12","243":"1-4","244":"10-6","245":"1-10","246":"2-2","247":"1-17","248":"9-9","249":"3-19","250":"10-24","251":"9-1","252":"8-1","253":"3-10","254":"11-23","256":"9-2","257":"9-3","258":"9-5","259":"2-4","260":"3-6","262":"11-24","263":"1-14","264":"8-1","265":"11-29","266":"7-27","267":"10-9","268":"8-28","269":"10-30","271":"6-8","272":"6-11","275":"3-1","276":"3-5","277":"3-7","279":"1-1","280":"4-2","281":"1-8","282":"8-3","283":"3-29","284":"3-2","285":"8-5","286":"9-30","287":"4-6","288":"10-5","289":"11-11","290":"3-24","291":"2-5","292":"2-5","293":"9-8","294":"7-6","295":"8-6","296":"9-12","297":"11-13","298":"2-4","299":"3-19","300":"4-6","301":"4-15","303":"9-6","304":"2-12","305":"10-31","306":"2-1","307":"1-15","308":"5-22","309":"9-3","314":"5-9","315":"8-16","316":"2-8","317":"10-8","318":"1-5","319":"4-5","321":"6-8","322":"6-6","324":"10-1","325":"6-2","326":"5-19","327":"10-23","328":"9-3","329":"6-9","330":"8-30","331":"12-19","332":"10-30","333":"3-20","334":"2-16","335":"4-3","338":"3-12","339":"6-10","340":"5-10","343":"10-14","344":"5-5","345":"7-4","346":"5-2","347":"4-4","349":"2-4","350":"6-24","351":"3-30","352":"1-10","353":"4-8","354":"9-13","362":"4-14","363":"10-9","364":"11-11","365":"7-8","366":"4-18","367":"1-13","368":"2-9","369":"8-22","370":"11-5","371":"1-31","372":"7-22","373":"9-6","376":"6-9","378":"10-10","380":"2-15","381":"1-27","382":"4-11","383":"5-14","384":"4-9","385":"7-5","386":"8-27","387":"7-18","388":"2-3","389":"6-28","395":"12-11","396":"1-29","399":"3-18","400":"5-29","401":"12-14","402":"10-22","403":"10-7","404":"6-12","405":"8-11","406":"8-13","407":"8-6","408":"4-8","409":"5-15","410":"1-25","411":"7-15","414":"8-10","415":"7-14","416":"5-7","417":"3-26","418":"10-25","419":"8-9","420":"10-6","421":"2-18","422":"8-31","425":"8-13","426":"8-20","427":"9-26","428":"2-2","429":"8-12","430":"10-10","431":"11-27","434":"1-30","435":"12-9","436":"2-19","437":"8-14","438":"6-23","440":"1-28","442":"7-24","446":"7-1","448":"8-14","452":"6-27","453":"4-30","454":"11-28","455":"8-4","456":"9-22","458":"11-20","459":"4-7","460":"4-25","461":"12-7","462":"4-6","465":"7-21","466":"10-11","467":"11-22","468":"11-1","470":"4-4","474":"11-2","477":"6-16","480":"12-18","481":"2-26","483":"6-6","484":"1-23","485":"10-21","486":"5-21","489":"2-29","490":"2-29","494":"3-26","495":"5-1","496":"12-1","497":"7-13","499":"12-11","513":"3-15","516":"11-3","518":"1-19","521":"9-23","525":"9-9","526":"4-10","527":"6-14","528":"10-26","529":"10-23","530":"5-12","531":"11-30","532":"3-2","533":"3-2","534":"3-2","535":"7-9","536":"5-2","537":"8-21","538":"1-27","539":"7-13","540":"7-14","541":"2-25","542":"12-4","543":"12-8","544":"6-25","545":"3-6","546":"3-14","547":"2-28","548":"4-23","549":"10-12","550":"7-19","551":"6-26","552":"4-27","553":"11-25","554":"11-25","555":"11-25","556":"12-21","557":"2-11","558":"9-2","559":"9-2","560":"9-2","561":"3-7","562":"2-8","563":"6-13","564":"6-19","565":"2-17","567":"1-1","569":"6-20","570":"5-19","573":"6-4","574":"6-30","575":"6-6","584":"9-1","586":"3-11","589":"2-3","592":"2-6","595":"7-10","599":"10-5","600":"8-29","601":"7-28","602":"5-27","603":"2-19","604":"5-11","605":"6-15","606":"9-18","607":"5-21","608":"9-11","610":"2-22","611":"9-4","612":"9-15","613":"2-14","614":"1-4","615":"2-10","616":"9-24","617":"2-3","618":"11-19","621":"2-29","622":"10-26","623":"12-15","624":"2-24","625":"5-17","626":"7-20","627":"9-16","628":"2-15","629":"9-26","630":"7-11","631":"7-1","632":"11-21","633":"1-22","634":"10-29","635":"9-29","636":"9-29","637":"9-29","638":"9-29","639":"1-23","640":"12-15","641":"12-16","642":"2-21","643":"2-21","644":"3-23","645":"2-27","646":"10-15","647":"12-2","648":"10-19","649":"10-15","650":"12-10","653":"12-20","654":"10-19","655":"10-19","656":"11-17","657":"2-27","658":"4-17","659":"12-2","660":"3-29","661":"5-12","662":"2-4","663":"6-4","664":"8-3","665":"4-24","666":"10-18","667":"8-1","668":"2-28","669":"3-12","670":"8-8","671":"12-10","672":"4-24","673":"7-16","674":"6-3","678":"9-15","680":"9-25","681":"6-15","682":"9-10","683":"6-1","685":"11-21","688":"12-27","689":"12-11","690":"2-24","691":"3-23","694":"12-26","695":"12-26","696":"12-27","697":"8-24","698":"5-18","699":"9-28","701":"6-5","704":"3-21","712":"8-25","713":"7-27","714":"1-20","715":"9-29","716":"9-23","718":"12-9","719":"2-17","720":"3-3","722":"7-18","726":"6-14","727":"10-15","728":"7-18","729":"11-17","730":"5-11","731":"12-22","733":"7-20","737":"11-11","738":"9-7","739":"3-17","740":"10-27","741":"7-28","751":"7-17","752":"7-29","753":"9-21","754":"11-7","755":"10-22","756":"9-9","757":"1-9","758":"4-10","759":"10-29","761":"11-9","762":"11-23","763":"11-9","766":"12-29","767":"8-14","775":"10-8","786":"4-21","787":"5-30","795":"10-31","796":"5-16","797":"9-23","798":"12-1","799":"7-19","800":"3-22","801":"4-9","802":"11-14","803":"6-17","804":"8-21","805":"3-27","808":"12-9","809":"5-27","810":"4-21","811":"9-29","812":"3-8","814":"8-5","815":"10-4","816":"11-4","817":"4-3","820":"11-26","821":"8-19","822":"1-24","823":"2-18","824":"11-2","825":"11-2","826":"12-1","827":"7-18","828":"2-21","829":"5-31","831":"10-16","832":"11-8","833":"9-24","834":"1-31","843":"11-1","844":"5-19","846":"7-2","847":"4-5","850":"11-29","874":"4-2","878":"12-17","889":"1-21","890":"9-18","891":"12-13","892":"6-14","893":"6-29","909":"7-20","910":"7-31","911":"8-2","913":"10-17","914":"11-14","958":"3-28","959":"12-18","963":"6-22","964":"6-3","1079":"10-17","1081":"1-18","1082":"1-18","1214":"3-20","1215":"12-5","1229":"12-20","1233":"8-9"});

  const SECRET_CATALOG = Object.freeze([
    { id: 'pandaman', name: 'Pandaman', detail: 'Spotted peeking from the sea chart margins.', reward: 'Unlocks Pandaman Crew Badge' },
    { id: 'agenda-piece', name: 'Agenda Piece', detail: 'Placed a classic underdog (Batchee, Gaimon, Woop Slap, Chouchou, Karoo, Richie, or Laboon) in S or S+.', reward: 'Unlocks "Agenda Captain" Title' },
    { id: 'lost-swordsman', name: 'Lost at Sea', detail: 'Wandered across five different tabs in five seconds.', reward: 'Unlocks "Lost Swordsman" Title' },
    { id: 'sniper-island', name: 'Sniper Island', detail: 'Tracked down Sogeking in Quick Jump or fielded Usopp in Battle.', reward: 'Unlocks "King of Snipers" Title' },
    { id: 'haoshoku', name: 'Conqueror’s Pulse', detail: 'Triggered a Haki shockwave from the S+ Pirate King Shrine.', reward: 'Hidden Board Secret' },
    { id: 'sanji-sketch', name: 'Only Alive', detail: 'Uncovered Sanji’s first wanted poster sketch.', reward: 'Hidden Portrait Secret' },
    { id: 'poneglyph', name: 'Ancient Script', detail: 'Decoded the Poneglyph inscription from the Compass Rose.', reward: 'Hidden Masthead Secret' },
    { id: 'grand-signal', name: 'Grand Line Signal', detail: 'Activated a hidden Quick Jump signal (Buster Call, Drums, or Whitebeard).', reward: 'Hidden Signal Secret' }
  ]);

  const listeners = new Set();

  function loadState() {
    try {
      const raw = global.localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            found: Array.isArray(parsed.found) ? [...new Set(parsed.found.filter(x => typeof x === 'string'))] : [],
            pandamanCount: Math.max(0, Number(parsed.pandamanCount) || 0),
            sanjiSketch: Boolean(parsed.sanjiSketch)
          };
        }
      }
    } catch {}
    return { found: [], pandamanCount: 0, sanjiSketch: false };
  }

  let state = loadState();
  let activeOverlay = null; // { kind: 'buster-call' | 'one-piece-real' | 'drums', at: number }
  let activeToast = null;   // { title, sub, icon, at }
  let poneglyphMode = false;
  let toastTimer = null;
  let overlayTimer = null;
  let tabHopTimestamps = [];

  function saveState() {
    try { global.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  function emit() {
    const snap = getState();
    listeners.forEach(fn => { try { fn(snap); } catch {} });
  }

  function getState() {
    return {
      found: [...state.found],
      foundSet: new Set(state.found),
      pandamanCount: state.pandamanCount,
      sanjiSketch: state.sanjiSketch,
      poneglyphMode,
      activeOverlay,
      activeToast
    };
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function hasSecret(id) {
    return state.found.includes(id);
  }

  function showToast(title, sub = '', icon = 'assets/ui-icons/wax-seal.png', duration = 3600) {
    clearTimeout(toastTimer);
    activeToast = { title, sub, icon, at: Date.now() };
    emit();
    toastTimer = setTimeout(() => {
      activeToast = null;
      emit();
    }, duration);
  }

  function unlockSecret(id, opts = {}) {
    if (!SECRET_CATALOG.some(s => s.id === id)) return false;
    const isNew = !state.found.includes(id);
    if (isNew) {
      state = { ...state, found: [...state.found, id] };
      saveState();
      if (!opts.silent) {
        const meta = SECRET_CATALOG.find(s => s.id === id);
        showToast(opts.title || meta.name, opts.sub || meta.reward, opts.icon || 'assets/ui-icons/wax-seal.png', 4200);
        if (global.GrandLineSFX) global.GrandLineSFX.play('equip-cosmetic');
      }
      emit();
    }
    return isNew;
  }

  function recordPandamanSighting() {
    state = { ...state, pandamanCount: state.pandamanCount + 1 };
    const isFirst = !state.found.includes('pandaman');
    if (isFirst) state.found = [...state.found, 'pandaman'];
    saveState();
    if (global.GrandLineSFX) global.GrandLineSFX.play('den-den-mushi');
    showToast(
      'Pandaman Spotted',
      isFirst ? 'Sighting #1 · Pandaman Crew Badge unlocked' : `Sighting #${state.pandamanCount}`,
      'assets/ui-icons/pandaman-badge.png',
      4200
    );
    emit();
    return state.pandamanCount;
  }

  function toggleSanjiSketch() {
    state = { ...state, sanjiSketch: !state.sanjiSketch };
    if (state.sanjiSketch && !state.found.includes('sanji-sketch')) {
      state.found = [...state.found, 'sanji-sketch'];
    }
    saveState();
    if (global.GrandLineSFX) global.GrandLineSFX.play('page-flip');
    emit();
    return state.sanjiSketch;
  }

  function checkAgendaPiece(assignments) {
    if (!assignments || typeof assignments !== 'object') return false;
    for (const id of AGENDA_IDS) {
      const t = assignments[id];
      if (t === 'S' || t === 'S+') {
        return unlockSecret('agenda-piece', { silent: true });
      }
    }
    return false;
  }

  function recordTabVisit(mode) {
    const now = Date.now();
    tabHopTimestamps = tabHopTimestamps.filter(t => now - t.at <= 5000);
    if (!tabHopTimestamps.length || tabHopTimestamps[tabHopTimestamps.length - 1].mode !== mode) {
      tabHopTimestamps.push({ mode, at: now });
    }
    const distinct = new Set(tabHopTimestamps.map(x => x.mode));
    if (distinct.size >= 5) {
      tabHopTimestamps = [];
      unlockSecret('lost-swordsman', {
        title: 'Lost at Sea',
        sub: '5 tabs in 5 seconds · "Lost Swordsman" title unlocked',
        icon: 'assets/ui-icons/compass-rose.png'
      });
    }
  }

  /* ---------- Official Oda Birthdays ---------- */
  function getCharacterBirthday(charId, refDate = new Date()) {
    const raw = BIRTHDAYS[String(charId)];
    if (!raw) return null;
    const [m, d] = raw.split('-').map(Number);
    if (!m || !d) return null;
    const isToday = (refDate.getMonth() + 1) === m && refDate.getDate() === d;
    return { month: m, day: d, label: `${MONTH_NAMES[m]} ${d}`, isToday };
  }

  /* ---------- Visual Theater Overlays & Effects ---------- */
  function reducedMotion() {
    try { return Boolean(global.matchMedia?.('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
  }

  function spawnBerryShower(count = 44) {
    if (reducedMotion() || typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.className = 'gl-secret-canvas';
    canvas.width = global.innerWidth || 1280;
    canvas.height = global.innerHeight || 720;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    const coins = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 240,
      vy: 3.2 + Math.random() * 4.4,
      vx: (Math.random() - 0.5) * 1.8,
      r: 8 + Math.random() * 7,
      spin: Math.random() * Math.PI * 2,
      vSpin: 0.08 + Math.random() * 0.14
    }));
    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const c of coins) {
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.08;
        c.spin += c.vSpin;
        if (c.y < canvas.height + 30) alive = true;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.25, Math.abs(Math.cos(c.spin))), 1);
        const grad = ctx.createRadialGradient(-c.r * 0.25, -c.r * 0.25, 1, 0, 0, c.r);
        grad.addColorStop(0, '#fff4b0');
        grad.addColorStop(0.55, '#e8b63a');
        grad.addColorStop(1, '#9d6812');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4e2f04';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#3b2102';
        ctx.font = `900 ${Math.round(c.r * 1.15)}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('฿', 0, 1);
        ctx.restore();
      }
      if (alive && elapsed < 3600) global.requestAnimationFrame(frame);
      else canvas.remove();
    }
    global.requestAnimationFrame(frame);
  }

  function spawnHagoromoPuffs(count = 16) {
    if (reducedMotion() || typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.className = 'gl-secret-canvas';
    canvas.width = global.innerWidth || 1280;
    canvas.height = global.innerHeight || 720;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    const puffs = Array.from({ length: count }, (_, i) => ({
      x: (canvas.width / (count + 1)) * (i + 1) + (Math.random() - 0.5) * 60,
      y: canvas.height + 20 + Math.random() * 90,
      vy: -(2.2 + Math.random() * 2.4),
      vx: (Math.random() - 0.5) * 1.2,
      r: 18 + Math.random() * 18,
      alpha: 0.9
    }));
    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fade = Math.max(0, 1 - elapsed / 2900);
      for (const p of puffs) {
        p.x += p.vx;
        p.y += p.vy;
        ctx.save();
        ctx.globalAlpha = fade * p.alpha;
        ctx.fillStyle = '#fffef8';
        ctx.strokeStyle = 'rgba(28, 22, 16, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x - p.r * 0.45, p.y + p.r * 0.1, p.r * 0.55, 0, Math.PI * 2);
        ctx.arc(p.x + p.r * 0.45, p.y + p.r * 0.1, p.r * 0.5, 0, Math.PI * 2);
        ctx.arc(p.x, p.y - p.r * 0.2, p.r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (elapsed < 2900) global.requestAnimationFrame(frame);
      else canvas.remove();
    }
    global.requestAnimationFrame(frame);
  }

  function triggerSignal(kind) {
    clearTimeout(overlayTimer);
    unlockSecret('grand-signal', { silent: true });
    if (kind === 'buster-call') {
      if (global.GrandLineSFX) global.GrandLineSFX.play('den-den-mushi');
      activeOverlay = { kind: 'buster-call', at: Date.now() };
      emit();
    } else if (kind === 'one-piece-real') {
      if (global.GrandLineSFX) global.GrandLineSFX.play('saga-fanfare');
      spawnBerryShower(48);
      activeOverlay = { kind: 'one-piece-real', at: Date.now() };
      emit();
      overlayTimer = setTimeout(() => { activeOverlay = null; emit(); }, 3000);
    } else if (kind === 'drums') {
      if (global.GrandLineSFX) global.GrandLineSFX.play('stamp-splus');
      spawnHagoromoPuffs(18);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.add('gl-drums-active');
        setTimeout(() => document.documentElement.classList.remove('gl-drums-active'), 2600);
      }
      activeOverlay = { kind: 'drums', at: Date.now() };
      emit();
      overlayTimer = setTimeout(() => { activeOverlay = null; emit(); }, 2600);
    }
  }

  function dismissOverlay() {
    clearTimeout(overlayTimer);
    activeOverlay = null;
    emit();
  }

  function triggerHakiWave() {
    if (typeof document === 'undefined') return;
    unlockSecret('haoshoku', { silent: true });
    if (global.GrandLineSFX) global.GrandLineSFX.play('clash-impact');
    const shrine = document.querySelector('.gl-splus-shrine');
    const board = document.querySelector('.board-workspace');
    if (shrine) {
      shrine.classList.remove('is-haki-pulse');
      void shrine.offsetWidth;
      shrine.classList.add('is-haki-pulse');
      setTimeout(() => shrine.classList.remove('is-haki-pulse'), 1400);
    }
    if (board) {
      board.classList.remove('is-haki-knockout');
      void board.offsetWidth;
      board.classList.add('is-haki-knockout');
      setTimeout(() => board.classList.remove('is-haki-knockout'), 1750);
    }
  }

  function togglePoneglyph(forceOff = false) {
    poneglyphMode = forceOff ? false : !poneglyphMode;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('gl-poneglyph-mode', poneglyphMode);
    }
    if (poneglyphMode) {
      unlockSecret('poneglyph', { silent: true });
      if (global.GrandLineSFX) global.GrandLineSFX.play('page-flip');
    }
    emit();
    return poneglyphMode;
  }

  /* ---------- Konami Code Listener (↑↑↓↓←→←→BA -> THE ONE PIECE IS REAL) ---------- */
  if (typeof global.addEventListener === 'function') {
    const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let kIdx = 0;
    global.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && poneglyphMode) {
        togglePoneglyph(true);
        return;
      }
      const tag = ev.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const expected = KONAMI[kIdx];
      if (ev.key === expected || ev.key?.toLowerCase() === expected) {
        kIdx++;
        if (kIdx === KONAMI.length) {
          kIdx = 0;
          triggerSignal('one-piece-real');
        }
      } else {
        kIdx = ev.key === KONAMI[0] ? 1 : 0;
      }
    });
  }

  /* ---------- React Overlay + Peeking Pandaman + Idle Snooze Host ---------- */
  function SecretsHost({ mode, onOpenDossier }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useRef } = React;
    const [snap, setSnap] = useState(() => getState());
    const [pandaman, setPandaman] = useState(null); // { side: 'left' | 'right', caught: boolean }
    const [snooze, setSnooze] = useState(false);
    const lastPandamanAt = useRef(0);
    const idleTimer = useRef(null);

    useEffect(() => subscribe(setSnap), []);

    // Track rapid tab hops for "Lost at Sea" + occasional Pandaman cameo on browse tabs
    useEffect(() => {
      if (!mode) return;
      recordTabVisit(mode);
      const eligible = mode === 'board' || mode === 'roster' || mode === 'community' || mode === 'trophies';
      const now = Date.now();
      if (eligible && now - lastPandamanAt.current > 150_000 && Math.random() < 0.22) {
        lastPandamanAt.current = now;
        const side = Math.random() < 0.5 ? 'right' : 'left';
        const showT = setTimeout(() => setPandaman({ side, caught: false }), 1400);
        const hideT = setTimeout(() => setPandaman(prev => (prev && !prev.caught ? null : prev)), 13000);
        return () => { clearTimeout(showT); clearTimeout(hideT); };
      }
    }, [mode]);

    // Gentle Den Den Mushi idle snooze (2.5 min idle on Community or with Den Den cursor)
    useEffect(() => {
      const resetIdle = () => {
        setSnooze(false);
        clearTimeout(idleTimer.current);
        idleTimer.current = setTimeout(() => {
          const cur = global.TrophyCosmetics?.loadPrefs?.()?.cursor;
          if (mode === 'community' || cur === 'den-den') setSnooze(true);
        }, 150_000);
      };
      resetIdle();
      global.addEventListener('pointermove', resetIdle, { passive: true });
      global.addEventListener('keydown', resetIdle, { passive: true });
      return () => {
        clearTimeout(idleTimer.current);
        global.removeEventListener('pointermove', resetIdle);
        global.removeEventListener('keydown', resetIdle);
      };
    }, [mode]);

    const catchPandaman = () => {
      recordPandamanSighting();
      setPandaman(null);
      if (onOpenDossier) onOpenDossier(489);
    };

    return e(React.Fragment, null,
      // 1. Peeking Pandaman cameo
      pandaman && e('button', {
        type: 'button',
        className: 'gl-pandaman-peek is-' + pandaman.side,
        'aria-label': 'Pandaman peeking from margin',
        title: 'Pandaman',
        onClick: catchPandaman
      },
        e('img', { src: 'assets/ui-icons/pandaman-peek.png', alt: 'Pandaman', decoding: 'async' })
      ),

      // 2. Gentle Den Den Mushi Idle Snooze
      snooze && e('div', { className: 'gl-denden-snooze', 'aria-hidden': true },
        e('img', { src: 'assets/cursors/den-den-preview.png', alt: '' }),
        e('span', { className: 'gl-zzz gl-zzz-1' }, 'z'),
        e('span', { className: 'gl-zzz gl-zzz-2' }, 'z'),
        e('span', { className: 'gl-zzz gl-zzz-3' }, 'Z')
      ),

      // 3. Poneglyph Cipher quiet footer bar
      snap.poneglyphMode && e('div', { className: 'gl-poneglyph-bar', role: 'status' },
        e('span', null, 'Ancient Script · Click the compass rose or press Esc to translate'),
        e('button', { type: 'button', onClick: () => togglePoneglyph(true) }, 'Translate')
      ),

      // 4. Secret Discovery Toast (understated, brass-rimmed)
      snap.activeToast && e('div', { key: snap.activeToast.at, className: 'gl-secret-toast', role: 'status', 'aria-live': 'polite' },
        snap.activeToast.icon && e('img', { src: snap.activeToast.icon, alt: '', 'aria-hidden': true, className: 'gl-secret-toast-icon' }),
        e('div', { className: 'gl-secret-toast-copy' },
          e('strong', null, snap.activeToast.title),
          snap.activeToast.sub && e('small', null, snap.activeToast.sub)
        )
      ),

      // 5. Theatrical Signal Overlays (Buster Call / Whitebeard / Drums)
      snap.activeOverlay?.kind === 'buster-call' && e('div', {
        className: 'gl-signal-backdrop',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Golden Den Den Mushi Buster Call Signal',
        onClick: ev => { if (ev.target === ev.currentTarget) dismissOverlay(); }
      },
        e('div', { className: 'gl-signal-card is-buster' },
          e('img', { src: 'assets/ui-icons/golden-denden-mushi.png', alt: 'Golden Den Den Mushi', className: 'gl-signal-art' }),
          e('div', { className: 'gl-signal-kicker' }, 'GOLDEN DEN DEN MUSHI'),
          e('h3', null, 'Buster Call Signal'),
          e('p', null, '10 Marine Battleships · 5 Vice Admirals dispatched. Your rankings remain untouched.'),
          e('button', { type: 'button', className: 'gl-signal-btn', onClick: dismissOverlay }, 'Cancel Signal')
        )
      ),

      snap.activeOverlay?.kind === 'one-piece-real' && e('div', {
        className: 'gl-impact-banner',
        role: 'status',
        onClick: dismissOverlay
      },
        e('strong', null, 'THE ONE PIECE IS REAL.'),
        e('span', null, '— Edward Newgate')
      ),

      snap.activeOverlay?.kind === 'drums' && e('div', {
        className: 'gl-impact-banner is-drums',
        role: 'status',
        onClick: dismissOverlay
      },
        e('strong', null, 'DOOM · DUT · DA · DA'),
        e('span', null, 'Drums of Liberation')
      )
    );
  }

  /* ---------- Discreet Hidden Secrets Ledger (inside Trophies tab) ---------- */
  function SecretsLedgerPanel() {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect } = React;
    const [snap, setSnap] = useState(() => getState());
    useEffect(() => subscribe(setSnap), []);

    const foundCount = snap.found.length;
    return e('section', { className: 'gl-secrets-ledger', 'aria-labelledby': 'gl-secrets-title' },
      e('header', { className: 'gl-secrets-head' },
        e('div', null,
          e('div', { className: 'opx-folio-kicker' }, 'GRAND LINE SECRETS'),
          e('h4', { id: 'gl-secrets-title' }, 'Hidden Logbook Discoveries')
        ),
        e('span', { className: 'gl-locker-count' },
          `${foundCount}/${SECRET_CATALOG.length} Found${snap.pandamanCount > 0 ? ` · Pandaman ×${snap.pandamanCount}` : ''}`
        )
      ),
      e('div', { className: 'gl-secrets-grid' },
        SECRET_CATALOG.map(item => {
          const discovered = snap.foundSet.has(item.id);
          return e('div', { key: item.id, className: 'gl-secret-row' + (discovered ? ' is-found' : ' is-hidden') },
            e('strong', null, discovered ? item.name : '???'),
            e('span', null, discovered ? item.detail : 'Undiscovered secret hidden across the app.'),
            discovered && e('small', null, item.reward)
          );
        })
      )
    );
  }

  /* ---------- Birthday Pill Component ---------- */
  function BirthdayPill({ charId }) {
    const React = global.React;
    const e = React.createElement;
    const info = getCharacterBirthday(charId);
    if (!info || !info.isToday) return null;
    return e('span', { className: 'gl-birthday-pill', title: `Official Oda Birthday: ${info.label}` },
      e('img', { src: 'assets/ui-icons/birthday-cake.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 16, height: 16 } }),
      e('span', null, `Birthday · ${info.label}`)
    );
  }

  global.GrandLineSecrets = Object.freeze({
    BIRTHDAYS,
    SECRET_CATALOG,
    AGENDA_IDS,
    getState,
    subscribe,
    hasSecret,
    unlockSecret,
    recordPandamanSighting,
    toggleSanjiSketch,
    checkAgendaPiece,
    recordTabVisit,
    getCharacterBirthday,
    triggerSignal,
    dismissOverlay,
    triggerHakiWave,
    togglePoneglyph,
    SecretsHost,
    SecretsLedgerPanel,
    BirthdayPill
  });
})(typeof window !== 'undefined' ? window : globalThis);
