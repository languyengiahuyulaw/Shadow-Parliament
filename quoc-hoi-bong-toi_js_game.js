/* ==========================================================================
   QUỐC HỘI BÓNG TỐI — Logic Game chính (v1.0)
   Tương thích GitHub Pages & mở trực tiếp local file://
   ========================================================================== */

const SAVE_KEY = 'quoc_hoi_bong_toi_save_v1';
const TITLES_KEY = 'quoc_hoi_bong_toi_titles_v1';
const MAX_STANDARD_ROUNDS = 8;

const sfx = new ClassicalSoundEngine();
let renderer = null;

// ---- TRẠNG THÁI VÁN CHƠI ----
const state = {
  phase: 'start', // start | lobby | arresting | appoint | voting | playerVote | ended | finale
  difficulty: 'medium',
  round: 1,
  endlessMode: false,
  proposal: '',
  topic: 'economy',
  billType: 'normal', // normal (50%+1) | super (2/3)
  sponsorId: -1,
  isNoConfidence: false,

  day: 1,
  maxDays: 3,
  actionsLeft: 3,
  maxActionsPerDay: 3,

  budget: 135,
  power: 65,
  tension: 25,
  publicSupport: 25,
  publicThreshold: 70,
  noConfCooldown: 0,

  // Hòa phiếu & Chính phủ tạm đóng cửa
  consecutiveTies: 0,
  shutdownActive: false,
  shutdownCount: 0,

  // Bộ đếm thống kê để xét 13 Danh hiệu & 6 Kết thúc
  wins: 0,
  losses: 0,
  superWins: 0,
  closeWins: 0,
  arrestCount: 0,
  unjustFireCount: 0,
  scandalsFound: 0,
  negotiateSuccess: 0,
  backroomCount: 0,
  whistleHandled: 0,
  usedPublicAppeal: false,
  maxPublicReached: 25,
  coverupPending: false,
  softConflictDoneThisRound: false,
  whistleDoneThisRound: false,

  ministers: [],
  pendingAppointments: [],
  selectedId: null,
  hoveredId: null,

  // Hiệu ứng runtime (không lưu JSON)
  particles: [],
  whisperLinks: [],
  arrestAnim: null,
  time: 0,

  // Biểu quyết
  voteIndex: 0,
  voteYes: 0,
  voteNo: 0,
  voteAbstain: 0,
  voteOrder: [],
  activeDM: null,
  activeWhistle: null,
  appointTargetId: null,
  appointReturnPhase: 'lobby'
};

let lastFrameTime = performance.now();
let voteStepTimer = null;

// ============================================================================
// HÀM TIỆN ÍCH & NGƯỠNG QUÁ BÁN ĐỘNG
// ============================================================================
function $(id) { return document.getElementById(id); }

function getUnlockedTitles() {
  try {
    const raw = localStorage.getItem(TITLES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function saveUnlockedTitles(list) {
  try { localStorage.setItem(TITLES_KEY, JSON.stringify(list)); } catch (_) {}
}

function shortProposal(s) {
  return s.length > 34 ? s.slice(0, 32) + '...' : s;
}

function detectTopic(text) {
  const t = text.toLowerCase();
  if (/hiến định|hiến pháp|đặc khu|minh bạch|tham nhũng|cải cách thể chế/.test(t)) {
    return { topic: 'law', billType: 'super' };
  }
  if (/thuế|kinh tế|ngân sách|tài chính|lương|quỹ/.test(t)) return { topic: 'economy', billType: 'normal' };
  if (/quốc phòng|an ninh|biên giới|quân sự|bảo mật/.test(t)) return { topic: 'defense', billType: 'normal' };
  if (/y tế|bệnh viện|giáo dục|trường|bảo hiểm|an sinh|tư nhân hóa/.test(t)) return { topic: 'health', billType: 'normal' };
  if (/môi trường|xanh|carbon|năng lượng|đất|cây/.test(t)) return { topic: 'env', billType: 'normal' };
  return { topic: 'law', billType: 'normal' };
}

function getMood(support) {
  return support >= 65 ? 'support' : (support >= 40 ? 'undecided' : 'oppose');
}

// Tính toán ngưỡng quá bán động dựa trên số Bộ trưởng đang có mặt thực tế (+1 Chủ tọa)
function getVoteMetrics() {
  const presentMinisters = state.ministers.filter((m) => !m.vacant && !m.sealed).length;
  const sealedCount = state.ministers.filter((m) => m.sealed).length;
  const totalVoters = presentMinisters + 1; // +1 lá phiếu Chủ tọa
  const isSuper = !state.isNoConfidence && state.billType === 'super';
  const threshold = isSuper
    ? Math.ceil((totalVoters * 2) / 3)
    : Math.floor(totalVoters / 2) + 1;
  return { presentMinisters, sealedCount, totalVoters, isSuper, threshold };
}

function addLog(html, cls = 'c-white') {
  const list = $('logList');
  const div = document.createElement('div');
  div.className = cls;
  div.innerHTML = `<span class="font-pixel c-gold" style="margin-right:4px;">[P${state.round}-N${state.day}]</span>${html}`;
  list.prepend(div);
  while (list.children.length > 80) list.removeChild(list.lastChild);
}

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.style.opacity = '0'; }, 3000);
}

function spawnParticle(ministerId, text, color) {
  const seat = SEAT_LAYOUT_480[ministerId];
  if (!seat) return;
  state.particles.push({ x: seat.x, y: seat.y - 16, text, color, life: 1.0 });
}

function triggerShake() {
  const w = $('canvasWrapper');
  w.classList.remove('screen-shake');
  void w.offsetWidth;
  w.classList.add('screen-shake');
}

function triggerGoldFlash() {
  const w = $('canvasWrapper');
  const flash = document.createElement('div');
  flash.className = 'gold-flash-overlay';
  w.appendChild(flash);
  setTimeout(() => flash.remove(), 1250);
}

// ============================================================================
// KHỞI TẠO NỘI CÁC & VÁN MỚI
// ============================================================================
function createCabinet() {
  return MINISTER_BASE.map((m, i) => ({
    id: i,
    role: m.role,
    name: m.name,
    faction: m.faction,
    gender: m.gender,
    hairStyle: m.hairStyle,
    allyId: (i + 1 + Math.floor(Math.random() * 5)) % 14,
    support: 50,
    toughness: Math.random() > 0.48 ? 'hard' : 'soft',
    scandal: false,
    sweating: false,
    vacant: false,
    sealed: false,
    sealedInRound: null,
    demand: '',
    demandTag: '',
    costType: 'money',
    cost: 25,
    dealt: false,
    voteResult: null,
    suit: SUIT_COLORS[i % SUIT_COLORS.length],
    hair: HAIR_COLORS[(i * 2) % HAIR_COLORS.length],
    skin: SKIN_COLORS[i % SKIN_COLORS.length],
    hasGlasses: m.glasses,
    shakeTimer: 0
  }));
}

function initGame(playerProposal, topic, billType = 'normal') {
  if (voteStepTimer) { clearTimeout(voteStepTimer); voteStepTimer = null; }
  const diff = DIFFICULTIES[state.difficulty];
  state.round = 1;
  state.endlessMode = false;
  state.budget = diff.budget;
  state.power = diff.power;
  state.tension = diff.tensionStart;
  state.publicSupport = diff.publicStart;
  state.maxPublicReached = diff.publicStart;
  state.noConfCooldown = 0;

  state.consecutiveTies = 0;
  state.shutdownActive = false;
  state.shutdownCount = 0;

  state.wins = 0;
  state.losses = 0;
  state.superWins = 0;
  state.closeWins = 0;
  state.arrestCount = 0;
  state.unjustFireCount = 0;
  state.scandalsFound = 0;
  state.negotiateSuccess = 0;
  state.backroomCount = 0;
  state.whistleHandled = 0;
  state.usedPublicAppeal = false;
  state.coverupPending = false;

  state.particles = [];
  state.whisperLinks = [];
  state.arrestAnim = null;
  state.pendingAppointments = [];
  state.ministers = createCabinet();

  $('logList').innerHTML = '';
  startRound(playerProposal, topic, -1, false, billType);
}

function startRound(proposalTitle, topic, sponsorId, isNoConfidence = false, billType = 'normal') {
  const diff = DIFFICULTIES[state.difficulty];
  state.phase = 'lobby';
  state.isNoConfidence = isNoConfidence;
  state.billType = isNoConfidence ? 'normal' : billType;
  state.softConflictDoneThisRound = false;
  state.whistleDoneThisRound = false;
  state.proposal = proposalTitle;
  state.topic = topic;
  state.sponsorId = sponsorId;
  state.day = 1;
  state.actionsLeft = state.maxActionsPerDay;
  state.selectedId = null;
  state.whisperLinks = [];
  state.voteIndex = 0;
  state.voteYes = 0;
  state.voteNo = 0;
  state.voteAbstain = 0;
  state.activeDM = null;
  state.activeWhistle = null;
  state.arrestAnim = null;
  state.shutdownActive = false;

  $('dmPopup').classList.add('hidden');
  $('whistleModal').classList.add('hidden');
  $('arrestBanner').classList.add('hidden');
  $('votingBanner').classList.add('hidden');
  $('playerVoteBox').classList.add('hidden');
  $('btnCallVote').classList.remove('hidden');
  $('btnCoolDown').classList.remove('hidden');

  // Mở khóa các ghế bị niêm phong từ phiên trước để bổ nhiệm người mới
  state.pendingAppointments = [];
  state.ministers.forEach((m) => {
    if (m.sealed && m.sealedInRound !== null && m.sealedInRound < state.round) {
      m.sealed = false;
      m.sealedInRound = null;
      m.vacant = true;
      state.pendingAppointments.push(m.id);
    }
  });

  const pool = DEMAND_POOLS[topic] || DEMAND_POOLS.economy;
  const pShort = shortProposal(proposalTitle);

  state.ministers.forEach((m) => {
    m.dealt = false;
    m.voteResult = null;
    m.sweating = false;
    if (m.sealed || m.vacant) return;

    const picked = pool[Math.floor(Math.random() * pool.length)];
    m.demand = isNoConfidence
      ? 'Hãy chứng minh ngài còn đủ uy tín ngồi ghế Chủ tọa!'
      : picked.text.replace('{P}', pShort);
    m.demandTag = isNoConfidence ? 'Tín nhiệm' : picked.tag;
    m.costType = Math.random() > 0.42 ? 'money' : 'power';
    m.cost = Math.round(
      (m.costType === 'money' ? 22 + Math.floor(Math.random() * 15) : 10 + Math.floor(Math.random() * 9)) *
      diff.costMult
    );

    if (isNoConfidence) {
      m.support = Math.max(10, Math.min(72, 38 + Math.floor(Math.random() * 24) + diff.supportBonus));
    } else if (m.id === sponsorId) {
      m.support = 92;
    } else if (sponsorId !== -1 && state.ministers[sponsorId] && m.id === state.ministers[sponsorId].allyId) {
      m.support = 72;
    } else {
      const r = Math.random();
      const s = r < 0.25 ? (66 + Math.floor(Math.random() * 12))
              : (r < 0.65 ? (40 + Math.floor(Math.random() * 18))
              : (18 + Math.floor(Math.random() * 18)));
      m.support = Math.max(8, Math.min(90, s + diff.supportBonus));
    }
  });

  if (isNoConfidence) {
    addLog(`🚨 <strong>BÁO ĐỘNG ĐỎ:</strong> Độ Nóng chạm 100%! Nội các kích hoạt <strong>BỎ PHIẾU BẤT TÍN NHIỆM</strong>!`, 'c-red');
    sfx.playAngry();
  } else {
    const ruleText = state.billType === 'super' ? 'NGƯỠNG 2/3' : 'QUÁ BÁN 50%+1';
    addLog(`=== <strong>PHIÊN ${state.round}:</strong> "${proposalTitle}" (${ruleText}) ===`, 'c-gold');
  }

  // Nếu có ghế trống do vừa hết niêm phong từ phiên trước → nhắc bổ nhiệm ngay
  if (state.pendingAppointments.length > 0) {
    addLog(`🪑 ${state.pendingAppointments.length} ghế niêm phong từ phiên trước đã hết hạn khóa. Đang chờ bổ nhiệm tân Bộ trưởng!`, 'c-sky');
  }

  saveGameToStorage();
  updateUI();
  selectMinister(null);

  if (state.pendingAppointments.length > 0) {
    setTimeout(() => processNextAppointment(), 350);
  }
}

function processNextAppointment() {
  if (state.pendingAppointments.length === 0) return;
  const id = state.pendingAppointments.shift();
  const m = state.ministers[id];
  if (!m || !m.vacant || m.sealed) return processNextAppointment();
  openAppointModal(m.id, m.role, m.faction, 'lobby');
}

// ============================================================================
// CẬP NHẬT GIAO DIỆN HUD & BẢNG BỘ TRƯỞNG
// ============================================================================
function updateUI() {
  const diff = DIFFICULTIES[state.difficulty];
  const metrics = getVoteMetrics();

  const diffBadge = $('uiDiffBadge');
  diffBadge.textContent = diff.label;
  diffBadge.className = `badge ${diff.badgeClass}`;

  $('uiRound').textContent = state.endlessMode
    ? `PHIÊN ${state.round} (∞)`
    : `PHIÊN ${state.round}/${MAX_STANDARD_ROUNDS}`;
  $('uiDay').textContent = `N${state.day}/${state.maxDays}`;
  $('uiActions').textContent = `Lượt: ${state.actionsLeft}`;
  $('uiBudget').textContent = state.budget;
  $('uiPower').textContent = state.power;

  const t = Math.round(state.tension);
  const p = Math.round(state.publicSupport);
  if (p > state.maxPublicReached) state.maxPublicReached = p;

  $('uiTensionText').textContent = `${t}%`;
  $('uiTensionBar').style.width = `${t}%`;
  $('uiPublicText').textContent = `${p}%`;
  $('uiPublicBar').style.width = `${p}%`;

  const cdBadge = $('uiCooldownBadge');
  if (state.noConfCooldown > 0) {
    cdBadge.textContent = `CD:${state.noConfCooldown}`;
    cdBadge.classList.remove('hidden');
  } else {
    cdBadge.classList.add('hidden');
  }

  $('uiTieCount').textContent = state.consecutiveTies;
  $('uiTiePill').style.borderColor = state.consecutiveTies >= 2
    ? '#ef4444'
    : (state.consecutiveTies === 1 ? '#f59e0b' : '');

  $('uiShutdownBadge').classList.toggle('hidden', !state.shutdownActive);

  // Sponsor & Rule badge
  const spBadge = $('uiSponsorBadge');
  if (state.isNoConfidence) {
    spBadge.textContent = '⚠ BẤT TÍN NHIỆM';
    spBadge.className = 'badge badge-red pulse-alert';
  } else if (state.sponsorId === -1) {
    spBadge.textContent = 'ĐỀ ÁN CỦA BẠN';
    spBadge.className = 'badge badge-amber';
  } else {
    const sp = state.ministers[state.sponsorId];
    spBadge.textContent = sp ? `BT ${sp.role}` : 'ĐỀ ÁN NỘI CÁC';
    spBadge.className = sp ? `badge ${FACTIONS[sp.faction].badgeClass}` : 'badge badge-amber';
  }

  const ruleBadge = $('uiRuleBadge');
  if (state.isNoConfidence) {
    ruleBadge.textContent = `GIỮ GHẾ ≥ ${metrics.threshold}/${metrics.totalVoters}`;
    ruleBadge.className = 'badge badge-red';
  } else if (metrics.isSuper) {
    ruleBadge.textContent = `HIẾN ĐỊNH • 2/3 (${metrics.threshold}/${metrics.totalVoters})`;
    ruleBadge.className = 'badge badge-purple';
  } else {
    ruleBadge.textContent = `LUẬT THƯỜNG • 50%+1 (${metrics.threshold}/${metrics.totalVoters})`;
    ruleBadge.className = 'badge badge-sky';
  }

  $('proposalTitle').textContent = `Đề án: ${state.proposal}`;
  $('uiPresent').textContent = `${metrics.presentMinisters}+1`;
  $('uiThreshold').textContent = `${metrics.threshold}/${metrics.totalVoters}`;
  $('uiSealedPill').classList.toggle('hidden', metrics.sealedCount === 0);
  $('uiSealedCount').textContent = metrics.sealedCount;

  // Đếm dự báo phiếu từ các ghế đang có mặt
  let yes = 0, maybe = 0, no = 0;
  state.ministers.forEach((m) => {
    if (m.vacant || m.sealed) return;
    const mood = getMood(m.support);
    if (mood === 'support') yes++;
    else if (mood === 'undecided') maybe++;
    else no++;
  });
  $('uiYesEst').textContent = yes;
  $('uiMaybeEst').textContent = maybe;
  $('uiNoEst').textContent = no;

  // Overlay căng thẳng & còi áp giải
  const ov = $('tensionOverlay');
  ov.classList.remove('tension-high', 'tension-critical', 'arrest-siren', 'shutdown-tint');
  if (state.arrestAnim) ov.classList.add('arrest-siren');
  else if (state.shutdownActive) ov.classList.add('shutdown-tint');
  else if (t >= 75) ov.classList.add('tension-critical');
  else if (t >= 45) ov.classList.add('tension-high');

  // Âm thanh cổ điển động
  sfx.setStress(t, state.isNoConfidence || state.shutdownActive);
  $('uiTitleCount').textContent = `${getUnlockedTitles().length}/${TITLES_CATALOG.length}`;

  if (state.selectedId !== null) {
    renderMinisterPanel(state.ministers[state.selectedId]);
  }
}

function selectMinister(id) {
  state.selectedId = id;
  if (id === null || !state.ministers[id]) {
    $('emptyPanel').classList.remove('hidden');
    $('ministerPanel').classList.add('hidden');
    return;
  }
  const m = state.ministers[id];
  if (m.vacant && !m.sealed) {
    openAppointModal(m.id, m.role, m.faction, 'lobby');
    return;
  }
  sfx.playPaper();
  $('emptyPanel').classList.add('hidden');
  $('ministerPanel').classList.remove('hidden');
  renderMinisterPanel(m);
}

function renderMinisterPanel(m) {
  const f = FACTIONS[m.faction];
  $('mRole').textContent = `BỘ TRƯỞNG ${m.role.toUpperCase()}`;
  const fb = $('mFactionBadge');
  fb.textContent = `Phe ${f.name}`;
  fb.className = `badge ${f.badgeClass}`;
  $('mName').textContent = m.sealed ? 'GHẾ BỊ NIÊM PHONG' : m.name;

  $('mDemand').textContent = m.sealed
    ? '"Ghế này đang bị niêm phong điều tra. Không thể vận động hay bổ nhiệm trong phiên họp hiện tại."'
    : `"${m.demand}"`;
  $('mDemandTag').textContent = m.sealed ? 'Niêm phong' : m.demandTag;

  const ally = state.ministers[m.allyId];
  $('mAllyName').textContent = ally ? `BT ${ally.role} (${FACTIONS[ally.faction].name})` : 'Không rõ';
  $('mTrait').textContent = m.toughness === 'hard' ? 'Cứng đầu' : 'Yếu bóng vía';

  $('mScandalBanner').classList.toggle('hidden', !m.scandal || m.sealed);
  $('mSealedBanner').classList.toggle('hidden', !m.sealed);

  const s = Math.round(m.support);
  $('mSupportText').textContent = m.sealed ? '—' : `${s}%`;
  const bar = $('mSupportBar');
  bar.style.width = m.sealed ? '0%' : `${s}%`;

  const statusBadge = $('mStatusBadge');
  if (m.sealed) {
    statusBadge.textContent = 'NIÊM PHONG';
    statusBadge.className = 'badge badge-amber';
    bar.style.background = '#78716c';
  } else {
    const mood = getMood(s);
    if (mood === 'support') {
      statusBadge.textContent = 'ĐỒNG THUẬN';
      statusBadge.className = 'badge badge-green';
      bar.style.background = '#22c55e';
    } else if (mood === 'undecided') {
      statusBadge.textContent = 'DO DỰ';
      statusBadge.className = 'badge badge-amber';
      bar.style.background = '#facc15';
    } else {
      statusBadge.textContent = 'PHẢN ĐỐI';
      statusBadge.className = 'badge badge-red';
      bar.style.background = '#ef4444';
    }
  }

  const canAct = state.phase === 'lobby' && !m.sealed && !m.vacant;
  $('mDealtTag').classList.toggle('hidden', !m.dealt || m.sealed);
  $('actComply').disabled = !canAct || m.dealt;
  $('costComply').textContent = m.costType === 'money' ? `-${m.cost}💰` : `-${m.cost}⚡`;

  const negChance = Math.min(90, Math.max(20, Math.round(35 + state.power * 0.55 - state.tension * 0.25)));
  $('chanceNegotiate').textContent = `Tỷ lệ: ${negChance}%`;
  $('actNegotiate').disabled = !canAct;
  $('actThreat').disabled = !canAct;
  $('actProxy').disabled = !canAct || m.support < 65 || state.power < 10;
  $('actInvestigate').disabled = !canAct || m.scandal || state.budget < 20;
  $('actWarn').disabled = !canAct;

  // Nút ÁP GIẢI 10s chỉ hiện nổi bật khi đã có Scandal
  $('actArrest').classList.toggle('hidden', !m.scandal || m.sealed);
  $('actArrest').disabled = !canAct || state.power < 5;

  // Nút Sa thải thường khi chưa có Scandal
  $('actFire').classList.toggle('hidden', m.scandal && !m.sealed);
  $('actFire').disabled = !canAct || state.power < 15;
  $('costFire').textContent = '-15⚡';
  $('fireHint').textContent = `Không Scandal: +22%🔥 & phe ${f.name} giảm -16%!`;
}

// ============================================================================
// HÀNH ĐỘNG & CHUYỂN NGÀY
// ============================================================================
function consumeTurn() {
  state.actionsLeft--;

  // Kiểm tra hậu quả bưng bít tin mật
  if (state.coverupPending && Math.random() < 0.34) {
    state.coverupPending = false;
    state.publicSupport = Math.max(0, state.publicSupport - 12);
    state.tension = Math.min(100, state.tension + 14);
    sfx.playAlert();
    triggerShake();
    addLog(`📰 <strong>VỠ LỞ TIN BƯNG BÍT:</strong> Báo chí phanh phui vụ ém hồ sơ mật! (-12%📣 Dư luận, +14%🔥)`, 'c-red');
    showToast('📰 Báo chí phanh phui vụ bưng bít!');
  }

  triggerAILobbying();

  if (state.actionsLeft <= 0) {
    if (state.day < state.maxDays) {
      state.day++;
      state.actionsLeft = state.maxActionsPerDay;
      state.tension = Math.max(0, state.tension - 4);
      showToast(`🌅 Bước sang NGÀY ${state.day}/${state.maxDays}`);

      // Cơ hội xuất hiện sự kiện Whistleblower khi sang ngày mới
      if (!state.whistleDoneThisRound && !state.activeDM && Math.random() < 0.62) {
        triggerWhistleblower();
      }
    } else {
      showToast('⏰ Hết thời gian vận động! Bắt đầu biểu quyết...');
      setTimeout(() => startVoting(), 750);
    }
  }
  saveGameToStorage();
  updateUI();
}

function performAction(type) {
  if (state.phase !== 'lobby' || state.selectedId === null) return;
  const m = state.ministers[state.selectedId];
  if (!m || m.sealed || m.vacant) return;
  const diff = DIFFICULTIES[state.difficulty];

  if (type === 'comply') {
    if (m.dealt) return;
    if (m.costType === 'money' && state.budget < m.cost) return showToast('Không đủ Ngân sách!');
    if (m.costType === 'power' && state.power < m.cost) return showToast('Không đủ Quyền lực!');
    if (m.costType === 'money') state.budget -= m.cost; else state.power -= m.cost;
    m.dealt = true;
    const boost = 36 + Math.floor(Math.random() * 10);
    m.support = Math.min(100, m.support + boost);
    state.tension = Math.max(0, state.tension - 8);
    sfx.playCoin();
    spawnParticle(m.id, `+${boost}% ✓`, '#4ade80');
    addLog(`🤝 Chấp nhận yêu sách của <strong>BT ${m.role}</strong> (+${boost}%, -8%🔥).`, 'c-green');
    consumeTurn();

  } else if (type === 'negotiate') {
    const chance = Math.min(90, Math.max(20, Math.round(35 + state.power * 0.55 - state.tension * 0.25)));
    if (Math.random() * 100 <= chance) {
      const boost = 20 + Math.floor(Math.random() * 12);
      m.support = Math.min(100, m.support + boost);
      state.tension = Math.max(0, state.tension - 4);
      state.negotiateSuccess++;
      sfx.playCoin();
      spawnParticle(m.id, `+${boost}%`, '#38bdf8');
      addLog(`🗣️ Thỏa hiệp thành công với <strong>BT ${m.role}</strong> (+${boost}%, -4%🔥).`, 'c-sky');
    } else {
      const tInc = Math.round(12 * diff.tensionMult);
      m.support = Math.max(0, m.support - 8);
      state.tension = Math.min(100, state.tension + tInc);
      m.shakeTimer = 0.5;
      sfx.playAngry();
      triggerShake();
      spawnParticle(m.id, `HỎNG! +${tInc}%🔥`, '#f87171');
      addLog(`BT ${m.role} bác bỏ lời hứa suông (-8%, +${tInc}%🔥).`, 'c-red');
    }
    consumeTurn();

  } else if (type === 'threat') {
    const chance = Math.min(75, Math.max(18, 45 + state.power * 0.35 - m.support * 0.2));
    if (Math.random() * 100 <= chance) {
      const boost = 28 + Math.floor(Math.random() * 8);
      const tInc = Math.round(14 * diff.tensionMult);
      m.support = Math.min(100, m.support + boost);
      state.tension = Math.min(100, state.tension + tInc);
      sfx.playAngry();
      spawnParticle(m.id, `ÉP +${boost}%`, '#fbbf24');
      addLog(`⚡ Dùng quyền lực ép <strong>BT ${m.role}</strong> (+${boost}%, +${tInc}%🔥).`, 'c-amber');
    } else {
      const tInc = Math.round(22 * diff.tensionMult);
      m.support = Math.max(0, m.support - 20);
      state.tension = Math.min(100, state.tension + tInc);
      m.shakeTimer = 0.7;
      sfx.playAngry();
      triggerShake();
      spawnParticle(m.id, 'PHẢN ĐÒN!', '#ef4444');
      addLog(`🔥 <strong>BT ${m.role}</strong> phản đòn gắt (-20%, +${tInc}%🔥)!`, 'c-red');
    }
    consumeTurn();

  } else if (type === 'proxy') {
    if (m.support < 65 || state.power < 10) return;
    const target = state.ministers[m.allyId];
    if (!target || target.sealed || target.vacant) return showToast('Đồng minh hiện vắng mặt/bị niêm phong!');
    state.power -= 10;
    state.backroomCount++;
    target.support = Math.min(100, target.support + 26);
    state.whisperLinks.push({ from: m.id, to: target.id, life: 1.4, color: '#c084fc' });
    sfx.playWhisper();
    spawnParticle(target.id, '+26% (ĐỒNG MINH)', '#c084fc');
    addLog(`🕊️ BT ${m.role} vận động thành công BT ${target.role} (+26%).`, 'c-purple');
    consumeTurn();

  } else if (type === 'investigate') {
    if (m.scandal || state.budget < 20) return;
    state.budget -= 20;
    if (Math.random() * 100 <= diff.scanChance) {
      m.scandal = true;
      m.sweating = true;
      state.scandalsFound++;
      sfx.playAlert();
      spawnParticle(m.id, '📁 TÌM THẤY SCANDAL!', '#f87171');
      addLog(`🕵️ <strong>ĐIỀU TRA THÀNH CÔNG:</strong> Đã thu thập hồ sơ sai phạm của <strong>BT ${m.role} (${FACTIONS[m.faction].name})</strong>! Đủ căn cứ <strong>ÁP GIẢI 10s</strong>.`, 'c-red');
      showToast(`📁 Đã mở khóa lệnh Áp giải 10s với BT ${m.role}!`);
    } else {
      state.tension = Math.min(100, state.tension + 6);
      sfx.playPaper();
      spawnParticle(m.id, 'SẠCH?', '#94a3b8');
      addLog(`🕵️ Điều tra BT ${m.role} chưa thấy sai phạm (+6%🔥).`, 'c-muted');
    }
    consumeTurn();

  } else if (type === 'warn') {
    if (m.scandal || m.toughness === 'soft') {
      m.support = Math.max(m.support, 74);
      m.sweating = true;
      sfx.playWhisper();
      spawnParticle(m.id, 'SỢ HÃI! ĐỔI THUẬN', '#4ade80');
      addLog(`⚠️ Cảnh cáo răn đe hiệu quả! <strong>BT ${m.role}</strong> vội chuyển sang ủng hộ (${Math.round(m.support)}%).`, 'c-green');
    } else {
      const tInc = Math.round(18 * diff.tensionMult);
      m.support = Math.max(5, m.support - 15);
      state.tension = Math.min(100, state.tension + tInc);
      m.shakeTimer = 0.6;
      sfx.playAngry();
      triggerShake();
      spawnParticle(m.id, `GIẬN! +${tInc}%🔥`, '#ef4444');
      addLog(`⚠️ <strong>BT ${m.role}</strong> phản pháo lời cảnh cáo (-15%, +${tInc}%🔥)!`, 'c-red');
    }
    consumeTurn();

  } else if (type === 'arrest') {
    if (!m.scandal) return showToast('Cần có Scandal mới được ra lệnh Áp giải 10 giây!');
    startArrest10s(m);

  } else if (type === 'fire') {
    executeRegularFire(m);
  }
}

// ============================================================================
// CƠ CHẾ ÁP GIẢI 10 GIÂY + NIÊM PHONG GHẾ + KHÓA BỔ NHIỆM TRONG PHIÊN
// ============================================================================
function startArrest10s(m) {
  if (state.power < 5) return showToast('Cần ít nhất 5⚡ Quyền lực!');
  state.phase = 'arresting';
  state.power -= 5;
  state.arrestCount++;
  state.tension = Math.min(100, state.tension + 3);
  state.publicSupport = Math.min(100, state.publicSupport + 10);
  m.sweating = true;
  state.selectedId = null;
  selectMinister(null);

  state.arrestAnim = {
    targetId: m.id,
    elapsed: 0,
    duration: 10.0,
    phase: 'approach'
  };

  $('arrestBanner').classList.remove('hidden');
  $('arrestTargetText').textContent = `Áp giải Bộ trưởng ${m.role} (${m.name}) — ghế sẽ bị NIÊM PHONG hết Phiên ${state.round}!`;
  $('btnCallVote').disabled = true;
  $('btnCoolDown').disabled = true;

  addLog(`🚨 <strong>THI HÀNH ÁP GIẢI 10 GIÂY:</strong> Bắt giữ chính danh <strong>BT ${m.role} (${m.name})</strong>! (+10%📣 Dư luận, +3%🔥). Ghế sẽ bị <strong>NIÊM PHONG</strong> trong Phiên ${state.round}.`, 'c-gold');
  sfx.playArrest10s();
  triggerShake();
  updateUI();
}

function finishArrest10s() {
  if (!state.arrestAnim) return;
  const target = state.ministers[state.arrestAnim.targetId];
  state.arrestAnim = null;
  $('arrestBanner').classList.add('hidden');
  $('btnCallVote').disabled = false;
  $('btnCoolDown').disabled = false;

  if (target) {
    target.sealed = true;
    target.sealedInRound = state.round;
    target.scandal = false;
    target.sweating = false;
    target.vacant = false;
    spawnParticle(target.id, 'ĐÃ NIÊM PHONG!', '#facc15');
    const metrics = getVoteMetrics();
    addLog(`🔒 Ghế <strong>BT ${target.role}</strong> đã bị <strong>NIÊM PHONG</strong> & khóa bổ nhiệm trong Phiên ${state.round}. Ngưỡng quá bán động hiện tại: <strong>${metrics.threshold}/${metrics.totalVoters}</strong> phiếu!`, 'c-amber');
    showToast(`🔒 Đã niêm phong ghế! Ngưỡng quá bán mới: ${metrics.threshold}/${metrics.totalVoters}`);
  }

  state.phase = 'lobby';
  sfx.endArrest10s(state.isNoConfidence || state.shutdownActive);
  triggerShake();
  consumeTurn();
}

// ---- SA THẢI THƯỜNG (không có Scandal → Domino phe) ----
function executeRegularFire(m) {
  if (state.power < 15) return showToast('Không đủ 15⚡ Quyền lực!');
  const diff = DIFFICULTIES[state.difficulty];
  state.power -= 15;
  state.unjustFireCount++;
  const tInc = Math.round(22 * diff.tensionMult);
  state.tension = Math.min(100, state.tension + tInc);
  sfx.playFireGavel();
  triggerShake();

  let dominoCount = 0;
  state.ministers.forEach((o) => {
    if (o.id !== m.id && !o.sealed && !o.vacant && o.faction === m.faction) {
      o.support = Math.max(5, o.support - 16);
      spawnParticle(o.id, '-16% DOMINO', '#f87171');
      dominoCount++;
    }
  });
  m.vacant = true;
  selectMinister(null);
  addLog(`🪓 <strong>SA THẢI GÂY SỐC:</strong> Đuổi <strong>BT ${m.role}</strong> không lý do (+${tInc}%🔥). ${dominoCount} người cùng phe ${FACTIONS[m.faction].name} giảm -16%!`, 'c-red');
  updateUI();
  openAppointModal(m.id, m.role, m.faction, 'lobby_turn');
}

function openAppointModal(vacantId, role, oldFaction, returnPhase = 'lobby') {
  state.phase = 'appoint';
  state.appointTargetId = vacantId;
  state.appointReturnPhase = returnPhase;
  const names = [...REPLACEMENT_NAMES].sort(() => Math.random() - 0.5);

  const candidates = [
    { name: names[0], label: 'Người Trung Thành', faction: 'tech', desc: 'Ủng hộ cao (86%), tốn -15💰 ngân sách.', support: 86, budgetDelta: -15, tensionDelta: 4, toughness: 'soft' },
    { name: names[1], label: 'Chuyên Gia Kỹ Trị', faction: 'economy', desc: 'Tăng +12💰 ngân sách, trung lập (58%).', support: 58, budgetDelta: 12, tensionDelta: -3, toughness: 'hard' },
    { name: names[2], label: `Đại Diện Phe ${FACTIONS[oldFaction].name}`, faction: oldFaction, desc: 'Hạ -16%🔥 Độ Nóng, lập trường 48%.', support: 48, budgetDelta: 0, tensionDelta: -16, toughness: 'hard' }
  ];

  $('appointSubtitle').textContent = `Ghế Bộ trưởng ${role} đang trống. Hãy chọn 1 trong 3 ứng viên:`;
  const list = $('candidateList');
  list.innerHTML = '';

  candidates.forEach((c) => {
    const f = FACTIONS[c.faction];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rpg-btn act-btn-col';
    btn.style.padding = '11px';
    btn.innerHTML = `
      <div style="display:flex; justify-content:space-between; width:100%; align-items:center;">
        <span class="font-pixel c-gold" style="font-size:23px;">${c.name}</span>
        <span class="badge ${f.badgeClass}">${f.name}</span>
      </div>
      <div class="c-amber" style="font-size:12px; font-weight:700;">${c.label}</div>
      <div style="font-size:11.5px; color:#d9c8af; line-height:1.35;">${c.desc}</div>
    `;
    btn.addEventListener('click', () => {
      const m = state.ministers[vacantId];
      m.name = c.name;
      m.faction = c.faction;
      m.support = c.support;
      m.toughness = c.toughness;
      m.scandal = false;
      m.sweating = false;
      m.vacant = false;
      m.dealt = false;
      state.budget = Math.max(0, state.budget + c.budgetDelta);
      state.tension = Math.max(0, Math.min(100, state.tension + c.tensionDelta));
      $('appointModal').classList.add('hidden');
      sfx.playCoin();
      spawnParticle(m.id, 'TÂN BỘ TRƯỞNG ✓', '#38bdf8');
      addLog(`🪑 Bổ nhiệm <strong>${c.name}</strong> (${c.label}) giữ ghế BT ${m.role}.`, 'c-sky');

      state.phase = 'lobby';
      if (state.pendingAppointments.length > 0) {
        processNextAppointment();
      } else if (returnPhase === 'lobby_turn') {
        consumeTurn();
      } else {
        saveGameToStorage();
        updateUI();
      }
    });
    list.appendChild(btn);
  });

  $('appointModal').classList.remove('hidden');
}

// ============================================================================
// AI ĐI ĐÊM, XUNG ĐỘT MỀM & WHISTLEBLOWER (RÒ RỈ TIN MẬT)
// ============================================================================
function triggerAILobbying() {
  const active = state.ministers.filter((m) => !m.sealed && !m.vacant);
  if (active.length < 2) return;

  const a = active[Math.floor(Math.random() * active.length)];
  let b = state.ministers[a.allyId];
  if (!b || b.id === a.id || b.sealed || b.vacant) {
    const others = active.filter((m) => m.id !== a.id);
    b = others[Math.floor(Math.random() * others.length)];
  }
  const delta = a.support >= 65 ? 10 : (a.support < 40 ? -10 : (Math.random() > 0.5 ? 8 : -8));
  b.support = Math.max(5, Math.min(98, b.support + delta));

  state.whisperLinks.push({ from: a.id, to: b.id, life: 1.35, color: delta > 0 ? '#4ade80' : '#f87171' });
  spawnParticle(b.id, delta > 0 ? `+${delta}% ĐI ĐÊM` : `${delta}% ĐI ĐÊM`, delta > 0 ? '#4ade80' : '#f87171');
  sfx.playWhisper();
  addLog(`🕯️ <strong>BT ${a.role}</strong> (${FACTIONS[a.faction].name}) đi đêm với <strong>BT ${b.role}</strong> (${delta > 0 ? '+' + delta : delta}%).`, 'c-sky');

  if (!state.softConflictDoneThisRound && state.tension >= 55 && state.tension < 100 && Math.random() < 0.48) {
    triggerSoftConflict();
  } else if (!state.activeDM && state.phase === 'lobby' && Math.random() < 0.34) {
    showDMPopup(a, b);
  }
}

function triggerSoftConflict() {
  state.softConflictDoneThisRound = true;
  const r = Math.random();
  sfx.playAlert();
  triggerShake();

  if (r < 0.36) {
    state.tension = Math.min(100, state.tension + 10);
    state.power = Math.max(0, state.power - 5);
    addLog(`📰 <strong>RÒ RỈ BÁO CHÍ:</strong> Phe bất mãn tuồn tin hậu trường ra ngoài! (+10%🔥, -5⚡).`, 'c-orange');
    showToast('📰 Rò rỉ báo chí! (+10% Độ Nóng)');
  } else if (r < 0.72) {
    const fee = 15;
    if (state.budget >= fee) {
      state.budget -= fee;
      addLog(`⏳ <strong>TRÌ HOÃN ĐỀ ÁN:</strong> Phe phản đối ép chỉnh sửa điều khoản, tốn -${fee}💰.`, 'c-amber');
      showToast(`⏳ Trì hoãn đề án! Tốn -${fee}💰`);
    } else {
      state.ministers.forEach((m) => {
        if (!m.sealed && !m.vacant && m.support < 65) m.support = Math.max(5, m.support - 6);
      });
      addLog(`⏳ <strong>TRÌ HOÃN ĐỀ ÁN:</strong> Không đủ ngân sách dàn xếp, nhóm do dự giảm -6%!`, 'c-amber');
    }
  } else {
    const active = state.ministers.filter((m) => !m.sealed && !m.vacant);
    const sp = active[Math.floor(Math.random() * active.length)];
    const bill = BILL_POOL[Math.floor(Math.random() * BILL_POOL.length)];
    state.proposal = '[CHEN NGANG] ' + bill.title;
    state.topic = bill.topic;
    state.billType = bill.billType;
    state.sponsorId = sp.id;
    addLog(`📢 <strong>CHEN ĐỀ ÁN:</strong> BT ${sp.role} (${FACTIONS[sp.faction].name}) đẩy "${bill.title}" lên bàn họp!`, 'c-purple');
    showToast(`📢 Phe ${FACTIONS[sp.faction].name} chen ngang dự luật mới!`);
  }
}

function showDMPopup(sender, target) {
  const reward = 20;
  const isBuy = Math.random() > 0.48;
  state.activeDM = { senderId: sender.id, targetId: target.id, isBuy, reward };
  sfx.playAlert();
  $('dmSender').textContent = `BT ${sender.role} (${FACTIONS[sender.faction].name})`;
  $('dmText').textContent = isBuy
    ? `"Nếu ngài cấp ${reward}💰 hỗ trợ phe ${FACTIONS[sender.faction].name}, tôi sẽ kéo BT ${target.role} (+18% ủng hộ) về phía ngài!"`
    : `"Tôi cần hậu thuẫn ngầm. Đổi lại tôi tặng ngài +${reward}💰 và +8⚡!"`;
  $('dmPopup').classList.remove('hidden');
}

function triggerWhistleblower() {
  const candidates = state.ministers.filter((m) => !m.sealed && !m.vacant && !m.scandal);
  if (candidates.length === 0) return;
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const tpl = WHISTLEBLOWER_EVENTS[Math.floor(Math.random() * WHISTLEBLOWER_EVENTS.length)];
  state.whistleDoneThisRound = true;
  state.activeWhistle = { targetId: target.id };
  sfx.playAlert();
  triggerShake();
  $('whistleTitle').textContent = tpl.title;
  $('whistleBody').textContent = tpl.body.replace('{M}', `Bộ trưởng ${target.role} (${target.name})`);
  $('whistleModal').classList.remove('hidden');
}

// ============================================================================
// BIỂU QUYẾT ĐỘNG • HÒA PHIẾU • CHÍNH PHỦ TẠM ĐÓNG CỬA
// ============================================================================
function startVoting() {
  if (state.phase !== 'lobby') return;
  state.phase = 'voting';
  state.voteIndex = 0;
  state.voteYes = 0;
  state.voteNo = 0;
  state.voteAbstain = 0;
  state.voteOrder = state.ministers.filter((m) => !m.sealed && !m.vacant).map((m) => m.id);
  selectMinister(null);

  $('dmPopup').classList.add('hidden');
  $('btnCallVote').classList.add('hidden');
  $('btnCoolDown').classList.add('hidden');
  $('votingBanner').classList.remove('hidden');
  $('voteAbstainWrap').classList.add('hidden');

  const metrics = getVoteMetrics();
  $('votingBannerTitle').textContent = state.isNoConfidence
    ? `BIỂU QUYẾT BẤT TÍN NHIỆM (${metrics.totalVoters} PHIẾU)`
    : (metrics.isSuper
      ? `DỰ LUẬT HIẾN ĐỊNH • CẦN ${metrics.threshold}/${metrics.totalVoters}`
      : `BIỂU QUYẾT QUỐC HỘI • CẦN ${metrics.threshold}/${metrics.totalVoters}`);

  $('voteYesCount').textContent = 0;
  $('voteNoCount').textContent = 0;
  $('voteAbstainCount').textContent = 0;
  sfx.playGavel();
  triggerShake();

  const step = () => {
    if (state.voteIndex >= state.voteOrder.length) {
      state.phase = 'playerVote';
      const absNote = state.voteAbstain > 0 ? `, ${state.voteAbstain} TRẮNG` : '';
      $('playerVoteSummary').textContent =
        `Tạm tính: ${state.voteYes} THUẬN – ${state.voteNo} CHỐNG${absNote}. Ngưỡng thông qua: ${metrics.threshold}/${metrics.totalVoters}. Hãy bỏ lá phiếu cuối của bạn!`;
      const showAppeal = state.isNoConfidence && state.publicSupport >= state.publicThreshold;
      $('btnUseSeal').classList.toggle('hidden', !showAppeal);
      $('playerVoteBox').classList.remove('hidden');
      return;
    }

    const m = state.ministers[state.voteOrder[state.voteIndex]];
    let vote = false;
    // Khi căng thẳng cao (≥65%) và Bộ trưởng do dự sát ranh giới (46–54%), có thể bỏ phiếu TRẮNG (gây kịch tính hòa phiếu!)
    if (state.tension >= 65 && m.support >= 46 && m.support <= 54 && Math.random() < 0.32) {
      vote = 'abstain';
      state.voteAbstain++;
      $('voteAbstainWrap').classList.remove('hidden');
      $('voteAbstainCount').textContent = state.voteAbstain;
      spawnParticle(m.id, 'PHIẾU TRẮNG –', '#cbd5e1');
      sfx.playVoteCard(false, true);
    } else {
      const isYes = m.support >= 65
        ? true
        : (m.support < 40 ? false : (Math.random() * 100 < (m.support - state.tension * 0.12)));
      vote = isYes;
      if (isYes) {
        state.voteYes++;
        spawnParticle(m.id, 'THUẬN ✓', '#4ade80');
      } else {
        state.voteNo++;
        spawnParticle(m.id, 'CHỐNG ✕', '#f87171');
      }
      sfx.playVoteCard(isYes, false);
    }

    m.voteResult = vote;
    $('voteYesCount').textContent = state.voteYes;
    $('voteNoCount').textContent = state.voteNo;
    $('voteProgressText').textContent = `Đã kiểm ${state.voteIndex + 1}/${state.voteOrder.length} Bộ trưởng có mặt...`;
    state.voteIndex++;
    voteStepTimer = setTimeout(step, 300);
  };

  voteStepTimer = setTimeout(step, 460);
}

function castPlayerVote(isYes) {
  if (state.phase !== 'playerVote') return;
  $('playerVoteBox').classList.add('hidden');
  sfx.playVoteCard(isYes, false);
  if (isYes) state.voteYes++; else state.voteNo++;
  $('voteYesCount').textContent = state.voteYes;
  $('voteNoCount').textContent = state.voteNo;

  setTimeout(() => {
    const metrics = getVoteMetrics();
    const isTie = (state.voteYes === state.voteNo);
    const won = !isTie && state.voteYes >= metrics.threshold;
    state.phase = 'ended';

    let canAppealEnd = false;
    let triggerShutdownNow = false;

    if (isTie) {
      state.consecutiveTies++;
      sfx.playTie();
      triggerShake();
      if (state.consecutiveTies > 2) {
        // QUÁ 2 LẦN HÒA LIÊN TIẾP -> CHÍNH PHỦ TẠM ĐÓNG CỬA!
        triggerShutdownNow = true;
        state.shutdownActive = true;
        state.shutdownCount++;
        state.consecutiveTies = 0;
        state.budget = Math.max(0, state.budget - 35);
        state.power = Math.max(0, state.power - 15);
        state.tension = Math.min(100, state.tension + 28);
        state.publicSupport = Math.max(0, state.publicSupport - 22);
        sfx.playShutdown();
        addLog(`🚨 <strong>CHÍNH PHỦ TẠM ĐÓNG CỬA!</strong> Hòa phiếu quá 2 lần liên tiếp! Phạt nặng: <strong>-35💰, -15⚡, +28%🔥, -22%📣</strong>.`, 'c-red');
      } else {
        state.tension = Math.min(100, state.tension + 8);
        addLog(`⚖️ <strong>HÒA PHIẾU (${state.voteYes}-${state.voteNo})!</strong> Lần hòa liên tiếp ${state.consecutiveTies}/2. Thêm 1 lần hòa nữa sẽ TẠM ĐÓNG CỬA! (+8%🔥)`, 'c-amber');
      }
    } else if (won) {
      state.consecutiveTies = 0;
      state.wins++;
      if (metrics.isSuper) state.superWins++;
      if (state.voteYes === metrics.threshold) state.closeWins++;
      sfx.playWin();
      const budgetGain = metrics.isSuper ? 35 : 25;
      const powerGain = metrics.isSuper ? 18 : 12;
      state.budget += budgetGain;
      state.power += powerGain;
      state.tension = Math.max(0, state.tension - 12);
      state.publicSupport = Math.min(100, state.publicSupport + (metrics.isSuper ? 28 : 22));
      if (state.isNoConfidence) { state.noConfCooldown = 3; state.tension = 25; }
      addLog(`🏆 <strong>ĐỀ ÁN THÔNG QUA (${state.voteYes}/${metrics.totalVoters})!</strong> Nhận +${budgetGain}💰, +${powerGain}⚡, tăng Dư luận.`, 'c-green');
    } else {
      state.consecutiveTies = 0;
      state.losses++;
      sfx.playLose();
      state.power = Math.max(0, state.power - 8);
      state.tension = Math.min(100, state.tension + 10);
      if (state.isNoConfidence && state.publicSupport >= state.publicThreshold) {
        canAppealEnd = true;
      }
      addLog(`❌ <strong>${state.isNoConfidence ? 'BỊ PHẾ TRUẤT' : 'ĐỀ ÁN BỊ BÁC BỎ'} (${state.voteYes}/${metrics.totalVoters}).</strong> Cần ≥${metrics.threshold} phiếu thuận.`, 'c-red');
    }

    // Kiểm tra hoàn thành nhiệm kỳ hay bị lật đổ
    const overthrownFinal = state.isNoConfidence && !won && !isTie && !canAppealEnd;
    const finishedStandardTerm = !state.endlessMode && state.round >= MAX_STANDARD_ROUNDS && !isTie && !overthrownFinal;

    $('endModal').classList.remove('hidden');
    $('endYes').textContent = state.voteYes;
    $('endNo').textContent = state.voteNo;
    $('endAbstainBadge').classList.toggle('hidden', state.voteAbstain === 0);
    $('endAbstain').textContent = state.voteAbstain;

    if (triggerShutdownNow) {
      $('endIcon').textContent = '🏚️';
      $('endTitle').textContent = 'CHÍNH PHỦ TẠM ĐÓNG CỬA!';
      $('endTitle').className = 'font-pixel c-red';
      $('endNote').textContent = `Hòa phiếu ${state.voteYes}–${state.voteNo} (Lần thứ 3 liên tiếp!)`;
      $('endDesc').textContent = 'Bộ máy tê liệt! Chịu phạt nặng: -35💰 Ngân sách, -15⚡ Quyền lực, +28%🔥 Độ Nóng và -22%📣 Dư luận Xã hội.';
    } else if (isTie) {
      $('endIcon').textContent = '⚖️';
      $('endTitle').textContent = 'HÒA PHIẾU — HOÃN PHIÊN!';
      $('endTitle').className = 'font-pixel c-gold';
      $('endNote').textContent = `Chuỗi hòa liên tiếp: ${state.consecutiveTies}/2 (quá 2 lần → Tạm đóng cửa!)`;
      $('endDesc').textContent = `Kết quả bất phân thắng bại (${state.voteYes}–${state.voteNo}). Độ Nóng tăng +8%.`;
    } else if (won) {
      $('endIcon').textContent = '🏆';
      $('endTitle').textContent = state.isNoConfidence ? 'GIỮ VỮNG GHẾ CHỦ TỌA!' : 'DỰ LUẬT THÔNG QUA!';
      $('endTitle').className = 'font-pixel c-green';
      $('endNote').textContent = `Đạt ${state.voteYes}/${metrics.totalVoters} (Ngưỡng: ${metrics.threshold}) • Phiếu bạn: ${isYes ? 'THUẬN ✓' : 'CHỐNG ✕'}`;
      $('endDesc').textContent = `Nội các chấp thuận đề án. Thưởng +${metrics.isSuper ? 35 : 25}💰, +${metrics.isSuper ? 18 : 12}⚡ và tăng mạnh Dư luận Xã hội!`;
    } else {
      $('endIcon').textContent = '💔';
      $('endTitle').textContent = state.isNoConfidence ? 'BỊ BẤT TÍN NHIỆM!' : 'ĐỀ ÁN BỊ BÁC BỎ!';
      $('endTitle').className = 'font-pixel c-red';
      $('endNote').textContent = `Chỉ đạt ${state.voteYes}/${metrics.totalVoters} (Cần ≥ ${metrics.threshold})`;
      $('endDesc').textContent = overthrownFinal
        ? 'Bạn đã mất quyền tín nhiệm trong nghị trường bóng tối.'
        : (canAppealEnd
          ? 'Bạn đang có Dư luận ≥70%! Bấm KÊU GỌI DƯ LUẬN XÃ HỘI để hủy bỏ kết quả phế truất!'
          : 'Uy tín giảm -8⚡ và Độ Nóng tăng +10%.');
    }

    $('btnCallPublicEnd').classList.toggle('hidden', !canAppealEnd);
    $('btnNextRound').classList.toggle('hidden', overthrownFinal || finishedStandardTerm);
    $('btnContinueEndless').classList.toggle('hidden', true);

    if (overthrownFinal) {
      $('btnNextRound').classList.add('hidden');
      setTimeout(() => showFinale('overthrown'), 900);
    } else if (finishedStandardTerm) {
      $('btnNextRound').classList.add('hidden');
      const endBtn = $('btnContinueEndless');
      endBtn.textContent = '📊 XEM TỔNG KẾT NHIỆM KỲ';
      endBtn.classList.remove('hidden');
      endBtn.onclick = () => {
        $('endModal').classList.add('hidden');
        showFinale(evaluateEnding());
      };
    }

    saveGameToStorage();
    updateUI();
  }, 420);
}

// ---- KÊU GỌI DƯ LUẬN XÃ HỘI (HÓA GIẢI BẤT TÍN NHIỆM) ----
function usePublicAppeal() {
  if (!state.isNoConfidence || state.publicSupport < state.publicThreshold) return;
  state.publicSupport = 0;
  state.noConfCooldown = 3;
  state.tension = Math.max(15, state.tension - 35);
  state.power = Math.max(10, state.power + 10);
  state.usedPublicAppeal = true;

  $('playerVoteBox').classList.add('hidden');
  $('votingBanner').classList.add('hidden');
  $('endModal').classList.add('hidden');
  sfx.playSeal();
  triggerShake();
  triggerGoldFlash();

  addLog(`📣 <strong>KÊU GỌI DƯ LUẬN THÀNH CÔNG!</strong> Hóa giải Bất tín nhiệm! Dư luận reset <strong>0%</strong>, khóa Bất tín nhiệm <strong>3 kỳ</strong> (CD:3).`, 'c-gold');
  showToast('📣 Đã kêu gọi Dư luận! Khóa Bất tín nhiệm 3 kỳ.');

  state.round++;
  setTimeout(() => {
    const bill = BILL_POOL[Math.floor(Math.random() * BILL_POOL.length)];
    startRound('Chính sách ổn định: ' + bill.title, bill.topic, -1, false, bill.billType);
  }, 850);
}

// ============================================================================
// ĐÁNH GIÁ KẾT THÚC ĐA TẦNG & 13 DANH HIỆU
// ============================================================================
function evaluateEnding() {
  if (state.shutdownCount >= 2 && state.budget <= 20) return 'paralyzed_gov';
  if (state.wins >= 6 && state.publicSupport >= 65 && state.shutdownCount === 0) return 'golden_reform';
  if (state.wins >= 5 && state.tension <= 42 && state.unjustFireCount === 0) return 'peace_architect';
  if (state.arrestCount >= 2 && state.wins >= 4) return 'iron_hand';
  if (state.losses > state.wins && state.shutdownCount >= 1) return 'paralyzed_gov';
  return 'fragile_holder';
}

function evaluateRunTitles() {
  const earned = [];
  // 1. Nhất Thống Một Phe
  const hasUnifiedFaction = Object.keys(FACTIONS).some((fid) => {
    const members = state.ministers.filter((m) => !m.sealed && !m.vacant && m.faction === fid);
    if (members.length === 0) return false;
    const avg = members.reduce((acc, m) => acc + m.support, 0) / members.length;
    return avg >= 75;
  });
  if (hasUnifiedFaction) earned.push('nhat_thong');
  if (state.arrestCount >= 2) earned.push('ban_tay_sat');
  if (state.scandalsFound >= 3) earned.push('chong_tham_nhung');
  if (state.backroomCount >= 3) earned.push('ke_thi_tham');
  if (state.shutdownCount >= 1) earned.push('ac_mong_dong_cua');
  if (state.negotiateSuccess >= 5) earned.push('bac_thay_dam_phan');
  if (state.maxPublicReached >= 100 || state.usedPublicAppeal) earned.push('mi_dan_dai_tai');
  if (state.superWins >= 1) earned.push('lao_lang');
  if (state.budget >= 180) earned.push('giu_ket_sat');
  if (state.closeWins >= 2) earned.push('can_can_sinh_tu');
  if (state.unjustFireCount >= 2) earned.push('doc_tai_bi_nguyen');
  if (state.whistleHandled >= 2) earned.push('bao_ve_mat_tin');

  const legacyScore = Math.max(
    0,
    state.wins * 120 +
    state.superWins * 80 +
    state.budget * 2 +
    state.power * 3 +
    Math.round(state.publicSupport * 2) -
    state.shutdownCount * 110 -
    state.unjustFireCount * 40
  );
  if (state.round >= MAX_STANDARD_ROUNDS && legacyScore >= 850) earned.push('huyen_thoai');

  // Lưu vĩnh viễn vào localStorage
  const stored = new Set(getUnlockedTitles());
  earned.forEach((id) => stored.add(id));
  saveUnlockedTitles([...stored]);

  return { earned, legacyScore };
}

function showFinale(endingKey) {
  state.phase = 'finale';
  $('endModal').classList.add('hidden');
  const end = ENDINGS_CATALOG[endingKey] || ENDINGS_CATALOG.fragile_holder;
  const { earned, legacyScore } = evaluateRunTitles();

  $('finaleIcon').textContent = end.icon;
  $('finaleTitle').textContent = end.title;
  $('finaleDesc').textContent = end.desc;

  $('finaleStatsGrid').innerHTML = `
    <div><div class="c-muted" style="font-size:11px;">ĐIỂM DI SẢN</div><div class="font-pixel c-gold" style="font-size:28px;">${legacyScore}</div></div>
    <div><div class="c-muted" style="font-size:11px;">THẮNG / THUA</div><div class="font-pixel c-green" style="font-size:26px;">${state.wins} / ${state.losses}</div></div>
    <div><div class="c-muted" style="font-size:11px;">ÁP GIẢI 10s</div><div class="font-pixel c-amber" style="font-size:26px;">${state.arrestCount}</div></div>
    <div><div class="c-muted" style="font-size:11px;">TẠM ĐÓNG CỬA</div><div class="font-pixel c-red" style="font-size:26px;">${state.shutdownCount}</div></div>
    <div><div class="c-muted" style="font-size:11px;">DƯ LUẬN</div><div class="font-pixel c-sky" style="font-size:26px;">${Math.round(state.publicSupport)}%</div></div>
  `;

  const tList = $('finaleTitlesList');
  tList.innerHTML = '';
  if (earned.length === 0) {
    tList.innerHTML = '<div class="c-muted" style="font-size:12.5px;">Chưa đạt danh hiệu nào trong ván này — thử lại với chiến thuật táo bạo hơn!</div>';
  } else {
    earned.forEach((id) => {
      const t = TITLES_CATALOG.find((x) => x.id === id);
      if (!t) return;
      const div = document.createElement('div');
      div.className = 'title-item unlocked';
      div.innerHTML = `<div style="font-size:14px; font-weight:700;" class="c-gold">${t.icon} ${t.name}</div><div style="font-size:11px; color:#e7d7bc;">${t.desc}</div>`;
      tList.appendChild(div);
    });
  }

  $('btnFinaleEndless').classList.toggle('hidden', endingKey === 'overthrown');
  $('finaleModal').classList.remove('hidden');
  updateUI();
}

function openTitlesModal() {
  const unlocked = new Set(getUnlockedTitles());
  $('titlesSummaryBadge').textContent = `${unlocked.size}/${TITLES_CATALOG.length} ĐÃ MỞ`;
  const grid = $('allTitlesGrid');
  grid.innerHTML = '';
  TITLES_CATALOG.forEach((t) => {
    const ok = unlocked.has(t.id);
    const div = document.createElement('div');
    div.className = `title-item ${ok ? 'unlocked' : 'locked'}`;
    div.innerHTML = `
      <div style="font-size:13.5px; font-weight:700;" class="${ok ? 'c-gold' : 'c-muted'}">${ok ? t.icon : '🔒'} ${t.name}</div>
      <div style="font-size:11px; color:#d9c8af;">${t.desc}</div>
    `;
    grid.appendChild(div);
  });
  $('titlesModal').classList.remove('hidden');
}

// ============================================================================
// LƯU / TẢI (localStorage + JSON Export/Download/Import)
// ============================================================================
function serializeState() {
  const clean = { ...state };
  delete clean.particles;
  delete clean.whisperLinks;
  delete clean.arrestAnim;
  delete clean.activeDM;
  delete clean.activeWhistle;
  return JSON.stringify(clean);
}

function saveGameToStorage() {
  try {
    if (state.phase === 'start') return;
    localStorage.setItem(SAVE_KEY, serializeState());
  } catch (_) {}
}

function loadGameObject(data) {
  if (!data || !Array.isArray(data.ministers) || data.ministers.length !== 14) return false;
  Object.assign(state, data);
  state.particles = [];
  state.whisperLinks = [];
  state.arrestAnim = null;
  state.activeDM = null;
  state.activeWhistle = null;
  if (state.phase === 'arresting' || state.phase === 'voting') state.phase = 'lobby';
  $('startModal').classList.add('hidden');
  $('endModal').classList.add('hidden');
  $('finaleModal').classList.add('hidden');
  $('arrestBanner').classList.add('hidden');
  $('votingBanner').classList.add('hidden');
  $('playerVoteBox').classList.add('hidden');
  $('btnCallVote').classList.remove('hidden');
  $('btnCoolDown').classList.remove('hidden');
  updateUI();
  selectMinister(null);
  return true;
}

// ============================================================================
// VÒNG LẶP RENDER 60FPS
// ============================================================================
function gameLoop(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  state.time += dt;

  // Cập nhật bộ đếm cảnh áp giải 10 giây chính xác theo thời gian thực
  if (state.arrestAnim) {
    state.arrestAnim.elapsed += dt;
    const rem = Math.max(0, Math.ceil(state.arrestAnim.duration - state.arrestAnim.elapsed));
    $('arrestCountdown').textContent = rem;
    if (state.arrestAnim.elapsed >= state.arrestAnim.duration) {
      finishArrest10s();
    }
  }

  if (renderer) renderer.render(state);
  requestAnimationFrame(gameLoop);
}

// ============================================================================
// GẮN SỰ KIỆN
// ============================================================================
function bindEvents() {
  const canvas = $('gameCanvas');

  canvas.addEventListener('mousemove', (e) => {
    if (!renderer) return;
    state.hoveredId = renderer.findMinisterAtClient(e.clientX, e.clientY, state.ministers);
    canvas.style.cursor = state.hoveredId !== null ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (state.phase !== 'lobby' || !renderer) return;
    const hit = renderer.findMinisterAtClient(e.clientX, e.clientY, state.ministers);
    if (hit !== null) selectMinister(hit);
  });

  canvas.addEventListener('touchstart', (e) => {
    if (state.phase !== 'lobby' || !renderer || !e.touches[0]) return;
    const hit = renderer.findMinisterAtClient(e.touches[0].clientX, e.touches[0].clientY, state.ministers);
    if (hit !== null) {
      e.preventDefault();
      selectMinister(hit);
    }
  }, { passive: false });

  // Độ khó
  document.querySelectorAll('.diff-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.diff-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      state.difficulty = card.dataset.diff;
    });
  });

  // Chọn nhanh dự luật mẫu
  document.querySelectorAll('#topicButtons button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = TOPIC_SAMPLES[btn.dataset.topic];
      $('proposalInput').value = sample.title;
      state.topic = btn.dataset.topic;
      state.billType = sample.billType;
    });
  });

  // Bắt đầu
  $('btnStartGame').addEventListener('click', () => {
    const raw = $('proposalInput').value.trim();
    const detected = raw ? detectTopic(raw) : { topic: 'economy', billType: 'normal' };
    const title = raw || TOPIC_SAMPLES.economy.title;
    $('startModal').classList.add('hidden');
    sfx.init();
    $('audioIcon').textContent = '🔊';
    sfx.playGavel();
    initGame(title, detected.topic, detected.billType);
  });

  // Tiếp tục ván lưu
  $('btnResumeSave').addEventListener('click', () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (loadGameObject(saved)) {
        sfx.init();
        $('audioIcon').textContent = '🔊';
        showToast('✅ Đã khôi phục ván chơi gần nhất!');
      }
    } catch (_) {
      showToast('❌ Không thể tải bản lưu.');
    }
  });

  // Âm thanh
  sfx.onTrackChange = (label) => {
    $('musicIndicator').textContent = `🎵 ${label}`;
  };
  $('btnAudio').addEventListener('click', () => {
    const on = sfx.toggle();
    $('audioIcon').textContent = on ? '🔊' : '🔇';
  });
  $('btnAudioMode').addEventListener('click', () => {
    const mode = sfx.toggleMode();
    $('btnAudioMode').textContent = mode === 'mp3' ? 'MP3' : 'Synth';
    showToast(mode === 'mp3'
      ? '📁 Chế độ MP3: ưu tiên file ./waltz-no2.mp3, ./queen-of-the-night.mp3, ./arrest-10s.mp3 (tự fallback Synth nếu thiếu)'
      : '🎻 Chế độ Synth: nhạc cổ điển tạo trực tiếp bằng Web Audio API');
  });

  // Hành động Bộ trưởng
  $('actComply').addEventListener('click', () => performAction('comply'));
  $('actNegotiate').addEventListener('click', () => performAction('negotiate'));
  $('actThreat').addEventListener('click', () => performAction('threat'));
  $('actProxy').addEventListener('click', () => performAction('proxy'));
  $('actInvestigate').addEventListener('click', () => performAction('investigate'));
  $('actWarn').addEventListener('click', () => performAction('warn'));
  $('actArrest').addEventListener('click', () => performAction('arrest'));
  $('actFire').addEventListener('click', () => performAction('fire'));

  // DM Popup
  $('dmAccept').addEventListener('click', () => {
    if (!state.activeDM) return;
    const { senderId, targetId, isBuy, reward } = state.activeDM;
    const sender = state.ministers[senderId];
    const target = state.ministers[targetId];
    if (isBuy) {
      if (state.budget < reward) return showToast('Không đủ Ngân sách!');
      state.budget -= reward;
      if (target && !target.sealed && !target.vacant) {
        target.support = Math.min(100, target.support + 18);
        spawnParticle(target.id, '+18% ✓', '#4ade80');
      }
      addLog(`📩 Chốt mật báo với BT ${sender.role}: BT ${target.role} +18% ủng hộ!`, 'c-green');
    } else {
      state.budget += reward;
      state.power += 8;
      state.tension = Math.min(100, state.tension + 8);
      addLog(`📩 Nhận hậu thuẫn ngầm từ BT ${sender.role}: +${reward}💰, +8⚡ (+8%🔥).`, 'c-amber');
    }
    state.backroomCount++;
    sfx.playCoin();
    state.activeDM = null;
    $('dmPopup').classList.add('hidden');
    updateUI();
  });
  $('dmDecline').addEventListener('click', () => {
    state.activeDM = null;
    $('dmPopup').classList.add('hidden');
  });

  // Whistleblower Modal
  $('wbPublic').addEventListener('click', () => {
    if (!state.activeWhistle) return;
    const m = state.ministers[state.activeWhistle.targetId];
    m.scandal = true;
    m.sweating = true;
    state.scandalsFound++;
    state.whistleHandled++;
    state.publicSupport = Math.min(100, state.publicSupport + 12);
    state.tension = Math.min(100, state.tension + 12);
    state.activeWhistle = null;
    $('whistleModal').classList.add('hidden');
    sfx.playAlert();
    spawnParticle(m.id, 'HỒ SƠ MẬT BỊ LỘ!', '#f87171');
    addLog(`📣 <strong>CÔNG KHAI MẬT TIN:</strong> Hồ sơ của <strong>BT ${m.role}</strong> đã ra ánh sáng! Đủ căn cứ Áp giải 10s (+12%📣, +12%🔥).`, 'c-gold');
    updateUI();
  });
  $('wbLeverage').addEventListener('click', () => {
    if (!state.activeWhistle) return;
    const m = state.ministers[state.activeWhistle.targetId];
    m.support = Math.min(100, m.support + 30);
    m.sweating = true;
    state.power = Math.max(0, state.power - 5);
    state.whistleHandled++;
    state.backroomCount++;
    state.coverupPending = true;
    state.activeWhistle = null;
    $('whistleModal').classList.add('hidden');
    sfx.playWhisper();
    spawnParticle(m.id, '+30% (BỊ ÉP)', '#38bdf8');
    addLog(`🤫 Dùng hồ sơ mật mặc cả với <strong>BT ${m.role}</strong> (+30% ủng hộ, -5⚡; có rủi ro báo chí rò rỉ).`, 'c-sky');
    updateUI();
  });
  $('wbCoverup').addEventListener('click', () => {
    if (!state.activeWhistle) return;
    if (state.budget < 25) return showToast('Không đủ 25💰 Ngân sách để bưng bít!');
    state.budget -= 25;
    state.tension = Math.max(0, state.tension - 14);
    state.whistleHandled++;
    state.coverupPending = true;
    state.activeWhistle = null;
    $('whistleModal').classList.add('hidden');
    sfx.playPaper();
    addLog(`🧹 Chi -25💰 bưng bít hồ sơ mật (-14%🔥; nguy cơ vỡ lở ở các lượt sau).`, 'c-amber');
    updateUI();
  });

  // Hạ nhiệt sớm
  $('btnCoolDown').addEventListener('click', () => {
    if (state.phase !== 'lobby') return;
    $('coolDownModal').classList.remove('hidden');
  });
  $('coolOptCancel').addEventListener('click', () => $('coolDownModal').classList.add('hidden'));
  $('coolOptBudget').addEventListener('click', () => {
    if (state.budget < 30) return showToast('Không đủ 30💰 Ngân sách!');
    state.budget -= 30;
    state.tension = Math.max(0, state.tension - 24);
    $('coolDownModal').classList.add('hidden');
    sfx.playCool();
    addLog(`🧊 Hạ nhiệt sớm: Chi -30💰 xoa dịu nghị trường (-24%🔥).`, 'c-sky');
    updateUI();
  });
  $('coolOptPower').addEventListener('click', () => {
    if (state.power < 18) return showToast('Không đủ 18⚡ Quyền lực!');
    state.power -= 18;
    state.tension = Math.max(0, state.tension - 28);
    $('coolDownModal').classList.add('hidden');
    sfx.playCool();
    addLog(`🧊 Hạ nhiệt sớm: Nhượng bộ -18⚡ quyền lực (-28%🔥).`, 'c-sky');
    updateUI();
  });

  // Bỏ phiếu & Chuyển phiên
  $('btnCallVote').addEventListener('click', startVoting);
  $('btnVoteYes').addEventListener('click', () => castPlayerVote(true));
  $('btnVoteNo').addEventListener('click', () => castPlayerVote(false));
  $('btnUseSeal').addEventListener('click', usePublicAppeal);
  $('btnCallPublicEnd').addEventListener('click', usePublicAppeal);

  $('btnNextRound').addEventListener('click', () => {
    $('endModal').classList.add('hidden');
    state.round++;
    if (state.noConfCooldown > 0) state.noConfCooldown--;

    if (state.tension >= 100 && state.noConfCooldown === 0) {
      startRound('BỎ PHIẾU BẤT TÍN NHIỆM CHỦ TỌA', 'law', Math.floor(Math.random() * 14), true, 'normal');
    } else {
      const bill = BILL_POOL[Math.floor(Math.random() * BILL_POOL.length)];
      const spId = state.round % 2 === 0 ? Math.floor(Math.random() * 14) : -1;
      startRound(bill.title, bill.topic, spId, false, bill.billType);
    }
    sfx.playGavel();
  });

  $('btnRestart').addEventListener('click', () => {
    $('endModal').classList.add('hidden');
    $('startModal').classList.remove('hidden');
  });

  $('btnFinaleEndless').addEventListener('click', () => {
    state.endlessMode = true;
    $('finaleModal').classList.add('hidden');
    state.round++;
    const bill = BILL_POOL[Math.floor(Math.random() * BILL_POOL.length)];
    startRound(bill.title, bill.topic, -1, false, bill.billType);
    sfx.playGavel();
  });

  $('btnFinaleRestart').addEventListener('click', () => {
    $('finaleModal').classList.add('hidden');
    $('startModal').classList.remove('hidden');
  });

  // Danh hiệu
  $('btnTitles').addEventListener('click', openTitlesModal);
  $('btnOpenTitlesStart').addEventListener('click', openTitlesModal);
  $('btnCloseTitles').addEventListener('click', () => $('titlesModal').classList.add('hidden'));

  // Lưu / Tải
  $('btnSaveLoad').addEventListener('click', () => {
    saveGameToStorage();
    $('saveJsonArea').value = serializeState();
    $('saveModal').classList.remove('hidden');
  });
  $('btnCloseSave').addEventListener('click', () => $('saveModal').classList.add('hidden'));
  $('btnExportJson').addEventListener('click', () => {
    saveGameToStorage();
    const area = $('saveJsonArea');
    area.value = serializeState();
    area.select();
    try {
      document.execCommand('copy');
      showToast('✅ Đã copy mã JSON vào bộ nhớ tạm!');
    } catch (_) {
      showToast('Hãy copy thủ công mã JSON trong khung.');
    }
  });
  $('btnDownloadJson').addEventListener('click', () => {
    saveGameToStorage();
    const blob = new Blob([serializeState()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quoc-hoi-bong-toi-p${state.round}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('⬇️ Đã tải file JSON lưu ván chơi!');
  });
  $('btnImportJson').addEventListener('click', () => {
    try {
      const parsed = JSON.parse($('saveJsonArea').value.trim());
      if (loadGameObject(parsed)) {
        saveGameToStorage();
        $('saveModal').classList.add('hidden');
        showToast('✅ Đã nhập & khôi phục ván chơi!');
      } else {
        showToast('❌ Dữ liệu JSON không hợp lệ!');
      }
    } catch (_) {
      showToast('❌ Lỗi cú pháp JSON!');
    }
  });
  $('btnClearSave').addEventListener('click', () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    $('btnResumeSave').classList.add('hidden');
    showToast('🗑️ Đã xóa bản lưu trên máy.');
  });
}

// ============================================================================
// KHỞI ĐỘNG
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  renderer = new ChamberRenderer($('gameCanvas'));
  bindEvents();

  // Hiện nút Tiếp tục nếu có bản lưu cũ
  try {
    const existing = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (existing && Array.isArray(existing.ministers) && existing.ministers.length === 14 && existing.phase !== 'start') {
      $('btnResumeSave').classList.remove('hidden');
    }
  } catch (_) {}

  // Nạp tạm Nội các để canvas phía sau modal Start hiển thị phòng họp sống động ngay!
  state.ministers = createCabinet();
  state.proposal = TOPIC_SAMPLES.economy.title;
  $('uiTitleCount').textContent = `${getUnlockedTitles().length}/${TITLES_CATALOG.length}`;

  // Đăng ký Service Worker an toàn khi chạy trên GitHub Pages (https) hoặc localhost
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  lastFrameTime = performance.now();
  requestAnimationFrame(gameLoop);
});
