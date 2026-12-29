/* Mobile shell: iOS-style navigation bar, the step 3 column board and its list modes.
   Active only while UI_MEDIA.mobileShell matches; desktop never builds any of it. Business actions stay
   in the page itself: navigation bar buttons forward to the page's own controls, so every delegated
   handler, disabled state and confirmation is the one the desktop uses. Loaded after app.js. */
(() => {
  const media = UI_MEDIA.mobileShell;
  // Short screens (a phone on its side) keep the compact bar on every page, as iOS does in landscape.
  const shortScreen = matchMedia('(height <= 500px)');
  const header = document.querySelector('body>header');
  const TITLES = { select: '选择人物', levels: '初始设置', summary: '升级记录' };
  // The bar shows the brand (the header's star and name) in place of a page title.
  const BRAND_TITLE = '<span class="m-nav-brand"><svg viewBox="0 0 32 40" width="20" height="25" fill="currentColor" aria-hidden="true"><path d="M16 3C13 14 10 17 2 20c8 3 11 6 14 17 3-11 6-14 14-17C22 17 19 14 16 3Z"/></svg>Rigging Buddy</span>';
  const ICONS = {
    back: '<svg viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2 2 10l8 8"/></svg>',
    add: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9.25"/><circle cx="7.6" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="16.4" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>'
  };
  // Display state for this visit only: never saved, reset when step 3 is left.
  let sortMode = false, sortWanted = false, settingsOpen = false, nav = null, largeTitle = null, frame = 0;
  // Watches #app for the changes that move the shell (set up at the end of this file).
  let watch = null;
  const columnScroll = new Map();
  let boardScroll = 0;
  /* Where the board stood, kept for this tab only (sessionStorage), so a refresh reopens each column where it
     was instead of at its rest. Read once; each column takes its position the first time it is placed. */
  const POSITIONS_KEY = 'rigging-buddy:mobile-board';
  let reloaded = null;
  try { reloaded = JSON.parse(sessionStorage.getItem(POSITIONS_KEY) || 'null'); } catch { reloaded = null; }
  if (reloaded) {
    if (Number.isFinite(reloaded.board)) boardScroll = reloaded.board;
    Object.entries(reloaded.forecast || {}).forEach(([id, length]) => {
      if (Number.isFinite(length) && !forecastLengths.has(id)) forecastLengths.set(id, length);
    });
  }
  let saveTimer = 0;
  function savePositions() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const columns = Object.fromEntries(columnScroll);
      // Columns not placed yet since the refresh keep the position they were read with.
      Object.entries(reloaded?.columns || {}).forEach(([id, top]) => { if (!(id in columns)) columns[id] = top; });
      try { sessionStorage.setItem(POSITIONS_KEY, JSON.stringify({ board: boardScroll, columns, forecast: Object.fromEntries(forecastLengths) })); } catch { /* Optional storage. */ }
    }, 200);
  }
  let knownBoard = null;
  // Another save slot (app.js switchSlot): its board starts at rest, and the stored positions are dropped.
  document.addEventListener('rigging-slot-switch', () => {
    clearTimeout(saveTimer);
    columnScroll.clear(); recordCounts.clear(); columnMarks.clear();
    boardScroll = 0; reloaded = null; knownBoard = null; boardShown = false; sortMode = sortWanted = false;
    try { sessionStorage.removeItem(POSITIONS_KEY); } catch { /* Optional storage. */ }
  });

  const onSummary = () => page === 'summary';
  const listMode = () => sortMode || app.classList.contains('multi-select-mode');

  /* ---------- Navigation bar ---------- */
  /* iPhone Safari with its address bar at the bottom starts the page right under the status bar, already 11px clear of
     the Dynamic Island (13px of a notch): the bar is lower there (mobile/shell.css), its icons as far from the island as
     from the line under them. 100lvh is then over 100px short of the screen; with the address bar on
     top it is short by the status bar at most, and the bar keeps its height, as in every other browser. */
  const NOTCHED = [812, 844, 896, 926];
  const phoneSafari = /iPhone/.test(navigator.userAgent) && /Version\/[\d.]+ .*Safari\//.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo|GSA\//.test(navigator.userAgent);
  function fitStatusBar(tall) {
    const { width, height } = screen, { classList } = document.documentElement;
    const tallest = tall.getBoundingClientRect().height;
    const under = height >= 812 && window.innerWidth === width && tallest > height / 2 && tallest <= height - 80;
    if (classList.contains('m-under-status') === under) return;
    classList.toggle('m-under-status', under);
    classList.toggle('m-under-notch', under && NOTCHED.includes(height));
    // The board takes the height the bar gives up.
    if (nav) schedule();
  }
  if (phoneSafari) {
    // Stays in the page: 100lvh follows a moved address bar late, after the window's last resize.
    const tall = document.createElement('div');
    tall.setAttribute('aria-hidden', 'true');
    tall.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.append(tall);
    fitStatusBar(tall);
    new ResizeObserver(() => fitStatusBar(tall)).observe(tall);
    window.addEventListener('resize', () => fitStatusBar(tall));
  }
  function buildNav() {
    if (nav) return;
    nav = document.createElement('div');
    nav.className = 'm-nav';
    nav.innerHTML = '<div class="m-nav-bar"><div class="m-nav-leading"></div><span class="m-nav-title" aria-hidden="true"></span><div class="m-nav-trailing"></div></div>';
    header.append(nav);
    // The large title scrolls with the page under the pinned bar, so it lives outside the sticky header.
    largeTitle = document.createElement('h1');
    largeTitle.className = 'm-large-title';
    header.after(largeTitle);
    header.classList.add('m-header');
    nav.addEventListener('click', onNavClick);
  }
  function removeNav() {
    if (!nav) return;
    nav.remove(); nav = null;
    largeTitle?.remove(); largeTitle = null;
    header.classList.remove('m-header', 'm-collapsed', 'm-compact');
  }
  // A forwarding button: same label, same disabled state, and the click goes to the original control.
  function proxy(source, { label = source.textContent.trim(), icon = '', kind = '', aria = label } = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `m-nav-button ${kind}`.trim();
    button.innerHTML = `${icon}${icon && kind.includes('icon') ? '' : `<span>${label}</span>`}`;
    button.setAttribute('aria-label', aria);
    button.disabled = source.disabled;
    button._source = source;
    return button;
  }
  function local(action, { label, icon = '', kind = '', aria = label, pressed } = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `m-nav-button ${kind}`.trim();
    button.innerHTML = `${icon}${icon && kind.includes('icon') ? '' : `<span>${label}</span>`}`;
    button.setAttribute('aria-label', aria);
    if (pressed !== undefined) button.setAttribute('aria-pressed', String(pressed));
    button.dataset.mobileAction = action;
    return button;
  }
  function navItems() {
    const leading = [], trailing = [];
    const find = name => app.querySelector(`[data-nav="${name}"]`);
    if (page === 'select') {
      const back = find('back');
      if (back) leading.push(proxy(back, { label: '记录', icon: ICONS.back, kind: 'm-back', aria: '返回升级记录' }));
      const undo = find('undo');
      if (undo) trailing.push(proxy(undo));
      const restore = find('restore');
      if (restore) trailing.push(proxy(restore));
    } else if (page === 'levels') {
      const back = find('back');
      if (back) leading.push(proxy(back, { label: '选择', icon: ICONS.back, kind: 'm-back', aria: '返回选择人物' }));
    } else if (page === 'summary') {
      leading.push(local('sort', { label: sortWanted ? '完成' : '排序', aria: sortWanted ? '完成排序' : '调整人物顺序', pressed: sortWanted }));
      trailing.push(local('settings', { label: '显示设置', icon: ICONS.settings, kind: 'icon', aria: '剧情范围、路线与兵种推荐范围', pressed: settingsOpen }));
      const add = find('add');
      if (add) trailing.push(proxy(add, { icon: ICONS.add, kind: 'icon', aria: '添加人物' }));
      trailing.push(local('more', { label: '更多', icon: ICONS.more, kind: 'icon', aria: '存档与更多操作' }));
    }
    return { leading, trailing };
  }
  // Only rebuild when something visible changed, so focus and press states survive page updates.
  function signature(items) {
    return items.map(button => `${button.className}|${button.textContent}|${button.disabled}|${button.getAttribute('aria-pressed')}|${button.getAttribute('aria-label')}`).join(';');
  }
  function refreshNav() {
    if (!media.matches) { removeNav(); return; }
    buildNav();
    const title = TITLES[page] || '';
    // Steps 1-3 show the brand in the middle of the bar instead of a page title (the large title stays,
    // hidden, as the heading for screen readers). Other pages have no bar title.
    if (TITLES[page]) nav.querySelector('.m-nav-title').innerHTML = BRAND_TITLE;
    else nav.querySelector('.m-nav-title').textContent = '';
    largeTitle.textContent = title;
    header.classList.toggle('m-compact', page === 'summary' || shortScreen.matches);
    const { leading, trailing } = navItems();
    for (const [slot, items] of [['.m-nav-leading', leading], ['.m-nav-trailing', trailing]]) {
      const host = nav.querySelector(slot);
      if (host.dataset.signature === signature(items) && host.children.length === items.length) {
        // Keep the mounted buttons; only refresh which original control each forwards to.
        [...host.children].forEach((button, index) => { button._source = items[index]._source; });
        continue;
      }
      host.dataset.signature = signature(items);
      host.replaceChildren(...items);
    }
    updateCollapse();
    layoutTitle();
  }
  // Like UINavigationBar: the title stays centred while it clears the bar items, slides toward the wider
  // side when it does not, and truncates only when even the gap between the items is too narrow. The brand's star
  // hangs to the left of the name (star: its width and gap), and the name alone is what is centred.
  function titleSpan(bar, leading, trailing, need, star = 0) {
    const box = bar.getBoundingClientRect();
    const edge = (host, side) => {
      const items = [...host.children].map(item => item.getBoundingClientRect()).filter(r => r.width);
      if (!items.length) return side === 'left' ? 0 : box.width;
      return side === 'left' ? Math.max(...items.map(r => r.right)) - box.left : Math.min(...items.map(r => r.left)) - box.left;
    };
    // Clear of what is drawn: a button's own padding (8px beside a word, more beside an icon) counts as part of the gap.
    const icon = trailing.querySelector('.icon'), inside = icon ? Math.max(0, icon.offsetWidth - 22) / 2 : 8;
    const start = edge(leading, 'left') + (leading.childElementCount ? -2 : 8), end = edge(trailing, 'right') + inside - 8, room = Math.max(0, end - start);
    const half = Math.min(need, room) / 2;
    return { start, end, room, half, left: Math.min(Math.max((box.width - star) / 2, start + half), end - half) };
  }
  /* Where the brand sits on step 3 at this width. Steps 1 and 2 put it in the same place, so it does not move
     between pages when step 3's bar items push it off centre. Measured on a hidden copy of step 3's bar, as
     wide as the window (step 3 never scrolls the page, so it has no page scrollbar), in window coordinates. */
  function summaryBrandCenter(need, star) {
    const probe = document.createElement('div');
    probe.className = 'm-nav';
    probe.setAttribute('aria-hidden', 'true');
    // Same insets as the real bar inside the header (the header's padding and safe areas).
    const real = nav.querySelector('.m-nav-bar').getBoundingClientRect(), outer = header.getBoundingClientRect();
    probe.style.cssText = `position:fixed;top:0;left:0;box-sizing:border-box;width:100vw;padding:0 ${outer.right - real.right}px 0 ${real.left - outer.left}px;visibility:hidden;pointer-events:none`;
    const bar = document.createElement('div');
    bar.className = 'm-nav-bar';
    const leading = document.createElement('div'), trailing = document.createElement('div');
    leading.className = 'm-nav-leading'; trailing.className = 'm-nav-trailing';
    leading.append(local('sort', { label: '排序' }));
    trailing.append(...[ICONS.settings, ICONS.add, ICONS.more].map(icon => local('probe', { label: '', icon, kind: 'icon' })));
    bar.append(leading, trailing);
    probe.append(bar);
    header.append(probe);
    const center = bar.getBoundingClientRect().left + titleSpan(bar, leading, trailing, need, star).left;
    probe.remove();
    return center;
  }
  function layoutTitle() {
    if (!nav) return;
    const bar = nav.querySelector('.m-nav-bar'), title = nav.querySelector('.m-nav-title');
    if (!bar.getBoundingClientRect().width) return;
    title.style.maxWidth = 'none';
    const need = title.scrollWidth, brand = title.querySelector('.m-nav-brand');
    const star = brand ? brand.querySelector('svg').getBoundingClientRect().width + parseFloat(getComputedStyle(brand).columnGap) : 0;
    const span = titleSpan(bar, nav.querySelector('.m-nav-leading'), nav.querySelector('.m-nav-trailing'), need, star);
    let left = span.left;
    if (page !== 'summary' && brand) {
      const own = summaryBrandCenter(need, star) - bar.getBoundingClientRect().left;
      left = Math.min(Math.max(own, span.start + span.half), span.end - span.half);
    }
    title.style.left = `${left}px`;
    title.style.maxWidth = `${Math.floor(span.room)}px`;
  }
  function onNavClick(event) {
    const button = event.target.closest('.m-nav-button');
    if (!button || button.disabled) return;
    if (button._source) {
      // The page may have re-rendered since the bar was built: use the live control.
      if (button._source.isConnected && !button._source.disabled) button._source.click();
      return;
    }
    const action = button.dataset.mobileAction;
    if (action === 'sort') setSortMode(!sortWanted);
    else if (action === 'settings') {
      settingsOpen = !settingsOpen;
      app.classList.toggle('m-settings-entering', settingsOpen);
      applyClasses(); refreshNav(); layoutBoard();
      // Starting styles belong to this button press, not to controls rebuilt by a story switch.
      const panel = app.querySelector('.m-settings');
      if (panel) getComputedStyle(panel).opacity;
      app.classList.remove('m-settings-entering');
    }
    else if (action === 'more') openMoreSheet(button);
  }
  function updateCollapse() {
    if (!nav) return;
    // No large title to fold away any more: the bar shows its edge as soon as anything passes beneath it.
    header.classList.toggle('m-collapsed', header.classList.contains('m-compact') || window.scrollY > 0);
  }

  /* ---------- Step 3: board and list modes ---------- */
  function setSortMode(on) {
    if (on === sortWanted || !onSummary()) return;
    morph?.finish();
    sortWanted = on;
    rememberBoard();
    morphJournals(() => swapSortMode(on), on ? 'm-sort-mode' : 'm-board');
  }
  function swapSortMode(on) {
    sortMode = on;
    if (on && typeof multiSelectMode !== 'undefined' && multiSelectMode) {
      // Sorting and multi-select share the list view; leaving one keeps the other's selection rules.
      swapping = true;
      try { app.querySelector('[data-action="multi-select"]')?.click(); } finally { swapping = false; }
    }
    applyClasses();
    refreshNav();
    window.scrollTo(0, 0);
    schedule();
  }
  /* 多选 opens the same list (app.js): its columns fold and open the same way. From 排序 it takes the list over. */
  let swapping = false;
  function foldBoard(swap) {
    if (!media.matches || !onSummary() || swapping) { swap(); return; }
    morph?.finish();
    rememberBoard();
    sortWanted = false;
    morphJournals(() => {
      const sorting = sortMode;
      sortMode = false;
      swap();
      if (sorting) { applyClasses(); refreshNav(); }
    }, multiSelectMode ? 'm-board' : 'multi-select-mode');
  }
  /* 排序 folds each person's column into its row and moves it there; 完成 plays it back. Copies of the people on
     the screen, in both states, move over the page by transform and opacity alone. Every person near the screen takes part; a column off to the side waits just past the edge, so nobody crosses the screen at speed.
     The portrait is the same picture in both, so it is lifted out and grows or shrinks on its way; its bubble and its check go along.
     The board's first column on screen folds and opens quicker than the rest. */
  const TOP_PARTS = '.summary-top :is(button,.metrics,.selection-count)';
  /* A swap lays out only the people near the screen. The rest are empty boxes for its length (a column's width and a row's
     height are fixed, so nothing moves), and come back nearest first, a few a frame, or all at once when the board or
     the list is touched. */
  const FAR_BATCH = 4;
  const farJournals = () => [...app.querySelectorAll(':scope>.journals>.journal.m-far')];
  let farFrame = 0;
  function nearby(journals, toList, listTop, spare) {
    // A row is 62px and a column 272px, each 8px from the next.
    const [start, size, pitch] = toList ? [listTop, innerHeight + BOARD_BLEED, 70] : [boardScroll, innerWidth, 280];
    // (They start past the page's margin, a notch's included.)
    const first = Math.floor((start - 80) / pitch) - spare, last = Math.ceil((start + size) / pitch) + spare;
    const near = new Set(journals.slice(Math.max(0, first), last + 1));
    // The list's level column and its one or two lines follow the widest texts of all: those are laid out in any case.
    if (toList) {
      const texts = journals.map(journal => [journal, ...['h2', '.initial-level'].map(selector => journal.querySelector(`.journal-head ${selector}`)?.textContent || '')]);
      const longest = Math.max(...texts.map(([, name]) => name.length)), levels = new Set();
      for (const [journal, name, level] of texts) {
        if (name.length === longest || !listWidths.has(level) && !levels.has(level)) near.add(journal);
        levels.add(level);
      }
    }
    return near;
  }
  function hideFar(toList, listTop) {
    cancelAnimationFrame(farFrame); farFrame = 0;
    const journals = [...app.querySelectorAll(':scope>.journals>.journal')], near = nearby(journals, toList, listTop, 1);
    quietly(() => journals.forEach(journal => journal.classList.toggle('m-far', !near.has(journal))));
  }
  function showFar(all = false) {
    cancelAnimationFrame(farFrame); farFrame = 0;
    const far = farJournals();
    if (!far.length) return;
    const middle = listMode() ? innerHeight / 2 : innerWidth / 2;
    const away = new Map(far.map(journal => { const box = journal.getBoundingClientRect(); return [journal, Math.abs((listMode() ? box.top : box.left) - middle)]; }));
    const next = all === true ? far : far.sort((a, b) => away.get(a) - away.get(b)).slice(0, FAR_BATCH);
    quietly(() => next.forEach(journal => journal.classList.remove('m-far')));
    settleBoard(next);
    if (next.length < far.length) farFrame = requestAnimationFrame(() => showFar()); else schedule();
  }
  ['touchstart', 'pointerdown', 'wheel', 'keydown', 'focusin'].forEach(name => app.addEventListener(name, event => {
    if (event.target.closest?.('.journals')) showFar(true);
  }, { capture: true, passive: true }));
  const CHECK_IN = { duration: 160, delay: 140 }, CHECK_SCALE = ['scale(.4)', 'none'];
  const FOLD = { duration: 300, easing: 'cubic-bezier(.4,0,.1,1)', fill: 'both' }, FOLD_FIRST = 100;
  const PORTRAIT = '.journal-portrait img', LISTS = ['m-sort-mode', 'multi-select-mode'];
  let morph = null;
  const placed = (box, top) => ({ left: box.left, top: box.top, width: box.width, height: box.height, right: box.right, above: box.top < top - 1 });
  // Every person's place in a page (the real one or a copy), scrolled sideways by so much more.
  function measureJournals(page, floor, aside = 0) {
    const top = page.querySelector('.journals').getBoundingClientRect().top;
    return new Map([...page.querySelectorAll('.journals>.journal')].map((node, order) => {
      const box = placed(node.getBoundingClientRect(), top);
      box.left -= aside; box.right -= aside;
      const shown = box.right > 0 && box.left < innerWidth && !box.above && box.top < floor;
      const face = shown && node.querySelector(PORTRAIT)?.getBoundingClientRect();
      return [node.dataset.sortId, { ...box, node, order, shown,
        face: face?.width ? { left: face.left - aside - box.left, top: face.top - box.top, width: face.width, height: face.height } : null }];
    }));
  }
  // The cards above the view leave one box of their height.
  function copyRail(rail, scrolled) {
    const copy = rail.cloneNode(false), parts = [...rail.children], cards = parts.filter(part => part.matches('.record-chip'));
    const pitch = (parseFloat(app.style.getPropertyValue('--pending-card-height')) || 112) + 8;
    const first = Math.max(0, Math.floor(scrolled / pitch) - 1), last = first + Math.ceil(innerHeight / pitch) + 2;
    const gone = new Set([...cards.slice(0, first), ...cards.slice(last)]);
    if (first && cards.length > first) {
      const room = document.createElement('div');
      room.style.cssText = `flex:none;height:${first * pitch - 8}px`;
      copy.append(room);
    }
    copy.append(...parts.filter(part => !gone.has(part)).map(part => part.cloneNode(true)));
    return copy;
  }
  function copyJournal(node, whole) {
    const copy = node.cloneNode(false);
    // A row shows no cards: they are not even copied. A column's are, as far as they are in view.
    copy.append(...[...node.children].filter(part => whole || !part.matches('.records,.journal-actions')).map(part => part.matches('.records') ? copyRail(part, columnScroll.get(node.dataset.sortId) || 0) : part.cloneNode(true)));
    copy.classList.remove('m-far');
    return copy;
  }
  /* The whole motion is laid out before the page changes: what is on screen is copied, and where everybody goes is read
     off a copy of the page in its next state (next: the class of that state). It is done unseen while the page rests, so
     that a tap finds the copies laid out and only has to paint them. */
  function* planMorph(next, stage) {
    const toList = LISTS.includes(next), floor = innerHeight + boardBleed();
    const list = app.querySelector('.journals'), journals = [...list.querySelectorAll(':scope>.journal')];
    const relist = toList && listMode(), scrolled = relist ? list.scrollTop : 0;
    const before = measureJournals(app, floor), widths = page => [...page.querySelectorAll(TOP_PARTS)].map(node => [node, node.getBoundingClientRect()]);
    const topBox = app.querySelector('.summary-top').getBoundingClientRect(), were = widths(app);
    const pin = (node, box, layer) => {
      node.style.cssText += `;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;z-index:${box.order * 5 + layer}`;
      return node;
    };
    // The page as it will be: classes, buttons and people, laid out where the real one stands.
    const page = app.cloneNode(false), host = list.cloneNode(false), box = app.getBoundingClientRect();
    [...LISTS, 'm-board', 'm-list-stacked'].forEach(name => page.classList.toggle(name, name === next));
    page.classList.add('m-flow');
    page.style.cssText += `;left:${box.left}px;top:${box.top}px;width:${box.width}px`;
    if (!toList) drawNextCards(journals);
    const near = nearby(journals, toList, scrolled, relist ? 2 : 0);
    host.append(...journals.map(node => {
      if (near.has(node)) return copyJournal(node, !toList);
      const empty = node.cloneNode(false);
      empty.classList.add('m-far');
      return empty;
    }));
    page.append(...[...app.children].map(node => node === list ? host : node.cloneNode(true)));
    page.querySelectorAll('.selection-toolbar').forEach(toolbar => refreshSelectionToolbar(toolbar, next === 'multi-select-mode', next === 'multi-select-mode' ? rowSelection.size : 0));
    // The people on screen as they are.
    const old = app.cloneNode(false), leaving = list.cloneNode(false), copies = new Map();
    old.append(leaving);
    if (!relist) before.forEach((box, id) => { if (box.shown) { const node = copyJournal(box.node, toList); copies.set(id, node); leaving.append(node); } });
    const oldTop = app.querySelector('.summary-top').cloneNode(true);
    old.prepend(oldTop);
    pin(oldTop, { ...topBox.toJSON(), order: 0 }, 0);
    yield;
    // From one list to the other the page goes under the leaving buttons, as it does when it is the real one.
    // A copied radio of the same name would take the choice from the real one.
    [old, page].forEach(copy => copy.querySelectorAll('input[name]').forEach(input => input.removeAttribute('name')));
    stage.append(...relist ? [page, old] : [old, page]);
    host.remove();
    document.body.append(stage);
    yield;
    page.querySelectorAll('.selection-toolbar').forEach(layoutCompactSelectionToolbar);
    page.append(host);
    yield;
    alignListNames(page);
    host.style.height = `${floor - host.getBoundingClientRect().top}px`;
    const aside = toList ? 0 : Math.max(0, Math.min(boardScroll, host.scrollWidth - host.clientWidth));
    if (relist) host.scrollTop = scrolled;
    const after = measureJournals(page, floor, aside);
    // Above the list, what the change brings in (the count, the buttons, the totals on the way back).
    const tops = widths(page).filter(([, box], index) => box.width && Math.abs((were[index]?.[1].width ?? 0) - box.width) > 1);
    const pictures = () => {
      stage.querySelectorAll('.touch-pressed').forEach(node => node.classList.remove('touch-pressed'));
      // A copied picture takes iPhone Safari a frame or two to show again.
      const drawn = [...stage.querySelectorAll('img')].map(img => { img.loading = 'eager'; return img.decode().catch(() => {}); });
      const made = { next, old, page, before, after, lines, columns, floor, wide: innerWidth, toList, tops, oldTop, drawn: false };
      made.ready = Promise.race([Promise.all(drawn), new Promise(done => setTimeout(done, 60))]).then(() => { made.drawn = true; });
      return made;
    };
    const lines = new Map(), columns = new Map();
    if (relist) {
      const [id, box] = [...after].find(([id, box]) => box.shown && before.get(id)?.shown) || [], shift = box ? before.get(id).top - box.top : 0;
      // Starting higher, it is that much longer meanwhile, or the page would show below it.
      if (shift < 0) { host.style.height = `${host.offsetHeight - shift}px`; host.style.paddingBottom = `${parseFloat(getComputedStyle(host).paddingBottom) - shift}px`; }
      const checks = [];
      if (next !== 'multi-select-mode') before.forEach(box => {
        const check = box.shown && box.node.querySelector(':scope>.row-select')?.cloneNode(true);
        if (!check) return;
        const row = box.node.cloneNode(false);
        row.append(check);
        row.classList.add('m-only-face');
        leaving.append(pin(row, box, 1));
        checks.push(row);
      });
      return Object.assign(pictures(), { move: { host, shift, checks } });
    }
    const pageTop = page.querySelector('.summary-top'), nextTop = pageTop.getBoundingClientRect();
    const sources = toList ? before : after, bars = new Map();
    sources.forEach((box, id) => {
      if (box.shown) bars.set(id, [...box.node.querySelectorAll(':scope>:is(.journal-head,.journal-actions)')].map(part => `${part.offsetHeight}px`).join(' '));
    });
    // Measured: from here on everybody stands alone, each person's copies over those of the people before.
    page.classList.remove('m-flow');
    page.replaceChildren(pin(pageTop, { ...nextTop.toJSON(), order: 0 }, 0), host);
    host.replaceChildren(...[...after.values()].filter(box => box.shown).map(box => box.node));
    after.forEach((box, id) => { if (box.shown && !toList) copies.set(id, box.node); });
    (toList ? after : before).forEach((box, id) => { if (box.shown) lines.set(id, pin(toList ? box.node : leaving.children[lines.size], box, 1)); });
    sources.forEach((box, id) => {
      if (!box.shown) return;
      const node = copies.get(id), clip = document.createElement('div'), height = Math.min(box.height, floor - box.top + 40);
      clip.className = 'm-fold';
      pin(clip, { ...box, height }, 2);
      node.replaceWith(clip);
      clip.append(pin(node, { ...box, left: 0, top: 0 }, 0));
      node.style.gridTemplateRows = `${bars.get(id)} minmax(0,1fr) auto`;
      const column = { clip, inner: node, height };
      if (box.face) {
        const face = copyJournal(node, false);
        face.classList.add('m-only-face');
        clip.after(pin(face, box, 3));
        node.classList.add('m-no-face');
        column.face = face;
      }
      columns.set(id, column);
    });
    // Where the column and the row both show the portrait, it is lifted out of the two.
    lines.forEach((line, id) => {
      const row = (toList ? after : before).get(id);
      if (!row.face || !columns.get(id)?.face) return;
      const face = line.cloneNode(true);
      face.classList.add('m-only-face');
      line.after(pin(face, row, 4));
      line.classList.add('m-no-face');
      lines.set(id, Object.assign(line, { face }));
    });
    columns.forEach(({ inner }, id) => { const at = columnScroll.get(id); const rail = at && inner.querySelector('.records'); if (rail) rail.scrollTop = at; });
    return pictures();
  }
  // The cards the board opens on, where they are still stand-ins (people sorted to the front, say).
  function drawNextCards(journals) {
    const cards = [...nearby(journals, false, 0, 0)].flatMap(journal => {
      const first = Math.floor((columnScroll.get(journal.dataset.sortId) || 0) / 120);
      return [...journal.querySelectorAll('.record-chip')].slice(Math.max(0, first - 1), first + Math.ceil(innerHeight / 120) + 1).filter(chip => chip.matches('.card-pending'));
    });
    if (cards.length) setCards(cards, true);
  }
  const PLAN_REST = 400, plans = new Map();
  let planTimer = 0;
  function planFor(next) {
    if (!plans.has(next)) {
      const stage = document.createElement('div');
      stage.className = 'm-stage m-waiting';
      stage.inert = true;
      stage.style.height = `${innerHeight + boardBleed()}px`;
      plans.set(next, { stage, steps: planMorph(next, stage), made: null });
    }
    return plans.get(next);
  }
  function planStep(plan) {
    const { done, value } = plan.steps.next();
    if (done) plan.made = value;
    planWatch.takeRecords();
  }
  function planWhole(next) {
    const plan = planFor(next);
    while (!plan.made) planStep(plan);
    return plan;
  }
  function dropPlans() {
    clearTimeout(planTimer);
    plans.forEach(plan => plan.stage.remove());
    plans.clear();
  }
  // Any change to the page or its scroll makes them again, a short step at a time, once it has rested.
  function planLater() {
    dropPlans();
    if (!pressing && !morph && media.matches && onSummary() && motionAllowed()) planTimer = setTimeout(planNext, PLAN_REST);
  }
  const canPlan = () => !morph && media.matches && onSummary() && motionAllowed() && !document.hidden && app.querySelector('.journals>.journal') && !document.querySelector('dialog[open]')
    && !typingField() && !app.querySelector(':scope>.journals>.journal.m-far') && getComputedStyle(app).transform === 'none' && !app.getAnimations().length;
  const nextModes = () => ['m-board', ...LISTS].filter(name => name !== (sortMode ? 'm-sort-mode' : listMode() ? 'multi-select-mode' : 'm-board'));
  function planNext() {
    if (morph || !media.matches || !onSummary()) return;
    const next = nextModes().find(name => !plans.get(name)?.made);
    if (!next) return;
    if (pressing) return;
    if (!canPlan()) { planTimer = setTimeout(planNext, PLAN_REST); return; }
    if (!plans.has(next)) rememberBoard();
    planStep(planFor(next));
    planTimer = setTimeout(planNext, 30);
  }
  const planWatch = new MutationObserver(records => { if (matters(records)) planLater(); });
  // Never under a finger: iPhone Safari takes what appears between a touch and its click for a hover, and drops the click.
  // What a tap finds undone is done by its click.
  let pressing = false;
  document.addEventListener('pointerdown', () => { pressing = true; clearTimeout(planTimer); }, { capture: true, passive: true });
  ['pointerup', 'pointercancel'].forEach(name => document.addEventListener(name, () => {
    pressing = false;
    clearTimeout(planTimer);
    planTimer = setTimeout(planNext, PLAN_REST);
  }, { capture: true, passive: true }));
  function morphJournals(change, next) {
    const toList = LISTS.includes(next), listTop = toList && listMode() ? app.querySelector('.journals').scrollTop : 0;
    if (!motionAllowed()) { dropPlans(); hideFar(toList, listTop); change(); setTimeout(showFar, MOTION.base); return; }
    if (matters(planWatch.takeRecords())) dropPlans();
    const { stage, made } = planWhole(next), moves = [];
    plans.delete(next);
    // The other copy goes when all is over (planLater): taking it out lays out the whole page.
    clearTimeout(planTimer);
    let swapped = false;
    // The page itself changes under the copies once they have arrived, or when it is touched.
    const swap = () => {
      if (swapped) return;
      swapped = true;
      if (!onSummary()) return;
      hideFar(toList, listTop);
      change();
      const list = app.querySelector('.journals');
      if (listTop && list) list.scrollTop = listTop;
      if (!onSummary()) return;
      cancelAnimationFrame(frame);
      update();
    };
    const current = morph = { finish() {
      if (morph !== current) return;
      swap();
      if (morph !== current) return;
      morph = null;
      stage.remove();
      root.classList.remove('m-morphing');
      showFar();
      planLater();
    } };
    const start = () => {
      if (morph !== current) return;
      root.classList.add('m-morphing');
      stage.classList.remove('m-waiting');
      const play = (node, frames, options) => { if (node) moves.push(node.animate(frames, options)); };
      if (made.move) moveList(made, play); else fold(made, play);
      moveTop(made, play);
      // The first frame is held until it shows, or the start is over before anything is drawn. Then each starts afresh
      // (cancel): iPhone Safari left some that only went on from their pause standing at that frame.
      moves.forEach(animation => { animation.pause(); animation.currentTime = 0; });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (morph !== current) return;
        // The wait comes off the slow start, a ninth of the way at most.
        moves.forEach(animation => {
          const { delay, duration } = animation.effect.getTiming();
          animation.effect.updateTiming({ delay: delay - Math.min(32, duration / 9) });
          animation.cancel(); animation.play();
        });
        Promise.all(moves.map(animation => animation.finished)).then(() => {
          if (morph !== current) return;
          swap();
          // The copies stay until the page has been drawn under them.
          requestAnimationFrame(() => requestAnimationFrame(current.finish));
        }, () => {});
      }));
    };
    if (made.drawn) start(); else made.ready.then(start);
    // The bar's button answers the tap at once. (After the start: it measures, and the page is laid out once for both.)
    refreshNav();
  }
  // What is new above the list comes down into place row by row, done as the rows arrive; what was there fades out.
  function moveTop({ tops, oldTop }, play) {
    const rows = [...new Set(tops.map(([, box]) => Math.round(box.bottom)))].sort((a, b) => a - b);
    tops.forEach(([node, box]) => play(node, [{ opacity: 0, transform: 'translateY(-6px)' }, {}],
      { id: 'top-in', duration: MOTION.base, delay: 60 + 40 * Math.min(2, rows.indexOf(Math.round(box.bottom))), easing: 'ease-out', fill: 'backwards' }));
    play(oldTop, { opacity: [1, 0] }, { duration: MOTION.base, easing: 'ease-out', fill: 'both' });
  }
  function checksMove(play, node, entering, quick) {
    if (entering) play(node, { opacity: [0, 1], transform: CHECK_SCALE }, { ...CHECK_IN, easing: MOTION.ease, fill: 'both' });
    else play(node, { opacity: [1, 0], transform: [...CHECK_SCALE].reverse() }, { duration: quick ? FOLD_FIRST : MOTION.base, easing: 'ease-in', fill: 'both' });
  }
  function fold({ next, old, before, after, lines, columns, floor, wide, toList }, play) {
    const [columnBoxes, rowBoxes] = toList ? [before, after] : [after, before];
    const [first] = [...columnBoxes].find(([, box]) => box.shown && box.left > -box.width / 2) || [];
    // Each is written from the column to the row, and turned round when the board opens.
    const way = (node, frames, id) => play(node, toList ? frames : [...frames].reverse().map(({ offset, ...frame }) => offset === undefined ? frame : { ...frame, offset: 1 - offset }),
      { ...FOLD, ...(id === first && { duration: FOLD_FIRST }) });
    const at = (x, y) => `translate(${x}px,${y}px)`;
    const fit = (from, to) => `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width},${to.height / from.height})`;
    // Past the edge a column waits one gap away, whichever number it is.
    const near = (box, width, height) => ({ left: Math.max(-width - 8, Math.min(box.left, wide + 8)), top: Math.max(-height, Math.min(box.top, floor + 8)) });
    const selecting = next === 'multi-select-mode', selected = old.matches('.multi-select-mode');
    new Set([...columns.keys(), ...lines.keys()]).forEach(id => {
      const column = columnBoxes.get(id), row = rowBoxes.get(id), whole = columns.get(id), line = lines.get(id);
      if (!column || !row) return;
      if (whole) {
        // The frame moves up over cards that stay: its lower edge folds the column away without a new layout.
        const place = near(row, column.width, row.height), cut = row.above ? 0 : whole.height - row.height;
        const x = row.above ? 0 : place.left - column.left, y = row.above ? 0 : place.top - column.top;
        way(whole.clip, [{ transform: at(0, 0) }, { transform: at(x, y - cut) }], id);
        way(whole.clip, [{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0, offset: .85 }, { opacity: 0 }], id);
        way(whole.inner, [{ transform: at(0, 0) }, { transform: at(0, cut) }], id);
        // What is written over the cards and the face goes first, and is back once the column stands.
        [whole.inner, whole.face].forEach(part => part?.querySelectorAll('.seed-status,.level-error,.hand-drawn-mark').forEach(note => (toList
          ? play(note, [{}, { opacity: 0 }], { duration: 100, easing: 'ease-out', fill: 'both' })
          : play(note, [{ opacity: 0 }, {}], { duration: 100, delay: FOLD.duration - 100, easing: 'ease-out', fill: 'both' }))));
        if (whole.face) {
          way(whole.face, [{ transform: at(0, 0) }, { transform: at(x, y) }], id);
          if (line?.face) way(whole.face.querySelector(PORTRAIT), [{ transform: 'none' }, { transform: fit(column.face, row.face) }], id);
          else way(whole.face, [{ opacity: 1 }, { opacity: 0 }], id);
        }
      }
      if (!line) return;
      const spot = near(column, row.width, row.height), go = [{ transform: at(spot.left - row.left, spot.top - row.top) }, { transform: 'none' }];
      way(line, go, id);
      if (whole) way(line, [{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 1 }], id);
      if (line.face) {
        // The row's own portrait lies over the column's: they differ only where the texts fade them.
        way(line.face, go, id);
        way(line.face.querySelector(PORTRAIT), [{ transform: fit(row.face, column.face) }, { transform: 'none' }], id);
        way(line.face.querySelector(PORTRAIT), [{ opacity: 0 }, { opacity: 1 }], id);
      }
      if (selecting || selected) checksMove(play, (line.face || line).querySelector(':scope>.row-select'), selecting, id === first);
    });
  }
  // From one list to the other every row goes the same way: the list moves as one.
  function moveList({ next, page, move: { host, shift, checks } }, play) {
    play(host, { transform: [`translateY(${shift}px)`, 'none'] }, FOLD);
    checks.forEach(row => {
      play(row, { transform: ['none', `translateY(${-shift}px)`] }, FOLD);
      checksMove(play, row.firstElementChild, false);
    });
    if (next === 'multi-select-mode') host.querySelectorAll('.journal>.row-select').forEach(check => checksMove(play, check, true));
    else page.querySelectorAll('.drag-grip').forEach(grip => play(grip, { opacity: [0, 1] }, { duration: MOTION.large, easing: 'ease-out', fill: 'backwards' }));
  }
  // A button of the bar or above the list waits for its click: changed under the pointer, it would lose it.
  ['touchstart', 'pointerdown', 'wheel', 'keydown', 'click'].forEach(name => document.addEventListener(name, event => {
    if (name === 'click' || !event.target.closest?.('.m-nav,.summary-top')) morph?.finish();
  }, { capture: true, passive: true }));
  // On touch such a button acts as the finger lifts: while the copies move, or cards come back a few a frame, iPhone Safari
  // takes what appears for a hover, and no click follows.
  let pressed = null;
  document.addEventListener('touchstart', event => {
    const button = media.matches && onSummary() && event.touches.length === 1 && event.target.closest?.('.m-nav button,.summary-top button'), { clientX: x, clientY: y } = event.touches[0];
    pressed = button ? { button, x, y } : null;
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', event => {
    const { clientX, clientY } = event.touches[0];
    if (pressed && Math.hypot(clientX - pressed.x, clientY - pressed.y) > 10) pressed = null;
  }, { capture: true, passive: true });
  document.addEventListener('touchcancel', () => { pressed = null; }, { capture: true, passive: true });
  document.addEventListener('touchend', event => {
    const button = pressed?.button;
    pressed = null;
    if (!button?.isConnected || button.disabled || !event.cancelable) return;
    event.preventDefault();
    button.click();
  }, { capture: true, passive: false });
  window.addEventListener('resize', () => { planLater(); morph?.finish(); });
  function applyClasses() {
    const active = media.matches && onSummary();
    app.classList.toggle('m-sort-mode', active && sortMode);
    app.classList.toggle('m-settings-open', active && settingsOpen);
    // A closing panel stays painted for its transition, but stops accepting focus immediately.
    app.querySelector('.m-settings')?.toggleAttribute('inert', active && !settingsOpen);
    app.classList.toggle('m-board', active && !listMode());
  }
  // The board and the list for sorting and multi-select swap in place: the new one fades in, from partly visible.
  let shownMode = null;
  function playListMode() {
    const mode = onSummary() ? sortMode ? 'sort' : listMode() ? 'select' : 'board' : null, swapped = mode !== null && shownMode !== null && mode !== shownMode;
    shownMode = mode;
    if (!swapped || !motionAllowed() || morph) return;
    const checks = [...app.querySelectorAll('.multi-select-mode .journal>.row-select')].filter(node => node.getBoundingClientRect().top < innerHeight);
    playOncePainted([app.querySelector('.journals').animate({ opacity: [.4, 1] }, { id: 'list-mode', duration: MOTION.base, easing: 'ease-out' }),
      ...checks.map(node => node.animate({ opacity: [0, 1], transform: CHECK_SCALE }, { duration: MOTION.large, easing: MOTION.ease }))]);
  }
  // Entering 多选 the list stands at once, a frame before the board's class goes: its scroll is not the board's.
  function board() { return onSummary() && !listMode() && app.classList.contains('m-board') ? app.querySelector('.journals') : null; }
  function rememberBoard() {
    const host = board();
    if (!host || !boardShown) return;
    boardScroll = host.scrollLeft;
    host.querySelectorAll('.journal').forEach(journal => {
      const rail = journal.querySelector('.records');
      if (rail && !journal.matches('.m-far')) columnScroll.set(journal.dataset.sortId, rail.scrollTop);
    });
  }
  /* ---------- Step 3: folding marked cards in a column ----------
     The mobile form of the desktop record rail (ui/summary-rails.js), turned on its side: for the people the
     desktop folds (compactRecords), the column rests with its last 已升级/已跳过 card at the top of the card area;
     the cards before it are above, a scroll up away. It moves there as soon as the marks change (no 1s wait:
     the desktop waits for the pointer to leave, a finger has already lifted), and comes back 5s after the user scrolls it away. Other people keep
     whatever position they were read at. */
  /* Column moves: long enough to be seen (iOS animates a scroll-to in about 0.3s), growing only with the log of
     the distance, so a long trip is not much slower than a short one — it simply moves faster in the middle.
     The curve starts slowly so the eye catches the column setting off, then runs and settles briefly. */
  const railDuration = distance => Math.min(600, 300 + 90 * Math.log2(1 + distance / 300));
  // cubic-bezier(.45, 0, .15, 1), solved for y at time t.
  function railEase(t) {
    const x1 = .45, x2 = .15, curve = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
    let lo = 0, hi = 1, u = t;
    for (let i = 0; i < 20; i++) { u = (lo + hi) / 2; if (curve(x1, x2, u) < t) lo = u; else hi = u; }
    return curve(0, 1, u);
  }
  const railInfo = new WeakMap();
  const recordCounts = new Map();
  // Each column's marks when the board last showed it.
  const columnMarks = new Map();
  let boardShown = false;
  function rail$(rail) {
    if (!railInfo.has(rail)) railInfo.set(rail, { marks: null, frame: 0, timer: 0, set: -1, touching: false });
    return railInfo.get(rail);
  }
  function personOf(rail) { return state.roster.find(item => item.id === rail.closest('.journal')?.dataset.sortId); }
  function folds(rail) { const item = personOf(rail); return Boolean(item) && compactRecords(item); }
  function markSignature(rail) {
    return [...rail.querySelectorAll('.record-chip')].map(chip => chip.matches('.upgraded,.skipped') ? `${chip.dataset.queue ? 'q' : ''}${chip.dataset.index}` : '').filter(Boolean).join('|');
  }
  // How far down a card sits in its column's scroll area, its top meeting the area's top padding. The rail's
  // box includes its top border (clientTop), which is not scrolled content: leaving it in put a marked first
  // card 1px above where it rests unmarked.
  function cardOffset(rail, chip) {
    return rail.scrollTop + chip.getBoundingClientRect().top - rail.getBoundingClientRect().top - rail.clientTop - (parseFloat(getComputedStyle(rail).paddingTop) || 0);
  }
  function restingTop(rail) {
    const marked = lastMarkedCard(rail);
    return marked ? cardOffset(rail, marked) : 0;
  }
  function stopColumn(rail) {
    const info = rail$(rail);
    cancelAnimationFrame(info.frame); info.frame = 0;
    clearTimeout(info.timer); info.timer = 0;
  }
  function scrollColumn(rail, target, animate = true) {
    const info = rail$(rail);
    stopColumn(rail);
    target = Math.round(Math.max(0, Math.min(target, rail.scrollHeight - rail.clientHeight)));
    const from = rail.scrollTop;
    if (!animate || Math.abs(target - from) < 1 || !motionAllowed()) { rail.scrollTop = info.set = target; return; }
    const start = performance.now(), duration = railDuration(Math.abs(target - from));
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      rail.scrollTop = info.set = Math.round(from + (target - from) * railEase(t));
      info.frame = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    info.frame = requestAnimationFrame(tick);
  }
  // Back to rest once the user has left the column alone for 5s; a finger on it or a scroll restarts the wait.
  function scheduleColumnReturn(rail) {
    const info = rail$(rail);
    clearTimeout(info.timer);
    info.timer = setTimeout(() => {
      info.timer = 0;
      if (!rail.isConnected || info.touching || !board()?.contains(rail)) return;
      scrollColumn(rail, restingTop(rail));
    }, RECORD_RETURN);
  }
  // A freshly shown board (first visit, back from the upgrade page, or out of a list mode) and every page update.
  function settleBoard(only) {
    const host = board();
    const shown = !boardShown;
    boardShown = Boolean(host);
    if (!host) return;
    (only || host.querySelectorAll('.journal')).forEach(journal => {
      const rail = journal.querySelector('.records');
      if (!rail) return;
      const info = rail$(rail), fresh = shown || info.late;
      // Not laid out yet (hideFar): placed when it is.
      info.late = fresh && journal.matches('.m-far');
      if (journal.matches('.m-far')) return;
      const id = journal.dataset.sortId, item = personOf(rail);
      const marks = markSignature(rail), count = item ? M.live(item).length : 0;
      /* A seeded person's forecast cards (and their marks) appear only once the seed engine has loaded, a moment
         after the page. Until then the column is not really placed: its marks changing then is the page loading,
         not the user, so it is placed again at once rather than animated there. */
      const waiting = Boolean(item?.seed) && !window.RiggingSeed.ready();
      const loaded = info.waiting && !waiting;
      info.waiting = waiting;
      // One more record than last time is the one just saved on the upgrade page; a restored backup is not.
      const added = count === (recordCounts.get(id) ?? count) + 1;
      recordCounts.set(id, count);
      const sameMarks = columnMarks.get(id) === marks;
      if (!waiting) columnMarks.set(id, marks);
      if (info.marks === null || fresh || loaded || (waiting && info.marks !== marks)) {
        info.marks = marks;
        // After a refresh: back where the user left it, once its cards are all there.
        const saved = reloaded?.columns?.[id];
        if (Number.isFinite(saved)) {
          scrollColumn(rail, saved, 0);
          if (!waiting) delete reloaded.columns[id];
          return;
        }
        if (!folds(rail)) { rail.scrollTop = columnScroll.get(id) || 0; return; }
        // Like the desktop after 记录升级: show the record just added, then settle 5s later.
        const latest = added && [...rail.querySelectorAll('.record-chip[data-edit]')].pop();
        if (latest) {
          scrollColumn(rail, cardOffset(rail, latest) + latest.offsetHeight - (rail.clientHeight - boardBleed()) + 20, 0);
          scheduleColumnReturn(rail);
        } else if (fresh && sameMarks && columnScroll.has(id)) {
          // Nothing changed while the board was away: back where it was read, then to rest as after any scroll.
          scrollColumn(rail, columnScroll.get(id), 0);
          if (Math.abs(rail.scrollTop - restingTop(rail)) > 1) scheduleColumnReturn(rail);
        } else scrollColumn(rail, restingTop(rail), 0);
        return;
      }
      if (info.marks === marks) return;
      info.marks = marks;
      if (!folds(rail)) return;
      scrollColumn(rail, restingTop(rail));
    });
    if (shown || knownBoard !== host) {
      knownBoard = host;
      if (boardScroll) host.scrollLeft = boardScroll;
    }
  }
  app.addEventListener('touchstart', event => {
    const rail = board() && event.target.closest?.('.journal .records');
    if (!rail) return;
    const info = rail$(rail);
    info.touching = true;
    if (info.frame) stopColumn(rail);
    clearTimeout(info.timer); info.timer = 0;
  }, { passive: true });
  const releaseColumn = event => {
    const rail = event.target.closest?.('.journal .records');
    if (!rail || !railInfo.has(rail)) return;
    const info = rail$(rail);
    info.touching = false;
    if (board() && folds(rail) && Math.abs(rail.scrollTop - restingTop(rail)) > 1) scheduleColumnReturn(rail);
  };
  app.addEventListener('touchend', releaseColumn, { passive: true });
  app.addEventListener('touchcancel', releaseColumn, { passive: true });
  // Step 3 fits the screen: the board (or the sorting / multi-select list) takes the height left under the bars,
  // so the page itself never scrolls and each column, or the list, scrolls inside. The page is locked (html.m-fit:
  // no window scroll, no rubber band, no 100vh body), and the height follows window.innerHeight, which on iOS
  // changes as Safari shows or hides its toolbars. A screen too short for a usable board (a landscape phone with
  // the settings open) keeps a 200px board and lets the page scroll instead.
  const BOARD_MIN = 200, root = document.documentElement;
  // iPhone Safari's bar floats over the page: window.innerHeight ends above it, but the page is painted down to the
  // screen's edge, behind the bar, as far as it has content. So there the board runs on this far past the window
  // (more than the bar ever takes) and its scrollers keep the same length free at their end.
  const BOARD_BLEED = CSS.supports('-webkit-touch-callout', 'none') ? 180 : 0;
  let bleeding = false;
  const boardBleed = () => bleeding ? BOARD_BLEED : 0;
  /* As the keyboard goes, Safari sizes the window up and down a few times and moves a page that is longer than it; a
     board that came up long in that moment stayed 40px too high, its nav bar under the status bar. So after typing the
     board waits at the window's own height until the window has kept its size for a while; one already long is cut
     there meanwhile (html.m-typing, mobile/shell.css). */
  const KEYBOARD_REST = 600;
  let typing = false, windowMoved = 0;
  const TYPING = 'textarea,input:not([type="checkbox"],[type="radio"],[type="range"],[type="file"])';
  const typingField = () => document.activeElement?.matches(TYPING);
  function watchKeyboard() {
    if (typingField()) windowMoved = performance.now();
    const left = windowMoved + KEYBOARD_REST - performance.now();
    if (left > 0) { setTimeout(watchKeyboard, Math.min(left, 200)); return; }
    typing = false; root.classList.remove('m-typing');
    schedule();
    if (onSummary() && motionAllowed() && !document.querySelector('dialog[open]')) uncoverBleed();
  }
  // The strip behind the bar fills with cards again: a cover in the page's colour fades off it.
  function uncoverBleed() {
    const cover = document.createElement('div');
    cover.setAttribute('aria-hidden', 'true');
    cover.style.cssText = `position:absolute;z-index:29;left:0;top:${window.innerHeight}px;width:100%;height:${BOARD_BLEED}px;background:var(--bg);pointer-events:none`;
    document.body.append(cover);
    const remove = () => cover.remove();
    // The board grows in the next frame; the fade starts once it has.
    requestAnimationFrame(() => requestAnimationFrame(() =>
      cover.animate({ opacity: [1, 0] }, { duration: MOTION.medium, easing: 'ease-out', fill: 'forwards' }).finished.then(remove, remove)));
  }
  /* iPhone Safari colours the status bar, and the strip behind its bar under a modal dialog, from the fixed box it finds
     along that edge; a dialog's ::backdrop is not one. A strip in the dialog carries the darkened page colour, clipped
     to its (absent) text, so it covers nothing itself. */
  function addEdge(host, name) {
    const edge = document.createElement('div');
    edge.className = `m-edge ${name}`;
    edge.setAttribute('aria-hidden', 'true');
    host.append(edge);
    return edge;
  }
  /* Safari also lays a band of colour over the bottom of the page while a modal dialog is open, and drops it as suddenly.
     So over the board the dialogs are no modals: each stands in the page over a cover of its own, which darkens it down
     behind the bar, and everything under it takes no taps or focus until it has gone. The lowest layer comes first. One
     opened as the last closes (a question asked from 更多) takes its cover over. Dialogs to type in stay modal: Safari
     moves the page for its keyboard. */
  const layers = [];
  let topEdge = null;
  const standsInPage = dialog => dialog.matches('.app-dialog') && !dialog.querySelector(TYPING) && onSummary() && boardBleed() > 0
    && !document.querySelector('dialog[open]:not(.m-in-page)');
  const layerOf = dialog => layers.find(layer => layer.dialog === dialog);
  function lightPage(dialog) {
    const layer = layerOf(dialog), cover = layer?.cover;
    if (!cover) return;
    layer.cover = null;
    if (layer === layers[0]) { topEdge?.remove(); topEdge = null; }
    if (cover.contains(dialog)) { cover.remove(); return; }
    cover.classList.add('is-leaving');
    setTimeout(() => cover.remove(), 240);
  }
  /* A question stands in the cover, so the two fade as one: Safari starts or paints two fades out of step. Its result is
     given once they have gone. */
  function fadeWithCover(dialog, cover) {
    const close = dialog.close.bind(dialog);
    let leaving = false;
    cover.append(dialog);
    dialog.close = (...args) => {
      if (leaving) return;
      if (!dialog.open || !motionAllowed()) { close(...args); return; }
      leaving = true;
      dialog.inert = true;
      dialog.classList.add('m-sheet-leaving');
      if (layers[0]?.dialog === dialog) { topEdge?.remove(); topEdge = null; }
      const finish = () => { if (dialog.open) close(...args); };
      const [fade] = playOncePainted([cover.animate({ opacity: [1, 0] }, { duration: MOTION.fast, fill: 'forwards' })]);
      fade.finished.then(finish, finish);
      setTimeout(finish, 400);
    };
  }
  // The layer clips what slides out below, or the page would grow longer with it.
  function addCover(dialog) {
    const host = document.createElement('div'), cover = document.createElement('div');
    host.className = 'm-layer';
    cover.className = 'm-sheet-cover';
    // The step under a picker step is dimmed by its own ::after.
    cover.classList.toggle('is-clear', dialog.matches('.picker-stack-layer'));
    host.append(cover);
    document.body.append(host);
    return cover;
  }
  function showInPage(dialog, focus, escape) {
    const back = document.activeElement, last = layers.at(-1);
    const from = last && !last.dialog.open ? layers.pop() : null;
    const layer = { dialog, cover: from?.cover || addCover(dialog), held: from?.held || [] }, { cover } = layer, host = cover.parentElement;
    host.append(dialog);
    layers.push(layer);
    topEdge ||= addEdge(document.body, 'm-edge-top');
    for (const node of document.body.children) {
      if (node === host || node.inert || /^(SCRIPT|STYLE|TEMPLATE)$/.test(node.tagName)) continue;
      node.inert = true;
      layer.held.push(node);
    }
    // A tap beside a modal dialog lands on the dialog itself (closeOnOutsideTap).
    for (const type of ['pointerdown', 'click']) cover.addEventListener(type, event => {
      if (event.target === cover && dialog.open) dialog.dispatchEvent(new PointerEvent(type, { clientX: event.clientX, clientY: event.clientY, cancelable: true }));
    });
    const onEscape = event => {
      if (event.key !== 'Escape' || layers.at(-1) !== layer || event.target.closest?.('.select-options') || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      event.stopPropagation();
      escape();
    };
    document.addEventListener('keydown', onEscape, true);
    // Before the dialog's own close handlers, which may put the focus back into the page.
    dialog.addEventListener('close', () => {
      document.removeEventListener('keydown', onEscape, true);
      if (!layers.includes(layer)) return;
      lightPage(dialog);
      layers.splice(layers.indexOf(layer), 1);
      layer.held.forEach(node => { node.inert = false; });
      // Its dialog may still be fading (retireDialog).
      setTimeout(() => host.remove(), 400);
      if (back?.isConnected && back !== document.body && document.activeElement === document.body) back.focus({ preventScroll: true });
    }, { once: true, capture: true });
    dialog.classList.add('m-in-page');
    dialog.setAttribute('aria-modal', 'true');
    if (!dialog.matches('.m-sheet')) {
      if (Object.hasOwn(dialog, 'close')) {
        // It slides out (animateMobilePickerClose), past the strip behind the bar too.
        const { close } = dialog, overhang = parseFloat(getComputedStyle(dialog).getPropertyValue('--sheet-overhang')) || 0;
        dialog.style.setProperty('--sheet-overhang', `${overhang + 80}px`);
        dialog.close = (...args) => { lightPage(dialog); close(...args); };
      } else fadeWithCover(dialog, cover);
    }
    // show() would focus a button still below the window, and scroll the page to it.
    dialog.inert = true;
    dialog.show();
    dialog.inert = false;
    dialog.querySelector(focus)?.focus({ preventScroll: true });
  }
  if (BOARD_BLEED) {
    const { showModal, close } = HTMLDialogElement.prototype;
    HTMLDialogElement.prototype.showModal = function () {
      if (!media.matches || !standsInPage(this)) { showModal.call(this); return; }
      const focus = this.querySelector('[autofocus]') ? '[autofocus]' : 'button:not(:disabled),input';
      showInPage(this, focus, () => { if (this.dispatchEvent(new Event('cancel', { cancelable: true })) && this.open) this.close(); });
    };
    // What is under it can take the focus at once, as under a modal dialog: the close event only comes later.
    HTMLDialogElement.prototype.close = function (...args) {
      close.apply(this, args);
      if (!this.open) layerOf(this)?.held.forEach(node => { node.inert = false; });
    };
    new MutationObserver(records => records.forEach(({ target: dialog }) => {
      if (dialog.localName !== 'dialog' || !media.matches) return;
      dialog.querySelectorAll(':scope>.m-edge').forEach(edge => edge.remove());
      if (!dialog.matches('[open]:modal')) return;
      addEdge(dialog, 'm-edge-top');
      if (!dialog.matches('.m-sheet') && dialog.offsetWidth < window.innerWidth - 2) addEdge(dialog, 'm-edge-bottom');
    })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    document.addEventListener('focusin', () => { if (!typing && typingField()) { typing = true; root.classList.add('m-typing'); watchKeyboard(); } });
    const moved = () => { windowMoved = performance.now(); };
    window.addEventListener('resize', moved);
    window.visualViewport?.addEventListener('resize', moved);
    /* Safari keeps a pill with the address on top of its keyboard, and a tap anywhere in that row only closes the
       keyboard. So the level dialogs move up into what is left to see above it. On a phone held sideways that is one
       row, and field and buttons share it (.m-short, mobile/dialogs.css). They go back once the keyboard has gone, after
       a tap on a button has done its work. */
    let lifted = null, room = 0;
    const liftLevels = () => {
      const view = window.visualViewport, dialog = document.querySelector('.setup-level-dialog[open]') || lifted;
      if (!dialog?.isConnected || view.scale > 1.01) { lifted = null; return; }
      const first = dialog !== lifted, list = dialog.querySelector('.setup-level-dialog-body'), covered = window.innerHeight - view.height > 120;
      if (dialog.open && covered && typingField()) {
        room = view.height;
        dialog.classList.toggle('m-short', room < 220);
        list.style.maxHeight = `${Math.max(44, room - 16 - (room < 220 ? 0 : dialog.offsetHeight - list.offsetHeight))}px`;
      } else if (first) return;
      else if (dialog.open && !covered) {
        lifted = null;
        dialog.classList.remove('m-short');
        dialog.style.translate = list.style.maxHeight = '';
        return;
      }
      lifted = dialog;
      // From field to field Safari scrolls the page under the dialog, over about 0.2s: moved along the same way, the
      // dialog keeps its place on screen.
      const from = first ? '0px 0px' : dialog.style.translate, to = `0px ${Math.round(view.offsetTop + (room - window.innerHeight) / 2)}px`;
      if (to === from) return;
      dialog.style.translate = to;
      if (first ? motionAllowed() : typingField()) dialog.animate({ translate: [from, to] }, first ? { duration: MOTION.large, easing: MOTION.ease } : { duration: 220, easing: 'ease-in-out' });
    };
    ['resize', 'scroll'].forEach(name => window.visualViewport?.addEventListener(name, liftLevels));
    // The keyboard's arrows skip a field that is scrolled out of sight, so the list keeps the next two in view.
    document.addEventListener('focusin', ({ target }) => {
      const list = target.closest?.('.missing-level-dialog .setup-level-dialog-body'), row = target.closest?.('.missing-level-row');
      if (!list || !row) return;
      const box = row.getBoundingClientRect(), view = list.getBoundingClientRect(), ahead = 2 * (box.height + 10);
      if (box.bottom + ahead > view.bottom) list.scrollTop += Math.min(box.bottom + ahead - view.bottom, box.top - view.top);
      else if (box.top - ahead < view.top) list.scrollTop -= Math.min(view.top - box.top + ahead, Math.max(0, view.bottom - box.bottom));
    });
  }
  function layoutBoard() {
    const host = onSummary() ? app.querySelector('.journals') : null;
    if (!host) { ['--m-board-height', '--m-board-bleed'].forEach(name => app.style.removeProperty(name)); root.classList.remove('m-fit', 'm-bleed'); bleeding = false; return; }
    // Lock before measuring: the lock drops the body's 100vh minimum, and the page must sit at the top.
    root.classList.add('m-fit');
    if (window.scrollY) window.scrollTo(0, 0);
    const box = host.getBoundingClientRect();
    const top = box.top + window.scrollY;
    // Whatever the page puts under the board (main's padding and the like), measured, not assumed.
    const after = Math.max(0, document.body.getBoundingClientRect().bottom - box.bottom);
    // The board runs to the bottom of the window and the columns are open at the bottom, so the cards run on
    // to the window's edge, and in iPhone Safari on behind its bar (BOARD_BLEED); the rail's bottom padding
    // (mobile/summary.css) lets the last card come up clear of the bar and the home indicator.
    const fit = Math.floor(window.innerHeight - top - after);
    const fits = fit >= BOARD_MIN;
    root.classList.toggle('m-fit', fits);
    bleeding = BOARD_BLEED > 0 && fits && (bleeding || !typing);
    const bleed = boardBleed();
    // Write only on a change: most page updates leave the height as it is.
    for (const [name, value] of [['--m-board-height', `${Math.max(BOARD_MIN, fit) + bleed}px`], ['--m-board-bleed', `${bleed}px`]]) {
      if (app.style.getPropertyValue(name) !== value) app.style.setProperty(name, value);
    }
    // Zoomed in, the page has to move under the fingers again.
    root.classList.toggle('m-bleed', bleed > 0 && (window.visualViewport?.scale || 1) < 1.01);
  }
  /* With its bar shrunk to a pill, Safari lets a fast swipe move even a locked page by what lies behind the bar
     (BOARD_BLEED). mobile/shell.css (html.m-bleed) turns up and down off everywhere but in the columns and the list;
     one of those with nothing to scroll would hand the swipe on to the page, so it is turned off there too. */
  function lockShortScrollers() {
    const on = root.classList.contains('m-bleed');
    const list = app.matches('.m-sort-mode,.multi-select-mode');
    const scrollers = onSummary() ? [...app.querySelectorAll('.journals,.journals>.journal>.records')] : [];
    // The board itself only moves sideways (mobile/summary.css); in the list modes it is the list, and the columns' rails are hidden.
    const still = scrollers.map(node => on && (list || !node.matches('.journals')) && node.scrollHeight <= node.clientHeight);
    scrollers.forEach((node, index) => {
      const value = still[index] ? 'pan-x pinch-zoom' : '';
      if (node.style.touchAction !== value) node.style.touchAction = value;
    });
  }
  /* Forecasts load as a column is scrolled: once its last card comes within a screen of the bottom of the card
     area, ten more rows are added (to LV 99). Computing rows costs next to nothing; drawing cards is what costs,
     so small steps keep every phone smooth without a button or a speed test. */
  const extending = new Set();
  function extendColumn(rail) {
    const journal = rail.closest('.journal'), id = journal?.dataset.sortId;
    if (!id || extending.has(id) || !window.RiggingSeed.ready() || document.querySelector('dialog[open]') || app.querySelector('[data-initial-form]')) return;
    const last = rail.querySelector('.record-chip:last-of-type');
    if (!last || last.getBoundingClientRect().bottom - rail.getBoundingClientRect().bottom > rail.clientHeight) return;
    const count = rail.querySelectorAll('.queue-row').length;
    if (forecastEnded(id, count)) return;
    extending.add(id);
    requestAnimationFrame(() => {
      extending.delete(id);
      if (!board() || !rail.isConnected) return;
      growForecast(id, count, FORECAST_STEP.board);
    });
  }
  function onBoardScroll(event) {
    const target = event.target;
    // Back from a list, its scrolling to the top still arrives before settleBoard() has placed the board.
    if (!(target instanceof Element) || !boardShown || !board()) return;
    if (target.matches('.journals')) { boardScroll = target.scrollLeft; savePositions(); return; }
    if (!target.matches('.journal .records')) return;
    // A column still waiting for its forecast cards is too short to hold its real position.
    if (railInfo.get(target)?.waiting) return;
    columnScroll.set(target.closest('.journal').dataset.sortId, target.scrollTop);
    savePositions();
    extendColumn(target);
    // The user's own scrolling (not this file's) starts, or restarts, the 5s wait to return.
    const info = railInfo.get(target);
    if (info && !info.frame && Math.abs(target.scrollTop - info.set) >= 1 && folds(target)) scheduleColumnReturn(target);
  }

  /* ---------- Action sheets ----------
     groups: lists of {label, danger, disabled, run}; 取消 at the bottom. Step 3's 更多 lists the 存档 and 更多 menus
     with it; the slot manager's 新建 (ui/save-slots.js) uses it too. */
  function openActionSheet(groups, { label, trigger }) {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog m-sheet';
    dialog.setAttribute('aria-label', label);
    dialog.innerHTML = `<div class="m-sheet-body"><div class="m-sheet-groups">${groups.map((items, group) => `<div class="m-sheet-group">${items.map((item, index) => `<button type="button" class="${item.danger ? 'danger-text' : ''}" data-sheet="${group}:${index}" ${item.disabled ? 'disabled' : ''}>${escapeValue(item.label)}</button>`).join('')}</div>`).join('')}</div><footer><button type="button" data-sheet-close autofocus>取消</button></footer></div><div class="m-sheet-edge" aria-hidden="true"></div>`;
    let chosen = null, leaving = false;
    /* Cancelling leaves the way the sheet came in (HIG Motion: dismiss along the axis of the reveal): it slides
       back down while the dimming fades, then closes. Choosing an action closes at once, so that action's own
       dialog or file picker opens inside the same tap. */
    const dismiss = () => {
      if (leaving) return;
      leaving = true;
      lightPage(dialog);
      if (!motionAllowed()) { dialog.close(); return; }
      dialog.classList.add('m-sheet-leaving');
      const body = dialog.querySelector('.m-sheet-body');
      body.addEventListener('animationend', event => { if (event.target === body) dialog.close(); });
      setTimeout(() => dialog.close(), 400);
    };
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    dialog.addEventListener('click', event => {
      const option = event.target.closest('[data-sheet]');
      if (leaving) return;
      if (option && !option.disabled) {
        const [group, index] = option.dataset.sheet.split(':').map(Number);
        chosen = groups[group][index];
        dialog.close();
        // Run the original item inside this tap: iOS Safari only opens the file picker (恢复备份) or starts a
        // download (导出备份) during a user gesture, and the sheet is already closed so its confirmation opens cleanly.
        chosen.run();
      } else if (event.target.closest('[data-sheet-close]')) dismiss();
      // An action sheet, like iOS: a tap on the dimmed page outside the groups cancels it. The tool dialogs
      // keep the general rule (exit button or Esc only).
      else if (event.target === dialog) dismiss();
    });
    dialog.addEventListener('close', () => {
      retireDialog(dialog);
      if (!chosen && trigger?.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    const inPage = standsInPage(dialog);
    document.body.append(dialog);
    if (inPage) showInPage(dialog, '[data-sheet-close]', dismiss); else dialog.showModal();
  }
  window.openActionSheet = openActionSheet;
  // The slot rows stay in the desktop menu: in the shell, slots are switched in the manager (存档).
  function openMoreSheet(trigger) {
    if (document.querySelector('dialog[open]')) return;
    const groups = [...app.querySelectorAll('[data-nav-menu]')]
      .map(panel => [...panel.querySelectorAll('button:not([data-slot-switch])')].map(button => ({
        label: button.dataset.sheetLabel || button.textContent.trim(),
        danger: button.classList.contains('menu-danger'),
        disabled: button.disabled,
        run: () => { if (button.isConnected && !button.disabled) button.click(); }
      })));
    openActionSheet(groups, { label: '存档与更多操作', trigger });
  }

  /* ---------- Lifecycle ---------- */
  let storyMotion = null;
  const storyGhosts = new Set();
  function clearStoryMotion() {
    storyMotion = null;
    storyGhosts.forEach(node => node.remove());
    storyGhosts.clear();
    app.getAnimations({ subtree: true }).forEach(animation => {
      if (animation.id === 'mobile-story') animation.cancel();
    });
  }
  function captureStoryControl(selector) {
    const node = app.querySelector(selector);
    if (!node || !node.getClientRects().length) return null;
    return { node: node.cloneNode(true), rect: node.getBoundingClientRect() };
  }
  // Capture before app.js rebuilds the controls; play after the mobile settings panel is restored.
  app.addEventListener('change', event => {
    if (event.target.name !== 'part3') return;
    clearStoryMotion();
    if (!media.matches || !motionAllowed()) return;
    storyMotion = {
      page,
      route: captureStoryControl('.route-segment'),
      slider: captureStoryControl('.recommend-slider'),
      track: captureStoryControl('.recommend-track'),
      fill: captureStoryControl('.recommend-fill'),
      thumb: captureStoryControl('.recommend-thumb')
    };
  }, true);
  function playStoryMotion() {
    const before = storyMotion;
    storyMotion = null;
    if (!before || before.page !== page || !motionAllowed()) return;
    const options = { id: 'mobile-story', duration: MOTION.base, easing: MOTION.ease };
    const part = app.querySelector('.part3-segment');
    if (!part) return;
    const retire = (entry, host, clip) => {
      const ghost = entry.node;
      ghost.inert = true;
      ghost.setAttribute('aria-hidden', 'true');
      [ghost, ...ghost.querySelectorAll('*')].forEach(node => {
        ['id', 'name', 'tabindex'].forEach(attr => node.removeAttribute(attr));
      });
      ghost.classList.add('list-ghost');
      Object.assign(ghost.style, { left: `${entry.rect.left}px`, top: `${entry.rect.top}px`, width: `${entry.rect.width}px`, height: `${entry.rect.height}px`, clipPath: clip || 'none' });
      // In a wrapper without a box, so the rules that lay out a row by the controls in it do not count the ghost.
      const wrapper = document.createElement('div');
      wrapper.style.display = 'contents';
      wrapper.append(ghost);
      host.append(wrapper);
      // The panel's backdrop-filter makes it, not the window, what a fixed ghost is placed against.
      const box = ghost.getBoundingClientRect();
      ghost.style.left = `${2 * entry.rect.left - box.left}px`; ghost.style.top = `${2 * entry.rect.top - box.top}px`;
      storyGhosts.add(wrapper);
      const remove = () => { wrapper.remove(); storyGhosts.delete(wrapper); };
      const animation = ghost.animate({ opacity: [1, 0] }, options);
      animation.onfinish = animation.oncancel = remove;
    };
    const route = app.querySelector('.route-segment');
    if (before.route && !route) retire(before.route, part.parentElement);
    else if (!before.route && route) route.animate({ opacity: [0, 1] }, options);
    const slider = app.querySelector('.recommend-slider');
    if (!before.slider || !slider || !slider.getClientRects().length) return;
    const rect = slider.getBoundingClientRect();
    // Measure every destination before starting any animation: the fill's percentage width depends
    // on the track. Starting the track first would make us capture its old width as the fill's target.
    const rails = ['track', 'fill'].map(name => {
      const node = slider.querySelector(`.recommend-${name}`);
      return { node, old: before[name], width: node?.getBoundingClientRect().width };
    });
    const thumb = slider.querySelector('.recommend-thumb');
    const thumbX = thumb && before.thumb ? before.thumb.rect.left - thumb.getBoundingClientRect().left : 0;
    for (const { node, old, width } of rails) {
      if (node && old) node.animate({ width: [`${old.rect.width}px`, `${width}px`] }, options);
    }
    if (thumb && before.thumb) {
      thumb.animate({ transform: [`translateX(${thumbX}px)`, 'translateX(0)'] }, options);
    }
    if (before.slider.rect.width > rect.width) {
      // Only the retired stops fade. Keeping the old rail or thumb here would paint a second,
      // full-length gold line behind the live rail while it shrinks.
      before.slider.node.querySelectorAll('.recommend-track,.recommend-thumb').forEach(node => node.remove());
      retire(before.slider, slider.parentElement, `inset(0 0 0 ${rect.width}px)`);
    } else {
      slider.querySelectorAll('.recommend-stop').forEach((stop, index) => {
        if (index * 40 >= before.slider.rect.width) stop.animate({ opacity: [0, 1] }, options);
      });
    }
  }
  /* Cards whose fit (ui/summary.js fitCardsNow) waits for this pass: 'all', a Set of cards, or null. A layout change
     made here (board or list, width) refits every card even when nobody asked. */
  let pendingFit = null, fitLayout = '', updating = false, quieting = false;
  function deferCardFit(chips) {
    if (updating || !media.matches) return false;
    // A class write just made has not reached the observer yet: it decides whether a pass is coming.
    if (!quieting && matters(watch.takeRecords())) schedule();
    if (!frame) return false;
    if (!chips) pendingFit = 'all';
    else if (pendingFit !== 'all') { pendingFit ||= new Set(); for (const chip of chips) pendingFit.add(chip); }
    return true;
  }
  function fitCards(layout) {
    if (layout !== undefined && layout !== fitLayout) { fitLayout = layout; pendingFit = 'all'; }
    if (!pendingFit) return;
    const chips = pendingFit === 'all' ? [...app.querySelectorAll('.record-chip')] : [...pendingFit].filter(chip => chip.isConnected);
    // Those of a column not laid out yet (hideFar) wait for the pass after it is.
    const far = chips.filter(chip => chip.closest('.m-far'));
    pendingFit = far.length ? new Set(far) : null;
    fitCardsNow(far.length ? chips.filter(chip => !pendingFit.has(chip)) : chips);
  }
  function update() {
    updating = true;
    try { updateNow(); } finally { updating = false; }
  }
  function updateNow() {
    frame = 0;
    if (!media.matches) {
      clearStoryMotion();
      removeNav();
      ['m-sort-mode', 'm-settings-open', 'm-board', 'm-list-stacked'].forEach(name => app.classList.remove(name));
      ['--m-board-height', '--m-board-bleed', '--m-list-level'].forEach(name => app.style.removeProperty(name));
      root.classList.remove('m-fit', 'm-bleed'); bleeding = false;
      // Out of the shell a card has the desktop's height again; the stand-ins follow (ui/summary.js).
      sizePendingCards();
      fitLayout = '';
      fitCards();
      return;
    }
    if (!onSummary()) { morph?.finish(); sortMode = sortWanted = false; settingsOpen = false; }
    applyClasses();
    refreshNav();
    layoutBoard();
    // The board's classes give a card its height: the stand-ins take it before settleBoard places the columns.
    sizePendingCards();
    // Locking the board page drops the page scrollbar, which widens the bar on a desktop browser: place the
    // title again in the same frame, so the brand does not jump sideways one frame later.
    layoutTitle();
    alignListNames();
    shadeBoardText();
    settleBoard();
    lockShortScrollers();
    playListMode();
    playStoryMotion();
    // Each step above measures after the writes before it, so one pass is complete: its own class writes must not
    // schedule a second one (it measured the whole board again). Changes made by anything else still do.
    watch?.takeRecords();
    // The board may stand somewhere new now (restored, or out of a list mode): the cards near it are drawn before paint.
    checkCards();
    // Last, on the layout that will show: the rating word and the hand-drawn marks (ui/summary.js fitCardsNow). After
    // the board's measurements, so its writes do not make them lay the page out again; its class writes are this
    // pass's own too. The list modes hide the cards: what waits stays queued, and leaving them refits every card.
    if (!onSummary()) { /* No cards. */ }
    else if (app.matches('.m-sort-mode,.multi-select-mode')) fitLayout = '';
    else fitCards([app.classList.contains('m-board'), innerWidth].join());
    watch?.takeRecords();
  }
  /* The sort and multi-select lists put 初始等级 on the name's line. Every row is its own grid, so the level
     column takes the widest level's width in all of them, measured, and the levels start at one edge. Where that name
     and the widest level do not fit on one line, every row puts the level under the name (.m-list-stacked). */
  const listWidths = new Map();
  function alignListNames(page = app) {
    const listed = onSummary() && page.matches('.m-sort-mode,.multi-select-mode');
    if (!listed) { page.style.removeProperty('--m-list-level'); page.classList.remove('m-list-stacked'); return; }
    // The text's own width: scrollWidth reports the clipped width in WebKit once a name is cut short.
    const range = document.createRange(), TEXTS = ['h2', '.initial-level'];
    page.querySelectorAll(TEXTS.map(name => `.journals>.journal:not(.m-far) .journal-head ${name}`).join()).forEach(node => {
      range.selectNodeContents(node);
      listWidths.set(node.textContent, range.getBoundingClientRect().width);
    });
    const [longest, widest] = TEXTS.map(name => Math.ceil(Math.max(0, ...[...app.querySelectorAll(`.journals .journal-head ${name}`)].map(node => listWidths.get(node.textContent) || 0))));
    const head = page.querySelector('.journals .journal:not(.m-far) .journal-head');
    // The portrait's 106px and 8px between name and level; the sort list adds its 28px grip column.
    const room = head ? head.clientWidth - 114 - (page.matches('.m-sort-mode') ? 28 : 0) : Infinity;
    page.classList.toggle('m-list-stacked', longest + widest > room);
    const value = `${widest}px`;
    if (page.style.getPropertyValue('--m-list-level') !== value) page.style.setProperty('--m-list-level', value);
  }
  /* A board column's name sits on the portrait's bottom-left, its initial level and 属性期望 on the bottom-right.
     Where the text runs over the drawn figure (the image's opaque pixels, not its transparent margin or the band
     around it), the figure fades out softly behind that part of the text, like the portrait's own edges; elsewhere
     nothing changes. Each portrait's outermost opaque pixels per row are read once from the image. */
  const figureEdges = new Map();
  function figureEdge(img) {
    const src = img.currentSrc || img.src;
    if (figureEdges.has(src)) return figureEdges.get(src);
    if (!img.complete || !img.naturalWidth) { img.addEventListener('load', schedule, { once: true }); return null; }
    let figure = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(img, 0, 0);
      const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
      const left = new Float32Array(height).fill(Infinity), right = new Float32Array(height).fill(-Infinity);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 40) { left[y] = x; break; }
        for (let x = width - 1; x >= 0; x--) if (data[(y * width + x) * 4 + 3] > 40) { right[y] = x + 1; break; }
      }
      figure = { left, right, height };
    } catch { figure = null; }
    figureEdges.set(src, figure);
    return figure;
  }
  // The fade behind one block of text: an ellipse over its covered part, a little wider and taller than it so it is
  // gradual, but no further: the face is close.
  function textFade(figure, box, text, trailing) {
    const scale = figure.height / box.height;
    const top = Math.max(0, Math.floor((text.top - box.top) * scale)), bottom = Math.min(figure.height, Math.ceil((text.bottom - box.top) * scale));
    let edge = trailing ? -Infinity : Infinity;
    for (let y = top; y < bottom; y++) edge = trailing ? Math.max(edge, figure.right[y]) : Math.min(edge, figure.left[y]);
    const end = box.left + edge / scale;
    if (trailing ? end <= text.left + 2 : end >= text.right - 2) return null;
    const from = trailing ? text.left : Math.max(text.left, end), to = trailing ? Math.min(text.right, end) : text.right;
    return [(from + to) / 2 - box.left, (text.top + text.bottom) / 2 - box.top, (to - from) / 2 + 10, (text.bottom - text.top) / 2 + 7].map(v => `${Math.round(v)}px`);
  }
  // A portrait off the screen is read later, a few at a time: reading them all at once held the board up.
  let shadeTimer = 0;
  const shadeBoardText = () => shadeHeads([...app.querySelectorAll('.journals>.journal:not(.m-far) .journal-head')]);
  function shadeHeads(heads) {
    clearTimeout(shadeTimer);
    if (!onSummary() || app.matches('.m-sort-mode,.multi-select-mode')) return;
    const range = document.createRange();
    const textBox = node => { range.selectNodeContents(node); return range.getBoundingClientRect(); };
    const later = [];
    let unread = 3;
    heads.forEach(head => {
      if (!head.isConnected) return;
      const name = head.querySelector('h2'), level = head.querySelector('.initial-level'), img = head.querySelector('.journal-portrait img');
      if (!name || !level || !img) return;
      if (!figureEdges.has(img.currentSrc || img.src)) {
        const place = img.getBoundingClientRect();
        if ((place.right < 0 || place.left > innerWidth) && unread-- <= 0) { later.push(head); return; }
      }
      const figure = figureEdge(img);
      // One fade a line: 属性期望 is shorter than the level under it, and one over both reached the face beside it.
      const fades = { name: null, level: null, goal: null };
      if (figure) {
        const box = img.getBoundingClientRect(), goal = head.querySelector('.expectation-link:not([aria-hidden])');
        fades.name = textFade(figure, box, textBox(name), false);
        fades.level = textFade(figure, box, textBox(level), true);
        if (goal) fades.goal = textFade(figure, box, textBox(goal), true);
      }
      img.classList.toggle('m-text-fade', Object.values(fades).some(Boolean));
      for (const [line, fade] of Object.entries(fades)) ['x', 'y', 'rx', 'ry'].forEach((key, index) => {
        const property = `--m-${line}-${key}`;
        if (fade) img.style.setProperty(property, fade[index]); else img.style.removeProperty(property);
      });
    });
    if (later.length) shadeTimer = setTimeout(() => quietly(() => shadeHeads(later)), 30);
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  // Leaving step 3 for the upgrade page replaces the board, so read its positions before the page changes.
  document.addEventListener('click', event => {
    if (!media.matches || !onSummary() || !event.target.closest?.('#app')) return;
    rememberBoard();
  }, true);
  /* ---------- Step 3: a card's side strip ----------
     Its three cells act on their own and never reach the card's 已跳过/已升级 cycle (or, in 编辑, the record
     editor): rating flips the rating, class opens the class list (or, with !, the better choices), mount opens
     the mount list. Captured on #app, so app.js's card handlers never see these taps. */
  // A marked card's mask covers the strip (as it covers the rating on wide screens): taps there mark the card.
  const sideCell = event => media.matches && onSummary() ? event.target.closest?.('.record-chip:not(.skipped,.upgraded) .m-card-side [data-m-side]') : null;
  function runSideCell(cell) {
    const kind = cell.dataset.mSide;
    if (kind === 'rating') toggleCardRating(cell);
    else if (kind === 'better') openBetterChoices(cell);
    else if (kind === 'profession' || kind === 'ride') openCardClass(cell, kind);
  }
  app.addEventListener('click', event => {
    const masked = media.matches && onSummary() && event.target.closest?.('.record-chip:is(.skipped,.upgraded) .m-card-side');
    if (masked) {
      // Under the mask the strip is part of the card: the tap goes to the card itself (its mark cycle).
      event.preventDefault(); event.stopPropagation();
      masked.closest('.record-chip').click();
      return;
    }
    const cell = sideCell(event) || (media.matches && event.target.closest?.('.record-chip .m-card-side'));
    if (!cell) return;
    event.preventDefault(); event.stopPropagation();
    if (cell.dataset?.mSide) runSideCell(cell);
  }, true);
  app.addEventListener('keydown', event => {
    const cell = sideCell(event);
    if (!cell || !['Enter', ' '].includes(event.key) || cell.dataset.mSide === 'none') return;
    event.preventDefault(); event.stopImmediatePropagation();
    runSideCell(cell);
  }, true);
  // The press shows on the cell, not on the whole card (app.js presses the card button on pointerdown).
  let pressedCell = null;
  app.addEventListener('pointerdown', event => {
    pressedCell?.classList.remove('m-pressed'); pressedCell = null;
    const cell = event.pointerType !== 'mouse' && sideCell(event);
    if (!cell || cell.dataset.mSide === 'none') { event.target.closest?.('.m-card-side')?.closest('.record-chip')?.classList.remove('touch-pressed'); return; }
    cell.closest('.record-chip')?.classList.remove('touch-pressed');
    pressedCell = cell; cell.classList.add('m-pressed');
  });
  const releaseCell = () => { pressedCell?.classList.remove('m-pressed'); pressedCell = null; };
  document.addEventListener('pointerup', releaseCell, true);
  document.addEventListener('pointercancel', releaseCell, true);
  /* A press only flips touch-pressed (app.js) or m-pressed (above), which nothing here reads; without this, every tap
     on the board would cost a pass over it in the very frame that shows what the tap opened. */
  const PRESS = new Set(['touch-pressed', 'm-pressed']);
  const sameClasses = (a, b) => {
    const rest = text => (text || '').split(/\s+/).filter(name => name && !PRESS.has(name)).sort().join(' ');
    return rest(a) === rest(b);
  };
  const matters = records => records.some(record => record.type !== 'attributes' || record.attributeName !== 'class' || !sameClasses(record.oldValue, record.target.getAttribute('class')));
  watch = new MutationObserver(records => { if (matters(records)) schedule(); });
  watch.observe(app, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'disabled', 'hidden'] });
  // ui/summary.js swaps cards for stand-ins of the same size and back: nothing here depends on that, so those writes
  // do not cost a pass over the whole board. Writes made before still schedule one.
  window.RiggingBoard = {
    fold: foldBoard,
    quiet(run) {
      if (matters(watch.takeRecords())) schedule();
      quieting = true;
      try { run(); } finally { quieting = false; }
      watch.takeRecords();
    },
    deferCardFit
  };
  app.addEventListener('scroll', onBoardScroll, true);
  app.addEventListener('scroll', planLater, true);
  planWatch.observe(app, { childList: true, subtree: true, characterData: true, attributes: true, attributeOldValue: true });
  planLater();
  /* A mouse wheel over the column heads (portrait, name, buttons) moves the board sideways; the column snap
     points turn each notch into the next column. Over a column's cards it still scrolls that column, and a
     trackpad keeps its own sideways swipe (wheelKind, ui/summary-rails.js).
     Notches in quick succession add up: each one moves the target a further column on from the last target,
     not from wherever the running animation has got to, so a fast spin travels as many columns as notches. */
  let wheelTarget = null, wheelUntil = 0;
  app.addEventListener('wheel', event => {
    const host = board();
    if (!host || event.ctrlKey || !host.contains(event.target) || event.target.closest('.journal .records')) return;
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY) || wheelKind(event) !== 'mouse') return;
    event.preventDefault();
    const columns = host.querySelectorAll(':scope>.journal');
    if (columns.length < 2) return;
    const step = columns[1].offsetLeft - columns[0].offsetLeft, end = host.scrollWidth - host.clientWidth;
    const now = performance.now(), from = now < wheelUntil && wheelTarget !== null ? wheelTarget : host.scrollLeft;
    wheelTarget = Math.max(0, Math.min(end, (Math.round(from / step) + Math.sign(event.deltaY)) * step));
    wheelUntil = now + 400;
    host.scrollTo({ left: wheelTarget, behavior: motionAllowed() ? 'smooth' : 'auto' });
  }, { passive: false });
  window.addEventListener('scroll', () => { if (nav) updateCollapse(); }, { passive: true });
  // The board behind Safari's bar (BOARD_BLEED) is no room to scroll into: a locked page moved by a script or a focus
  // goes back up, once it has come to rest: pulled back while Safari still moves it, it stayed drawn too high.
  let pageRest = 0;
  window.addEventListener('scroll', () => {
    if (!boardBleed()) return;
    clearTimeout(pageRest);
    pageRest = setTimeout(() => { if (boardBleed() && window.scrollY > 0 && !typing) window.scrollTo(0, 0); }, 300);
  }, { passive: true });
  window.addEventListener('resize', schedule);
  // Safari's toolbars and rotation change the visible height without always firing a window resize.
  window.visualViewport?.addEventListener('resize', schedule);
  shortScreen.addEventListener('change', schedule);
  // The title is measured in the UI font; measure again once the custom fonts arrive.
  document.fonts?.ready.then(() => { layoutTitle(); alignListNames(); shadeBoardText(); });
  media.addEventListener('change', () => {
    // Step 3 card markup differs between the shells (summaryClassMarkup and friends).
    if (page === 'summary') renderSummary();
    update();
  });
  update();
})();
