// iパス・すごろく ゲームエンジン

(() => {
  const MAX_HAND = 4;
  const PASS_OVERALL = 600;
  const PASS_DOMAIN = 300;
  const STORAGE_CODEX_KEY = 'ipas_sugoroku_codex_v1';

  const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  // Web Audio API 効果音（外部ファイル不要）
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    beep(freq, duration = 0.08, type = 'triangle', gainVal = 0.08, delay = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    dice() { this.beep(320, 0.05, 'square', 0.05); this.beep(440, 0.06, 'square', 0.05, 0.06); }
    step() { this.beep(520, 0.05, 'sine', 0.06); }
    card() { this.beep(660, 0.08, 'triangle', 0.07); this.beep(880, 0.1, 'triangle', 0.07, 0.07); }
    correct() { this.beep(523, 0.09, 'triangle', 0.09); this.beep(659, 0.09, 'triangle', 0.09, 0.09); this.beep(784, 0.16, 'triangle', 0.09, 0.18); }
    wrong() { this.beep(240, 0.14, 'sawtooth', 0.06); this.beep(180, 0.2, 'sawtooth', 0.06, 0.12); }
    win() { [523, 659, 784, 1046].forEach((f, i) => this.beep(f, 0.16, 'triangle', 0.09, i * 0.1)); }
  }

  const sfx = new SoundFX();

  // ゲーム状態
  let state = null;
  let activeQuiz = null;
  let codexProgress = loadCodex();
  let codexFilter = 'all';

  // DOM 参照
  const el = {
    boardGrid: document.getElementById('board-grid'),
    boardPaths: document.getElementById('board-paths'),
    boardWrap: document.getElementById('board-grid-wrap'),
    turnBadge: document.getElementById('turn-badge'),
    turnBanner: document.getElementById('turn-banner'),
    overallScore: document.getElementById('overall-score'),
    passIndicator: document.getElementById('pass-indicator'),
    playerFunds: document.getElementById('player-funds'),
    streakBadge: document.getElementById('streak-badge'),
    rivalPosBadge: document.getElementById('rival-pos-badge'),
    rivalScore: document.getElementById('rival-score'),
    rivalFunds: document.getElementById('rival-funds'),
    rivalStatusText: document.getElementById('rival-status-text'),
    diceVisual: document.getElementById('dice-visual'),
    diceNumber: document.getElementById('dice-number'),
    boostPill: document.getElementById('boost-pill'),
    btnRoll: document.getElementById('btn-roll'),
    rollSubtext: document.getElementById('roll-subtext'),
    handCount: document.getElementById('hand-count'),
    handCards: document.getElementById('hand-cards'),
    investIncome: document.getElementById('invest-income'),
    ownedInvestments: document.getElementById('owned-investments'),
    eventLog: document.getElementById('event-log'),
    codexBadge: document.getElementById('codex-badge'),

    // Modals
    quizModal: document.getElementById('quiz-modal'),
    quizBanner: document.getElementById('quiz-banner'),
    quizDomainTag: document.getElementById('quiz-domain-tag'),
    quizTopicTag: document.getElementById('quiz-topic-tag'),
    troubleAlert: document.getElementById('trouble-alert'),
    troubleTitle: document.getElementById('trouble-title'),
    btnUseFirewall: document.getElementById('btn-use-firewall'),
    finalExamBanner: document.getElementById('final-exam-banner'),
    finalExamProgress: document.getElementById('final-exam-progress'),
    quizTitle: document.getElementById('quiz-title'),
    btnUseFifty: document.getElementById('btn-use-fifty'),
    btnUseHint: document.getElementById('btn-use-hint'),
    quizHintBox: document.getElementById('quiz-hint-box'),
    quizHintText: document.getElementById('quiz-hint-text'),
    quizChoices: document.getElementById('quiz-choices'),
    quizFeedback: document.getElementById('quiz-feedback'),
    feedbackHeadline: document.getElementById('feedback-headline'),
    feedbackExplanation: document.getElementById('feedback-explanation'),
    feedbackCompare: document.getElementById('feedback-compare'),
    btnUsePdca: document.getElementById('btn-use-pdca'),
    btnQuizNext: document.getElementById('btn-quiz-next'),

    investModal: document.getElementById('invest-modal'),
    investDomainPill: document.getElementById('invest-domain-pill'),
    investTitle: document.getElementById('invest-title'),
    investSummary: document.getElementById('invest-summary'),
    investCost: document.getElementById('invest-cost'),
    investInstant: document.getElementById('invest-instant'),
    investPassive: document.getElementById('invest-passive'),
    btnInvestBuy: document.getElementById('btn-invest-buy'),
    btnInvestSkip: document.getElementById('btn-invest-skip'),

    branchModal: document.getElementById('branch-modal'),
    branchTitle: document.getElementById('branch-title'),
    branchOptions: document.getElementById('branch-options'),

    resultModal: document.getElementById('result-modal'),
    resultBadge: document.getElementById('result-badge'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultTotalScore: document.getElementById('result-total-score'),
    resultRivalCompare: document.getElementById('result-rival-compare'),
    resultDomains: document.getElementById('result-domains'),
    btnResultCodex: document.getElementById('btn-result-codex'),
    btnResultReplay: document.getElementById('btn-result-replay'),

    codexModal: document.getElementById('codex-modal'),
    codexFilters: document.getElementById('codex-filters'),
    codexList: document.getElementById('codex-list'),
    btnCodexClose: document.getElementById('btn-codex-close'),

    helpModal: document.getElementById('help-modal'),
    btnHelpClose: document.getElementById('btn-help-close'),
    btnHelpOk: document.getElementById('btn-help-ok'),

    btnCodex: document.getElementById('btn-codex'),
    btnHelp: document.getElementById('btn-help'),
    btnSound: document.getElementById('btn-sound'),
    btnRestart: document.getElementById('btn-restart'),
  };

  function loadCodex() {
    try {
      const raw = localStorage.getItem(STORAGE_CODEX_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveCodex() {
    try {
      localStorage.setItem(STORAGE_CODEX_KEY, JSON.stringify(codexProgress));
    } catch {
      // ignore storage errors
    }
  }

  function createInitialState() {
    return {
      turn: 1,
      phase: 'idle', // idle | moving | modal | rival | finished
      usedQuestionIds: [],
      player: {
        pos: 0,
        funds: 1000,
        domains: { strategy: 150, management: 150, technology: 150 },
        hand: ['fifty', 'hint', 'pdca'],
        investments: [],
        streak: 0,
        agileBoost: false,
      },
      rival: {
        pos: 0,
        funds: 1000,
        domains: { strategy: 150, management: 150, technology: 150 },
        finished: false,
        note: '準備完了！先にゴール＆合格点を目指そう。',
      },
      finalExam: {
        active: false,
        queue: ['strategy', 'management', 'technology'],
        index: 0,
        correctCount: 0,
      },
      logs: [
        { text: '🏢 会社を設立しました！サイコロを振ってDXの旅に出よう。', tone: 'info' },
      ],
    };
  }

  function calcOverall(domains) {
    return Math.round((domains.strategy + domains.management + domains.technology) / 3);
  }

  function clampScore(val) {
    return Math.max(0, Math.min(1000, Math.round(val)));
  }

  function addDomainScore(target, domain, delta) {
    target.domains[domain] = clampScore(target.domains[domain] + delta);
  }

  function addLog(text, tone = 'info') {
    state.logs.unshift({ text, tone });
    if (state.logs.length > 24) state.logs.pop();
    renderLogs();
  }

  function grantRandomCard(preferredPool = null) {
    if (state.player.hand.length >= MAX_HAND) {
      addLog('🃏 手札がいっぱいなので資金 +100万円に変換されました！', 'good');
      state.player.funds += 100;
      return null;
    }
    const pool = preferredPool || Object.keys(CARD_CATALOG);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    state.player.hand.push(pick);
    sfx.card();
    return CARD_CATALOG[pick];
  }

  function consumeHandCard(cardId) {
    const idx = state.player.hand.indexOf(cardId);
    if (idx !== -1) {
      state.player.hand.splice(idx, 1);
      renderHand();
      return true;
    }
    return false;
  }

  // マスのS字座標計算（5列×4行）
  function getTileGridPos(index) {
    const row = Math.floor(index / 5);
    const col = row % 2 === 0 ? index % 5 : 4 - (index % 5);
    return { row: row + 1, col: col + 1 };
  }

  function buildBoard() {
    el.boardGrid.innerHTML = '';
    BOARD_TILES.forEach((tile) => {
      const { row, col } = getTileGridPos(tile.id);
      const node = document.createElement('div');
      node.className = `tile type-${tile.type}`;
      node.dataset.tileId = String(tile.id);
      node.style.gridRow = String(row);
      node.style.gridColumn = String(col);

      const numLabel = tile.id === 0 ? 'START' : tile.id === 19 ? 'GOAL' : `#${tile.id}`;
      node.innerHTML = `
        <div class="tile-top">
          <span class="tile-num">${numLabel}</span>
          <span class="tile-icon">${tile.icon}</span>
        </div>
        <div>
          <div class="tile-title">${tile.title}</div>
          <div class="tile-sub">${tile.sub}</div>
        </div>
        <div class="tile-pawns" id="pawns-${tile.id}"></div>
      `;
      el.boardGrid.appendChild(node);
    });
    requestAnimationFrame(drawBoardPaths);
  }

  function drawBoardPaths() {
    const wrapRect = el.boardWrap.getBoundingClientRect();
    if (!wrapRect.width || !wrapRect.height) return;

    const points = BOARD_TILES.map((t) => {
      const tileEl = el.boardGrid.querySelector(`[data-tile-id="${t.id}"]`);
      const r = tileEl.getBoundingClientRect();
      return {
        x: r.left - wrapRect.left + r.width / 2,
        y: r.top - wrapRect.top + r.height / 2,
      };
    });

    const d = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const isCompact = window.innerWidth <= 680;
    const outerWidth = isCompact ? 5 : 8;
    const innerWidth = isCompact ? 1.8 : 2.5;

    el.boardPaths.setAttribute('viewBox', `0 0 ${wrapRect.width} ${wrapRect.height}`);
    el.boardPaths.innerHTML = `
      <path d="${d}" fill="none" stroke="#cbd5e1" stroke-width="${outerWidth}" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${d}" fill="none" stroke="#94a3b8" stroke-width="${innerWidth}" stroke-dasharray="6 6" stroke-linecap="round" stroke-linejoin="round" />
    `;
  }

  function renderPawnsAndTiles() {
    BOARD_TILES.forEach((tile) => {
      const tileEl = el.boardGrid.querySelector(`[data-tile-id="${tile.id}"]`);
      const pawnsEl = document.getElementById(`pawns-${tile.id}`);
      tileEl.classList.toggle('active-player', tile.id === state.player.pos);

      // 投資済バッジ
      const oldBadge = tileEl.querySelector('.tile-owned-badge');
      if (oldBadge) oldBadge.remove();
      if (tile.investId && state.player.investments.includes(tile.investId)) {
        const badge = document.createElement('span');
        badge.className = 'tile-owned-badge';
        badge.textContent = '導入済';
        tileEl.appendChild(badge);
      }

      pawnsEl.innerHTML = '';
      if (state.player.pos === tile.id) {
        const p = document.createElement('span');
        p.className = 'pawn player';
        p.title = 'あなた';
        p.textContent = '🚀';
        pawnsEl.appendChild(p);
      }
      if (state.rival.pos === tile.id) {
        const r = document.createElement('span');
        r.className = 'pawn rival';
        r.title = 'ライバル（堅実商事）';
        r.textContent = '🤖';
        pawnsEl.appendChild(r);
      }
    });
  }

  function renderMeters() {
    const { domains } = state.player;
    const overall = calcOverall(domains);
    const allCutCleared =
      domains.strategy >= PASS_DOMAIN &&
      domains.management >= PASS_DOMAIN &&
      domains.technology >= PASS_DOMAIN;

    el.overallScore.innerHTML = `${overall} <small>/ 1000点</small>`;
    if (overall >= PASS_OVERALL && allCutCleared) {
      el.passIndicator.textContent = '合格圏内！';
      el.passIndicator.className = 'status-pill ok';
    } else if (!allCutCleared) {
      el.passIndicator.textContent = '足切り注意(各300点)';
      el.passIndicator.className = 'status-pill warn';
    } else {
      el.passIndicator.textContent = `合格まであと${PASS_OVERALL - overall}点`;
      el.passIndicator.className = 'status-pill warn';
    }

    el.playerFunds.innerHTML = `${state.player.funds.toLocaleString()} <small>万円</small>`;
    el.streakBadge.textContent = `連続正解 ${state.player.streak}`;
    el.turnBadge.textContent = `Turn ${state.turn}`;

    ['strategy', 'management', 'technology'].forEach((d) => {
      const score = domains[d];
      const cleared = score >= PASS_DOMAIN;
      const scoreEl = document.getElementById(`score-${d}`);
      const barEl = document.getElementById(`bar-${d}`);
      scoreEl.innerHTML = `${score}点 <em class="cut-tag ${cleared ? 'cleared' : ''}">${cleared ? '300点突破' : '足切り未達'}</em>`;
      barEl.style.width = `${Math.min(100, Math.round(score / 10))}%`;
    });

    // ライバル表示
    el.rivalPosBadge.textContent = `マス ${state.rival.pos}/19`;
    el.rivalScore.textContent = `${calcOverall(state.rival.domains)}点`;
    el.rivalFunds.textContent = `${state.rival.funds.toLocaleString()}万円`;
    el.rivalStatusText.textContent = state.rival.note;
  }

  function renderHand() {
    const hand = state.player.hand;
    el.handCount.textContent = `${hand.length} / ${MAX_HAND}`;
    el.handCards.innerHTML = '';

    if (hand.length === 0) {
      el.handCards.innerHTML = '<p class="empty-hint" style="grid-column:1/-1">マネジメントマス等で戦略カードを入手できます。</p>';
      return;
    }

    hand.forEach((cardId) => {
      const card = CARD_CATALOG[cardId];
      const canUseNow = state.phase === 'idle' && card.timing === 'pre_roll' && !state.player.agileBoost;
      const timingLabel =
        card.timing === 'pre_roll'
          ? 'サイコロ前に使用可'
          : card.timing === 'quiz'
          ? 'クイズ中に使用可'
          : card.timing === 'trouble'
          ? '赤マス発生時に使用可'
          : '不正解時に使用可';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hand-card ${canUseNow ? 'usable-now' : ''}`;
      btn.disabled = !canUseNow;
      btn.innerHTML = `
        <span class="hand-card-title">${card.icon} ${card.name}</span>
        <span class="hand-card-desc">${card.desc}</span>
        <span class="hand-card-timing">${canUseNow ? '▶ クリックして発動！' : timingLabel}</span>
      `;
      if (canUseNow) {
        btn.addEventListener('click', () => {
          if (consumeHandCard('agile')) {
            state.player.agileBoost = true;
            addLog('⚡ アジャイル倍速カード発動！次の出目が+3されます。', 'info');
            renderControls();
          }
        });
      }
      el.handCards.appendChild(btn);
    });
  }

  function renderInvestments() {
    const owned = state.player.investments.map((id) => INVESTMENTS[id]);
    const totalIncome = owned.reduce((sum, inv) => sum + inv.turnBonusFunds, 0);
    el.investIncome.textContent = `毎ターン +${totalIncome}万円`;
    el.ownedInvestments.innerHTML = '';

    if (owned.length === 0) {
      el.ownedInvestments.innerHTML = '<p class="empty-hint">紫マスに止まると効率化設備を導入できます。</p>';
      return;
    }
    owned.forEach((inv) => {
      const div = document.createElement('div');
      div.className = 'invest-chip';
      div.innerHTML = `
        <strong>${inv.name}</strong>
        <span>+${inv.turnBonusFunds}万 / +${inv.turnBonusScore}pt</span>
      `;
      el.ownedInvestments.appendChild(div);
    });
  }

  function renderControls() {
    const isIdle = state.phase === 'idle';
    el.btnRoll.disabled = !isIdle;
    el.boostPill.classList.toggle('hidden', !state.player.agileBoost);

    if (state.phase === 'idle') {
      el.turnBanner.className = 'turn-banner player';
      el.turnBanner.textContent = 'あなたのターン！';
      el.rollSubtext.textContent = state.player.agileBoost
        ? '⚡ ブースト発動中！（出目 +3）'
        : '1〜6のマスを進んで知識を身につけよう';
    } else if (state.phase === 'rival') {
      el.turnBanner.className = 'turn-banner rival';
      el.turnBanner.textContent = '🤖 ライバル「堅実商事」が行動中...';
    } else if (state.phase === 'moving') {
      el.turnBanner.className = 'turn-banner player';
      el.turnBanner.textContent = '🚀 コマが移動中...';
    } else if (state.phase === 'finished') {
      el.turnBanner.className = 'turn-banner player';
      el.turnBanner.textContent = '🏁 ゲーム終了！お疲れさまでした';
    }
    renderHand();
  }

  function renderLogs() {
    el.eventLog.innerHTML = '';
    state.logs.forEach((entry) => {
      const li = document.createElement('li');
      li.className = entry.tone;
      li.textContent = entry.text;
      el.eventLog.appendChild(li);
    });
  }

  function updateCodexBadge() {
    const masteredCount = Object.values(codexProgress).filter((v) => v === 'mastered').length;
    el.codexBadge.textContent = `${masteredCount}/${QUESTIONS.length}`;
  }

  function renderAll() {
    renderPawnsAndTiles();
    renderMeters();
    renderInvestments();
    renderControls();
    renderLogs();
    updateCodexBadge();
  }

  // 出題ロジック（未出題や要復習を優先）
  function pickQuestion(domain = null, preferTrouble = false) {
    let pool = QUESTIONS.filter((q) => (!domain || q.domain === domain));
    if (preferTrouble) {
      const troublePool = pool.filter((q) => Boolean(q.troubleTitle));
      if (troublePool.length > 0) pool = troublePool;
    }

    let fresh = pool.filter((q) => !state.usedQuestionIds.includes(q.id));
    if (fresh.length === 0) {
      // 1周したらリセット（同じ問題リスト内で再循環）
      const poolIds = new Set(pool.map((q) => q.id));
      state.usedQuestionIds = state.usedQuestionIds.filter((id) => !poolIds.has(id));
      fresh = pool;
    }

    // 要復習があれば少し優先
    const reviewCandidates = fresh.filter((q) => codexProgress[q.id] === 'review');
    const source = reviewCandidates.length > 0 && Math.random() < 0.65 ? reviewCandidates : fresh;
    const picked = source[Math.floor(Math.random() * source.length)];
    state.usedQuestionIds.push(picked.id);
    return picked;
  }

  // 4択シャッフル
  function shuffleChoices(q) {
    const indexed = q.choices.map((text, idx) => ({ text, isCorrect: idx === q.answer }));
    for (let i = indexed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
    }
    return indexed;
  }

  // サイコロ〜コマ移動
  async function handleRollDice() {
    if (state.phase !== 'idle') return;
    state.phase = 'moving';
    renderControls();
    sfx.dice();

    el.diceVisual.classList.add('rolling');
    for (let i = 0; i < 6; i++) {
      el.diceNumber.textContent = DICE_FACES[Math.floor(Math.random() * 6)];
      await sleep(65);
    }
    el.diceVisual.classList.remove('rolling');

    const rawRoll = Math.floor(Math.random() * 6) + 1;
    const boost = state.player.agileBoost ? 3 : 0;
    state.player.agileBoost = false;
    const totalSteps = rawRoll + boost;

    el.diceNumber.textContent = DICE_FACES[rawRoll - 1];
    addLog(
      boost > 0
        ? `🎲 サイコロ出目 ${rawRoll} ＋ アジャイル(+3) ＝ ${totalSteps}マス進む！`
        : `🎲 サイコロは ${rawRoll}！`,
      'info'
    );

    await movePlayerSteps(totalSteps);
    await resolveTile(BOARD_TILES[state.player.pos]);
  }

  async function movePlayerSteps(steps) {
    for (let i = 0; i < steps; i++) {
      if (state.player.pos >= 19) break;
      state.player.pos += 1;
      sfx.step();
      renderPawnsAndTiles();
      const activeTile = el.boardGrid.querySelector(`[data-tile-id="${state.player.pos}"]`);
      if (activeTile) activeTile.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      await sleep(170);
    }
  }

  async function resolveTile(tile) {
    state.phase = 'modal';
    renderControls();

    if (tile.type === 'strategy' || tile.type === 'management' || tile.type === 'technology') {
      openQuizModal({ mode: 'domain', domain: tile.type });
      return;
    }

    if (tile.type === 'trouble') {
      openQuizModal({ mode: 'trouble', domain: null });
      return;
    }

    if (tile.type === 'invest') {
      openInvestModal(tile.investId);
      return;
    }

    if (tile.type === 'branch') {
      openBranchModal();
      return;
    }

    if (tile.type === 'goal') {
      startFinalExam();
      return;
    }

    finishPlayerAction();
  }

  // クイズモーダル表示
  function openQuizModal({ mode, domain, customQuestion = null }) {
    const isFinal = state.finalExam.active;
    const isTrouble = mode === 'trouble';
    const q = customQuestion || pickQuestion(domain, isTrouble);
    const shuffled = shuffleChoices(q);
    const meta = DOMAIN_META[q.domain];

    activeQuiz = {
      mode,
      question: q,
      shuffled,
      answered: false,
      eliminatedIndices: new Set(),
      usedHint: false,
      penaltyFundsReverted: 0,
      consolationPtsReverted: 0,
    };

    el.quizBanner.className = `quiz-banner ${isTrouble ? 'trouble' : q.domain}`;
    el.quizDomainTag.textContent = isTrouble
      ? `🟥 トラブル発生！（${meta.label}）`
      : `${meta.icon} ${meta.label}`;
    el.quizTopicTag.textContent = q.topic;

    // トラブルアラート
    el.troubleAlert.classList.toggle('hidden', !isTrouble);
    if (isTrouble) {
      el.troubleTitle.textContent = `⚠️ ${q.troubleTitle || 'ITトラブル発生！被害を食い止めろ'}`;
      const hasFw = state.player.hand.includes('firewall');
      el.btnUseFirewall.classList.toggle('hidden', !hasFw);
    } else {
      el.btnUseFirewall.classList.add('hidden');
    }

    // 本試験バナー
    el.finalExamBanner.classList.toggle('hidden', !isFinal);
    if (isFinal) {
      el.finalExamProgress.textContent = `🏁 本試験ゲート：第${state.finalExam.index + 1}問 / 全3問`;
    }

    el.quizTitle.textContent = q.question;
    el.quizHintBox.classList.add('hidden');
    el.quizFeedback.classList.add('hidden');
    el.btnUsePdca.classList.add('hidden');

    // カードボタン
    el.btnUseFifty.classList.toggle('hidden', !state.player.hand.includes('fifty'));
    el.btnUseHint.classList.toggle('hidden', !state.player.hand.includes('hint'));

    // 4択生成
    const keys = ['A', 'B', 'C', 'D'];
    el.quizChoices.innerHTML = '';
    shuffled.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.dataset.idx = String(idx);
      btn.innerHTML = `<span class="choice-key">${keys[idx]}</span><span>${item.text}</span>`;
      btn.addEventListener('click', () => handleAnswerChoice(idx));
      el.quizChoices.appendChild(btn);
    });

    el.quizModal.classList.remove('hidden');
    const quizCard = el.quizModal.querySelector('.modal-card');
    if (quizCard) quizCard.scrollTop = 0;
  }

  function handleAnswerChoice(choiceIdx) {
    if (!activeQuiz || activeQuiz.answered || activeQuiz.eliminatedIndices.has(choiceIdx)) return;
    activeQuiz.answered = true;

    const q = activeQuiz.question;
    const picked = activeQuiz.shuffled[choiceIdx];
    const isCorrect = picked.isCorrect;

    // カード使用ボタンは閉じる
    el.btnUseFifty.classList.add('hidden');
    el.btnUseHint.classList.add('hidden');
    el.btnUseFirewall.classList.add('hidden');

    // 選択肢のハイライト
    const buttons = el.quizChoices.querySelectorAll('.choice-btn');
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (activeQuiz.shuffled[idx].isCorrect) btn.classList.add('correct');
      else if (idx === choiceIdx) btn.classList.add('wrong');
    });

    const isFinal = state.finalExam.active;
    const isTrouble = activeQuiz.mode === 'trouble';

    if (isCorrect) {
      sfx.correct();
      state.player.streak += 1;
      codexProgress[q.id] = 'mastered';
      saveCodex();

      const streakBonus = state.player.streak >= 3 ? 30 : 0;
      const pts = (isFinal ? 130 : isTrouble ? 110 : 100) + streakBonus;
      const cash = isFinal ? 250 : isTrouble ? 250 : 300;
      addDomainScore(state.player, q.domain, pts);
      state.player.funds += cash;

      if (isFinal) state.finalExam.correctCount += 1;

      let cardMsg = '';
      if (!isFinal && (q.domain === 'management' || state.player.streak % 3 === 0)) {
        const gained = grantRandomCard();
        if (gained) cardMsg = ` ／ 🃏「${gained.name}」獲得！`;
      }

      el.feedbackHeadline.className = 'feedback-headline ok';
      el.feedbackHeadline.textContent = `⭕ 正解！ ${DOMAIN_META[q.domain].label} +${pts}点 ／ +${cash}万円${cardMsg}`;
      addLog(`⭕ 「${q.term}」正解！ ${DOMAIN_META[q.domain].short}+${pts}点`, 'good');
    } else {
      sfx.wrong();
      state.player.streak = 0;
      if (codexProgress[q.id] !== 'mastered') {
        codexProgress[q.id] = 'review';
        saveCodex();
      }

      if (isTrouble) {
        const penaltyFunds = Math.min(state.player.funds, 250);
        state.player.funds -= penaltyFunds;
        activeQuiz.penaltyFundsReverted = penaltyFunds;
        el.feedbackHeadline.className = 'feedback-headline ng';
        el.feedbackHeadline.textContent = `❌ トラブル被害！ 会社資金 -${penaltyFunds}万円`;
        addLog(`🟥 「${q.term}」でトラブル被害 -${penaltyFunds}万円`, 'bad');
      } else {
        // 通常問題・本試験は解説で少し学びポイント付与
        const prevScore = state.player.domains[q.domain];
        addDomainScore(state.player, q.domain, 20);
        activeQuiz.consolationPtsReverted = state.player.domains[q.domain] - prevScore;
        el.feedbackHeadline.className = 'feedback-headline ng';
        el.feedbackHeadline.textContent = `❌ 惜しい！解説でポイントを掴もう（復習 +20点）`;
        addLog(`❌ 「${q.term}」は不正解。図鑑で要復習！`, 'bad');
      }

      // PDCAカードがあれば再挑戦チャンス
      if (state.player.hand.includes('pdca')) {
        el.btnUsePdca.classList.remove('hidden');
      }
    }

    el.feedbackExplanation.textContent = q.explanation;
    if (q.compareTip) {
      el.feedbackCompare.textContent = `💡 混同注意：${q.compareTip}`;
      el.feedbackCompare.classList.remove('hidden');
    } else {
      el.feedbackCompare.classList.add('hidden');
    }

    el.btnQuizNext.textContent = isFinal
      ? state.finalExam.index < 2
        ? '次の本試験問題へ →'
        : '合格発表を見る！ 🎓'
      : 'ターンを終える';

    el.quizFeedback.classList.remove('hidden');
    renderMeters();
    updateCodexBadge();
  }

  // クイズ内カードイベント
  el.btnUseFifty.addEventListener('click', () => {
    if (!activeQuiz || activeQuiz.answered) return;
    if (!consumeHandCard('fifty')) return;
    const wrongIndices = activeQuiz.shuffled
      .map((c, idx) => (!c.isCorrect && !activeQuiz.eliminatedIndices.has(idx) ? idx : -1))
      .filter((idx) => idx !== -1);

    // 2つ消す
    for (let i = 0; i < 2 && wrongIndices.length > 0; i++) {
      const r = Math.floor(Math.random() * wrongIndices.length);
      const idxToRemove = wrongIndices.splice(r, 1)[0];
      activeQuiz.eliminatedIndices.add(idxToRemove);
      const btn = el.quizChoices.querySelector(`[data-idx="${idxToRemove}"]`);
      if (btn) {
        btn.classList.add('eliminated');
        btn.disabled = true;
      }
    }
    el.btnUseFifty.classList.add('hidden');
    sfx.card();
  });

  el.btnUseHint.addEventListener('click', () => {
    if (!activeQuiz || activeQuiz.answered || activeQuiz.usedHint) return;
    if (!consumeHandCard('hint')) return;
    activeQuiz.usedHint = true;
    el.quizHintText.textContent = activeQuiz.question.hint;
    el.quizHintBox.classList.remove('hidden');
    el.btnUseHint.classList.add('hidden');
    sfx.card();
  });

  el.btnUseFirewall.addEventListener('click', () => {
    if (!activeQuiz || activeQuiz.answered || activeQuiz.mode !== 'trouble') return;
    if (!consumeHandCard('firewall')) return;
    const q = activeQuiz.question;
    activeQuiz.answered = true;
    sfx.correct();
    addDomainScore(state.player, q.domain, 80);
    state.player.funds += 150;
    codexProgress[q.id] = 'mastered';
    saveCodex();

    el.troubleAlert.classList.add('hidden');
    el.btnUseFifty.classList.add('hidden');
    el.btnUseHint.classList.add('hidden');
    el.quizChoices.querySelectorAll('.choice-btn').forEach((btn, idx) => {
      btn.disabled = true;
      if (activeQuiz.shuffled[idx].isCorrect) btn.classList.add('correct');
    });

    el.feedbackHeadline.className = 'feedback-headline ok';
    el.feedbackHeadline.textContent = `🛡️ ファイアウォールで完全防御！ +80点 ／ 報奨金 +150万円`;
    el.feedbackExplanation.textContent = q.explanation;
    el.feedbackCompare.classList.toggle('hidden', !q.compareTip);
    if (q.compareTip) el.feedbackCompare.textContent = `💡 混同注意：${q.compareTip}`;
    el.quizFeedback.classList.remove('hidden');
    el.btnQuizNext.textContent = 'ターンを終える';
    addLog(`🛡️ ファイアウォールで「${q.term}」トラブルを無傷防御！`, 'good');
    renderMeters();
    updateCodexBadge();
  });

  el.btnUsePdca.addEventListener('click', () => {
    if (!activeQuiz || !consumeHandCard('pdca')) return;
    const domain = activeQuiz.question.domain;
    const mode = activeQuiz.mode;
    if (activeQuiz.penaltyFundsReverted > 0) {
      state.player.funds += activeQuiz.penaltyFundsReverted;
    }
    if (activeQuiz.consolationPtsReverted > 0) {
      addDomainScore(state.player, domain, -activeQuiz.consolationPtsReverted);
    }
    renderMeters();
    sfx.card();
    addLog('🔄 PDCAカード発動！ペナルティを取り消して別問題に再挑戦します。', 'info');
    openQuizModal({ mode, domain });
  });

  el.btnQuizNext.addEventListener('click', () => {
    el.quizModal.classList.add('hidden');
    if (state.finalExam.active) {
      state.finalExam.index += 1;
      if (state.finalExam.index < 3) {
        const nextDomain = state.finalExam.queue[state.finalExam.index];
        openQuizModal({ mode: 'domain', domain: nextDomain });
      } else {
        state.finalExam.active = false;
        showFinalResult();
      }
      return;
    }
    finishPlayerAction();
  });

  // IT投資モーダル
  function openInvestModal(investId) {
    const inv = INVESTMENTS[investId];
    if (!inv || state.player.investments.includes(investId)) {
      state.player.funds += 150;
      addLog('🟪 補助金ボーナス +150万円を獲得！', 'good');
      finishPlayerAction();
      return;
    }

    el.investDomainPill.textContent = DOMAIN_META[inv.domain].label;
    el.investTitle.textContent = `${inv.name} を導入しますか？`;
    el.investSummary.textContent = inv.summary;
    el.investCost.textContent = `${inv.cost}万円`;
    el.investInstant.textContent = `${DOMAIN_META[inv.domain].short} +${inv.domainBoost}点`;
    el.investPassive.textContent = `+${inv.turnBonusFunds}万 / +${inv.turnBonusScore}点`;

    const canAfford = state.player.funds >= inv.cost;
    el.btnInvestBuy.disabled = !canAfford;
    el.btnInvestBuy.textContent = canAfford ? `導入する（-${inv.cost}万円）` : '資金不足…';

    el.btnInvestBuy.onclick = () => {
      if (state.player.funds < inv.cost) return;
      state.player.funds -= inv.cost;
      state.player.investments.push(inv.id);
      addDomainScore(state.player, inv.domain, inv.domainBoost);
      sfx.correct();
      addLog(`🟪 「${inv.name}」を導入！毎ターン資産とスコアが増えます。`, 'good');
      el.investModal.classList.add('hidden');
      renderAll();
      finishPlayerAction();
    };

    el.btnInvestSkip.onclick = () => {
      state.player.funds += 100;
      addLog('🟪 IT投資は見送り、DX準備補助金 +100万円を獲得。', 'info');
      el.investModal.classList.add('hidden');
      finishPlayerAction();
    };

    el.investModal.classList.remove('hidden');
  }

  // 分岐モーダル
  function openBranchModal() {
    const event = BRANCH_EVENTS[0];
    el.branchTitle.textContent = event.title;
    el.branchOptions.innerHTML = '';

    event.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'branch-btn';
      btn.innerHTML = `
        <span class="branch-tag">${opt.tag}</span>
        <strong>${opt.label}</strong>
        <span style="font-size:0.82rem;color:#475569;line-height:1.45">${opt.desc}</span>
      `;
      btn.addEventListener('click', async () => {
        el.branchModal.classList.add('hidden');
        state.player.funds += opt.fundsDelta;
        if (opt.grantCard) grantRandomCard();
        addLog(`🔀 「${opt.label}」を選択！（+${opt.fundsDelta}万円）`, 'info');
        if (opt.moveBonus > 0) {
          await movePlayerSteps(opt.moveBonus);
        }
        openQuizModal({ mode: 'domain', domain: opt.quizDomain });
      });
      el.branchOptions.appendChild(btn);
    });

    el.branchModal.classList.remove('hidden');
  }

  // 本試験ゲート（ゴール到達時）
  function startFinalExam() {
    state.finalExam = {
      active: true,
      queue: ['strategy', 'management', 'technology'],
      index: 0,
      correctCount: 0,
    };
    addLog('🏁 本試験ゲートに到達！最後の3問勝負で合格を掴み取れ！', 'info');
    openQuizModal({ mode: 'domain', domain: state.finalExam.queue[0] });
  }

  function showFinalResult() {
    state.phase = 'finished';
    const d = state.player.domains;
    const overall = calcOverall(d);
    const rivalOverall = calcOverall(state.rival.domains);
    const allCleared =
      d.strategy >= PASS_DOMAIN &&
      d.management >= PASS_DOMAIN &&
      d.technology >= PASS_DOMAIN;
    const passed = overall >= PASS_OVERALL && allCleared;

    if (passed) {
      sfx.win();
      el.resultBadge.textContent = '🎓';
      el.resultTitle.textContent = 'ITパスポート 合格認定！';
      el.resultSubtitle.textContent =
        overall > rivalOverall
          ? '全分野300点＆総合600点突破！ライバル「堅実商事」にも見事勝利しました！'
          : '全分野300点＆総合600点突破！見事なバランスでDXカンパニーを導きました！';
    } else {
      sfx.wrong();
      el.resultBadge.textContent = '📚';
      el.resultTitle.textContent = 'あと一歩！リベンジ挑戦しよう';
      el.resultSubtitle.textContent = !allCleared
        ? '総合点だけでなく「3分野すべて300点以上」が必要です。図鑑で弱点分野を確認して再挑戦！'
        : `合格ライン（600点）まであと ${PASS_OVERALL - overall}点！IT投資や戦略カードを活用しよう。`;
    }

    el.resultTotalScore.textContent = `${overall} 点`;
    el.resultRivalCompare.textContent = `ライバル堅実商事：${rivalOverall}点（資金 ${state.rival.funds.toLocaleString()}万円）`;

    el.resultDomains.innerHTML = ['strategy', 'management', 'technology']
      .map((key) => {
        const meta = DOMAIN_META[key];
        const val = d[key];
        const ok = val >= PASS_DOMAIN;
        return `
          <div class="result-domain-box">
            <span>${meta.icon} ${meta.label}</span>
            <strong>${val}点</strong>
            <span class="cut-tag ${ok ? 'cleared' : ''}">${ok ? '基準クリア' : '300点未満'}</span>
          </div>
        `;
      })
      .join('');

    renderAll();
    el.resultModal.classList.remove('hidden');
  }

  // プレイヤーターン終了 → ライバルターン → 配当処理
  async function finishPlayerAction() {
    state.phase = 'rival';
    renderControls();
    await sleep(420);

    // ライバル「堅実商事」行動
    if (!state.rival.finished) {
      const rRoll = Math.floor(Math.random() * 6) + 1;
      state.rival.pos = Math.min(19, state.rival.pos + rRoll);
      const domains = ['strategy', 'management', 'technology'];
      const pickedDomain = domains[Math.floor(Math.random() * domains.length)];
      const rivalSuccess = Math.random() < 0.72;

      if (rivalSuccess) {
        addDomainScore(state.rival, pickedDomain, 65);
        state.rival.funds += 220;
        state.rival.note = `${rRoll}マス進んで${DOMAIN_META[pickedDomain].short}問題に正解！`;
        addLog(`🤖 堅実商事が${rRoll}進み、${DOMAIN_META[pickedDomain].short}でスコア加算。`, 'rival');
      } else {
        state.rival.funds = Math.max(0, state.rival.funds - 100);
        state.rival.note = `${rRoll}マス進むもトラブル対応に苦戦…`;
        addLog(`🤖 堅実商事が${rRoll}進み、トラブルで出費。`, 'rival');
      }

      if (state.rival.pos >= 19) {
        state.rival.finished = true;
        state.rival.note = 'ひと足先にゴール！あなたの結果を待っています。';
      }
      renderPawnsAndTiles();
      renderMeters();
      await sleep(360);
    }

    // 次ターン開始＋保有IT投資のパッシブ効果
    state.turn += 1;
    if (state.player.investments.length > 0) {
      let bonusFunds = 0;
      state.player.investments.forEach((id) => {
        const inv = INVESTMENTS[id];
        bonusFunds += inv.turnBonusFunds;
        addDomainScore(state.player, inv.domain, inv.turnBonusScore);
      });
      state.player.funds += bonusFunds;
      addLog(`🏗️ IT投資の自動効果：+${bonusFunds}万円＆各投資分野スコアUP！`, 'good');
    }

    state.phase = 'idle';
    renderAll();
  }

  // 用語図鑑レンダリング
  function renderCodex() {
    el.codexList.innerHTML = '';
    const filtered = QUESTIONS.filter((q) => {
      const status = codexProgress[q.id] || 'unseen';
      if (codexFilter === 'all') return true;
      if (codexFilter === 'review') return status === 'review';
      if (codexFilter === 'mastered') return status === 'mastered';
      return q.domain === codexFilter;
    });

    if (filtered.length === 0) {
      el.codexList.innerHTML = '<p class="empty-hint" style="grid-column:1/-1">該当する用語はまだありません。サイコロを振って問題を解こう！</p>';
      return;
    }

    filtered.forEach((q) => {
      const status = codexProgress[q.id] || 'unseen';
      const meta = DOMAIN_META[q.domain];
      const statusLabel = status === 'mastered' ? '習得済み' : status === 'review' ? '要復習' : '未遭遇';

      const card = document.createElement('div');
      card.className = 'codex-item';
      card.innerHTML = `
        <div class="codex-item-head">
          <strong>${meta.icon} ${q.term}</strong>
          <span class="codex-status ${status}">${statusLabel}</span>
        </div>
        <p><strong>たとえ：</strong>${q.hint}</p>
        <p><strong>解説：</strong>${q.explanation}</p>
        ${q.compareTip ? `<p style="color:#92400e"><strong>比較：</strong>${q.compareTip}</p>` : ''}
      `;
      el.codexList.appendChild(card);
    });
  }

  function resetGame() {
    state = createInitialState();
    activeQuiz = null;
    el.diceNumber.textContent = '🎲';
    [el.quizModal, el.investModal, el.branchModal, el.resultModal].forEach((m) =>
      m.classList.add('hidden')
    );
    renderAll();
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // イベントバインド
  el.btnRoll.addEventListener('click', handleRollDice);
  el.btnRestart.addEventListener('click', resetGame);
  el.btnResultReplay.addEventListener('click', resetGame);

  el.btnSound.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    el.btnSound.textContent = sfx.enabled ? '🔊' : '🔇';
  });

  el.btnCodex.addEventListener('click', () => {
    renderCodex();
    el.codexModal.classList.remove('hidden');
  });
  el.btnResultCodex.addEventListener('click', () => {
    el.resultModal.classList.add('hidden');
    codexFilter = 'review';
    el.codexFilters.querySelectorAll('.filter-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.filter === codexFilter);
    });
    renderCodex();
    el.codexModal.classList.remove('hidden');
  });
  el.btnCodexClose.addEventListener('click', () => el.codexModal.classList.add('hidden'));

  el.codexFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-chip');
    if (!btn) return;
    codexFilter = btn.dataset.filter;
    el.codexFilters.querySelectorAll('.filter-chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderCodex();
  });

  el.btnHelp.addEventListener('click', () => el.helpModal.classList.remove('hidden'));
  el.btnHelpClose.addEventListener('click', () => el.helpModal.classList.add('hidden'));
  el.btnHelpOk.addEventListener('click', () => el.helpModal.classList.add('hidden'));

  window.addEventListener('resize', drawBoardPaths);
  window.addEventListener('load', drawBoardPaths);
  if (typeof ResizeObserver !== 'undefined') {
    const boardObserver = new ResizeObserver(() => drawBoardPaths());
    boardObserver.observe(el.boardWrap);
  }

  // 初期化
  buildBoard();
  resetGame();
})();
