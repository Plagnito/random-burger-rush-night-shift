(() => {
  'use strict';

  const INGREDIENTS = [
    { id: 'bun-bottom', label: 'Bottom bun', short: 'bottom bun', emoji: '◒', className: 'bun' },
    { id: 'patty', label: 'Raw patty', short: 'patty', emoji: '●', className: 'patty' },
    { id: 'cheese', label: 'Cheddar', short: 'cheddar', emoji: '▰', className: 'cheese' },
    { id: 'lettuce', label: 'Lettuce', short: 'lettuce', emoji: '✿', className: 'veg' },
    { id: 'tomato', label: 'Tomato', short: 'tomato', emoji: '●', className: 'veg' },
    { id: 'onion', label: 'Onion', short: 'onion', emoji: '✥', className: 'veg' },
    { id: 'pickle', label: 'Pickle', short: 'pickle', emoji: '⌁', className: 'veg' },
    { id: 'sauce', label: 'House sauce', short: 'sauce', emoji: '≈', className: 'sauce' },
    { id: 'bun-top', label: 'Top bun', short: 'top bun', emoji: '◓', className: 'bun' }
  ];

  const RECIPES = [
    { id: 'classic', name: 'Classic Melt', minDay: 1, base: 120, ingredients: ['bun-bottom', 'patty', 'cheese', 'lettuce', 'sauce', 'bun-top'] },
    { id: 'garden', name: 'Garden Stack', minDay: 1, base: 130, ingredients: ['bun-bottom', 'patty', 'lettuce', 'tomato', 'onion', 'sauce', 'bun-top'] },
    { id: 'smoky-double', name: 'Smoky Double', minDay: 2, base: 190, ingredients: ['bun-bottom', 'patty', 'cheese', 'patty', 'pickle', 'sauce', 'bun-top'] },
    { id: 'firehouse', name: 'Firehouse', minDay: 2, base: 170, ingredients: ['bun-bottom', 'patty', 'cheese', 'onion', 'pickle', 'sauce', 'bun-top'] },
    { id: 'green-machine', name: 'Green Machine', minDay: 3, base: 175, ingredients: ['bun-bottom', 'patty', 'lettuce', 'tomato', 'pickle', 'bun-top'] },
    { id: 'night-special', name: 'Night Special', minDay: 4, base: 230, ingredients: ['bun-bottom', 'patty', 'cheese', 'tomato', 'onion', 'pickle', 'sauce', 'bun-top'] }
  ];

  const CUSTOMERS = ['Mara', 'Theo', 'Jules', 'Nico', 'Priya', 'Sasha', 'Bex', 'Owen', 'Cam', 'Noor', 'Rafi', 'June', 'Kit', 'Ari', 'Sol'];
  const DAY_DATA = [
    { duration: 60, goal: 4, spawn: 5.5, modifier: 'Opening shift. Learn the line.', title: 'Keep the counter moving.' },
    { duration: 66, goal: 6, spawn: 5.0, modifier: 'Lunch crowd. Patience drains faster.', title: 'Protect the queue.', fastPatience: true },
    { duration: 72, goal: 8, spawn: 4.5, modifier: 'Influencer rush. VIP tickets appear.', title: 'Earn the regulars.', vip: true },
    { duration: 78, goal: 10, spawn: 4.0, modifier: 'Rainy-night surge. Every seat is full.', title: 'Hold the line.', fastPatience: true, vip: true },
    { duration: 84, goal: 12, spawn: 3.6, modifier: 'Grand closing. The whole city is hungry.', title: 'Make the final service legendary.', fastPatience: true, vip: true }
  ];

  const UPGRADE_DEFS = [
    { id: 'fridge', icon: '❄', name: 'Walk-in Fridge', description: 'Queue capacity +1. More tickets, more chances.', effect: () => { state.maxQueue += 1; } },
    { id: 'griddle', icon: '▦', name: 'Second Griddle', description: 'Add one grill slot for double-patty nights.', effect: () => { state.grillSlots += 1; state.grill.push({ status: 'empty', elapsed: 0 }); } },
    { id: 'fast-hands', icon: '✦', name: 'Fast Hands', description: 'Stack limit +1 and every ticket feels lighter.', effect: () => { state.stackLimit += 1; } },
    { id: 'heat', icon: '♨', name: 'Heat Control', description: 'Patties cook 0.8 seconds faster before they burn.', effect: () => { state.cookTime = Math.max(2600, state.cookTime - 800); } },
    { id: 'tip-jar', icon: '$', name: 'Golden Tip Jar', description: 'Perfect service earns 15% more cash and tips.', effect: () => { state.tipBonus += 0.15; } },
    { id: 'patience', icon: '♥', name: 'Calm Counter', description: 'Every customer gives you 5 extra seconds of patience.', effect: () => { state.patienceBonus += 5; } }
  ];

  const $ = (selector) => document.querySelector(selector);
  const ordersEl = $('#orders');
  const ingredientGrid = $('#ingredientGrid');
  const grillSlotsEl = $('#grillSlots');
  const burgerStack = $('#burgerStack');
  const currentTicketTitle = $('#currentTicketTitle');
  const currentTicketLabel = $('#currentTicket span');
  const nextIngredient = $('#nextIngredient');
  const stackCounter = $('#stackCounter');
  const ticketCount = $('#ticketCount');
  const currentTicket = $('#currentTicket');
  const serveButton = $('#serve');
  const rollLog = $('#kitchenLog');
  const toast = $('#toast');
  const startModal = $('#startModal');
  const upgradeModal = $('#upgradeModal');
  const upgradeChoices = $('#upgradeChoices');
  const resultModal = $('#resultModal');
  const soundToggle = $('#soundToggle');
  let state;
  let loopId = null;
  let toastId = null;
  let audioContext = null;

  function newState() {
    return {
      day: 1, running: false, ended: false, score: 0, cash: 0, reputation: 3, combo: 0, maxCombo: 0,
      maxQueue: 5, stackLimit: 8, grillSlots: 3, cookTime: 4600, tipBonus: 0, patienceBonus: 0,
      timeLeft: 60, dayDuration: 60, goal: 4, servedDay: 0, failedDay: 0, totalServed: 0, totalFailed: 0,
      orderCounter: 0, selectedId: null, orders: [], grill: [], logs: [], upgrades: [], spawnCooldown: 0,
      sound: true, tick: 0, endingReason: ''
    };
  }

  function recipeById(id) { return RECIPES.find((recipe) => recipe.id === id); }
  function ingredientById(id) { return INGREDIENTS.find((ingredient) => ingredient.id === id) || { id, label: 'Burnt patty', short: 'burnt patty', emoji: '●', className: 'patty' }; }
  function selectedOrder() { return state.orders.find((order) => order.id === state.selectedId && order.status === 'active'); }
  function activeOrders() { return state.orders.filter((order) => order.status === 'active'); }

  function ensureAudio() {
    if (!state.sound) return;
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
  }

  function tone(frequency, duration = .08, type = 'triangle', volume = .035, delay = 0) {
    if (!state.sound) return;
    ensureAudio();
    if (!audioContext) return;
    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + .02);
  }

  function playSound(name) {
    if (!state.sound) return;
    const patterns = {
      ticket: [[410, .06, 'square', .022, 0], [560, .07, 'square', .018, .065]],
      click: [[210, .045, 'triangle', .018, 0]],
      grill: [[90, .16, 'sawtooth', .025, 0]],
      collect: [[260, .07, 'triangle', .024, 0], [390, .09, 'triangle', .02, .07]],
      serve: [[420, .07, 'triangle', .026, 0], [530, .07, 'triangle', .026, .08], [680, .12, 'triangle', .022, .16]],
      wrong: [[170, .12, 'sawtooth', .03, 0], [120, .16, 'sawtooth', .025, .08]],
      upgrade: [[310, .08, 'square', .022, 0], [470, .08, 'square', .022, .09], [740, .13, 'square', .02, .18]],
      complete: [[360, .09, 'triangle', .025, 0], [520, .09, 'triangle', .025, .1], [780, .2, 'triangle', .02, .2]]
    };
    (patterns[name] || []).forEach((args) => tone(...args));
  }

  function log(message, toneName = '') {
    state.logs.unshift({ day: state.day, text: message, tone: toneName });
    state.logs = state.logs.slice(0, 16);
    renderLog();
  }

  function notify(message, toneName = '') {
    toast.textContent = message;
    toast.className = `toast show ${toneName}`.trim();
    window.clearTimeout(toastId);
    toastId = window.setTimeout(() => { toast.classList.remove('show'); }, 2500);
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
  }

  function recipePool() { return RECIPES.filter((recipe) => recipe.minDay <= state.day); }

  function spawnOrder(force = false) {
    if (!state.running || (!force && activeOrders().length >= state.maxQueue)) return;
    const pool = recipePool();
    const recipe = pool[Math.floor(Math.random() * pool.length)];
    const vip = DAY_DATA[state.day - 1].vip && Math.random() < .22;
    const order = { id: ++state.orderCounter, customer: CUSTOMERS[(state.orderCounter + state.day * 2) % CUSTOMERS.length], recipeId: recipe.id, patience: (vip ? 30 : 25) + state.patienceBonus - (DAY_DATA[state.day - 1].fastPatience ? 3 : 0), maxPatience: (vip ? 30 : 25) + state.patienceBonus - (DAY_DATA[state.day - 1].fastPatience ? 3 : 0), status: 'active', stack: [], vip };
    state.orders.push(order);
    if (!state.selectedId) state.selectedId = order.id;
    log(`Ticket #${String(order.id).padStart(2, '0')} landed: ${recipe.name}${vip ? ' / VIP' : ''}.`, 'good');
    playSound('ticket');
    renderAll();
  }

  function beginDay(day) {
    if (day > DAY_DATA.length) { endGame(true, 'Five nights served. Bun & Done has promoted you to regional legend.'); return; }
    state.day = day;
    const data = DAY_DATA[day - 1];
    state.running = true;
    state.ended = false;
    state.timeLeft = data.duration;
    state.dayDuration = data.duration;
    state.goal = data.goal;
    state.servedDay = 0;
    state.failedDay = 0;
    state.orders = [];
    state.selectedId = null;
    state.grill = Array.from({ length: state.grillSlots }, () => ({ status: 'empty', elapsed: 0 }));
    state.spawnCooldown = 3.8;
    startModal.hidden = true;
    upgradeModal.hidden = true;
    log(`Night ${day} opened. ${data.modifier}`, 'good');
    spawnOrder(true);
    spawnOrder(true);
    renderAll();
  }

  function startService() {
    ensureAudio();
    playSound('complete');
    beginDay(1);
  }

  function selectOrder(id) {
    if (!state.running) { notify('Open the kitchen before taking tickets.'); return; }
    const order = state.orders.find((candidate) => candidate.id === id && candidate.status === 'active');
    if (!order) return;
    state.selectedId = id;
    playSound('click');
    renderAll();
  }

  function addIngredient(id) {
    if (!state.running) { notify('The kitchen is closed. Start the shift first.'); return; }
    const order = selectedOrder();
    if (!order) { notify('Select a ticket before assembling.'); return; }
    if (id === 'patty') {
      const empty = state.grill.findIndex((slot) => slot.status === 'empty');
      if (empty === -1) { notify('Every grill slot is busy. Collect a cooked patty first.'); return; }
      state.grill[empty] = { status: 'cooking', elapsed: 0 };
      log(`Patty on grill ${empty + 1}. Watch the heat.`, 'good');
      playSound('grill');
      renderAll();
      return;
    }
    if (order.stack.length >= state.stackLimit) { notify(`The stack is full at ${state.stackLimit} layers. Send it or undo one.`); return; }
    order.stack.push(id);
    playSound('click');
    renderAll();
  }

  function collectGrill(index) {
    const slot = state.grill[index];
    if (!slot || slot.status === 'empty') { notify('That grill is empty.'); return; }
    if (slot.status === 'cooking') { notify('Still sizzling. Let it colour.'); playSound('grill'); return; }
    const order = selectedOrder();
    if (!order) { notify('Select a ticket before collecting a patty.'); return; }
    if (order.stack.length >= state.stackLimit) { notify('Your selected burger has no room for another layer.'); return; }
    if (slot.status === 'burnt') { order.stack.push('burnt-patty'); notify('That patty is burnt. It will count as the wrong layer.', 'bad'); log('A patty went from cooked to charcoal.', 'bad'); }
    else { order.stack.push('patty'); notify('Patty collected. Nice timing.', 'good'); playSound('collect'); }
    state.grill[index] = { status: 'empty', elapsed: 0 };
    renderAll();
  }

  function removeLast() {
    const order = selectedOrder();
    if (!order || !order.stack.length) { notify('There is no layer to undo.'); return; }
    const removed = ingredientById(order.stack.pop());
    notify(`${removed.label} removed from the stack.`);
    renderAll();
  }

  function clearStack() {
    const order = selectedOrder();
    if (!order) { notify('Select a ticket first.'); return; }
    order.stack = [];
    notify('Burger cleared. Fresh start.', 'good');
    renderAll();
  }

  function exactRecipe(order, recipe) { return order.stack.length === recipe.ingredients.length && order.stack.every((id, index) => id === recipe.ingredients[index]); }

  function serve() {
    if (!state.running) return;
    const order = selectedOrder();
    if (!order) { notify('Select a live ticket to serve.'); return; }
    const recipe = recipeById(order.recipeId);
    if (!exactRecipe(order, recipe)) {
      order.patience = Math.max(0, order.patience - 5);
      state.combo = 0;
      notify('Wrong build. The customer can identify at least three problems.', 'bad');
      log(`${recipe.name} came back from the pass. Stack order was wrong.`, 'bad');
      playSound('wrong');
      renderAll();
      return;
    }
    const patiencePoints = Math.max(0, Math.round(order.patience * 3));
    const multiplier = 1 + state.combo * .1;
    const perfectBonus = state.tipBonus ? Math.round(recipe.base * state.tipBonus) : 0;
    const earned = Math.round((recipe.base + patiencePoints + perfectBonus) * multiplier);
    const cash = Math.max(4, Math.round(earned / 24));
    state.score += earned;
    state.cash += cash;
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.servedDay += 1;
    state.totalServed += 1;
    order.status = 'served';
    log(`${recipe.name} served to ${order.customer}: +${earned} points, +$${cash}.`, 'good');
    notify(`Perfect ticket! Combo ×${state.combo}`, 'good');
    playSound('serve');
    window.setTimeout(() => removeFinishedOrder(order.id), 420);
    renderAll();
    if (state.servedDay >= state.goal) window.setTimeout(endDay, 700);
  }

  function removeFinishedOrder(id) {
    state.orders = state.orders.filter((order) => order.id !== id || order.status === 'active');
    if (!selectedOrder()) {
      const next = activeOrders()[0];
      state.selectedId = next ? next.id : null;
    }
    renderAll();
  }

  function expireOrder(order) {
    if (order.status !== 'active' || state.ended) return;
    order.status = 'failed';
    state.failedDay += 1;
    state.totalFailed += 1;
    state.reputation = Math.max(0, state.reputation - 1);
    state.combo = 0;
    log(`${order.customer} left before ticket #${String(order.id).padStart(2, '0')} was ready. Reputation -1.`, 'bad');
    notify(`${order.customer} abandoned the queue.`, 'bad');
    playSound('wrong');
    if (state.selectedId === order.id) state.selectedId = null;
    window.setTimeout(() => removeFinishedOrder(order.id), 500);
    if (state.failedDay >= 3 || state.reputation <= 0) endGame(false, 'Three tickets expired. The queue has taken the diner hostage.');
  }

  function endDay() {
    if (!state.running || state.ended) return;
    state.running = false;
    const data = DAY_DATA[state.day - 1];
    $('#nightReport').textContent = `+${state.servedDay} burgers / +$${state.cash}`;
    $('#upgradeCopy').textContent = state.day === 5 ? 'The last night is complete. Your final report is ready.' : `You hit the target of ${data.goal}. Choose one permanent improvement before Night ${state.day + 1}.`;
    if (state.day === 5) { endGame(true, 'Five nights served. Bun & Done has promoted you to regional legend.'); return; }
    renderUpgradeChoices();
    upgradeModal.hidden = false;
    playSound('complete');
  }

  function renderUpgradeChoices() {
    const available = UPGRADE_DEFS.filter((upgrade) => !state.upgrades.includes(upgrade.id));
    const pool = available.length >= 3 ? available : UPGRADE_DEFS;
    const choices = [...pool].sort(() => Math.random() - .5).slice(0, 3);
    upgradeChoices.innerHTML = choices.map((upgrade) => `<button class="upgrade-choice" type="button" data-upgrade="${upgrade.id}"><span class="upgrade-icon">${upgrade.icon}</span><strong>${upgrade.name}</strong><p>${upgrade.description}</p><small>Install upgrade →</small></button>`).join('');
    upgradeChoices.querySelectorAll('.upgrade-choice').forEach((button) => button.addEventListener('click', () => chooseUpgrade(button.dataset.upgrade)));
  }

  function chooseUpgrade(id) {
    const upgrade = UPGRADE_DEFS.find((candidate) => candidate.id === id);
    if (!upgrade) return;
    upgrade.effect();
    state.upgrades.push(id);
    log(`Installed ${upgrade.name}. The station is better now.`, 'good');
    playSound('upgrade');
    upgradeModal.hidden = true;
    beginDay(state.day + 1);
  }

  function endGame(success, reason) {
    if (state.ended) return;
    state.ended = true;
    state.running = false;
    state.endingReason = reason;
    $('#resultKicker').textContent = success ? 'Grand report / legendary' : 'Shift report / kitchen closed';
    $('#resultTitle').textContent = success ? 'The diner survived the rush.' : 'The queue won tonight.';
    $('#resultCopy').textContent = reason;
    $('#finalNights').textContent = `${success ? 5 : Math.max(0, state.day - 1)} / 5`;
    $('#finalScore').textContent = String(state.score).padStart(5, '0');
    $('#finalBurgers').textContent = String(state.totalServed);
    playSound(success ? 'complete' : 'wrong');
    renderAll();
    resultModal.hidden = false;
  }

  function tick() {
    if (!state.running || state.ended) return;
    state.tick += 1;
    state.timeLeft = Math.max(0, state.timeLeft - .1);
    state.spawnCooldown -= .1;
    state.orders.forEach((order) => {
      if (order.status === 'active') {
        order.patience = Math.max(0, order.patience - .1);
        if (order.patience <= 0) expireOrder(order);
      }
    });
    const grillBefore = state.grill.map((slot) => slot.status).join('|');
    state.grill.forEach((slot) => {
      if (slot.status === 'cooking') {
        slot.elapsed += 100;
        if (slot.elapsed >= state.cookTime + 2300) slot.status = 'burnt';
        else if (slot.elapsed >= state.cookTime) slot.status = 'cooked';
      }
    });
    if (grillBefore !== state.grill.map((slot) => slot.status).join('|')) renderGrill();
    if (state.spawnCooldown <= 0 && activeOrders().length < state.maxQueue) {
      spawnOrder();
      state.spawnCooldown = Math.max(2.8, DAY_DATA[state.day - 1].spawn - state.upgrades.length * .18);
    }
    if (state.timeLeft <= 0) endGame(false, `Night ${state.day} ended with ${state.servedDay} of ${state.goal} burgers served. The grill is cooling down.`);
    if (state.tick % 2 === 0) renderLive();
  }

  function renderLive() {
    const data = DAY_DATA[state.day - 1];
    $('#clock').textContent = formatTime(state.timeLeft);
    $('#clockBar').style.width = `${Math.max(0, (state.timeLeft / state.dayDuration) * 100)}%`;
    $('#clockBar').style.background = state.timeLeft < 15 ? 'var(--red)' : 'var(--orange)';
    state.orders.forEach((order) => {
      const ticket = document.querySelector(`[data-ticket-id="${order.id}"]`);
      if (!ticket) return;
      const bar = ticket.querySelector('.ticket-progress i');
      if (bar) { const ratio = (order.patience / order.maxPatience) * 100; bar.style.width = `${ratio}%`; bar.className = ratio < 30 ? 'danger' : ratio < 60 ? 'warn' : ''; }
      const timer = ticket.querySelector('.ticket-time');
      if (timer) timer.textContent = `${Math.ceil(order.patience)}s`;
    });
    state.grill.forEach((slot, index) => {
      const grill = document.querySelector(`[data-grill-index="${index}"]`);
      if (!grill) return;
      const progress = grill.querySelector('.cook-progress i');
      if (progress) progress.style.width = `${Math.min(100, (slot.elapsed / (state.cookTime + 2300)) * 100)}%`;
      const label = grill.querySelector('.heat-label');
      if (label && slot.status === 'cooking') label.textContent = `${Math.max(0, (state.cookTime - slot.elapsed) / 1000).toFixed(1)}s`;
    });
    $('#dailyGoal').textContent = `${state.servedDay} / ${state.goal}`;
    $('#goalBar').style.width = `${Math.min(100, (state.servedDay / state.goal) * 100)}%`;
    $('#score').textContent = String(state.score).padStart(5, '0');
    $('#cash').textContent = `$${state.cash}`;
    $('#reputation').textContent = `${'♥'.repeat(state.reputation)}${'♡'.repeat(Math.max(0, 3 - state.reputation))}`;
    $('#combo').textContent = `×${state.combo}`;
    $('#comboHint').textContent = state.combo >= 3 ? 'The counter is on fire.' : 'Fast service builds a tip multiplier.';
    $('#ticketCount').textContent = `${activeOrders().length} / ${state.maxQueue}`;
  }

  function renderOrders() {
    const active = state.orders.filter((order) => order.status === 'active' || order.status === 'failed' || order.status === 'served');
    ordersEl.innerHTML = active.length ? active.map((order) => {
      const recipe = recipeById(order.recipeId);
      const classes = ['ticket', order.id === state.selectedId ? 'selected' : '', order.status];
      const dots = recipe.ingredients.map((id) => { const item = ingredientById(id); return `<span class="recipe-dot ${item.className}" title="${item.label}">${item.emoji}</span>`; }).join('');
      return `<button class="${classes.join(' ')}" type="button" data-ticket-id="${order.id}" ${order.status !== 'active' ? 'disabled' : ''}><div class="ticket-top"><span class="ticket-number">#${String(order.id).padStart(2, '0')}</span><span class="ticket-time">${Math.ceil(order.patience)}s</span></div>${order.vip ? '<span class="ticket-vip">VIP</span>' : ''}<strong class="ticket-name">${order.customer} / ${recipe.name}</strong><div class="ticket-recipe">${dots}</div><div class="ticket-progress"><i style="width:${(order.patience / order.maxPatience) * 100}%"></i></div></button>`;
    }).join('') : '<div class="empty-stack">The counter is quiet. For now.</div>';
    ordersEl.querySelectorAll('.ticket').forEach((ticket) => ticket.addEventListener('click', () => selectOrder(Number(ticket.dataset.ticketId))));
  }

  function renderStack(order) {
    if (!order || !order.stack.length) burgerStack.innerHTML = '<div class="empty-stack">The paper is waiting for something beautiful.</div>';
    else burgerStack.innerHTML = order.stack.map((id) => { const item = ingredientById(id); return `<div class="stack-layer ${item.className} ${id === 'bun-bottom' ? 'bun-bottom' : id === 'bun-top' ? 'bun-top' : ''}"><span>${item.short}</span></div>`; }).join('');
    stackCounter.textContent = `${order ? order.stack.length : 0} / ${state.stackLimit} layers`;
  }

  function renderIngredients(order) {
    const next = order ? recipeById(order.recipeId).ingredients[order.stack.length] : '';
    ingredientGrid.innerHTML = INGREDIENTS.map((item, index) => {
      const grillBusy = item.id === 'patty' && !state.grill.some((slot) => slot.status === 'empty');
      const disabled = !state.running || !order || order.stack.length >= state.stackLimit || grillBusy;
      return `<button class="ingredient ${item.id === next ? 'recommended' : ''}" type="button" data-ingredient="${item.id}" ${disabled ? 'disabled' : ''}><span class="ingredient-emoji">${item.emoji}</span><small>${item.label}</small><span class="key">${index + 1}</span></button>`;
    }).join('');
    ingredientGrid.querySelectorAll('.ingredient').forEach((button) => button.addEventListener('click', () => addIngredient(button.dataset.ingredient)));
  }

  function renderGrill() {
    grillSlotsEl.innerHTML = state.grill.map((slot, index) => {
      if (slot.status === 'empty') return `<button class="grill-slot empty" type="button" data-grill-index="${index}"><span class="slot-key">${index + 1}</span>empty</button>`;
      const label = slot.status === 'cooking' ? 'cooking' : slot.status === 'cooked' ? 'collect' : 'burnt';
      return `<button class="grill-slot ${slot.status}" type="button" data-grill-index="${index}"><span class="slot-key">${index + 1}</span><span class="grill-patty"></span><span class="cook-progress"><i style="width:${Math.min(100, (slot.elapsed / (state.cookTime + 2300)) * 100)}%"></i></span><span class="heat-label">${slot.status === 'cooking' ? `${Math.max(0, (state.cookTime - slot.elapsed) / 1000).toFixed(1)}s` : label}</span></button>`;
    }).join('');
    grillSlotsEl.querySelectorAll('.grill-slot').forEach((button) => button.addEventListener('click', () => collectGrill(Number(button.dataset.grillIndex))));
    $('#grillHint').textContent = state.grill.some((slot) => slot.status === 'burnt') ? 'Burnt patties still occupy a slot.' : `${state.grill.filter((slot) => slot.status === 'cooking').length} patty${state.grill.filter((slot) => slot.status === 'cooking').length === 1 ? '' : 'ies'} sizzling.`;
  }

  function renderKitchen() {
    const order = selectedOrder();
    if (!order) {
      currentTicketLabel.textContent = state.running ? 'SELECT A TICKET' : 'KITCHEN CLOSED';
      currentTicketTitle.textContent = state.running ? 'Choose a hungry customer from the queue.' : 'Open the kitchen to start the shift.';
      nextIngredient.textContent = 'The correct stack order will appear here.';
    } else {
      const recipe = recipeById(order.recipeId); const next = recipe.ingredients[order.stack.length];
      currentTicketLabel.textContent = order.vip ? 'VIP TICKET / NO MISTAKES' : `TICKET #${String(order.id).padStart(2, '0')}`;
      currentTicketTitle.textContent = `${order.customer} wants a ${recipe.name}`;
      nextIngredient.textContent = next ? `Next layer: ${ingredientById(next).label}` : 'Stack complete. Send it across the pass.';
    }
    currentTicket.classList.toggle('vip', Boolean(order && order.vip));
    renderStack(order); renderIngredients(order); renderGrill();
    const canServe = Boolean(order && order.stack.length && state.running);
    serveButton.disabled = !canServe;
  }

  function renderManager() {
    const data = DAY_DATA[state.day - 1] || DAY_DATA[DAY_DATA.length - 1];
    $('#shiftLabel').textContent = `NIGHT ${String(state.day).padStart(2, '0')}`;
    $('#dayNumber').textContent = state.day;
    $('#dayModifier').textContent = data.modifier;
    $('#goalTitle').textContent = data.title;
    $('#goalCopy').textContent = state.day === 5 ? 'Grand closing. Every ticket is part of the legend.' : `Serve ${data.goal} burgers to unlock the next station improvement.`;
    $('#dailyGoal').textContent = `${state.servedDay} / ${state.goal}`;
    $('#goalBar').style.width = `${Math.min(100, (state.servedDay / state.goal) * 100)}%`;
    $('#clock').textContent = formatTime(state.timeLeft);
    $('#clockBar').style.width = `${Math.max(0, (state.timeLeft / state.dayDuration) * 100)}%`;
    $('#score').textContent = String(state.score).padStart(5, '0'); $('#cash').textContent = `$${state.cash}`;
    $('#reputation').textContent = `${'♥'.repeat(state.reputation)}${'♡'.repeat(Math.max(0, 3 - state.reputation))}`;
    $('#combo').textContent = `×${state.combo}`; $('#comboHint').textContent = state.combo >= 3 ? 'The counter is on fire.' : 'Fast service builds a tip multiplier.';
    $('#ticketCount').textContent = `${activeOrders().length} / ${state.maxQueue}`;
    $('#upgradeSummary').textContent = state.upgrades.length ? `${state.upgrades.length} installed` : 'none yet';
    $('#upgradeBadges').innerHTML = state.upgrades.length ? state.upgrades.map((id) => { const upgrade = UPGRADE_DEFS.find((candidate) => candidate.id === id); return `<span class="upgrade-badge"><b>${upgrade.icon}</b>${upgrade.name}</span>`; }).join('') : '<span>Start serving to earn improvements.</span>';
  }

  function renderLog() {
    rollLog.innerHTML = state.logs.length ? state.logs.map((entry) => `<div class="log-entry ${entry.tone === 'good' ? 'good' : entry.tone === 'bad' ? 'bad' : ''}"><strong>NIGHT ${String(entry.day).padStart(2, '0')}</strong>${entry.text}</div>`).join('') : '<div class="log-entry">The kitchen log is clean.</div>';
  }

  function renderAll() { renderOrders(); renderKitchen(); renderManager(); renderLog(); }

  function resetGame(showStart = true) {
    state = newState();
    state.grill = Array.from({ length: state.grillSlots }, () => ({ status: 'empty', elapsed: 0 }));
    resultModal.hidden = true; upgradeModal.hidden = true; startModal.hidden = !showStart;
    log('Kitchen powered on. Tickets will appear when the window opens.');
    renderAll();
  }

  function handleKey(event) {
    if (event.key >= '1' && event.key <= '9') {
      const item = INGREDIENTS[Number(event.key) - 1];
      if (item) addIngredient(item.id);
    }
    if (event.code === 'Space' && startModal.hidden && state.running) { event.preventDefault(); serve(); }
    if (event.key === 'Escape') { if (!upgradeModal.hidden) return; if (!resultModal.hidden) resultModal.hidden = true; }
  }

  $('#startGame').addEventListener('click', startService);
  $('#restart').addEventListener('click', () => resetGame(true));
  $('#newRun').addEventListener('click', () => resetGame(true));
  $('#undoLayer').addEventListener('click', removeLast);
  $('#clearStack').addEventListener('click', clearStack);
  $('#serve').addEventListener('click', serve);
  $('#clearLog').addEventListener('click', () => { state.logs = []; renderLog(); });
  soundToggle.addEventListener('click', () => { state.sound = !state.sound; soundToggle.classList.toggle('off', !state.sound); soundToggle.textContent = state.sound ? '♫ SOUND ON' : '♩ SOUND OFF'; soundToggle.setAttribute('aria-pressed', String(state.sound)); if (state.sound) { ensureAudio(); playSound('click'); } });
  document.addEventListener('keydown', handleKey);

  resetGame(true);
  loopId = window.setInterval(tick, 100);
  void loopId;
})();
