/* Shared profession/ride controls; catalogs live in data/professions.js. */
// Drawn, not an emoji: a ring with an exclamation mark, in the stroke weight of the other card marks.
// Drawn on the rating faces' grid (24 units, r 9 circle, 1.8 stroke) so at the same size the two match.
const BETTER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.2v6"/><circle cx="12" cy="16.6" r="1.2" fill="currentColor" stroke="none"/></svg>';
// placeholder: what an empty class reads as. The record page asks (选择兵种); step 3 cards state it (暂无兵种).
function professionMarkup(value, editable, id = '', index = '', queue = false, better = false, placeholder = '选择兵种') {
  const name = window.PROFESSIONS.names.includes(value) ? value : null;
  if (!name && !editable) return '';
  const content = `${name && !id ? `<img src="${imageSrc(`assets/classes/${window.PROFESSIONS.icons[name]}.webp`)}" alt="">` : ''}<span class="${name ? 'game-text' : 'profession-placeholder'}">${name || placeholder}</span>${better ? `<span class="better-mark" role="button" tabindex="0" data-better="${id}" data-better-index="${index}" aria-label="有更好的兵种或配属">${BETTER_ICON}</span>` : ''}`;
  // Record cards are buttons: use a separate keyboard target without nesting buttons.
  return `<span class="profession-field ${editable ? 'can-edit' : ''} ${better ? 'better' : ''}" ${editable ? `role="button" tabindex="0" data-profession data-character="${id}" ${queue ? `data-queue-index="${index}"` : `data-record-index="${index}"`} aria-label="选择兵种，${name || '暂无'}" aria-haspopup="dialog"` : ''}>${content}</span>`;
}

function classAvailable(name) { return window.RiggingActions.classAvailable(state, name); }
function currentProfession(item) { return window.RiggingActions.currentProfession(state, item); }
// With the switch off, unsaved Part 3 choices fall back; saved history stays.

function restoreStoryClasses() {
  if (state.part3 === true) return;
  const locked = name => window.PROFESSIONS.part3Only.has(name);
  for (const [id, name] of Object.entries(state.draftProfessions || {})) {
    if (!locked(name)) continue;
    if (Object.hasOwn(state.draftStoryClasses || {}, id)) state.draftProfessions[id] = state.draftStoryClasses[id];
    else delete state.draftProfessions[id];
    if (state.draftStoryClasses) delete state.draftStoryClasses[id];
  }
  const d = activeRecord;
  if (!d || !locked(d.profession)) return;
  const item = state.roster.find(i => i.id === d.id);
  // An inserted record in Part 3 keeps its Part 3 class, like a saved one.
  if (d.insertBefore !== undefined && recordPart(d)) return;
  const restored = Object.hasOwn(d, 'storyClass') ? d.storyClass
    : d.editIndex !== undefined ? item.records[d.editIndex].profession || null
    : d.insertBefore !== undefined ? window.RiggingActions.newInsertDraft(state, d.id, d.insertBefore, char(d.id).part3Only === true).profession
    : currentProfession(item);
  delete d.storyClass;
  // Editing a record saved with a Part 3 class leaves the draft, and that record's mount, alone.
  if (restored === d.profession) return;
  d.profession = restored;
  d.ride = rememberedRide(d.id, rideKind(restored, d.id), d.rides);
}

function setupProfession(id) {
  return Object.hasOwn(state.draftProfessions || {}, id) ? state.draftProfessions[id] : currentProfession(state.roster.find(item => item.id === id));
}

function setupProfessionContent(id) {
  const name=setupProfession(id);
  return name ? `<img src="${imageSrc(`assets/classes/${window.PROFESSIONS.icons[name]}.webp`)}" alt="" draggable="false"><span class="game-text">${name}</span>` : '<span class="profession-placeholder">选择兵种</span>';
}
function rideKind(profession, id, part3) { return window.RiggingActions.rideKind(state, profession, id, part3); }
function rememberedRide(id, kind, unsaved, part3) { return window.RiggingActions.rememberedRide(state, id, kind, unsaved, part3); }
function rememberRides(id, rides) { window.RiggingActions.rememberRides(state, id, rides); }

function rideText(ride) {
  return ride ? `${window.RIDES.byId[ride.id].name} · 友好LV${ride.level}` : '无配属';
}
function rideIcon(kind, ride) {
  return `<img class="ride-icon ${ride ? '' : 'no-ride'}" src="${imageSrc(`assets/rides/${kind}.webp`)}" alt="" draggable="false">`;
}
// Saved attempts keep their own part; only a new attempt follows the page switch.
function recordPart(d) {
  const item = state.roster.find(item => item.id === d.id), c = char(d.id);
  if (d.queueIndex !== undefined) return window.RiggingSeed.queueRows(state, item, c, d.queueIndex + 1)[d.queueIndex].part3;
  if (d.editIndex !== undefined) return M.recordParts(item, c.part3Only === true)[M.live(item).indexOf(item.records[d.editIndex])];
  if (d.insertBefore !== undefined) return window.RiggingActions.insertionPart(item, window.RiggingActions.insertionIndex(item, d), c.part3Only === true);
  return state.part3 === true || c.part3Only === true;
}
function recordRideMarkup(d) {
  const kind = rideKind(d.profession, d.id, recordPart(d));
  if (!kind) return '';
  const ride = d.ride;
  return `<button class="ride-field" data-ride aria-haspopup="dialog" aria-label="配属，${rideText(ride)}">${rideIcon(kind, ride)}<span class="game-text ${ride ? '' : 'ride-none'}">${ride ? window.RIDES.byId[ride.id].name : '无配属'}</span>${ride ? `<img class="ride-level" src="${imageSrc(`assets/rides/heart-${ride.level}.webp`)}" alt="" draggable="false">` : ''}</button>`;
}
function setupRide(id) {
  return rememberedRide(id, rideKind(setupProfession(id), id), state.draftRides?.[id]);
}
function setupRideButton(id) {
  const kind = rideKind(setupProfession(id), id), ride = setupRide(id);
  return `<button class="setup-ride" data-setup-ride="${id}" aria-haspopup="dialog" aria-label="${char(id).name}配属，${rideText(ride)}" ${kind ? '' : 'hidden'}>${kind ? rideIcon(kind, ride) : ''}${kind && ride ? `<img class="ride-level" src="${imageSrc(`assets/rides/heart-${ride.level}.webp`)}" alt="" draggable="false">` : ''}</button>`;
}
function refreshSetupRide(id) {
  const button = app.querySelector(`[data-setup-ride="${id}"]`);
  if (button) button.outerHTML = setupRideButton(id);
}

// Nothing here reaches the data: onConfirm receives the choice once the player confirms.
function rideDialog(kind, current, onConfirm, onClose, back = false, id = null, stack = null, part3 = state.part3 === true) {
  let chosen = current?.id || '';
  const levels = current ? { [current.id]: current.level } : {};
  const hearts = ride => `<div class="ride-hearts" role="group" aria-label="${ride.name}友好LV">${[1, 2, 3, 4, 5].map(level => `<button data-heart="${level}" aria-label="友好LV${level}"><img src="${imageSrc(`assets/rides/heart-${level}.webp`)}" alt="" draggable="false"></button>`).join('')}</div>`;
  const row = (value, name, icon, extra = '') => `<div class="ride-row" data-ride-row="${value}"><button class="ride-choice">${icon}<span class="game-text">${name}</span></button>${extra}</div>`;
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog ride-picker';
  animateMobilePickerClose(dialog);
  dialog.setAttribute('aria-labelledby', 'ride-title');
  dialog.innerHTML = `<div class="ride-titlebar"><h2 id="ride-title">配属</h2><span class="game-text">友好LV</span></div><div class="ride-list">${row('', '无配属', rideIcon(kind, null))}${window.RiggingActions.rideOptions(state, kind, id, part3).map(ride => row(ride.id, ride.name, rideIcon(kind, ride), hearts(ride))).join('')}</div><div class="profession-footer"><button data-dismiss>${back ? '返回' : '取消'}</button><button class="primary" data-confirm>确定</button></div>`;
  const sync = () => dialog.querySelectorAll('.ride-row').forEach(line => {
    const selected = line.dataset.rideRow === chosen;
    line.classList.toggle('chosen', selected);
    line.querySelector('.ride-choice').setAttribute('aria-pressed', String(selected));
    line.querySelectorAll('[data-heart]').forEach(button => {
      const level = Number(button.dataset.heart), active = selected ? levels[chosen] || 1 : 0;
      button.classList.toggle('lit', level <= active);
      button.setAttribute('aria-pressed', String(level === active));
    });
  });
  dialog.addEventListener('click', e => {
    const line = e.target.closest('[data-ride-row]');
    const heart = e.target.closest('[data-heart]');
    if (heart) { chosen = line.dataset.rideRow; levels[chosen] = Number(heart.dataset.heart); sync(); }
    else if (line) { chosen = line.dataset.rideRow; sync(); }
    else if (e.target.closest('[data-dismiss]')) dialog.close();
    else if (e.target.closest('[data-confirm]')) {
      onConfirm(chosen ? { id: chosen, level: levels[chosen] || 1 } : null);
      if (!stack) dialog.close();
    }
  });
  dialog.addEventListener('close', () => { retireDialog(dialog); onClose(); }, { once: true });
  stack?.add(dialog);
  document.body.append(dialog);
  sync();
  dialog.showModal();
  dialog.querySelector('.ride-row.chosen .ride-choice')?.focus({ preventScroll: true });
}

function openRidePicker(anchor) {
  if (document.querySelector('.ride-picker[open]')) return;
  hideExpectationTip();
  const setupId = anchor.dataset.setupRide || null;
  const draft = setupId ? null : activeRecord;
  const part3 = setupId ? state.part3 === true : recordPart(draft);
  const kind = rideKind(setupId ? setupProfession(setupId) : draft?.profession, setupId || draft?.id, part3);
  if (!kind) return;
  rideDialog(kind, setupId ? setupRide(setupId) : draft.ride, value => {
    if (setupId) {
      state.draftRides ||= {};
      state.draftRides[setupId] = { ...state.draftRides[setupId], [kind]: value };
      refreshSetupRide(setupId);
    } else if (activeRecord === draft) {
      draft.ride = value;
      draft.rides = { ...draft.rides, [kind]: value };
      updateRecordControls();
    }
  }, () => {
    const visible = [...app.querySelectorAll(setupId ? `[data-setup-ride="${setupId}"]` : '[data-ride]')].find(button => button.checkVisibility());
    (anchor.isConnected ? anchor : visible)?.focus({ preventScroll: true });
  }, false, setupId || draft.id, null, part3);
}

function setupProfessionButton(id) {
  return `<button class="profession-setting" data-profession data-setup-profession="${id}" aria-label="设置${char(id).name}兵种" aria-haspopup="dialog">${setupProfessionContent(id)}</button>`;
}

// ids: the people the class is for; only classes every one of them may take are offered.
// The class grid itself, also the 其他选择 sheet's 更改兵种 tab on phones.
function professionTable(selected, mixed, ids, part3) {
  const data = window.PROFESSIONS;
  const available = name => ids.length ? ids.every(id => window.RiggingActions.classAllowed(state, id, name, part3)) : part3 || !data.part3Only.has(name);
  const option = name => `<button class="profession-option" data-class="${name}" aria-pressed="${!mixed && selected === name}"><span class="profession-icon"><img src="${imageSrc(`assets/classes/${data.icons[name]}.webp`)}" alt="" loading="lazy"></span><span class="profession-name">${name}</span></button>`;
  const group = (title, cells, base = false) => `<section class="profession-tier ${base ? 'profession-base' : ''}"><h3>${title}</h3>${cells.map(names => `<div class="profession-options">${names.filter(available).map(option).join('')}</div>`).join('')}</section>`;
  return `<div class="profession-scroll"><div class="profession-table">${group('基础职业', [data.base], true)}${data.rows.map((row, t) => row.flat().some(available) ? group(data.tiers[t], row) : '').join('')}</div></div>`;
}
function professionDialog(selected, mixed, clearable, onChoice, onClose, ids = [], stack = null, part3 = state.part3 === true) {
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog profession-picker';
  animateMobilePickerClose(dialog);
  dialog.setAttribute('aria-labelledby', 'profession-title');
  dialog.innerHTML = `<div class="profession-titlebar"><h2 id="profession-title">更改兵种</h2></div>${professionTable(selected, mixed, ids, part3)}<div class="profession-footer">${clearable ? '<button data-class="">清除兵种</button>' : ''}<button data-dismiss>关闭</button></div>`;
  dialog.addEventListener('click', e => {
    const choice = e.target.closest('[data-class]');
    if (choice) {
      dialog.querySelectorAll('[data-class]').forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
      onChoice(choice.dataset.class || null);
      if (!stack) dialog.close();
    }
    else if (e.target.closest('[data-dismiss]')) dialog.close();
  });
  dialog.addEventListener('close', () => { retireDialog(dialog); onClose(); }, { once: true });
  stack?.add(dialog);
  document.body.append(dialog);
  dialog.showModal();
  (dialog.querySelector('[data-class][aria-pressed="true"]') || dialog.querySelector('.profession-option'))?.focus({ preventScroll: true });
}

function openProfessionPicker(anchor) {
  if (document.querySelector('.profession-picker[open]')) return;
  if (anchor.dataset.character) { openCardClass(anchor); return; }
  const setup = page === 'levels' && (anchor.hasAttribute('data-setup-profession') || anchor.dataset.action === 'batch-profession');
  let setupIds = [];
  if (setup) {
    setupIds = anchor.dataset.setupProfession ? [anchor.dataset.setupProfession] : [...state.selection];
    if (anchor.dataset.action === 'batch-profession') setupIds = setupIds.filter(id => rowSelection.has(id));
  }
  if (setup && !setupIds.length) return;
  const record = activeRecord;
  if (!setup && !record) return;
  const selected = setup ? setupProfession(setupIds[0]) : record.profession;
  const mixed = setup && setupIds.some(id => setupProfession(id) !== selected);
  const data = window.PROFESSIONS;
  const people = setup ? setupIds : [record.id];
  professionDialog(selected, mixed, true, value => {
    if (setup) {
      state.draftProfessions ||= {};
      setupIds.forEach(id => {
        if (data.part3Only.has(value) && !data.part3Only.has(setupProfession(id))) {
          state.draftStoryClasses ||= {};
          state.draftStoryClasses[id] = setupProfession(id);
        }
        state.draftProfessions[id] = value;
      });
      app.querySelectorAll('[data-setup-profession]:not([data-setup-profession=""])').forEach(button => {
        button.innerHTML = setupProfessionContent(button.dataset.setupProfession);
      });
      setupIds.forEach(refreshSetupRide);
      if (setupIds.length > 1) notify(`已为 ${setupIds.length} 位人物${value ? '设置兵种：' + value : '清除兵种'}`);
    } else {
      const part3 = recordPart(record), nextKind = rideKind(value, record.id, part3);
      // A mount stays with its kind: switching kinds brings back what that kind last used.
      if (data.part3Only.has(value) && !data.part3Only.has(record.profession)) record.storyClass = record.profession;
      const nextRide = nextKind === rideKind(record.profession, record.id, part3) ? record.ride || null : rememberedRide(record.id, nextKind, record.rides, part3);
      record.profession = value;
      record.ride = nextRide;
      updateRecordControls();
    }
  }, () => {
    const target = anchor.isConnected ? anchor : app.querySelector('.stat-heading [data-profession]');
    target?.focus({ preventScroll: true });
  }, people);
}

// What a card's class field stands for: a saved record, or a forecast row.
function cardClass(anchor) {
  const item = state.roster.find(i => i.id === anchor.dataset.character);
  if (!item) return null;
  if (anchor.dataset.queueIndex !== undefined) {
    const index = Number(anchor.dataset.queueIndex);
    if (!window.RiggingSeed.ready()) return null;
    const row = window.RiggingSeed.queueRows(state, item, char(item.id), index + 1)[index];
    return row ? { item, index, queued: true, part3: row.part3, profession: row.profession ?? null, ride: row.ride ?? null } : null;
  }
  const record = item.records[Number(anchor.dataset.recordIndex)];
  // The class the card shows (第1-2部 shows the class before a Part 3 one), so the tip and pickers match the card.
  return record ? { item, record, queued: false, part3: M.recordParts(item, char(item.id).part3Only === true)[M.live(item).indexOf(record)], ...window.RiggingActions.shownClass(state, item, record) } : null;
}
function cardClassTip(anchor) {
  const card = cardClass(anchor), name = card?.profession;
  if (!name || !window.PROFESSIONS.names.includes(name)) return '<p class="rule-default">未设置兵种</p>';
  const kind = rideKind(name, card.item.id, card.part3), ride = card.ride;
  // Each row starts its own step: the class row is the same as clicking the field, the ride row goes straight to 配属.
  // With a better choice marked, a button below opens the same choices as the mark.
  // Mouse only; the keyboard reaches all of these through the field, the mark and their dialogs.
  return `<div class="class-tip"><button type="button" class="class-tip-row" data-tip-step="profession" tabindex="-1"><img src="${imageSrc(`assets/classes/${window.PROFESSIONS.icons[name]}.webp`)}" alt="" draggable="false"><span class="game-text">${name}</span></button>${kind ? `<button type="button" class="class-tip-row" data-tip-step="ride" tabindex="-1">${rideIcon(kind, ride)}<span class="game-text">${ride ? window.RIDES.byId[ride.id].name : '无配属'}</span>${ride ? `<img class="ride-level" src="${imageSrc(`assets/rides/heart-${ride.level}.webp`)}" alt="友好LV${ride.level}" draggable="false">` : ''}</button>` : ''}${anchor.querySelector('[data-better]') ? `<button type="button" class="class-tip-more" data-tip-step="better" tabindex="-1">${BETTER_ICON}查看其他选择</button>` : ''}</div>`;
}
function cardClassScopeDialog(subject, stack = null) {
  // Lit cells show which levels the change reaches, in place of a description.
  const reach = lit => `<span class="class-scope-reach" aria-hidden="true">${[0, 1, 2, 3].map(cell => `<i class="${cell < lit ? 'lit' : ''}"></i>`).join('')}</span>`;
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog class-scope-dialog';
    if (stack) {
      dialog.classList.add('picker-stack-scope');
      animateMobilePickerClose(dialog);
      stack.add(dialog);
    }
    dialog.setAttribute('aria-labelledby', 'class-scope-title');
    dialog.innerHTML = `<h2 id="class-scope-title">本次${subject}改动的生效范围</h2><form method="dialog"><div class="class-scope-options"><button class="class-scope-option" value="once" autofocus>${reach(1)}<span>仅限本次</span></button><button class="class-scope-option" value="later">${reach(4)}<span>今后沿用</span></button></div><div class="class-scope-actions"><button value="back">返回</button></div></form>`;
    if (stack) dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const value = event.submitter?.value;
      if (value === 'once' || value === 'later') resolve(value);
      else dialog.close('back');
    });
    dialog.addEventListener('close', () => {
      retireDialog(dialog);
      resolve(dialog.returnValue);
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}
// The classes a card's picker offers: Part 3 ones only for a Part 3 forecast row (or any saved record in Part 3).
const cardClassPart3 = card => state.part3 === true && (!card.queued || card.part3);
/* After a class is picked for a card: its ride when it has one, then the scope, then the change is applied. Shared by the
   card's class picker and the 其他选择 sheet's 更改兵种 tab; every step stacks on the given picker stack. */
function cardClassFlow(anchor, card, stack, fromRide = false) {
  const { item } = card, id = item.id;
  const refocus = () => (anchor.isConnected ? anchor : null)?.focus({ preventScroll: true });
  let profession = card.profession, ride = card.ride;
  const finish = async (scope, reapplyProfession = false) => {
    await stack.closeAll();
    if (scope === 'once' || scope === 'later') {
      const choice = { profession, ride, reapplyProfession };
      if (card.queued) window.RiggingSeed.applyRowClass(state, item, char(id), card.index, choice, scope);
      else window.RiggingActions.applyRecordClass(state, item, card.record, choice, scope);
      const rail = anchor.closest('.records');
      if (rail) railState(rail).extending = true;
      renderSummary();
      refreshRecordRails();
    }
    refocus();
  };
  const showScope = () => {
    const classChanged = profession !== card.profession;
    const sameRide = JSON.stringify(ride) === JSON.stringify(card.ride);
    const reapplyProfession = !classChanged && sameRide;
    if (reapplyProfession && fromRide) { void finish(); return; }
    const rideChanged = Boolean(rideKind(profession, id, card.part3)) && !sameRide;
    void cardClassScopeDialog(classChanged && rideChanged ? '兵种及配属' : rideChanged ? '配属' : '兵种', stack).then(scope => {
      if (scope === 'later') void finish(scope, reapplyProfession);
      else if (scope === 'once') void finish(reapplyProfession ? undefined : scope);
    });
  };
  const showRide = () => {
    rideDialog(rideKind(profession, id, card.part3), ride, value => { ride = value; showScope(); }, () => {
      if (fromRide && !stack.closing) refocus();
    }, true, id, stack, card.part3);
  };
  const pick = chosen => {
    if (rideKind(chosen, id, card.part3) !== rideKind(profession, id, card.part3)) ride = rememberedRide(id, rideKind(chosen, id, card.part3), undefined, card.part3);
    profession = chosen;
    if (rideKind(profession, id, card.part3)) showRide();
    else { ride = null; showScope(); }
  };
  return { pick, showRide, refocus };
}
function openCardClass(anchor, start = 'profession') {
  hideExpectationTip();
  const card = cardClass(anchor);
  if (!card) return;
  const stack = createPickerStack();
  // Started from the ride, backing out of the ride leaves the flow instead of opening the class list.
  const fromRide = start === 'ride' && Boolean(rideKind(card.profession, card.item.id, card.part3));
  const flow = cardClassFlow(anchor, card, stack, fromRide);
  if (fromRide) flow.showRide();
  else professionDialog(card.profession, false, !card.item.seed, flow.pick, () => { if (!stack.closing) flow.refocus(); }, [card.item.id], stack, cardClassPart3(card));
}

/* What a forecast row could get instead, grouped by class. Rides sit under their class, and the
   friendship levels that give the same result share one line. */
function rideLevelText(levels) {
  if (levels.length === 5) return '';
  const sorted = [...levels].sort((a, b) => a - b), first = sorted[0], last = sorted.at(-1);
  if (sorted.length === 1) return ` 友好LV${first}`;
  return last - first === sorted.length - 1 ? ` 友好LV${first}–${last}` : ` 友好LV${sorted.join('、')}`;
}
// Every ride at every friendship level gives this result, so the class alone decides it: one 任意配属 line.
const anyRide = (kind, rides, id, part3) => rides.filter(Boolean).length === window.RiggingActions.rideOptions(state, kind, id, part3).length * 5;
/* A second copy of a unique ride turns into its twin (the game's 重複変換); the two grow alike, so when
   both give the result at the same levels they share the original's line. */
const RIDE_TWINS = { 'RID_ロシナンの仔': 'RID_ロシナン', 'RID_ブーケパラスの仔': 'RID_ブーケパラス' };
function rideEntries(rides) {
  const byRide = new Map();
  for (const ride of rides) {
    const key = ride ? ride.id : '';
    if (!byRide.has(key)) byRide.set(key, { id: key, name: key ? window.RIDES.byId[key].name : '无配属', levels: [] });
    byRide.get(key).levels.push(ride ? ride.level : 0);
  }
  for (const [twin, base] of Object.entries(RIDE_TWINS)) {
    const a = byRide.get(base), b = byRide.get(twin);
    if (!a || !b || [...a.levels].sort().join() !== [...b.levels].sort().join()) continue;
    byRide.delete(twin);
  }
  return [...byRide.values()];
}
function betterRideText(rides) {
  return rideEntries(rides).map(entry => entry.id ? `${entry.name}${rideLevelText(entry.levels)}` : '无配属').join('、');
}
// One line per ride with its icon; every friendship level that gives this result shows its heart, right after the name.
const heartIcon = level => `<img class="ride-level" src="${imageSrc(`assets/rides/heart-${level}.webp`)}" alt="友好LV${level}" draggable="false">`;
const heartRange = levels => [...levels].sort((a, b) => a - b).map(heartIcon).join('');
// Each line is a ride the user can pick: its name, then one button per friendship level that gives the result.
// data-ride is the ride id, '' for 无配属 and '*' for 任意配属.
function betterRideLines(kind, rides, id, part3) {
  const name = (id, label, icon) => `<button type="button" class="better-ride-name" tabindex="-1">${icon}<span>${label}</span></button>`;
  if (anyRide(kind, rides, id, part3)) return `<span class="better-ride" data-ride="*">${name('*', '任意配属', rideIcon(kind, {}))}</span>`;
  return rideEntries(rides).map(({ id, name: label, levels }) => `<span class="better-ride" data-ride="${id}">${name(id, label, rideIcon(kind, id ? { id, level: levels[0] } : null))}${id ? `<span class="better-hearts">${[...levels].sort((a, b) => a - b).map(level => `<button type="button" class="better-heart" data-level="${level}" tabindex="-1" aria-label="${label} 友好LV${level}">${heartIcon(level)}</button>`).join('')}</span>` : ''}</span>`).join('');
}
// Results with the same stats share one card, listing every class (with its rides) that gives them.
function betterGroups(choices) {
  const points = outcome => outcome.stats.length + outcome.plus2.length;
  const byResult = new Map();
  for (const choice of choices) {
    const key = JSON.stringify([choice.stats, choice.plus2]);
    if (!byResult.has(key)) byResult.set(key, { stats: choice.stats, plus2: choice.plus2, happy: choice.happy, classes: new Map() });
    const classes = byResult.get(key).classes;
    if (!classes.has(choice.profession)) classes.set(choice.profession, []);
    classes.get(choice.profession).push(choice.ride);
  }
  return [...byResult.values()].map(result => ({ ...result, classes: [...result.classes].map(([profession, rides]) => ({ profession, rides })) }))
    .sort((a, b) => points(b) - points(a) || Number(b.happy) - Number(a.happy) || b.classes.length - a.classes.length);
}
// A small copy of the level-up page's stat board: same two columns, same lit cells.
// Against a base (the current row), a stat that grows more is marked up and one that grows less is marked down.
function miniStats(stats, plus2, base = null) {
  const amount = (s, p, stat) => p.includes(stat) ? 2 : s.includes(stat) ? 1 : 0;
  return `<span class="mini-stats" aria-hidden="true">${STATS.map((stat, i) => {
    const value = amount(stats, plus2, stat), diff = base ? value - amount(base.stats, base.plus2, stat) : 0;
    const text = value ? `+${value}` : diff < 0 ? `${diff}` : '—';
    return `<span class="mini-stat ${value ? 'active' : ''} ${diff > 0 ? 'more' : diff < 0 ? 'less' : ''}" style="--row:${i < 5 ? i + 1 : i - 3};--col:${i < 5 ? 1 : 2}"><span>${stat}</span><b>${text}</b></span>`;
  }).join('')}</span>`;
}
/* The current row on the left, the other results to the right, best first. Each result is a stat card with
   a box beside it listing the classes that give it and their rides. The layout (layoutBetter) keeps every
   stat card in view without scrolling the dialog; only a class box that cannot fit scrolls inside itself. */
const TIER_LABELS = ['基础', '初级', '中级', '上级', '最上级', '神将'];
// The phone pick button's arrow, shared by 其他选择 and 考试推荐.
const PICK_CHEVRON = '<svg class="exam-pick-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// What a phone tier button shows: 到 and the highest tier kept.
// 兵种范围's two stops, narrowest first like the tiers: the value is 0 for 已解锁 and 1 for 全部 (which contains it).
const SCOPE_STOPS = ['已解锁', '全部'];
const tierPickValue = cap => `<span class="exam-tier-prefix">到</span><span class="exam-tier-name">${TIER_LABELS[cap]}</span>`;
/* Phones: the tier cap as one wheel in a bottom sheet, as 考试推荐's 阶级; with `scope` (0 已解锁, 1 全部) the 兵种范围
   wheel stands beside it. The wheels only pick; 完成 applies them, and closing any other way leaves the filter as it was. */
function openTierSheet({ stack, title, highest, cap, scope, apply, button }) {
  const sheet = document.createElement('dialog');
  sheet.className = 'app-dialog ride-picker exam-wheel-sheet';
  animateMobilePickerClose(sheet);
  stack.add(sheet);
  sheet.setAttribute('aria-labelledby', 'tier-sheet-title');
  sheet.innerHTML = `<div class="ride-titlebar"><h2 id="tier-sheet-title">${scope === undefined ? title : '筛选'}</h2></div><div class="exam-wheels">${scope === undefined ? '' : wheelMarkup('scope', '兵种范围', SCOPE_STOPS.map((label, value) => ({ value, label })), scope)}${wheelMarkup('tier', title, TIER_LABELS.slice(0, highest + 1).map((label, t) => ({ value: t, label })), cap, scope !== undefined)}<span class="wheel-band" aria-hidden="true"></span></div><div class="profession-footer"><button type="button" class="primary" data-done>完成</button></div>`;
  const wheel = sheet.querySelector('.wheel[data-wheel="tier"]'), scopeWheel = sheet.querySelector('.wheel[data-wheel="scope"]');
  let picked = cap, pickedScope = scope, done = false;
  const control = wireWheel(wheel, { settle: value => { picked = value; } });
  const scopeControl = scopeWheel && wireWheel(scopeWheel, { settle: value => { pickedScope = value; } });
  sheet.addEventListener('click', e => { if (e.target.closest('[data-done]')) { done = true; sheet.close(); } });
  sheet.addEventListener('close', () => {
    retireDialog(sheet);
    if (done && (picked !== cap || pickedScope !== scope)) apply(picked, pickedScope);
    if (!stack.closing && !UI_MEDIA.coarseInput.matches) button?.focus({ preventScroll: true });
  }, { once: true });
  document.body.append(sheet);
  sheet.showModal();
  control.go(cap, false); scopeControl?.go(scope, false);
  if (UI_MEDIA.coarseInput.matches) { sheet.tabIndex = -1; sheet.style.outline = 'none'; sheet.focus({ preventScroll: true }); }
  else (scopeWheel || wheel).focus({ preventScroll: true });
}
// The vertical tier slider's pointer and keyboard handling, shared by 其他选择 and 考试推荐.
function wireTierSlider(track, highest, getCap, setCap) {
  const stops = highest + 1;
  const stopAt = y => { const box = track.getBoundingClientRect(); return highest - Math.round((y - box.top) / box.height * stops - .5); };
  let dragging = false;
  track.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    // Focus for the arrow keys; the ring only shows in keyboard mode (styles.css), which this press leaves.
    e.preventDefault(); track.focus({ preventScroll: true });
    dragging = true; track.setPointerCapture(e.pointerId); track.classList.add('tier-dragging');
    const next = stopAt(e.clientY); if (next !== getCap()) setCap(next);
  });
  track.addEventListener('pointermove', e => { if (!dragging) return; const next = stopAt(e.clientY); if (next !== getCap()) setCap(next); });
  const release = () => { dragging = false; track.classList.remove('tier-dragging'); };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  track.addEventListener('keydown', e => {
    const cap = getCap(), next = { ArrowUp: cap + 1, ArrowRight: cap + 1, ArrowDown: cap - 1, ArrowLeft: cap - 1, Home: 0, End: highest, PageUp: highest, PageDown: 0 }[e.key];
    if (next === undefined) return;
    e.preventDefault(); e.stopPropagation();
    if (Math.max(0, Math.min(highest, next)) !== cap) setCap(next);
  });
}
/* Phones (.better-mobile): the 其他选择 and 考试推荐 sheets title themselves with two tabs, like a browser's. The selected
   tab shows the full title, the other a four-character name; the two never swap places. Desktop keeps its h2. */
const sheetTabs = (tabs, active) => `<div class="sheet-tabs" role="tablist">${tabs.map(tab => `<button type="button" role="tab" class="sheet-tab" data-tab="${tab.id}" aria-selected="${tab.id === active}"><span class="sheet-tab-full">${tab.full}</span><span class="sheet-tab-short">${tab.short}</span></button>`).join('')}</div>`;
function selectSheetTab(dialog, id) {
  for (const tab of dialog.querySelectorAll('.sheet-tab')) tab.setAttribute('aria-selected', String(tab.dataset.tab === id));
}
/* A tab's content change: the sheet eases to its new height (EXAM_RESIZE) while the parts shown() gives fade in, from
   partly visible so it never goes blank. The desktop dialog keeps its size and only fades. */
function switchSheetView(dialog, change, shown) {
  if (!motionAllowed()) { change(); return; }
  if (!dialog.classList.contains('better-mobile')) {
    change();
    playOncePainted(shown().map(node => node.animate({ opacity: [.3, 1] }, { duration: MOTION.medium, easing: 'ease-out' })));
    return;
  }
  const from = dialog.getBoundingClientRect().height;
  dialog.getAnimations().forEach(animation => { if (animation.id === 'sheet-view') animation.cancel(); });
  change();
  const to = dialog.getBoundingClientRect().height;
  const animations = shown().map(node => node.animate([{ opacity: .3 }, {}], { duration: MOTION.base, easing: 'ease-out' }));
  if (Math.abs(to - from) > 1) animations.push(dialog.animate([{ height: `${from}px` }, { height: `${to}px` }], { ...EXAM_RESIZE, id: 'sheet-view' }));
  playOncePainted(animations);
}
/* change (phones): the 更改兵种 tab, { full: its title, table: the class grid's markup, start: stack => the card's class
   flow (cardClassFlow) }. The grid is written on the first visit only, so opening costs nothing more. */
function betterDialog(title, current, groups, change = null) {
  return new Promise(resolve => {
    const options = [];
    const icon = name => `<img src="${imageSrc(`assets/classes/${window.PROFESSIONS.icons[name]}.webp`)}" alt="" draggable="false">`;
    const points = outcome => outcome.stats.length + outcome.plus2.length;
    const card = (outcome, base, choice = '') => `<span class="better-card"${choice}><b class="better-gain">+${points(outcome)}</b>${miniStats(outcome.stats, outcome.plus2, base)}</span>`;
    const classLine = name => `<span class="better-class">${icon(name)}<span class="game-text">${name}</span></span>`;
    // One stats card per result; beside it a box listing each class that gives it, with that class's rides
    // under its name. Each class entry is its own choice; with a single class the card picks it too.
    /* Phones hide the ride lines (.better-mobile) and ask for the ride in a sheet, so they are written only when a
       class is tapped there, or when the window widens to the desktop layout. Their box is there from the start. */
    const rideLines = new Map(), lazyRides = !UI_MEDIA.wideRecordRow.matches;
    const fillRides = entry => {
      const make = rideLines.get(entry.dataset.choice);
      if (!make) return;
      rideLines.delete(entry.dataset.choice);
      entry.querySelector('.better-rides').innerHTML = make();
    };
    const unit = result => {
      const rows = result.classes.map(entry => {
        options.push({ profession: entry.profession, outcome: { stats: result.stats, plus2: result.plus2, happy: result.happy, rides: entry.rides } });
        return { ...entry, index: options.length - 1, kind: rideKind(entry.profession, current.id, current.part3) };
      });
      const label = row => `${row.profession}${row.kind ? '，' + (anyRide(row.kind, row.rides, current.id, current.part3) ? '任意配属' : betterRideText(row.rides)) : ''}，提升 ${points(result)} 点：${result.stats.join('、')}`;
      const rides = row => {
        const make = () => betterRideLines(row.kind, row.rides, current.id, current.part3);
        if (!lazyRides) return make();
        rideLines.set(String(row.index), make);
        return '';
      };
      const entries = rows.map(row => `<div class="better-entry" data-choice="${row.index}"><button type="button" class="better-class-pick better-option" aria-label="${label(row)}">${classLine(row.profession)}</button>${row.kind ? `<span class="better-pick">选一个配属和友好LV</span><span class="better-rides">${rides(row)}</span>` : ''}</div>`).join('');
      return `<div class="better-node">${card(result, current, rows.length === 1 ? ` data-choice="${rows[0].index}"` : '')}<span class="better-ridebox">${entries}</span></div>`;
    };
    const kind = rideKind(current.profession, current.id, current.part3);
    const currentRide = kind ? `<span class="better-rides"><span class="better-ride">${rideIcon(kind, current.ride)}<span>${current.ride ? window.RIDES.byId[current.ride.id].name : '无配属'}</span>${current.ride ? `<span class="better-hearts">${heartIcon(current.ride.level)}</span>` : ''}</span></span>` : '';
    // Built like the other cards; the two sides are told apart only by their captions.
    /* A vertical stepped slider caps the class tier of the results shown (基础 at the bottom; Part 1-2 goes up
       to 上级, Part 3 on to 最上级 and 神将). It only hides results already listed, never adds any. */
    const data = window.PROFESSIONS, highest = current.part3 ? 5 : 3;
    const tierOf = name => data.base.includes(name) ? 0 : 1 + data.rows.findIndex(row => row.flat().includes(name));
    const stops = Array.from({ length: highest + 1 }, (_, i) => highest - i);
    // Shown only when it can change something: the results span at least two tiers.
    const filterable = new Set(groups.flatMap(result => result.classes.map(entry => tierOf(entry.profession)))).size > 1;
    // How many result cards each stop keeps: a card stays while any of its classes is within the cap.
    /* 兵种范围: a person with a marked class may narrow the results to the classes they have unlocked; the filter
       then counts and shows only those. It starts at the toolbar's 兵种范围 (current.unlockedOnly). */
    const marked = current.marked === true, filtered = filterable || marked;
    let unlockedOnly = marked && current.unlockedOnly === true;
    const kept = (tier, only = unlockedOnly) => groups.filter(result => result.classes.some(entry => tierOf(entry.profession) <= tier && (!only || current.unlocked(entry.profession)))).length;
    // 全部 on top, as the widest tier is, so both sliders read the same way: what is shown is what lies below the knob.
    const scopeSlider = !marked ? '' : `<div class="tier-slider scope-slider" role="slider" tabindex="0" aria-label="兵种范围" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="1" style="--stops:2"><span class="tier-track"><span class="tier-fill"></span></span>${[1, 0].map(stop => `<span class="tier-stop" data-tier="${stop}"><i></i><span>${SCOPE_STOPS[stop]}</span><small class="tier-count" aria-hidden="true"></small></span>`).join('')}<span class="tier-thumb"></span></div>`;
    const slider = !filtered ? '' : `<div class="tier-filter"><h3 class="better-caption" id="tier-caption">筛选</h3><div class="tier-slider" role="slider" tabindex="0" aria-labelledby="tier-caption" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${highest}" style="--stops:${stops.length}"><span class="tier-track"><span class="tier-fill"></span></span>${stops.map(tier => `<span class="tier-stop" data-tier="${tier}"><i></i><span>${TIER_LABELS[tier]}</span><small class="tier-count" aria-hidden="true">${kept(tier)}</small></span>`).join('')}<span class="tier-thumb"></span></div>${scopeSlider}</div>`;
    // Phones: the same filter as 考试推荐's 阶级 button, under the current class's box (not inside it).
    const mobileFilter = !filtered ? '' : `<div class="better-mobile-filter"><span>筛选</span><button type="button" class="exam-pick${marked ? ' has-scope' : ''}" data-pick="tier" aria-haspopup="dialog"><span class="exam-pick-text"><span class="exam-pick-label">阶级</span>${marked ? '<span class="exam-pick-scope" data-pick-value="scope"></span>' : ''}<span class="exam-pick-value" data-pick-value="tier"></span></span>${PICK_CHEVRON}</button></div>`;
    const root = `<section class="better-side-current"><h3 class="better-caption">当前</h3><div class="better-node better-root">${card(current, null)}<span class="better-ridebox"><span class="better-entry">${current.profession ? classLine(current.profession) : ''}${currentRide}</span></span>${mobileFilter}</div>${slider}</section>`;
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog better-dialog';
    animateMobilePickerClose(dialog);
    const stack = createPickerStack();
    stack.add(dialog);
    dialog.setAttribute('aria-labelledby', 'better-title');
    const tabs = change ? sheetTabs([{ id: 'others', full: title, short: '其他选择' }, { id: 'change', full: change.full, short: '更改兵种' }], 'others') : '';
    dialog.innerHTML = `<header${change ? ' class="has-tabs"' : ''}><h2 id="better-title">${title}</h2>${tabs}</header><div class="better-map">${root}<section class="better-side-others"><h3 class="better-caption">其他选择</h3><div class="better-branches"><div class="better-branch">${groups.map(unit).join('')}</div></div></section></div>${change ? '<div class="better-change" role="tabpanel" hidden></div>' : ''}<footer class="better-actions"><button data-dismiss>关闭</button></footer>`;
    const map = dialog.querySelector('.better-map'), changePanel = dialog.querySelector('.better-change');
    if (change) dialog.classList.add('sheet-tabbed');
    let tab = 'others', changeFlow = null;
    const showTab = id => {
      if (id === tab || !changePanel) return;
      tab = id;
      switchSheetView(dialog, () => {
        if (id === 'change' && !changePanel.firstChild) changePanel.innerHTML = change.table();
        map.hidden = id !== 'others';
        changePanel.hidden = id !== 'change';
        selectSheetTab(dialog, id);
      }, () => [id === 'change' ? changePanel : map]);
    };
    let chosen;
    // Pointing at a class lights its line, its rides and the card around them.
    const light = index => {
      for (const node of dialog.querySelectorAll('.hot')) node.classList.remove('hot');
      if (index === undefined) return;
      for (const node of dialog.querySelectorAll(`[data-choice="${index}"]`)) {
        node.classList.add('hot');
        node.closest('.better-node')?.querySelectorAll('.better-card,.better-ridebox').forEach(box => box.classList.add('hot'));
      }
    };
    dialog.addEventListener('pointerover', e => light(e.target.closest('[data-choice]')?.dataset.choice));
    dialog.addEventListener('pointerleave', () => light());
    dialog.addEventListener('focusin', e => light(e.target.closest('[data-choice]')?.dataset.choice));
    /* The pick goes down to one ride at one friendship level. A class with a single possibility is taken at
       once; otherwise it stays open with its rides lit until the user clicks a heart (or a ride that has
       only one level). 任意配属 keeps the ride in use, 无配属 takes none. */
    const choose = (index, ride) => {
      chosen = { ...options[Number(index)], ride };
      void stack.closeAll();
    };
    const track = dialog.querySelector('.tier-slider'), scopeTrack = dialog.querySelector('.scope-slider');
    // Starts at the toolbar's 推荐 stop; moving it here changes this dialog only.
    let cap = filtered ? Math.min(current.cap ?? highest, highest) : highest;
    const setCap = (value, relayout = true) => {
      if (!track) return;
      const before = relayout ? betterSnapshot(dialog) : null;
      cap = Math.max(0, Math.min(highest, value));
      const pickValue = dialog.querySelector('.better-mobile-filter [data-pick-value="tier"]');
      if (pickValue) pickValue.innerHTML = tierPickValue(cap);
      const pickScope = dialog.querySelector('.better-mobile-filter [data-pick-value="scope"]');
      if (pickScope) pickScope.textContent = SCOPE_STOPS[unlockedOnly ? 0 : 1];
      track.style.setProperty('--at', String(highest - cap));
      track.setAttribute('aria-valuenow', String(cap));
      track.setAttribute('aria-valuetext', cap === highest ? `全部（到${TIER_LABELS[cap]}职业）` : `到${TIER_LABELS[cap]}职业为止`);
      for (const stop of track.querySelectorAll('.tier-stop')) {
        stop.classList.toggle('in', Number(stop.dataset.tier) <= cap);
        stop.querySelector('.tier-count').textContent = kept(Number(stop.dataset.tier));
      }
      if (scopeTrack) {
        const value = unlockedOnly ? 0 : 1;
        scopeTrack.style.setProperty('--at', String(1 - value));
        scopeTrack.setAttribute('aria-valuenow', String(value));
        scopeTrack.setAttribute('aria-valuetext', SCOPE_STOPS[value]);
        for (const stop of scopeTrack.querySelectorAll('.tier-stop')) {
          stop.classList.toggle('in', Number(stop.dataset.tier) <= value);
          // What each scope would keep at the current tier.
          stop.querySelector('.tier-count').textContent = kept(cap, stop.dataset.tier === '0');
        }
      }
      // Cards filtered out leave the page, so go through every stored card, not what the page holds now.
      for (const node of dialog.betterNodes) {
        for (const entry of node.querySelectorAll('.better-entry[data-choice]')) {
          const name = options[Number(entry.dataset.choice)].profession;
          entry.hidden = tierOf(name) > cap || (unlockedOnly && !current.unlocked(name));
        }
        node.hidden = !node.querySelector('.better-entry[data-choice]:not([hidden])');
      }
      if (relayout) { pinned = null; animateBetter(dialog, before); }
    };
    dialog.querySelector('.better-mobile-filter .exam-pick')?.addEventListener('click', e => openTierSheet({ stack, title: '阶级', highest, cap, scope: marked ? (unlockedOnly ? 0 : 1) : undefined, button: e.currentTarget,
      apply: (value, scope) => { if (scope !== undefined) unlockedOnly = scope === 0; setCap(value); } }));
    if (scopeTrack) wireTierSlider(scopeTrack, 1, () => unlockedOnly ? 0 : 1, value => { unlockedOnly = value === 0; setCap(cap); });
    if (track) wireTierSlider(track, highest, () => cap, setCap);
    /* Compact layout (layoutBetter): a card's class box floats beside it, inside the dialog, while the card
       or its box is pointed at or focused; a click on the card pins it so the pointer can travel there. */
    let pinned = null, hideTimer = 0;
    const compact = () => dialog.classList.contains('better-compact');
    const float = node => {
      clearTimeout(hideTimer);
      for (const box of dialog.querySelectorAll('.better-ridebox.floating')) if (box.parentElement !== node) box.classList.remove('floating');
      if (!node || !compact()) return;
      const box = node.querySelector('.better-ridebox'), frame = dialog.getBoundingClientRect(), cardBox = node.querySelector('.better-card').getBoundingClientRect();
      box.style.maxHeight = `${Math.floor(frame.height - 24)}px`;
      box.classList.add('floating');
      const width = box.offsetWidth, height = box.offsetHeight;
      let left = cardBox.right - frame.left + 6;
      if (left + width > frame.width - 12) left = cardBox.left - frame.left - 6 - width;
      box.style.left = `${Math.max(12, left)}px`;
      box.style.top = `${Math.max(12, Math.min(cardBox.top - frame.top, frame.height - 12 - height))}px`;
      box.classList.toggle('scrolls', box.scrollHeight > box.clientHeight + 1);
    };
    const floatingNode = target => compact() ? target.closest('.better-side-others .better-node') : null;
    dialog.addEventListener('pointerover', e => { const node = floatingNode(e.target); if (node) float(node); });
    dialog.addEventListener('pointerout', e => {
      const node = floatingNode(e.target);
      if (node && !node.contains(e.relatedTarget)) { clearTimeout(hideTimer); hideTimer = setTimeout(() => float(pinned), 200); }
    });
    dialog.addEventListener('focusin', e => { const node = floatingNode(e.target); if (node) float(node); });
    dialog.addEventListener('keydown', e => {
      const card = compact() && e.target.closest('.better-side-others .better-card');
      if (!card || !['Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      pinned = card.closest('.better-node'); float(pinned);
      pinned.querySelector('.better-ridebox button')?.focus({ preventScroll: true });
    });
    const select = (entry, line) => {
      for (const node of dialog.querySelectorAll('.selected')) node.classList.remove('selected');
      entry.classList.add('selected');
      entry.closest('.better-node').querySelectorAll('.better-card,.better-ridebox').forEach(box => box.classList.add('selected'));
      line?.classList.add('selected');
      for (const button of entry.querySelectorAll('.better-ride-name,.better-heart')) button.tabIndex = 0;
      (line?.querySelector('.better-heart') || entry.querySelector('.better-ride-name'))?.focus({ preventScroll: true });
    };
    const pickLine = (entry, line) => {
      const id = line.dataset.ride, hearts = line.querySelectorAll('[data-level]');
      if (id === '*') choose(entry.dataset.choice, undefined);
      else if (id === '') choose(entry.dataset.choice, null);
      else if (hearts.length === 1) choose(entry.dataset.choice, { id, level: Number(hearts[0].dataset.level) });
      else select(entry, line);
    };
    /* Phones: a class with rides opens its own sheet to pick one ride at one friendship level; a class that
       takes none (or keeps any ride) is taken at once. Each ride shows its five friendship slots in place,
       only the levels that give this result filled in; the ride in use comes first. */
    const rideSheet = entry => {
      const index = entry.dataset.choice, option = options[Number(index)], kind = rideKind(option.profession, current.id, current.part3);
      const used = current.ride?.id;
      // 任意配属 (every ride at every level gives this result) still asks which ride: 无配属 and each ride, all five levels.
      const all = [1, 2, 3, 4, 5];
      const lines = entry.querySelector('.better-ride[data-ride="*"]')
        ? [{ id: '', levels: [] }, ...window.RiggingActions.rideOptions(state, kind, current.id, current.part3).map(ride => ({ id: ride.id, levels: all }))]
        : [...entry.querySelectorAll('.better-ride[data-ride]')].map(line => ({ id: line.dataset.ride, levels: [...line.querySelectorAll('[data-level]')].map(heart => Number(heart.dataset.level)) }));
      lines.sort((a, b) => (b.id === used) - (a.id === used));
      const rows = lines.map(line => {
        const id = line.id, name = id ? window.RIDES.byId[id].name : '无配属';
        const levels = new Set(line.levels);
        const hearts = id ? `<div class="ride-hearts" role="group" aria-label="${name}友好LV">${[1, 2, 3, 4, 5].map(level => levels.has(level)
          ? `<button type="button" class="lit" data-heart="${level}" aria-label="${name} 友好LV${level}"><img src="${imageSrc(`assets/rides/heart-${level}.webp`)}" alt="" draggable="false"></button>`
          : '<span class="ride-heart-slot" aria-hidden="true"></span>').join('')}</div>` : '';
        return `<div class="ride-row${id && id === used ? ' current' : ''}" data-ride-row="${id}"><button type="button" class="ride-choice"${id && levels.size > 1 ? ' tabindex="-1"' : ''}>${rideIcon(kind, id ? { id } : null)}<span class="game-text">${name}</span>${id && id === used ? '<small class="ride-current">当前</small>' : ''}</button>${hearts}</div>`;
      });
      const sheet = document.createElement('dialog');
      sheet.className = 'app-dialog ride-picker better-ride-sheet';
      animateMobilePickerClose(sheet);
      stack.add(sheet);
      sheet.setAttribute('aria-labelledby', 'better-ride-title');
      sheet.innerHTML = `<div class="ride-titlebar"><h2 id="better-ride-title">${option.profession}</h2><span class="game-text">友好LV</span></div><div class="ride-list">${rows.join('')}</div><div class="profession-footer"><button type="button" data-back>返回</button></div>`;
      let ride;
      sheet.addEventListener('click', ev => {
        const heart = ev.target.closest('[data-heart]'), row = ev.target.closest('[data-ride-row]');
        if (heart) ride = { id: row.dataset.rideRow, level: Number(heart.dataset.heart) };
        else if (row && !row.dataset.rideRow) ride = null;
        else if (row) {
          // A ride with a single level is taken from its name too; with several, the heart decides.
          const hearts = row.querySelectorAll('[data-heart]');
          if (hearts.length !== 1) return;
          ride = { id: row.dataset.rideRow, level: Number(hearts[0].dataset.heart) };
        } else if (!ev.target.closest('[data-back]')) return;
        if (ride !== undefined) choose(index, ride);
        else sheet.close();
      });
      sheet.addEventListener('close', () => {
        retireDialog(sheet);
        if (!stack.closing) entry.querySelector('.better-class-pick')?.focus({ preventScroll: true });
      }, { once: true });
      document.body.append(sheet);
      sheet.showModal();
      sheet.querySelector('.ride-row.current [data-heart], [data-heart], .ride-choice')?.focus({ preventScroll: true });
    };
    dialog.addEventListener('click', e => {
      const tabButton = e.target.closest('.sheet-tab');
      if (tabButton) { showTab(tabButton.dataset.tab); return; }
      const classOption = changePanel && e.target.closest('.better-change [data-class]');
      if (classOption) {
        changePanel.querySelectorAll('[data-class]').forEach(button => button.setAttribute('aria-pressed', String(button === classOption)));
        (changeFlow ||= change.start(stack)).pick(classOption.dataset.class || null);
        return;
      }
      const tapped = dialog.classList.contains('better-mobile') && !e.target.closest('.better-mobile-filter') && e.target.closest('[data-choice]');
      if (tapped) {
        const entry = dialog.querySelector(`.better-entry[data-choice="${tapped.dataset.choice}"]`);
        fillRides(entry);
        const lines = [...entry.querySelectorAll('.better-ride[data-ride]')];
        // Any class with a ride to choose (凯伊线, 第三部, or someone's own ride) asks for it; only a class with none is taken at once.
        if (lines.some(line => line.dataset.ride)) rideSheet(entry);
        else choose(tapped.dataset.choice, null);
        return;
      }
      if (compact()) {
        const node = floatingNode(e.target);
        // In the compact layout a card only opens its classes; the pick is made in the floating box.
        if (e.target.closest('.better-side-others .better-card')) { pinned = node; float(node); return; }
        if (node) pinned = node;
        else if (!e.target.closest('[data-dismiss]')) { pinned = null; float(null); }
      }
      const heart = e.target.closest('[data-level]'), line = e.target.closest('[data-ride]'), owner = e.target.closest('[data-choice]');
      if (heart && line) { choose(line.closest('[data-choice]').dataset.choice, { id: line.dataset.ride, level: Number(heart.dataset.level) }); return; }
      if (line && owner) { pickLine(owner, line); return; }
      if (owner) {
        const entry = dialog.querySelector(`.better-entry[data-choice="${owner.dataset.choice}"]`), lines = entry.querySelectorAll('[data-ride]');
        if (!lines.length) choose(owner.dataset.choice, null);
        else if (lines.length === 1) pickLine(entry, lines[0]);
        else select(entry);
        return;
      }
      if (e.target.closest('[data-dismiss]')) dialog.close();
    });
    // A window resize measures afresh: the kept size could otherwise exceed the new window.
    const relayout = () => {
      // The desktop has no tabs: widening there brings 其他选择 back.
      if (UI_MEDIA.wideRecordRow.matches) showTab('others');
      if (rideLines.size && UI_MEDIA.wideRecordRow.matches) for (const node of dialog.betterNodes) node.querySelectorAll('.better-entry[data-choice]').forEach(fillRides);
      unlockBetterSize(dialog); layoutBetter(dialog); lockBetterSize(dialog); layoutBetter(dialog);
    };
    dialog.addEventListener('close', () => { window.removeEventListener('resize', relayout); UI_MEDIA.wideRecordRow.removeEventListener('change', relayout); retireDialog(dialog); resolve(chosen); }, { once: true });
    document.body.append(dialog);
    dialog.betterNodes = [...dialog.querySelectorAll('.better-side-others .better-node')];
    /* showModal lays the dialog out at once. The phone layout measures nothing, so it is filtered and stacked
       first and that first layout covers only what shows; the desktop one measures, so it waits for the open dialog. */
    const phone = !UI_MEDIA.wideRecordRow.matches;
    if (phone) { setCap(cap, false); layoutBetter(dialog); }
    dialog.showModal();
    if (!phone) { setCap(cap, false); layoutBetter(dialog); }
    /* Filtering never shrinks the dialog: it keeps its opening size (or grows), so it does not jump and the
       slider stays under the pointer while dragged. A filter remembered from before still opens at the size
       of everything, so the size is taken with all results first. */
    // Once locked, lay out again inside the lock, so opening and coming back to the top look the same.
    // Phones never lock (lockBetterSize): the layoutBetter above already shows the filtered list, and the
    // full-size pass would only force layouts and fade ghost cards during the sheet's entrance.
    if (dialog.classList.contains('better-mobile')) { /* laid out above */ }
    else if (track && (cap !== highest || unlockedOnly)) {
      const keptCap = cap, keptScope = unlockedOnly;
      unlockedOnly = false; setCap(highest, false); layoutBetter(dialog);
      lockBetterSize(dialog); layoutBetter(dialog);
      unlockedOnly = keptScope; setCap(keptCap);
    } else { lockBetterSize(dialog); layoutBetter(dialog); }
    window.addEventListener('resize', relayout);
    // WebKit can send resize before the query has changed.
    UI_MEDIA.wideRecordRow.addEventListener('change', relayout);
    /* Touch: nothing starts chosen, so focus the dialog itself (focusing an option would light it). */
    if (UI_MEDIA.coarseInput.matches) { dialog.tabIndex = -1; dialog.style.outline = 'none'; dialog.focus({ preventScroll: true }); }
    else dialog.querySelector('button.better-option')?.focus({ preventScroll: true });
  });
}
/* Lays the results out in columns, read top to bottom then left to right, so the best result is top left.
   Every stat card must be in view: the column count is the one, among those the window is wide enough
   for, whose class boxes lose the least height, fewer columns on a tie; results are split between the
   columns in order so that the overflow is smallest. In a column that is still too tall as few class boxes
   as possible are capped, the tallest first, never below their stat card, and they scroll inside. */
/* Filtering animates like a macOS collection (about 0.2s, nothing under Reduce Motion): cards that stay slide
   from where they were to their new place, cards that go fade out where they stood, new ones fade in. */
// Pixels layoutBetter leaves spare (and lockBetterSize adds back), so fractions never tip a column over.
const BETTER_SLACK = 2;
// MOTION.large with the standard curve; this file loads before features.js defines MOTION.
const BETTER_MOTION = { duration: 200, easing: 'cubic-bezier(.16,1,.3,1)' };
// The exam dialog's resize motion: the sheet's own entrance (m-sheet-in), used by the 未解锁 fold here and the route disclosure in exam-detail.js.
const EXAM_RESIZE = { duration: 280, easing: 'cubic-bezier(.32,.72,0,1)' };
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/* The dialog keeps the size it opened at (with every result shown) while filtering: neither smaller nor larger.
   layoutBetter reads the height from max-height, so the filtered results are laid out within that same box. */
function lockBetterSize(dialog) {
  if (dialog.classList.contains('better-mobile')) return;
  /* The layout size rounded up. offsetWidth/Height round to the nearest pixel, which can cut a fraction off
     the content and bring out both scrollbars; getBoundingClientRect is no good either while the dialog is
     still scaling in. The computed size is neither. */
  const style = getComputedStyle(dialog), sum = names => names.reduce((total, name) => total + (parseFloat(style[name]) || 0), 0);
  const frame = style.boxSizing === 'border-box' ? [0, 0] : [sum(['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']), sum(['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'])];
  // Plus the slack layoutBetter keeps, so laying out inside the lock gives back the very same arrangement.
  const width = Math.ceil(parseFloat(style.width) + frame[0]) + BETTER_SLACK, height = Math.ceil(parseFloat(style.height) + frame[1]) + BETTER_SLACK;
  Object.assign(dialog.style, { width: `${width}px`, minWidth: `${width}px`, maxWidth: `${width}px`, height: `${height}px`, maxHeight: `${height}px` });
}
function unlockBetterSize(dialog) {
  for (const name of ['width', 'minWidth', 'maxWidth', 'height', 'minHeight', 'maxHeight']) dialog.style[name] = '';
}
function betterSnapshot(dialog) {
  const shown = new Map();
  for (const node of dialog.betterNodes || []) if (node.isConnected && !node.hidden) shown.set(node, node.getBoundingClientRect());
  return shown;
}
// What a ghost is placed against: the dialog inside its border.
function ghostFrame(dialog) {
  const box = dialog.getBoundingClientRect();
  return { left: box.left + dialog.clientLeft, top: box.top + dialog.clientTop, bottom: box.bottom };
}
// A copy of a card that goes, left where it was. Only what showed of it is drawn: view is the scroll area, less any header over it.
function betterGhost(node, box, view, frame) {
  const ghost = node.cloneNode(true);
  const over = Math.max(0, view.top - box.top), under = Math.max(0, box.bottom - view.bottom);
  ghost.removeAttribute('hidden');
  ghost.classList.add('better-ghost');
  Object.assign(ghost.style, { left: `${box.left - frame.left}px`, top: `${box.top - frame.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  if (over || under) ghost.style.clipPath = `inset(${over}px 0 ${under}px)`;
  return ghost;
}
// Fewer cards can make the dialog shorter: ghosts show only inside the list as it was and as it is now.
const roomLeft = (was, now) => ({ top: Math.max(was.top, now.top), bottom: Math.min(was.bottom, now.bottom) });
function animateBetter(dialog, before) {
  const map = dialog.querySelector('.better-map'), was = map.getBoundingClientRect();
  layoutBetter(dialog);
  if (reduceMotion()) return;
  // Ghosts of the cards that go: copies left where they were, fading out above the new layout.
  const place = ghostFrame(dialog), ghosts = [];
  const view = roomLeft(was, map.getBoundingClientRect());
  for (const [node, box] of before) if (node.hidden && box.bottom > view.top && box.top < view.bottom) ghosts.push(betterGhost(node, box, view, place));
  dialog.append(...ghosts);
  for (const ghost of ghosts) ghost.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }], { ...BETTER_MOTION, duration: MOTION.base, fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
  // A card kept from before may still be in motion: its new place is read without that.
  for (const node of dialog.betterNodes) node.getAnimations().forEach(animation => animation.cancel());
  for (const node of dialog.betterNodes) {
    if (node.hidden || !node.isConnected) continue;
    const old = before.get(node), now = node.getBoundingClientRect();
    if (!old) node.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], BETTER_MOTION);
    else if (Math.abs(old.left - now.left) > .5 || Math.abs(old.top - now.top) > .5) node.animate([{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px)` }, { transform: 'none' }], BETTER_MOTION);
  }
}
function layoutBetter(dialog) {
  const map = dialog.querySelector('.better-map'), others = dialog.querySelector('.better-side-others');
  const branches = others.querySelector('.better-branches');
  dialog.betterNodes ||= [...others.querySelectorAll('.better-node')];
  const nodes = dialog.betterNodes.filter(node => !node.hidden);
  const mobile = !UI_MEDIA.wideRecordRow.matches;
  dialog.classList.toggle('better-mobile', mobile);
  if (mobile) unlockBetterSize(dialog);
  others.querySelector('.better-none')?.remove();
  if (!nodes.length) {
    branches.replaceChildren();
    branches.insertAdjacentHTML('afterend', '<p class="better-none">这个职业等级内没有其他选择</p>');
    return;
  }
  dialog.classList.remove('better-compact');
  for (const box of others.querySelectorAll('.better-ridebox.floating')) box.classList.remove('floating');
  if (mobile) {
    const column = document.createElement('div');
    column.className = 'better-branch';
    for (const node of nodes) {
      node.querySelector('.better-card').removeAttribute('tabindex');
      node.querySelector('.better-ridebox').style.maxHeight = '';
      column.append(node);
    }
    branches.replaceChildren(column);
    return;
  }
  // Measure everything at its natural size in a single column.
  const single = document.createElement('div');
  single.className = 'better-branch';
  for (const node of nodes) { node.querySelector('.better-ridebox').style.maxHeight = 'none'; single.append(node); }
  branches.replaceChildren(single);
  const gap = parseFloat(getComputedStyle(single).rowGap) || 0, columnGap = parseFloat(getComputedStyle(branches).columnGap) || 0;
  const card = Math.max(...nodes.map(node => node.querySelector('.better-card').offsetHeight));
  const sizes = nodes.map(node => ({ height: Math.max(card, node.offsetHeight), width: node.querySelector('.better-card').offsetWidth + (parseFloat(getComputedStyle(node).columnGap) || 0) + node.querySelector('.better-ridebox').offsetWidth }));
  // The room the columns have: the dialog's height limit less its frame, and the window's width less the
  // dialog margins, its sides and the 当前 column.
  const mapStyle = getComputedStyle(map), caption = others.querySelector('.better-caption');
  const height = Math.floor(parseFloat(getComputedStyle(dialog).maxHeight) - 2 - dialog.querySelector('header').offsetHeight - dialog.querySelector('footer').offsetHeight
    - parseFloat(mapStyle.paddingTop) - parseFloat(mapStyle.paddingBottom) - caption.offsetHeight - (parseFloat(getComputedStyle(others).rowGap) || 0));
  // A dialog locked to its opening size (lockBetterSize) lays out within that width, not the window's.
  const width = (parseFloat(dialog.style.maxWidth) || window.innerWidth - 32) - 2 - parseFloat(mapStyle.paddingLeft) - parseFloat(mapStyle.paddingRight)
    - dialog.querySelector('.better-side-current').offsetWidth - (parseFloat(mapStyle.columnGap) || 0);
  /* A scrolling class box is allowed room for its scrollbar against the window, but not inside a locked size:
     that was measured from the laid-out dialog, scrollbars and all, so counting them again could fold the
     very arrangement it was taken from. */
  const SCROLLBAR = dialog.style.maxWidth ? 0 : 12, SLACK = BETTER_SLACK;
  // Fractions of a pixel in fonts and zoom must never tip a column over: keep a little slack.
  const room = height - SLACK, across = width - SLACK;
  const span = (from, to) => {
    const count = to - from, used = sizes.slice(from, to).reduce((sum, size) => sum + size.height, 0) + (count - 1) * gap;
    return count * card + (count - 1) * gap > room ? Infinity : Math.max(0, used - room);
  };
  /* Best split of the results into k columns, in order: least overflow first; between splits that overflow
     equally (usually none), the most even columns, by the sum of squared column heights. One pixel of
     overflow outweighs any difference in evenness. */
  const usedHeight = (from, to) => sizes.slice(from, to).reduce((sum, size) => sum + size.height, 0) + (to - from - 1) * gap;
  const score = (from, to) => span(from, to) * 1e4 + (usedHeight(from, to) / 100) ** 2;
  const split = k => {
    const n = sizes.length, best = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(Infinity)), cut = best.map(row => row.map(() => 0));
    best[0][0] = 0;
    for (let j = 1; j <= k; j++) for (let to = j; to <= n; to++) for (let from = j - 1; from < to; from++) {
      const cost = best[j - 1][from] + score(from, to);
      if (cost < best[j][to]) { best[j][to] = cost; cut[j][to] = from; }
    }
    if (best[k][n] === Infinity) return null;
    const columns = [];
    for (let j = k, to = n; j > 0; to = cut[j][to], j--) columns.unshift([cut[j][to], to]);
    const overflow = columns.reduce((sum, [from, to]) => sum + span(from, to), 0);
    const spread = columns.reduce((sum, [from, to]) => sum + Math.max(...sizes.slice(from, to).map(size => size.width)) + (span(from, to) > 0 ? SCROLLBAR : 0), 0) + (k - 1) * columnGap;
    return { columns, overflow, spread };
  };
  let chosen = null;
  for (let k = 1; k <= sizes.length; k++) {
    const option = split(k);
    if (!option) continue;
    // Too wide only counts when something narrower already works.
    if (option.spread > across && chosen) break;
    if (!chosen || option.overflow < chosen.overflow - 0.5) chosen = option;
    if (chosen.overflow < 0.5) break;
  }
  /* Not even that fits the window: the class boxes fold away and only the stat cards are laid out, as
     many to a column as the height takes; a card's box floats beside it when pointed at or picked. */
  if (!chosen || chosen.spread > across) {
    dialog.classList.add('better-compact');
    for (const node of nodes) { node.querySelector('.better-ridebox').style.maxHeight = ''; node.querySelector('.better-card').tabIndex = 0; }
    // Spread evenly, the earlier columns taking one more (10 cards in 4 columns: 3 3 2 2).
    const perColumn = Math.max(1, Math.floor((room + gap) / (card + gap))), count = Math.ceil(nodes.length / perColumn);
    const size = Math.floor(nodes.length / count), extra = nodes.length % count;
    let from = 0;
    branches.replaceChildren(...Array.from({ length: count }, (_, i) => {
      const column = document.createElement('div'), to = from + size + (i < extra ? 1 : 0);
      column.className = 'better-branch';
      column.append(...nodes.slice(from, to));
      from = to;
      return column;
    }));
    return;
  }
  for (const node of nodes) node.querySelector('.better-card').removeAttribute('tabindex');
  const columns = chosen.columns.map(([from, to]) => {
    const column = document.createElement('div');
    column.className = 'better-branch';
    const items = nodes.slice(from, to), heights = sizes.slice(from, to).map(size => size.height);
    const budget = room - (items.length - 1) * gap;
    if (heights.reduce((a, b) => a + b, 0) > budget) {
      /* As few boxes as possible scroll, so none is left scrolling by a few pixels: the tallest boxes take
         the whole cut, one more at a time until it fits, and the rest show in full. The ones cut share
         what is left: one cap, found by halving, never below the stat card. */
      const order = heights.map((h, i) => i).sort((a, b) => heights[b] - heights[a]), cut = new Set();
      let cap = card;
      for (const index of order) {
        cut.add(index);
        const room = budget - heights.reduce((sum, h, i) => sum + (cut.has(i) ? 0 : h), 0);
        if (room < cut.size * card) continue;
        let low = card, high = Math.max(...heights);
        for (let i = 0; i < 30; i++) {
          const mid = (low + high) / 2;
          if ([...cut].reduce((sum, i) => sum + Math.min(heights[i], mid), 0) > room) high = mid; else low = mid;
        }
        cap = low;
        break;
      }
      items.forEach((node, i) => { if (cut.has(i) && heights[i] > cap) node.querySelector('.better-ridebox').style.maxHeight = `${Math.floor(cap)}px`; });
    }
    column.append(...items);
    return column;
  });
  branches.replaceChildren(...columns);
  for (const box of dialog.querySelectorAll('.better-ridebox')) box.classList.toggle('scrolls', box.scrollHeight > box.clientHeight + 1);
}
async function openBetterChoices(anchor) {
  hideExpectationTip();
  const item = state.roster.find(i => i.id === anchor.dataset.better);
  if (!item || !window.RiggingSeed.ready()) return;
  const index = Number(anchor.dataset.betterIndex ?? anchor.dataset.queueIndex), c = char(item.id);
  const row = window.RiggingSeed.queueRows(state, item, c, index + 1)[index];
  const choices = row ? window.RiggingSeed.betterChoices(state, item, c, row) : [];
  // The mark only shows for choices within 推荐; the dialog still lists them all, filtered to that stop at first.
  if (row && !window.RiggingSeed.recommendedChoices(state, item, c, row).length) choices.length = 0;
  const field = () => app.querySelector(`[data-better="${item.id}"][data-better-index="${index}"]`) || app.querySelector(`[data-character="${item.id}"][data-queue-index="${index}"]`);
  const refocus = () => field()?.focus({ preventScroll: true });
  if (!choices.length) { refocus(); return; }
  const groups = betterGroups(choices), current = { id: item.id, part3: row.part3 === true, cap: window.RiggingSeed.recommendCap(state, row.part3 === true), marked: Boolean(item.unlockedClasses?.length), unlockedOnly: window.RiggingSeed.recommendUnlockedOnly(state, item), unlocked: name => window.RiggingActions.classUnlocked(item, name), profession: row.profession, ride: row.ride, stats: row.stats, plus2: row.plus2, happy: row.happy === true };
  // The level in the title is written like LEVEL UP on the record page: its font, in gold.
  // 更改兵种 (phones): the card's own class flow, as its class cell would open it without the mark.
  const classAnchor = anchor.dataset.character ? anchor : anchor.closest('[data-character]') || app.querySelector(`[data-character="${item.id}"][data-queue-index="${index}"]`);
  const card = classAnchor && cardClass(classAnchor);
  const level = `<span class="better-level">${levelLabel(item, row.displayLevel)}</span>`;
  const change = card && { full: `${level} 更改兵种`, table: () => professionTable(card.profession, false, [item.id], cardClassPart3(card)), start: stack => cardClassFlow(classAnchor, card, stack) };
  const picked = await betterDialog(`${level} 的其他选择`, current, groups, change);
  if (!picked) { refocus(); return; }
  // The user picked a ride and level, or 任意配属: then keep the one in use when it gives this result.
  const kind = rideKind(picked.profession, item.id, row.part3), rides = picked.outcome.rides, same = a => b => JSON.stringify(a) === JSON.stringify(b);
  const ride = !kind ? null : picked.ride !== undefined ? picked.ride : rides.find(same(row.ride)) || rides.find(same(rememberedRide(item.id, kind, undefined, row.part3))) || rides[0];
  // A choice made here is for this level only, so there is no scope to ask about.
  window.RiggingSeed.applyRowClass(state, item, c, index, { profession: picked.profession, ride }, 'once');
  const rail = anchor.closest('.records');
  if (rail) railState(rail).extending = true;
  renderSummary();
  refreshRecordRails();
  refocus();
}

/* 考试推荐: which classes beat the forecast most often from here to the level cap, so their exams come first.
   Built from the 其他选择 pieces: one stat card per class (or, for a mounted class, per ride result that no
   other ride beats everywhere), with its total gain and loss at the top right, most gain first; the tier
   filter narrows them. Classes
   the user marked as passed sit in their own column. The calculation can take a moment on a slow phone, so a
   bubble over the portrait shows its progress; the dialog opens when it is done. */
const examPending = new Set();
// The press already starts the counting, so the sheet is ready sooner after the tap.
document.addEventListener('pointerdown', e => {
  const id = e.target.closest?.('[data-exam]')?.dataset.exam, item = id && state.roster.find(i => i.id === id);
  if (item && window.RiggingSeed.ready()) window.RiggingSeed.examStats(state, item, char(id)).catch(() => {});
}, { capture: true, passive: true });
async function openExamRecommend(id) {
  const item = state.roster.find(i => i.id === id), c = char(id);
  if (!item || examPending.has(id)) return;
  examPending.add(id);
  const before = seedMessages.get(id) || '';
  let shown = false;
  const timer = setTimeout(() => { shown = true; showSeedMessage(id, '正在计算考试推荐…'); }, 200);
  let stats = null;
  try {
    if (!window.RiggingSeed.ready()) await window.RiggingSeed.load(seedVersion());
    stats = await window.RiggingSeed.examStats(state, item, c, { onProgress: progress => { if (shown) showSeedMessage(id, `正在计算考试推荐… ${Math.floor(progress.ratio * 100)}%`); } });
  } catch (error) {
    clearTimeout(timer);
    examPending.delete(id);
    showSeedMessage(id, `考试推荐计算失败：${error?.message || '未知错误'}`);
    return;
  }
  clearTimeout(timer);
  if (shown) showSeedMessage(id, before);
  examPending.delete(id);
  const button = () => app.querySelector(`[data-exam="${id}"]`);
  if (!stats || page !== 'summary') return;
  const marks = JSON.stringify(item.unlockedClasses);
  await examDialog(item, c, stats);
  // The marks decide the 兵种范围 switch and, in 已解锁, which hints show.
  if (JSON.stringify(item.unlockedClasses) !== marks) render();
  button()?.focus({ preventScroll: true });
}
// Rides as text, like the class box in 其他选择 but nothing to pick. A ride with hearts keeps its name and hearts in
// one wrapping box (.better-ride-text): the hearts sit after the name while both fit, else drop under the name.
// The name is a button with an info glyph that opens 配属详情 (ui/exam-detail.js); the whole row is its hit area.
function examRideLines(kind, rides, id, part3) {
  if (anyRide(kind, rides, id, part3)) return `<span class="better-ride">${rideIcon(kind, {})}<span>任意配属</span></span>`;
  return rideEntries(rides).map(({ id: rideId, name, levels }) => {
    if (!rideId) return `<span class="better-ride">${rideIcon(kind, null)}<span>${name}</span></span>`;
    const detail = examDetailButton('ride', name);
    return `<span class="better-ride better-ride-wrap${detail ? ' exam-info-row' : ''}">${rideIcon(kind, { id: rideId, level: Math.max(...levels) })}<span class="better-ride-text">${detail || `<span>${name}</span>`}<span class="better-hearts">${heartRange(levels)}</span></span></span>`;
  }).join('');
}
// The level-up board again, each stat with what it gains and what it loses over the counted levels.
function examMiniStats(entry) {
  return `<span class="mini-stats" aria-hidden="true">${STATS.map((stat, i) => {
    const gain = entry.gain[stat], loss = entry.loss[stat];
    const text = gain || loss ? `${gain ? `<i class="exam-up">+${gain}</i>` : ''}${loss ? `<i class="exam-down">−${loss}</i>` : ''}` : '—';
    return `<span class="mini-stat ${gain ? 'active more' : loss ? 'less' : ''}" style="--row:${i < 5 ? i + 1 : i - 3};--col:${i < 5 ? 1 : 2}"><span>${stat}</span><b>${text}</b></span>`;
  }).join('')}</span>`;
}
// Sets a list's cards.
function placeCards(box, cards) {
  if (box.children.length !== cards.length || cards.some((card, i) => card !== box.children[i])) box.replaceChildren(...cards);
}
function cardsFrom(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return [...template.content.children];
}
// The shortest 考试推荐 card on phones with its gap, so this many cards always fill the height asked for.
const examCardsFor = height => Math.ceil(height / 142) + 1;
/* Phones: a long 考试推荐 list opens with the cards that can be on screen. The rest are written a few per frame, hidden,
   and join the layout after the motion or from the next touch; a click or key finishes at once. */
function lateExamCards(dialog, write) {
  let unwritten = [], waiting = [], showing = false, timer = 0, frame = 0;
  const show = nodes => nodes.forEach(node => node.classList.remove('exam-far'));
  const wait = nodes => { nodes.forEach(node => node.classList.add('exam-far')); waiting.push(...nodes); };
  const step = () => {
    frame = 0;
    if (unwritten.length) wait(write(unwritten.splice(0, showing ? 3 : 4)));
    if (showing) show(waiting.splice(0, 3));
    if (unwritten.length || (showing && waiting.length)) frame = requestAnimationFrame(step);
  };
  const hurry = () => {
    if (!unwritten.length && !waiting.length) return;
    clearTimeout(timer);
    showing = true;
    if (!frame) frame = requestAnimationFrame(step);
  };
  const stop = () => { clearTimeout(timer); cancelAnimationFrame(frame); frame = 0; unwritten = []; show(waiting.splice(0)); };
  const finish = () => { if (unwritten.length) write(unwritten); stop(); };
  const start = (items, nodes = []) => {
    finish();
    if (!items.length && !nodes.length) return;
    unwritten = items;
    wait(nodes);
    showing = false;
    timer = setTimeout(hurry, motionAllowed() ? EXAM_RESIZE.duration + 60 : 0);
    if (unwritten.length) frame = requestAnimationFrame(step);
  };
  dialog.addEventListener('pointerdown', hurry, true);
  for (const type of ['click', 'keydown']) dialog.addEventListener(type, finish, true);
  return { start, finish, stop };
}
/* Filtering and level changes animate like 其他选择 (about 0.2s, nothing under Reduce Motion): cards that stay
   slide to their new place, cards that go fade out where they stood, new ones fade in. Cards are matched by
   class and rides, since a level change draws them afresh. root narrows the cards to one view (成长对比 keeps the
   考试推荐 columns hidden beside its own); ghosts still go in the dialog. */
function examAnimate(dialog, change, root = dialog) {
  const frame = ghostFrame(dialog), before = new Map();
  const cards = () => [...root.querySelectorAll(root === dialog ? '.exam-col .exam-node' : '.exam-node')].filter(node => !node.hidden && !node.classList.contains('exam-far'));
  // The part of the list in view, for a column. On phones the filters and, once it sticks, the 已解锁 caption lie over its top.
  const inView = () => {
    const { top, bottom } = dialog.querySelector('.exam-map').getBoundingClientRect();
    if (!dialog.classList.contains('better-mobile')) return () => ({ top, bottom });
    const side = Math.max(top, dialog.querySelector('.exam-side').getBoundingClientRect().bottom);
    const caption = dialog.querySelector('.exam-unlocked > .better-caption').getBoundingClientRect();
    return unlocked => ({ top: unlocked && caption.top <= side + 1 ? Math.max(side, caption.bottom) : side, bottom });
  };
  const was = inView();
  for (const node of cards()) before.set(node.dataset.key, { node, box: node.getBoundingClientRect(), unlocked: Boolean(node.closest('.exam-unlocked')) });
  change();
  // Every list's cards go back in: Chrome can lose the click area of cards left in place while others come and go.
  for (const box of root.querySelectorAll(root === dialog ? '.exam-col .exam-nodes' : '.exam-nodes')) box.replaceChildren(...box.children);
  if (reduceMotion()) return;
  // Cards out of view take their places at once.
  const near = box => box.bottom > frame.top && box.top < frame.bottom;
  const animations = [];
  const place = ghostFrame(dialog), room = inView();
  const shown = new Map(cards().map(node => [node.dataset.key, node]));
  for (const [key, { node, box, unlocked }] of before) {
    const seen = roomLeft(was(unlocked), room(unlocked));
    if (shown.has(key) || box.bottom <= seen.top || box.top >= seen.bottom) continue;
    const ghost = betterGhost(node, box, seen, place);
    dialog.append(ghost);
    const leaving = ghost.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }], { ...BETTER_MOTION, duration: MOTION.base, fill: 'forwards' });
    leaving.finished.then(() => ghost.remove(), () => ghost.remove());
    animations.push(leaving);
  }
  // A card kept from before may still be in motion: its new place is read without that.
  for (const [key, node] of shown) if (before.get(key)?.node === node) node.getAnimations().forEach(animation => animation.cancel());
  for (const [key, node] of shown) {
    const old = before.get(key)?.box, now = node.getBoundingClientRect();
    if (!near(now) && !(old && near(old))) continue;
    if (!old) animations.push(node.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], BETTER_MOTION));
    else if (Math.abs(old.left - now.left) > .5 || Math.abs(old.top - now.top) > .5) animations.push(node.animate([{ transform: `translate(${old.left - now.left}px, ${old.top - now.top}px)` }, { transform: 'none' }], BETTER_MOTION));
  }
  playOncePainted(animations);
}
/* Desktop level range (macOS slider): a compact vertical track below the tier slider, the end level on
   top as there, each end's level written above and below in the level-up face. Dragging moves a thumb and its
   number; the cards follow on release. Relative dragging keeps at least 4px per level even on this short
   track, with pointer capture allowing travel beyond it. Each thumb is its own slider for the keyboard. */
function wireLevelRange(box, { min, max, get, show, commit }) {
  const track = box.querySelector('.level-range');
  const keyboardEvents = new AbortController();
  let heldKey = null, repeatTimer = 0;
  const stopKey = () => { clearInterval(repeatTimer); repeatTimer = 0; heldKey = null; };
  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: keyboardEvents.signal });
  listen(window, 'keyup', e => { if (e.key === heldKey) stopKey(); });
  listen(window, 'blur', stopKey);
  listen(window, 'resize', stopKey);
  listen(document, 'visibilitychange', stopKey);
  const thumbSize = () => box.querySelector('[data-thumb]').getBoundingClientRect().height;
  const valueAt = y => { const r = track.getBoundingClientRect(), size = thumbSize(); return Math.round(max - Math.max(0, Math.min(1, (y - r.top - size / 2) / (r.height - size))) * (max - min)); };
  let drag = null;
  const move = y => {
    const range = { ...get() }, at = Math.max(min, Math.min(max, drag.value + Math.round((drag.y - y) / drag.pixelsPerLevel)));
    if (drag.end === 'to') range.to = Math.max(range.from, at); else range.from = Math.min(range.to, at);
    show(range);
  };
  track.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    stopKey();
    e.preventDefault();
    const { from, to } = get(), at = valueAt(e.clientY);
    // The nearer thumb; on a tie (both thumbs on one level) the side the pointer is on.
    const hit = e.target.closest('[data-thumb]');
    const end = hit ? hit.dataset.thumb : from === to ? (at >= to ? 'to' : 'from') : Math.abs(at - to) <= Math.abs(at - from) ? 'to' : 'from';
    box.querySelector(`[data-thumb="${end}"]`).focus({ preventScroll: true });
    track.setPointerCapture(e.pointerId); track.classList.add('level-dragging');
    drag = { end, y: e.clientY, value: hit ? get()[end] : at, pixelsPerLevel: Math.max(4, (track.getBoundingClientRect().height - thumbSize()) / (max - min)) };
    move(e.clientY);
  });
  track.addEventListener('pointermove', e => { if (drag) move(e.clientY); });
  const release = () => { if (!drag) return; drag = null; track.classList.remove('level-dragging'); commit(get()); };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  const stepKey = (thumb, key) => {
    const end = thumb.dataset.thumb, range = { ...get() }, value = range[end];
    const next = { ArrowUp: value + 1, ArrowRight: value + 1, ArrowDown: value - 1, ArrowLeft: value - 1, PageUp: value + 10, PageDown: value - 10, Home: min, End: max }[key];
    if (end === 'to') range.to = Math.max(range.from, Math.min(max, next)); else range.from = Math.max(min, Math.min(range.to, next));
    show(range); commit(range);
  };
  for (const thumb of box.querySelectorAll('[data-thumb]')) {
    listen(thumb, 'blur', stopKey);
    listen(thumb, 'keydown', e => {
      if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      // Ignore OS auto-repeat: a held key uses the same cadence from the first step onward.
      if (e.repeat) return;
      stopKey();
      heldKey = e.key;
      stepKey(thumb, heldKey);
      repeatTimer = setInterval(() => stepKey(thumb, heldKey), 60);
    });
  }
  return () => { stopKey(); keyboardEvents.abort(); };
}
/* Phones (iOS picker): one wheel per value (阶级, or 开始 and 结束) side by side under one selection band. Each
   column scrolls and snaps on its own; when it settles, its value counts. A mouse can scroll it, drag it or
   click a row, and the keyboard steps it, so a narrow desktop window works as well. */
const WHEEL_ROW = 32;
function wheelMarkup(name, label, options, value, captioned = name !== 'tier') {
  return `<div class="wheel-column"><span class="wheel-caption" id="wheel-${name}"${captioned ? '' : ' hidden'}>${label}</span><div class="wheel" data-wheel="${name}" role="spinbutton" tabindex="0" aria-labelledby="wheel-${name}" aria-valuemin="${options[0].value}" aria-valuemax="${options.at(-1).value}">${options.map(option => `<span class="wheel-item${option.value === value ? ' selected' : ''}" data-value="${option.value}">${option.label}</span>`).join('')}</div></div>`;
}
function wireWheel(wheel, { settle }) {
  const items = [...wheel.querySelectorAll('.wheel-item')], values = items.map(item => Number(item.dataset.value));
  const clampIndex = index => Math.max(0, Math.min(items.length - 1, index));
  const indexOf = value => Math.max(0, values.indexOf(value));
  const current = () => clampIndex(Math.round(wheel.scrollTop / WHEEL_ROW));
  const mark = index => {
    items.forEach((item, i) => item.classList.toggle('selected', i === index));
    wheel.setAttribute('aria-valuenow', String(values[index]));
    wheel.setAttribute('aria-valuetext', items[index].textContent);
  };
  let timer = 0, quiet = false, drag = null, moved = false;
  // Moves the wheel to a value; a quiet move (from the program) does not count as the user's choice.
  const go = (value, smooth) => {
    const top = indexOf(value) * WHEEL_ROW;
    mark(indexOf(value));
    if (Math.abs(wheel.scrollTop - top) < 1) return;
    quiet = !smooth;
    wheel.scrollTo({ top, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
  };
  wheel.addEventListener('scroll', () => {
    mark(current());
    clearTimeout(timer);
    if (quiet) { if (Math.abs(wheel.scrollTop - current() * WHEEL_ROW) < 1) quiet = false; return; }
    if (!drag) timer = setTimeout(() => settle(values[current()]), 140);
  });
  wheel.addEventListener('click', e => { const item = e.target.closest('.wheel-item'); if (item && !moved) go(Number(item.dataset.value), true); });
  wheel.addEventListener('keydown', e => {
    // From the row shown, which may be ahead of the value still settling.
    const index = indexOf(Number(wheel.getAttribute('aria-valuenow'))), next = { ArrowUp: index - 1, ArrowDown: index + 1, PageUp: index - 5, PageDown: index + 5, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault(); e.stopPropagation();
    go(values[clampIndex(next)], true);
  });
  // Touch scrolls natively; a mouse drags the column the same way.
  wheel.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { y: e.clientY, top: wheel.scrollTop, id: e.pointerId }; moved = false;
  });
  // Captured only once it really drags, so a plain click still lands on its row.
  wheel.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!moved && Math.abs(e.clientY - drag.y) > 3) { moved = true; wheel.setPointerCapture(drag.id); wheel.classList.add('wheel-dragging'); }
    if (moved) wheel.scrollTop = drag.top - (e.clientY - drag.y);
  });
  const release = () => {
    if (!drag) return;
    drag = null;
    wheel.classList.remove('wheel-dragging');
    if (!moved) return;
    // Snap to the nearest row; a drag that already ends on one scrolls no further, so it counts from here.
    go(values[current()], true);
    clearTimeout(timer);
    timer = setTimeout(() => settle(values[current()]), 200);
  };
  wheel.addEventListener('pointerup', release);
  wheel.addEventListener('pointercancel', release);
  return { go };
}
// Each exam dialog's radio groups get their own names, so a closing dialog's switches never join the next one's.
let examDialogCount = 0;
function examDialog(item, c, stats) {
  return new Promise(resolve => {
    const actions = window.RiggingActions, seed = window.RiggingSeed, highest = stats.part3 || state.part3 === true || c.part3Only === true ? 5 : 3;
    const icon = name => `<img src="${imageSrc(`assets/classes/${window.PROFESSIONS.icons[name]}.webp`)}" alt="" draggable="false">`;
    const words = entry => `${entry.profession}${entry.kind ? '，' + (anyRide(entry.kind, entry.rides, item.id, stats.part3) ? '任意配属' : betterRideText(entry.rides)) : ''}，共推荐 ${entry.count} 次，强烈推荐 ${entry.strong} 次，共多 ${entry.gainTotal} 点${entry.lossTotal ? `、少 ${entry.lossTotal} 点` : ''}`;
    const counted = stats.levels.length > 0, ranged = counted && stats.min < stats.max;
    // The view (考试推荐 | 成长对比) and 成长对比's 基准 and 总量 | 净值: the toolbar's segmented control (routeSwitch) as it is.
    // Its raised block sits on the second option when that input's value is "other"; data-value carries the meaning.
    // Native radios: arrow keys move within a group, and the picker stack's return focus (aria-pressed) never lands here.
    const SWITCHES = { mode: ['视图', [['exam', '考试推荐'], ['growth', '成长对比']]], basis: ['基准', [['class', '当前职业'], ['forecast', '当前现状']]], show: ['数值', [['total', '总量'], ['net', '净值']]] };
    const radioName = `exam-${++examDialogCount}`;
    const growthSwitch = (name, extra = '') => {
      const [label, options] = SWITCHES[name], group = `${radioName}-${name}${extra ? `-${extra}` : ''}`;
      return `<div class="route-segment${extra ? ` ${extra}` : ''}" role="radiogroup" aria-label="${label}" data-switch="${name}">${options.map(([value, text], i) => `<label><input type="radio" name="${group}" value="${i ? 'other' : value}" data-value="${value}"${i ? '' : ' checked'}><span>${text}</span></label>`).join('')}</div>`;
    };
    let range = counted ? seed.examRange(item, stats) : { from: null, to: null };
    let entries = [];
    const compute = () => {
      entries = counted ? seed.examEntries(stats, range.from, range.to).entries.map(entry => ({ ...entry, kind: rideKind(entry.profession, item.id, stats.part3), key: encodeURIComponent(`${entry.profession}|${JSON.stringify(entry.rides)}`) })) : [];
    };
    compute();
    // The class name opens 兵种详情 (ui/exam-detail.js); 平民 and 贵族 have no exam and stay plain text.
    const classRow = name => {
      const detail = examDetailButton('class', name, `<span class="game-text">${name}</span>`);
      return `<span class="better-class${detail ? ' exam-info-row' : ''}">${icon(name)}${detail || `<span class="game-text">${name}</span>`}</span>`;
    };
    const node = (entry, unlocked) => {
      const base = window.PROFESSIONS.base.includes(entry.profession);
      const toggle = base ? '' : `<button type="button" class="exam-unlock" data-unlock="${entry.profession}" aria-pressed="${unlocked}">${unlocked ? '取消已解锁' : '标为已解锁'}</button>`;
      return `<div class="better-node exam-node" data-tier="${entry.tier}" data-key="${entry.key}" role="group" aria-label="${words(entry)}"><span class="better-card"><span class="exam-gain"><b>+${entry.gainTotal}</b>${entry.lossTotal ? `<small>−${entry.lossTotal}</small>` : ''}</span>${examMiniStats(entry)}</span><span class="better-ridebox"><span class="better-entry">${classRow(entry.profession)}${entry.kind ? `<span class="better-rides">${examRideLines(entry.kind, entry.rides, item.id, stats.part3)}</span>` : ''}<span class="exam-count">共推荐 ${entry.count} 次<br>强烈推荐 ${entry.strong} 次</span>${toggle}</span></span></div>`;
    };
    const column = unlocked => {
      const none = !counted && !unlocked ? '没有可以统计的预测' : unlocked ? '没有已解锁的职业' : '没有未解锁的职业';
      return `<h3 class="better-caption">${unlocked ? '已解锁' : '未解锁'}</h3><div class="exam-nodes"></div><p class="better-none exam-none" hidden>${none}</p>`;
    };
    // Each column keeps the cards whose content stays.
    const cardMarkup = new WeakMap();
    const columnBox = unlocked => dialog.querySelector(`${unlocked ? '.exam-unlocked' : '.exam-locked'} > .exam-nodes`);
    const columnEntries = unlocked => entries.filter(entry => actions.classUnlocked(item, entry.profession) === unlocked);
    const makeCards = markup => cardsFrom(markup.join('')).map((card, i) => { cardMarkup.set(card, markup[i]); return card; });
    const fillColumn = (unlocked, list = columnEntries(unlocked)) => {
      const box = columnBox(unlocked), kept = new Map([...box.children].map(card => [cardMarkup.get(card), card]));
      const markup = list.map(entry => node(entry, unlocked)), made = makeCards(markup.filter(html => !kept.has(html)));
      placeCards(box, markup.map(html => kept.get(html) || made.shift()));
    };
    // The tier filter shows when the full range spans two tiers or more, so a level change never removes it.
    const filterable = counted && new Set([...new Set(stats.levels.flatMap(({ options }) => options.map(option => option.profession)))].map(seed.classTier)).size > 1;
    const stopsDown = Array.from({ length: highest + 1 }, (_, i) => highest - i);
    // 阶级: the game's own word for the class tiers (考试菜单 MID_ClassTrialMenu_JobRank).
    const slider = !filterable ? '' : `<div class="tier-filter"><h3 class="better-caption" id="exam-tier-caption">阶级</h3><div class="tier-slider" role="slider" tabindex="0" aria-labelledby="exam-tier-caption" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${highest}" style="--stops:${highest + 1}"><span class="tier-track"><span class="tier-fill"></span></span>${stopsDown.map(tier => `<span class="tier-stop" data-tier="${tier}"><i></i><span>${TIER_LABELS[tier]}</span><small class="tier-count" aria-hidden="true"></small></span>`).join('')}<span class="tier-thumb"></span></div></div>`;
    const level = value => levelLabel(item, value);
    const thumb = (end, label) => `<span class="level-thumb" data-thumb="${end}" role="slider" tabindex="0" aria-label="${label}" aria-orientation="vertical" aria-valuemin="${stats.min}" aria-valuemax="${stats.max}"></span>`;
    // The two levels stand to the right of the track, end at its top and start at its bottom, and stay there.
    const levelSlider = !ranged ? '' : `<div class="exam-levels"><h3 class="better-caption">等级</h3><div class="level-body"><div class="level-range"><span class="level-track"><span class="level-fill"></span></span>${thumb('to', '结束等级')}${thumb('from', '开始等级')}</div><div class="level-values"><span class="better-level exam-level-value" data-end="to"></span><span class="better-level exam-level-value" data-end="from"></span></div></div></div>`;
    let cap = filterable ? Math.min(seed.recommendCap(state, highest === 5), highest) : highest;
    const levelOptions = counted ? stats.levels.map(row => ({ value: row.level, label: level(row.level) })) : [];
    // Narrow layout: two compact buttons showing the choice; each opens its wheels in a bottom sheet.
    const chevron = PICK_CHEVRON;
    // 成长对比 shares this row: its 基准 switch takes the 阶级 button's place (only ranged rows can differ from the first).
    const picks = !filterable && !ranged ? '' : `<div class="exam-picks">${ranged ? `<div class="growth-basis-pick" hidden>${growthSwitch('basis')}</div>` : ''}${filterable ? `<button type="button" class="exam-pick" data-pick="tier" aria-haspopup="dialog"><span class="exam-pick-text"><span class="exam-pick-label">阶级</span><span class="exam-pick-value" data-pick-value="tier"></span></span>${chevron}</button>` : ''}${ranged ? `<button type="button" class="exam-pick" data-pick="levels" aria-haspopup="dialog"><span class="exam-pick-text"><span class="exam-pick-label">等级</span><span class="exam-pick-value better-level" data-pick-value="levels"></span></span>${chevron}</button>` : ''}</div>`;
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog better-dialog exam-dialog';
    animateMobilePickerClose(dialog);
    const stack = createPickerStack();
    stack.add(dialog);
    dialog.setAttribute('aria-labelledby', 'exam-title');
    /* The 考试推荐 | 成长对比 switch sits where nothing was: the title bar's right end on the desktop; in the narrow layout the
       title bar itself is the switch, as two tabs (sheetTabs). 成长对比 adds its own column and the 添加职业 button, both
       hidden until used. */
    const basisGroup = ranged ? `<div class="growth-basis" hidden><h3 class="better-caption">基准</h3>${growthSwitch('basis')}</div>` : '';
    const tabs = sheetTabs([{ id: 'exam', full: `${c.name} 的考试推荐`, short: '考试推荐' }, { id: 'growth', full: `${c.name} 的成长对比`, short: '成长对比' }], 'exam');
    dialog.classList.add('sheet-tabbed');
    dialog.innerHTML = `<header class="has-tabs"><h2 id="exam-title">${c.name} 的考试推荐</h2>${growthSwitch('mode', 'exam-mode-head')}${tabs}</header><div class="exam-map"><aside class="exam-side"><div class="exam-filters">${slider}${levelSlider}${basisGroup}</div>${picks}<h3 class="better-caption exam-collapse-caption"><button type="button" class="exam-collapse" aria-expanded="true" aria-controls="exam-locked-list">未解锁${chevron}</button></h3></aside><section class="exam-col exam-locked" id="exam-locked-list">${column(false)}</section><section class="exam-col exam-unlocked">${column(true)}</section><section class="growth-col" aria-label="成长对比" hidden></section></div><footer class="better-actions"><button type="button" data-growth-add hidden>添加职业</button><button data-dismiss>关闭</button></footer>`;
    const track = dialog.querySelector('.tier-slider');
    const filter = () => {
      for (const box of dialog.querySelectorAll('.exam-col .exam-node')) box.hidden = Number(box.dataset.tier) > cap;
      for (const unlocked of [false, true]) columnBox(unlocked).parentElement.querySelector('.exam-none').hidden = columnEntries(unlocked).some(entry => entry.tier <= cap);
    };
    const late = lateExamCards(dialog, items => {
      const nodes = [];
      for (const unlocked of [false, true]) {
        const list = items.filter(entry => actions.classUnlocked(item, entry.profession) === unlocked);
        const cards = makeCards(list.map(entry => node(entry, unlocked)));
        cards.forEach(card => { card.hidden = Number(card.dataset.tier) > cap; });
        columnBox(unlocked).append(...cards);
        nodes.push(...cards);
      }
      return nodes;
    });
    // Phones: the cards that stand lower than bottom, a distance from the list's start.
    const farCards = bottom => {
      if (!dialog.classList.contains('better-mobile')) return [];
      const list = dialog.classList.contains('exam-locked-collapsed') ? '.exam-unlocked' : '.exam-col';
      return [...dialog.querySelectorAll(`${list} .exam-node`)].filter(node => !node.hidden).slice(examCardsFor(bottom));
    };
    // first: on phones only the cards that can be on screen; late brings the rest.
    const draw = (first = false) => {
      // Read before the cards change: it would lay them all out after.
      const height = innerHeight, bottom = map.scrollTop + height, rest = [];
      details.close();
      late.stop();
      let room = first && dialog.classList.contains('better-mobile') ? examCardsFor(height) : Infinity;
      for (const unlocked of [false, true]) {
        const list = columnEntries(unlocked), end = list.findIndex(entry => entry.tier <= cap && --room < 0);
        fillColumn(unlocked, end < 0 ? list : list.slice(0, end));
        if (end >= 0) rest.push(...list.slice(end));
      }
      // How many cards each tier stop keeps, in the levels now chosen.
      if (track) for (const stop of track.querySelectorAll('.tier-stop')) stop.querySelector('.tier-count').textContent = String(entries.filter(entry => entry.tier <= Number(stop.dataset.tier)).length);
      filter();
      // The keyboard's focus follows a marked card, which has to be in the layout for that.
      late.start(rest, first || !UI_MEDIA.coarseInput.matches || document.documentElement.dataset.inputMode === 'keyboard' ? [] : farCards(bottom));
    };
    const pickValue = name => dialog.querySelector(`[data-pick-value="${name}"]`);
    const setCap = (value, animate = true) => {
      cap = Math.max(0, Math.min(highest, value));
      if (track) {
        track.style.setProperty('--at', String(highest - cap));
        track.setAttribute('aria-valuenow', String(cap));
        track.setAttribute('aria-valuetext', cap === highest ? `全部（到${TIER_LABELS[cap]}职业）` : `到${TIER_LABELS[cap]}职业为止`);
        for (const stop of track.querySelectorAll('.tier-stop')) stop.classList.toggle('in', Number(stop.dataset.tier) <= cap);
      }
      if (pickValue('tier')) pickValue('tier').innerHTML = tierPickValue(cap);
      if (animate) examAnimate(dialog, filter); else filter();
    };
    // Shows a range on the slider without counting it yet (while a thumb is dragged).
    const levels = dialog.querySelector('.exam-levels');
    let shown = { ...range };
    const showRange = next => {
      shown = { ...next };
      if (pickValue('levels')) pickValue('levels').textContent = next.from === next.to ? level(next.from) : `${level(next.from)}–${level(next.to)}`;
      if (!levels) return;
      const at = value => (value - stats.min) / (stats.max - stats.min);
      levels.style.setProperty('--lo', String(at(next.from)));
      levels.style.setProperty('--hi', String(at(next.to)));
      for (const end of ['from', 'to']) {
        levels.querySelector(`.exam-level-value[data-end="${end}"]`).textContent = level(next[end]);
        const knob = levels.querySelector(`[data-thumb="${end}"]`);
        knob.setAttribute('aria-valuenow', String(next[end]));
        knob.setAttribute('aria-valuetext', level(next[end]));
      }
    };
    const commitRange = next => {
      showRange(next);
      if (next.from === range.from && next.to === range.to) return;
      range = { ...next };
      actions.setExamRange(item, range, stats);
      if (growth.active()) examAnimate(dialog, () => { compute(); draw(); growth.draw(); }, growth.col);
      else { growth.stale(); examAnimate(dialog, () => { compute(); draw(); }); }
    };
    if (track) wireTierSlider(track, highest, () => cap, setCap);
    const disposeLevelRange = levels ? wireLevelRange(levels, { min: stats.min, max: stats.max, get: () => shown, show: showRange, commit: commitRange }) : null;
    /* The sheet (iOS picker in a bottom sheet): its wheels side by side under one selection band. The wheels
       only pick; 完成 applies the choice, and closing any other way leaves it as it was. */
    const openSheet = name => {
      const tier = name === 'tier';
      const sheet = document.createElement('dialog');
      sheet.className = 'app-dialog ride-picker exam-wheel-sheet';
      animateMobilePickerClose(sheet);
      stack.add(sheet);
      sheet.setAttribute('aria-labelledby', 'exam-sheet-title');
      const wheels = tier ? wheelMarkup('tier', '阶级', TIER_LABELS.slice(0, highest + 1).map((label, t) => ({ value: t, label })), cap)
        : wheelMarkup('from', '开始', levelOptions, range.from) + wheelMarkup('to', '结束', levelOptions, range.to);
      sheet.innerHTML = `<div class="ride-titlebar"><h2 id="exam-sheet-title">${tier ? '阶级' : '等级'}</h2></div><div class="exam-wheels">${wheels}<span class="wheel-band" aria-hidden="true"></span></div><div class="profession-footer"><button type="button" class="primary" data-done>完成</button></div>`;
      const wheelOf = key => sheet.querySelector(`.wheel[data-wheel="${key}"]`);
      let pickedCap = cap, picked = { ...range }, wheelFrom = null, wheelTo = null;
      const wheelTier = tier ? wireWheel(wheelOf('tier'), { settle: value => { pickedCap = value; } }) : null;
      if (!tier) {
        // A start past the end (or an end before the start) takes the other wheel with it, as iOS date wheels do.
        wheelFrom = wireWheel(wheelOf('from'), { settle: value => {
          picked = { from: value, to: Math.max(value, picked.to) };
          wheelTo.go(picked.to, false);
        } });
        wheelTo = wireWheel(wheelOf('to'), { settle: value => {
          picked = { from: Math.min(value, picked.from), to: value };
          wheelFrom.go(picked.from, false);
        } });
      }
      let done = false;
      sheet.addEventListener('click', e => { if (e.target.closest('[data-done]')) { done = true; sheet.close(); } });
      sheet.addEventListener('close', () => {
        retireDialog(sheet);
        if (done) { if (tier) { if (pickedCap !== cap) setCap(pickedCap); } else commitRange(picked); }
        if (!stack.closing && !UI_MEDIA.coarseInput.matches) dialog.querySelector(`[data-pick="${name}"]`)?.focus({ preventScroll: true });
      }, { once: true });
      document.body.append(sheet);
      sheet.showModal();
      // Wheels find their rows once laid out.
      wheelTier?.go(cap, false); wheelFrom?.go(range.from, false); wheelTo?.go(range.to, false);
      // Touch opens with nothing ringed (as the dialog itself does); keyboard and mouse land on the first wheel.
      if (UI_MEDIA.coarseInput.matches) { sheet.tabIndex = -1; sheet.style.outline = 'none'; sheet.focus({ preventScroll: true }); }
      else wheelOf(tier ? 'tier' : 'from')?.focus({ preventScroll: true });
    };
    // 标为已解锁 / 取消已解锁, from a card or from its 兵种详情.
    const toggleUnlock = name => {
      actions.setClassUnlocked(item, name, !actions.classUnlocked(item, name));
      examAnimate(dialog, draw);
      dialog.querySelector(`[data-unlock="${CSS.escape(name)}"]`)?.focus({ preventScroll: true });
    };
    const details = examDetails({ dialog, stack, unlocked: name => actions.classUnlocked(item, name), toggleUnlock });
    /* 未解锁 folds like an iOS disclosure group: the section's own height runs from where it is to its end state with
       its overflow clipped, so the edge reveals or conceals the rows, the chevron turns on the same clock, and what
       follows (the margin and 已解锁) rides the edge. Nothing scales, so no text reflows. Only the part of the list in
       view travels: a long list is cut at the bottom of the scroll area (the cut is out of sight) and settles at once
       when the motion ends, so the distance never exceeds the screen.
       Collapsing from inside the list ends at the top of 已解锁, right under the header, however far the view had
       scrolled: the edge rides up to the header with the view held, then the scroll position goes to 0 in the same frame
       the list is hidden (the two layouts show the same pixels). Past the list the view keeps what it shows. */
    const map = dialog.querySelector('.exam-map'), side = dialog.querySelector('.exam-side');
    const lockedList = dialog.querySelector('.exam-locked'), unlockedList = dialog.querySelector('.exam-unlocked');
    const collapseAnimations = new Set();
    // Back to the static layout: nothing animated, the list displayed or hidden by the class alone.
    const stopCollapseAnimation = () => {
      for (const animation of collapseAnimations) animation.cancel();
      collapseAnimations.clear();
      dialog.classList.remove('exam-locked-moving');
      lockedList.inert = false;
    };
    const animateCollapse = (node, frames) => {
      const animation = node.animate(frames, { ...EXAM_RESIZE, fill: 'forwards' });
      collapseAnimations.add(animation);
      return animation.finished;
    };
    /* 成长对比: the total each stat would grow over the chosen levels if the person stayed in one class, against a
       基准. 当前职业 is one class, ride and friendship LV on every counted level (first the next level's); 当前现状 is the
       forecast as it stands, offered only when a level in the range has another class or ride than the next level.
       The picks and the 基准 live in this dialog only: nothing is written, and they start afresh on the next open.
       Each option's levels are grown once (RiggingSeed.growthLevels) and summed per range. */
    const growth = (() => {
      const col = dialog.querySelector('.growth-col'), addButton = dialog.querySelector('[data-growth-add]');
      const part3 = stats.part3, first = counted ? stats.levels[0].row : null;
      const keyOf = option => `${option.profession}|${option.ride?.id ?? ''}|${option.ride?.level ?? 0}`;
      const same = (a, b) => keyOf(a) === keyOf(b);
      const cache = new Map();
      const levelsOf = option => {
        if (!cache.has(keyOf(option))) cache.set(keyOf(option), seed.growthLevels(state, c, stats, option) || []);
        return cache.get(keyOf(option));
      };
      // drawn: the column shows the current choices, so coming back to it writes nothing.
      let mode = 'exam', basisKind = 'class', basis = null, picks = null, offered = false, show = 'total', drawn = false;
      const scrolls = { exam: 0, growth: 0 };
      const sum = list => list.reduce((a, b) => a + b, 0);
      const kindOf = name => rideKind(name, item.id, part3);
      const rideOf = (name, kind = kindOf(name)) => kind ? rememberedRide(item.id, kind, undefined, part3) : null;
      const setSwitch = (name, value) => dialog.querySelectorAll(`[data-switch="${name}"] input`).forEach(input => { input.checked = input.dataset.value === value; });
      const rideName = ride => window.RIDES.byId[ride.id]?.name ?? '';
      const rideLine = (kind, ride) => {
        if (!kind) return '';
        const line = ride ? `<span class="better-ride better-ride-wrap">${rideIcon(kind, ride)}<span class="better-ride-text"><span>${rideName(ride)}</span><span class="better-hearts">${heartIcon(ride.level)}</span></span></span>`
          : `<span class="better-ride">${rideIcon(kind, null)}<span>无配属</span></span>`;
        return `<span class="better-rides">${line}</span>`;
      };
      const optionRows = option => `<span class="better-class">${icon(option.profession)}<span class="game-text">${option.profession}</span></span>${rideLine(kindOf(option.profession), option.ride)}`;
      const optionWords = option => `${option.profession}${kindOf(option.profession) ? `，${option.ride ? `${rideName(option.ride)} 友好LV${option.ride.level}` : '无配属'}` : ''}`;
      // The level-up board. 总量: each stat's total; 净值: its difference from the 基准 (— when the same). Either way a gain
      // or loss frames the cell and draws a thin diverging bar on its bottom edge, on one scale for every card (the largest
      // difference is a half). The 基准 always shows its totals, unmarked.
      const board = (totals, diff = null, scale = 1) => `<span class="mini-stats" aria-hidden="true">${STATS.map((stat, i) => {
        const value = totals[i], d = diff ? diff[i] : 0;
        const text = !diff || show === 'total' ? value || '—' : d > 0 ? `<i class="exam-up">+${d}</i>` : d < 0 ? `<i class="exam-down">−${-d}</i>` : '—';
        const bar = d ? `<i class="growth-bar ${d > 0 ? 'up' : 'down'}" style="--bar:${Math.abs(d) / scale}"></i>` : '';
        return `<span class="mini-stat ${value ? 'active' : ''} ${d > 0 ? 'more' : d < 0 ? 'less' : ''}" style="--row:${i < 5 ? i + 1 : i - 3};--col:${i < 5 ? 1 : 2}"><span>${stat}</span><b>${text}</b>${bar}</span>`;
      }).join('')}</span>`;
      const signed = d => d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
      const changes = diff => STATS.map((stat, i) => diff[i] ? `${stat}${diff[i] > 0 ? '多' : '少'} ${Math.abs(diff[i])}` : '').filter(Boolean).join('，');
      // The distinct classes and rides the forecast uses in the range, in order.
      const forecastOptions = () => {
        const list = [];
        for (const { level, row } of stats.levels) if (level >= range.from && level <= range.to && !list.some(option => same(option, row))) list.push({ profession: row.profession, ride: row.ride });
        return list;
      };
      const showBasis = on => dialog.querySelectorAll('.growth-basis, .growth-basis-pick').forEach(box => { box.hidden = !on; });
      // The same cards in the same order only take their new figures; any other change writes the list anew.
      const written = new WeakMap();
      const fill = (box, list) => {
        const old = [...box.children], same = old.length === list.length && old.every((card, i) => card.dataset.key === list[i].key);
        placeCards(box, list.map((next, i) => {
          let card = same ? old[i] : null;
          const was = card && written.get(card);
          if (was?.box !== next.box) {
            [card] = cardsFrom(`<div class="better-node exam-node growth-node${next.extra || ''}" data-key="${next.key}" role="group">${next.card}<span class="better-ridebox"><span class="better-entry">${next.box}</span></span></div>`);
          } else if (was.card !== next.card) card.querySelector('.better-card').replaceWith(...cardsFrom(next.card));
          card.setAttribute('aria-label', next.label);
          written.set(card, next);
          return card;
        }));
      };
      const draw = () => {
        drawn = true;
        if (!counted) { col.innerHTML = '<p class="better-none">没有可以统计的预测</p>'; return; }
        offered = stats.levels.some(({ level, row }) => level >= range.from && level <= range.to && !same(row, first));
        if (!offered) basisKind = 'class';
        showBasis(offered);
        setSwitch('basis', basisKind);
        const base = seed.growthTotals(basisKind === 'forecast' ? seed.forecastLevels(stats) : levelsOf(basis), range.from, range.to), baseTotal = sum(base);
        const cards = picks.map((option, order) => {
          const totals = seed.growthTotals(levelsOf(option), range.from, range.to);
          return { option, order, totals, diff: totals.map((value, i) => value - base[i]), delta: sum(totals) - baseTotal };
        }).sort((a, b) => b.delta - a.delta || a.order - b.order);
        const scale = Math.max(1, ...cards.flatMap(card => card.diff.map(Math.abs)));
        const tag = '<span class="growth-tag">基准</span>';
        const baseBox = basisKind === 'forecast'
          ? `${tag}<span class="growth-note">当前预测</span>${forecastOptions().map(optionRows).join('')}`
          : `${tag}${optionRows(basis)}<span class="growth-actions"><button type="button" class="growth-action" data-growth-change aria-haspopup="dialog">更换职业</button></span>`;
        const baseWords = basisKind === 'forecast' ? '基准：当前预测' : `基准：${optionWords(basis)}`;
        const baseNode = { key: `basis:${encodeURIComponent(basisKind === 'forecast' ? 'forecast' : keyOf(basis))}`, label: `${baseWords}，合计 ${baseTotal} 点`, extra: ' growth-base',
          card: `<span class="better-card"><span class="exam-gain"><b>${baseTotal}</b></span>${board(base)}</span>`, box: baseBox };
        const node = card => {
          const key = encodeURIComponent(keyOf(card.option)), total = sum(card.totals);
          const words = `${optionWords(card.option)}，合计 ${total} 点，${card.delta ? `比基准${card.delta > 0 ? '多' : '少'} ${Math.abs(card.delta)} 点` : '与基准相同'}${changes(card.diff) ? `：${changes(card.diff)}` : ''}`;
          return { key, label: words, card: `<span class="better-card"><span class="exam-gain"><b>${show === 'total' ? total : signed(card.delta)}</b></span>${board(card.totals, card.diff, scale)}</span>`,
            box: `${optionRows(card.option)}<span class="growth-actions"><button type="button" class="growth-action" data-growth-basis="${key}">设为基准</button><button type="button" class="growth-action" data-growth-remove="${key}">移除</button></span>` };
        };
        if (!col.firstElementChild) col.innerHTML = `<div class="exam-nodes growth-nodes"></div><div class="growth-head"><h3 class="better-caption">对比</h3>${growthSwitch('show')}</div><div class="exam-nodes growth-nodes"></div><p class="better-none exam-none">点“添加职业”选择要对比的兵种</p>`;
        const [baseList, pickList] = col.querySelectorAll('.growth-nodes');
        fill(baseList, [baseNode]);
        fill(pickList, cards.map(node));
        col.querySelector('.exam-none').hidden = cards.length > 0;
        setSwitch('show', show);
      };
      const redraw = () => examAnimate(dialog, draw, col);
      const pickOf = key => picks.find(option => encodeURIComponent(keyOf(option)) === key);
      // 设为基准: the card and the 当前职业 基准 trade places, so neither is lost.
      const makeBasis = option => {
        const old = basis;
        picks = picks.filter(pick => !same(pick, option));
        if (old && !same(old, option) && !picks.some(pick => same(pick, old))) picks.push(old);
        basis = { ...option };
        basisKind = 'class';
      };
      // Picker layers opened from here, on the dialog's own stack (same dimming, exit and Esc).
      const layers = () => {
        const opened = [];
        return { opened, add(layer) { stack.add(layer); opened.push(layer); }, get closing() { return stack.closing; } };
      };
      const closeLayers = opened => {
        const open = opened.filter(layer => layer.open);
        const group = { duration: 220, startTime: document.timeline.currentTime, distance: Math.max(0, ...open.map(layer => layer.getBoundingClientRect().height)) + 24 };
        open.forEach(layer => { layer.pickerGroupExit = group; layer.close(); });
      };
      // After the stack has put focus back on the dialog, move it to the button that opened the menu.
      const refocus = selector => setTimeout(() => { if (dialog.open && !stack.closing) dialog.querySelector(selector)?.focus({ preventScroll: true }); });
      // 添加职业: the class menu as a multi-pick. A class without a mount toggles; a mounted class goes on to its ride and
      // friendship LV (as the card flows do), and each confirmed ride is one more card.
      const openAdd = () => {
        const stackLayers = layers();
        const press = () => stackLayers.opened[0]?.querySelectorAll('[data-class]').forEach(button => button.setAttribute('aria-pressed', String(picks.some(pick => pick.profession === button.dataset.class))));
        professionDialog(null, false, false, chosen => {
          const kind = kindOf(chosen);
          if (!kind) {
            const option = { profession: chosen, ride: null };
            if (picks.some(pick => same(pick, option))) picks = picks.filter(pick => !same(pick, option));
            else if (basisKind !== 'class' || !same(basis, option)) picks.push(option);
            press(); redraw();
            return;
          }
          const had = picks.findLast(pick => pick.profession === chosen);
          rideDialog(kind, had ? had.ride : rideOf(chosen, kind), ride => {
            const option = { profession: chosen, ride };
            if (!picks.some(pick => same(pick, option)) && (basisKind !== 'class' || !same(basis, option))) picks.push(option);
            stackLayers.opened.at(-1).close();
            press(); redraw();
          }, () => {}, true, item.id, stackLayers, part3);
        }, () => refocus('[data-growth-add]'), [item.id], stackLayers, part3);
        stackLayers.opened[0].querySelector('#profession-title').textContent = '添加职业';
        press();
      };
      // 更换职业 on the 基准 card: the same menu, one pick.
      const openChange = () => {
        const stackLayers = layers();
        professionDialog(basis.profession, false, false, chosen => {
          const kind = kindOf(chosen), done = ride => { makeBasis({ profession: chosen, ride }); closeLayers(stackLayers.opened); redraw(); };
          if (!kind) { done(null); return; }
          rideDialog(kind, kind === kindOf(basis.profession) ? basis.ride : rideOf(chosen, kind), done, () => {}, true, item.id, stackLayers, part3);
        }, () => refocus('[data-growth-change]'), [item.id], stackLayers, part3);
        stackLayers.opened[0].querySelector('#profession-title').textContent = '基准职业';
      };
      const setMode = next => {
        if (next === mode) return;
        details.close();
        stopCollapseAnimation();
        scrolls[mode] = map.scrollTop;
        mode = next;
        const on = mode === 'growth';
        if (on && !picks) {
          // The first visit in this open: the next level's class and ride, against the classes marked 已解锁 (with the
          // ride last used for their mount).
          basis = first ? { profession: first.profession, ride: first.ride } : null;
          picks = (item.unlockedClasses || []).filter(name => name !== basis?.profession && actions.classAllowed(state, item.id, name, part3)).map(name => ({ profession: name, ride: rideOf(name) }));
        }
        // Only what is in view fades: the whole list is too large a layer.
        const viewParts = () => {
          const view = map.getBoundingClientRect();
          return [...map.querySelectorAll('.exam-node, .exam-col > .better-caption, .growth-head, .better-none')].filter(node => {
            const box = node.getBoundingClientRect();
            return box.height && box.bottom > view.top && box.top < view.bottom;
          });
        };
        if (!on) late.start([], farCards(scrolls.exam + innerHeight));
        switchSheetView(dialog, () => {
          dialog.classList.toggle('growth-mode', on);
          dialog.querySelector('#exam-title').textContent = `${c.name} 的${on ? '成长对比' : '考试推荐'}`;
          setSwitch('mode', mode);
          selectSheetTab(dialog, mode);
          col.hidden = !on; addButton.hidden = !on || !counted;
          if (on && !drawn) draw();
          else showBasis(on && offered);
          map.scrollTop = scrolls[mode];
          syncCaptionTop();
        }, viewParts);
      };
      dialog.addEventListener('change', e => {
        const segment = e.target.closest('[data-switch]'), name = segment?.dataset.switch, value = e.target.dataset.value;
        const second = e.target.value === 'other';
        if (name === 'mode' && value !== mode) { setMode(value); slideSegment(segment, second); }
        else if (name === 'basis' && value !== basisKind) { basisKind = value; redraw(); slideSegment(segment, second); }
        else if (name === 'show' && value !== show) {
          show = value;
          draw();
          slideSegment(col.querySelector('[data-switch="show"]'), second);
          // Only the compared cards' figures change.
          if (motionAllowed()) playOncePainted([...col.querySelectorAll('.growth-node:not(.growth-base) b')].map(b => b.animate({ opacity: [0, 1] }, { duration: MOTION.medium, easing: 'ease-out' })));
          col.querySelector(`[data-switch="show"] [data-value="${show}"]`).focus({ preventScroll: true });
        }
      });
      const click = e => {
        if (e.target.closest('[data-switch]')) return true;
        const tabButton = e.target.closest('.sheet-tab');
        if (tabButton) { setMode(tabButton.dataset.tab); return true; }
        if (e.target.closest('[data-growth-add]')) { openAdd(); return true; }
        if (e.target.closest('[data-growth-change]')) { openChange(); return true; }
        const remove = e.target.closest('[data-growth-remove]'), promote = e.target.closest('[data-growth-basis]');
        if (remove) {
          // Focus moves to the next card's 移除 (or 添加职业), as a list does after a delete.
          const at = [...col.querySelectorAll('[data-growth-remove]')].indexOf(remove);
          picks = picks.filter(pick => pick !== pickOf(remove.dataset.growthRemove));
          redraw();
          const rest = [...col.querySelectorAll('[data-growth-remove]')];
          (rest[Math.min(at, rest.length - 1)] || addButton).focus({ preventScroll: true });
          return true;
        }
        if (promote) {
          makeBasis(pickOf(promote.dataset.growthBasis));
          redraw();
          col.querySelector('[data-growth-change]')?.focus({ preventScroll: true });
          return true;
        }
        return false;
      };
      return { col, draw, click, active: () => mode === 'growth', stale: () => { drawn = false; } };
    })();
    dialog.addEventListener('click', e => {
      if (growth.click(e)) return;
      const collapse = e.target.closest('.exam-collapse');
      if (collapse) {
        const collapsing = collapse.getAttribute('aria-expanded') === 'true';
        const arrow = collapse.querySelector('.exam-pick-chevron');
        // Read where everything is now, mid-motion included, before cancelling, so a quick reversal continues from here.
        const hold = side.getBoundingClientRect().bottom, before = lockedList.getBoundingClientRect(), anchor = unlockedList.getBoundingClientRect().top;
        const now = reduceMotion() ? null : { height: before.height, margin: getComputedStyle(unlockedList).marginTop, turn: getComputedStyle(arrow).transform };
        const inside = collapsing && before.top < hold - .5 && before.bottom > hold, past = collapsing && before.bottom <= hold;
        // Where the view ends up: at the top of what follows when it was inside the list; unchanged on screen when it was past it.
        const settleScroll = () => {
          if (inside) map.scrollTop = 0;
          else if (past) map.scrollTop += unlockedList.getBoundingClientRect().top - anchor;
        };
        stopCollapseAnimation();
        collapse.setAttribute('aria-expanded', String(!collapsing));
        dialog.classList.toggle('exam-locked-collapsed', collapsing);
        if (!now || past) {
          // Instant, or the list is out of sight (only the chevron turns).
          settleScroll();
          if (now) Promise.all([animateCollapse(arrow, [{ transform: now.turn }, { transform: getComputedStyle(arrow).transform }])]).then(stopCollapseAnimation, () => {});
          return;
        }
        // The list stays displayed (clipped, and unreadable while it leaves) until the motion ends.
        dialog.classList.add('exam-locked-moving');
        lockedList.inert = collapsing;
        const full = lockedList.getBoundingClientRect(), view = map.getBoundingClientRect();
        const shown = Math.min(full.height, Math.max(0, view.top + map.clientHeight - full.top));
        // From inside the list the edge rides up to the header when what follows still fills the view (the view is held until the end); otherwise the scroll area shrinks and clamps the view by itself.
        const end = !collapsing ? shown : inside && map.scrollHeight - full.height >= map.clientHeight ? hold - full.top : 0;
        const margin = getComputedStyle(unlockedList).marginTop;
        const folds = [
          animateCollapse(lockedList, [{ height: `${Math.min(now.height, shown)}px` }, { height: `${end}px` }]),
          animateCollapse(arrow, [{ transform: now.turn }, { transform: getComputedStyle(arrow).transform }])
        ];
        if (margin !== now.margin) folds.push(animateCollapse(unlockedList, [{ marginTop: now.margin }, { marginTop: margin }]));
        // The last frame holds until the class settles, so the list never shows at its full height for a frame.
        Promise.all(folds).then(() => { stopCollapseAnimation(); settleScroll(); }, () => {});
        return;
      }
      const pick = e.target.closest('[data-pick]');
      if (pick) { openSheet(pick.dataset.pick); return; }
      const unlock = e.target.closest('[data-unlock]');
      if (unlock) { toggleUnlock(unlock.dataset.unlock); return; }
      if (e.target.closest('[data-dismiss]')) dialog.close();
    });
    const mobile = () => { stopCollapseAnimation(); late.finish(); dialog.classList.toggle('better-mobile', !UI_MEDIA.wideRecordRow.matches); };
    const lockedCaption = dialog.querySelector('.exam-collapse-caption');
    // Both offsets are set where they are used: on the map they would restyle every card, on each frame of a scroll.
    let captionFrame = 0, captionPush = null;
    const pushCaption = () => {
      captionFrame = 0;
      // 成长对比 hides both lists, so nothing pushes the header's last row.
      if (!dialog.classList.contains('better-mobile') || growth.active()) {
        lockedCaption.style.removeProperty('--exam-caption-shift');
        captionPush = null;
        return;
      }
      // Read the section boundary, not its already-sticky heading. Normalize the sheet's entrance scale.
      const header = side.getBoundingClientRect(), scale = header.height / side.offsetHeight || 1;
      const push = Math.min(lockedCaption.offsetHeight, Math.max(0, (header.bottom - unlockedList.getBoundingClientRect().top) / scale));
      if (push !== captionPush) {
        captionPush = push;
        lockedCaption.style.setProperty('--exam-caption-shift', `${-push}px`);
      }
    };
    const queueCaption = () => { if (!captionFrame) captionFrame = requestAnimationFrame(pushCaption); };
    const syncCaptionTop = () => {
      if (dialog.classList.contains('better-mobile')) {
        unlockedList.style.setProperty('--exam-caption-top', `${side.offsetHeight + parseFloat(getComputedStyle(side).top) - lockedCaption.offsetHeight}px`);
      } else unlockedList.style.removeProperty('--exam-caption-top');
      queueCaption();
    };
    const headerObserver = new ResizeObserver(syncCaptionTop);
    headerObserver.observe(side);
    headerObserver.observe(lockedList);
    headerObserver.observe(unlockedList);
    map.addEventListener('scroll', queueCaption, { passive: true });
    window.addEventListener('resize', mobile);
    UI_MEDIA.wideRecordRow.addEventListener('change', mobile);
    dialog.addEventListener('close', () => { late.stop(); headerObserver.disconnect(); cancelAnimationFrame(captionFrame); map.removeEventListener('scroll', queueCaption); details.dispose(); stopCollapseAnimation(); disposeLevelRange?.(); window.removeEventListener('resize', mobile); UI_MEDIA.wideRecordRow.removeEventListener('change', mobile); retireDialog(dialog); resolve(); }, { once: true });
    mobile();
    draw(true);
    setCap(cap, false);
    showRange(range);
    document.body.append(dialog);
    dialog.showModal();
    syncCaptionTop();
    if (UI_MEDIA.coarseInput.matches) { dialog.tabIndex = -1; dialog.style.outline = 'none'; dialog.focus({ preventScroll: true }); }
    else dialog.querySelector('[data-dismiss]')?.focus({ preventScroll: true });
  });
}

document.addEventListener('keydown', e => {
  if (e.target.matches('[data-better]') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault(); e.stopImmediatePropagation(); openBetterChoices(e.target); return;
  }
  if (e.target.matches('[data-profession]') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault(); e.stopImmediatePropagation(); openProfessionPicker(e.target);
  }
}, true);
