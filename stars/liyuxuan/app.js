(function () {
  'use strict';

  var SLUG = 'liyuxuan';
  var view = document.getElementById('kzView');
  var liveEl = document.getElementById('lyLive');
  var lightboxDialog = document.getElementById('lightboxDialog');
  var lbTitle = document.getElementById('lbTitle');
  var lbBody = document.getElementById('lbBody');
  var toastEl = document.getElementById('kzToast');
  var toastTimer = null;
  var refreshTimer = null;
  var deckTimer = null;
  var deckAnimTimer = null;
  var deckAnimating = false;
  var deckSwipe = null;
  var deckSwipedAt = 0;
  var likedNoteIds = {};
  var busyNoteLikes = {};
  var ui = { clipPlat: 'all', galFilter: null, memeQ: '', memeCat: 'all', openMemeId: 0, submitKind: 'clip', submitTab: 'desktop', submitCategory: null, wallPage: 0, deckPhotos: null, deckOrder: [], deckQuotes: [], deckQuoteIndex: 0, deckPlaying: true, deckHover: false };
  var state = { data: null, route: 'home', realLoaded: false };
  var avatarUrl = '/stars/liyuxuan/assets/liyuxuan-avatar.jpg';
  var galleryLabels = { desktop: '横屏壁纸', mobile: '竖屏写真', fanart: '粉丝二创', stickers: '表情包' };
  var DECK_SIZE = 5;
  var RECENT_QUOTE_LIMIT = 10;
  var RECENT_QUOTE_MAX_CHARS = 40;
  var HOME_ROLE_LABEL = '户外主播';
  var DECK_LINKS = [
    { key: 'douyin', label: '抖音', href: 'https://www.douyin.com/user/MS4wLjABAAAApP2neXaMVpEydDVi7Da0lBVPYCJw0ChLpsbh7zKyUUQ?from_tab_name=main&vid=7719833646802984403' },
    { key: 'hongguo', label: '红果', href: 'https://hongguoduanju.com/character/7581368389730309438' }
  ];
  ui.deckPlaying = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function fmtDur(sec) { var s = Math.max(0, Math.round(Number(sec) || 0)); if (s <= 0) return '未开播'; if (s < 60) return '1 分钟'; var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h > 0 ? (m > 0 ? h + '小时' + m + '分' : h + '小时') : (m + ' 分钟'); }
  function fmtInt(n) { return (Number(n) || 0).toLocaleString('zh-CN'); }
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3200); }
  function fallbackData() { return { star: { slug: SLUG, name: '鲤鱼炫', role: '牛牛传媒主播', category: 'CS2', badge_name: '电饭煲', room_id: '25294100', huya_url: 'https://www.huya.com/25294100', cover_url: '/stars/liyuxuan/cover.jpg', avatar_proxy: '/stars/liyuxuan/assets/liyuxuan-avatar.jpg', bio: '把直播间的高光、鱼塘里的水纹和水友写下的信，放进一座会呼吸的蓝色鱼塘。', live: { live_status: 'OFF', live_seconds: 0, chats: 0 } }, wallpapers: [], fanart: [], clips: [], stickers: [], memes: [], notes: [], notices: [], milestones: [], persona: [] }; }
  function normalizeData(d) { var base = fallbackData(); d = d && typeof d === 'object' ? d : {}; d.star = Object.assign(base.star, d.star || {}); d.star.avatar_proxy = avatarUrl; ['wallpapers', 'fanart', 'clips', 'stickers', 'memes', 'notes', 'notices', 'milestones', 'persona'].forEach(function (key) { d[key] = Array.isArray(d[key]) ? d[key] : []; }); return d; }
  function parseRoute() {
    var parts = location.hash.replace(/^#\/?/, '').split('?');
    var h = parts[0].toLowerCase();
    var params = new URLSearchParams(parts[1]);
    if (h === 'memes') return 'archive';
    if (h === 'gallery' || h === 'stickers') {
      var tab = h === 'stickers' ? 'stickers' : params.get('tab');
      ui.galFilter = ['desktop', 'mobile', 'fanart', 'stickers'].includes(tab) ? tab : null;
      return 'gallery';
    }
    if (h === 'submit') {
      var kind = params.get('kind');
      ui.submitKind = ['sticker', 'gallery', 'meme'].includes(kind) ? kind : 'clip';
      ui.submitTab = ['desktop', 'mobile', 'fanart'].includes(params.get('tab')) ? params.get('tab') : 'desktop';
      ui.submitCategory = params.get('category');
    }
    return ['home', 'archive', 'clips', 'wall', 'submit'].includes(h) ? h : 'home';
  }
  function syncNav() { document.querySelectorAll('[data-route]').forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('data-route') === state.route); if (a.getAttribute('data-route') === state.route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
  function syncTopbar() { var topbar = document.getElementById('lyTopbar'); if (topbar) topbar.classList.toggle('is-scrolled', window.scrollY > 22); }
  function updateLive(d) {
    var room = (d.star && d.star.room_id) || '25294100';
    var quickData = document.getElementById('lyQuickData');
    if (quickData) quickData.href = '/data#/room/' + encodeURIComponent(room);
    if (!liveEl) return;
    var live = d.star && d.star.live ? d.star.live : {};
    var on = live.live_status === 'ON';
    liveEl.classList.toggle('is-on', on);
    liveEl.innerHTML = '<i></i><span>ROOM ' + esc(room) + ' · ' + (on ? '开播中' : '未开播') + '</span>';
    liveEl.title = on ? ('直播中 · ' + fmtDur(live.live_seconds)) : ('今日弹幕 ' + fmtInt(live.chats));
  }

  /* ------------------------------------------------------------------ 首页刊头：随机图库画片与近期留言 */
  function portraitWallpapers(d) {
    return (d.wallpapers || []).filter(function (item) {
      return item && item.aspect === 'mobile' && item.image_url;
    });
  }

  function pickDeckPhotos(d) {
    var pool = portraitWallpapers(d);
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, DECK_SIZE);
  }

  function quoteText(value) { return String(value || '').replace(/\s+/g, ' ').trim(); }

  function pickRecentQuotes(notes) {
    var serials = noteSerials(notes || []);
    return (notes || []).slice().sort(function (a, b) {
      return (Number(b.created_at) || 0) - (Number(a.created_at) || 0) || (Number(b.id) || 0) - (Number(a.id) || 0);
    }).filter(function (note) {
      var text = quoteText(note && note.content);
      var length = Array.from(text).length;
      return length > 0 && length <= RECENT_QUOTE_MAX_CHARS;
    }).slice(0, RECENT_QUOTE_LIMIT).map(function (note) {
      return {
        id: note.id,
        text: quoteText(note.content),
        nick: String(note.nick || '水友').replace(/^@/, ''),
        serial: serials[String(note.id)] || ''
      };
    });
  }

  function ensureHomeDeck(d) {
    // 一次打开只抽一组；API 定时刷新时不重新洗牌。
    if (!ui.deckPhotos || !ui.deckPhotos.length) {
      ui.deckPhotos = pickDeckPhotos(d);
      ui.deckOrder = ui.deckPhotos.map(function (_, i) { return i; });
      ui.deckQuoteIndex = 0;
    }
    ui.deckQuotes = pickRecentQuotes(d.notes || []);
    if (ui.deckQuotes.length) ui.deckQuoteIndex = ((ui.deckQuoteIndex % ui.deckQuotes.length) + ui.deckQuotes.length) % ui.deckQuotes.length;
    else ui.deckQuoteIndex = 0;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function resetHomeDeck() {
    ui.deckPhotos = null;
    ui.deckOrder = [];
    ui.deckQuotes = [];
    ui.deckQuoteIndex = 0;
    ui.deckHover = false;
    ui.deckPlaying = !prefersReducedMotion();
  }

  function deckPositionClass(position) {
    return position === 0 ? 'is-front' : position === 1 ? 'is-next' : position === 2 ? 'is-prev' : 'is-back';
  }

  function stopDeckTimer() { if (deckTimer) { clearInterval(deckTimer); deckTimer = null; } }
  function clearDeckAnimation() { if (deckAnimTimer) { clearTimeout(deckAnimTimer); deckAnimTimer = null; } deckAnimating = false; }

  function startDeckTimer() {
    stopDeckTimer();
    if (!ui.deckPlaying || state.route !== 'home' || (ui.deckPhotos || []).length < 2 || !document.getElementById('lyDeckStage')) return;
    deckTimer = setInterval(function () {
      if (!ui.deckPlaying || document.hidden || state.route !== 'home' || ui.deckHover || deckAnimating) return;
      advanceDeck(1);
    }, 3800);
  }

  function paintDeckQuote() {
    var q = document.getElementById('lyDeckQuote');
    if (!q) return;
    var quotes = ui.deckQuotes || [];
    var item = quotes.length ? quotes[((ui.deckQuoteIndex % quotes.length) + quotes.length) % quotes.length] : null;
    var author = document.getElementById('lyDeckQuoteAuthor');
    if (item) {
      q.textContent = '“' + item.text + '”';
      q.setAttribute('data-note-id', String(item.id));
      if (author) author.textContent = 'No.' + item.serial + ' · 来自 @' + item.nick;
    } else {
      q.textContent = '“烟火落进水面，池心有光”';
      q.removeAttribute('data-note-id');
      if (author) author.textContent = '蓝色鱼塘 · 等你留下第一句话';
    }
  }

  function syncDeckUi() {
    var stage = document.getElementById('lyDeckStage');
    if (!stage) return;
    var cards = stage.querySelectorAll('[data-deck-card]');
    if (!cards.length) return;
    ui.deckOrder.forEach(function (photoIdx, pos) {
      var card = stage.querySelector('[data-deck-card="' + photoIdx + '"]');
      if (!card) return;
      var photo = ui.deckPhotos[photoIdx] || {};
      var title = photo.title || '图库画片';
      card.className = 'ly-deck-card ' + deckPositionClass(pos);
      card.tabIndex = pos === 0 ? 0 : -1;
      if (pos === 0) card.removeAttribute('aria-hidden'); else card.setAttribute('aria-hidden', 'true');
      card.setAttribute('aria-label', pos === 0 ? '下一张：' + title : '图库画片：' + title);
      card.title = pos === 0 ? '点击翻到下一张' : '';
    });
    var active = ui.deckOrder[0];
    view.querySelectorAll('[data-deck-jump]').forEach(function (dot) {
      var on = Number(dot.getAttribute('data-deck-jump')) === active;
      dot.classList.toggle('is-active', on);
      dot.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var playBtn = view.querySelector('[data-deck-play]');
    if (playBtn) {
      playBtn.textContent = ui.deckPlaying ? '⏸' : '▶';
      playBtn.setAttribute('aria-label', ui.deckPlaying ? '暂停自动轮播' : '继续自动轮播');
      playBtn.setAttribute('aria-pressed', ui.deckPlaying ? 'true' : 'false');
      playBtn.title = ui.deckPlaying ? '暂停自动轮播' : '继续自动轮播';
    }
    paintDeckQuote();
  }

  function advanceDeck(delta) {
    var count = (ui.deckPhotos || []).length;
    if (deckAnimating || count < 2) return;
    var stage = document.getElementById('lyDeckStage');
    if (!stage) return;
    var front = stage.querySelector('[data-deck-card="' + ui.deckOrder[0] + '"]');
    if (!front) return;
    deckAnimating = true;
    front.classList.add(delta >= 0 ? 'is-leaving-next' : 'is-leaving-prev');
    deckAnimTimer = setTimeout(function () {
      deckAnimTimer = null;
      deckAnimating = false;
      if (state.route !== 'home' || !document.getElementById('lyDeckStage')) return;
      if (delta >= 0) ui.deckOrder = ui.deckOrder.slice(1).concat([ui.deckOrder[0]]);
      else ui.deckOrder = [ui.deckOrder[count - 1]].concat(ui.deckOrder.slice(0, count - 1));
      var quotes = ui.deckQuotes || [];
      if (quotes.length) ui.deckQuoteIndex = ((ui.deckQuoteIndex + (delta >= 0 ? 1 : -1)) % quotes.length + quotes.length) % quotes.length;
      syncDeckUi();
      startDeckTimer();
    }, 400);
  }

  function jumpDeck(target) {
    var count = (ui.deckPhotos || []).length;
    if (deckAnimating || !count || target < 0 || target >= count || ui.deckOrder[0] === target) return;
    var guard = 0;
    while (ui.deckOrder[0] !== target && guard++ < count) ui.deckOrder.push(ui.deckOrder.shift());
    ui.deckQuoteIndex = target % Math.max(1, (ui.deckQuotes || []).length);
    syncDeckUi();
    startDeckTimer();
  }

  function toggleDeckPlay() {
    ui.deckPlaying = !ui.deckPlaying;
    syncDeckUi();
    if (ui.deckPlaying) startDeckTimer(); else stopDeckTimer();
  }

  /* ------------------------------------------------------------------ 首页数据挑选 */
  function platformName(platform) {
    var names = { bilibili: 'B站', huya: '虎牙', douyin: '抖音', kuaishou: '快手' };
    return names[String(platform || '').toLowerCase()] || '切片';
  }
  // 首页按真实播放量取前 4 条切片：1 条主推 + 3 条小卡。
  function pickHomeClips(d, limit) {
    return (d.clips || []).slice().sort(function (a, b) {
      return (Number(b.play_count) || 0) - (Number(a.play_count) || 0) || (Number(b.pub_ts) || 0) - (Number(a.pub_ts) || 0);
    }).slice(0, limit || 4);
  }
  function driftDisplayText(text) {
    var chars = Array.from(text);
    return chars.length > 32 ? chars.slice(0, 32).join('').replace(/\s+$/, '') + '…' : text;
  }

  // 每次渲染从全部真实留言中随机抽一组铺成三行；没有留言时为空态。
  // 长留言也参与随机，只在胶囊里截短展示，点击后的弹窗始终读取完整原文。
  function pickDriftNotes(d, limit) {
    var seen = {};
    var pool = [];
    var notes = d.notes || [];
    for (var i = 0; i < notes.length; i++) {
      var note = notes[i];
      var text = String(note.content || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      var key = text + '|' + (note.nick || '');
      if (seen[key]) continue;
      seen[key] = true;
      pool.push({
        id: note.id,
        text: text,
        nick: String(note.nick || '水友').replace(/^@/, ''),
        verified: Number(note.member_verified) === 1
      });
    }
    for (var n = pool.length - 1; n > 0; n--) {
      var j = Math.floor(Math.random() * (n + 1));
      var tmp = pool[n];
      pool[n] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, limit || 15);
  }
  // 倒影图库首页只放 4 张最新竖屏图；按上传时间倒序。
  function pickLatestPortraitWallpapers(d, limit) {
    return portraitWallpapers(d).slice().sort(function (a, b) {
      return (Number(b.created_at) || 0) - (Number(a.created_at) || 0) || (Number(b.id) || 0) - (Number(a.id) || 0);
    }).slice(0, limit || 4);
  }

  function renderHomeDrift(pool) {
    if (!pool.length) return '<p class="ly-home-empty">还没有漂流瓶，去留言墙写下第一句吧。</p>';
    var durations = [72, 88, 80];
    var rows = '';
    for (var r = 0; r < 3; r++) {
      var items = pool.slice(r * 5, r * 5 + 5);
      if (!items.length) break;
      var group = '';
      var cloneGroup = '';
      for (var i = 0; i < items.length; i++) {
        var note = items[i];
        // 只有通过虎牙认证的留言才用绿色强调，其余全部保持默认的冷白色。
        var chipClass = 'ly-drift-chip' + (note.verified ? ' is-verified' : '');
        var chipLabel = '查看 @' + note.nick + ' 的留言：' + note.text;
        var chipBody = '<i class="ly-drift-dot" aria-hidden="true"></i><span class="ly-drift-text">' + esc(driftDisplayText(note.text)) + '</span><span class="ly-drift-author">@' + esc(note.nick) + '</span>';
        group += '<button type="button" class="' + chipClass + '" data-note-id="' + esc(note.id) + '" aria-haspopup="dialog" aria-label="' + esc(chipLabel) + '">' + chipBody + '</button>';
        // 无缝漂流需要一份副本；副本也要响应鼠标/触摸，否则漂到右半屏的留言点不动。
        // 副本对读屏隐藏并移出 Tab 顺序，视觉和点击与原件完全一致。
        cloneGroup += '<button type="button" class="' + chipClass + '" data-note-id="' + esc(note.id) + '" aria-haspopup="dialog" aria-label="' + esc(chipLabel) + '" tabindex="-1">' + chipBody + '</button>';
      }
      rows += '<div class="ly-drift-row' + (r % 2 === 1 ? ' is-reverse' : '') + '">' +
        '<div class="ly-drift-track" style="--drift-dur:' + durations[r] + 's">' +
          '<div class="ly-drift-group">' + group + '</div>' +
          '<div class="ly-drift-group" aria-hidden="true">' + cloneGroup + '</div>' +
        '</div>' +
      '</div>';
    }
    return '<div class="ly-drift" id="lyHomeDrift" data-ly-drift>' + rows + '</div>';
  }

  function renderHomeSectionHead(id, index, title, href, linkLabel, actions) {
    return '<div class="ly-sec-head">' +
      '<div class="ly-sec-heading"><span class="ly-sec-index">' + index + '</span>' +
      '<h2 class="ly-sec-title" id="' + id + '">' + title + '</h2></div>' +
      '<div class="ly-sec-actions">' + (actions || '') +
      '<a class="ly-sec-link" href="' + href + '">' + linkLabel + '<span class="ly-sec-arrow" aria-hidden="true">→</span></a></div>' +
    '</div>';
  }

  function renderLatestPortrait(d) {
    var items = pickLatestPortraitWallpapers(d, 4);
    if (!items.length) return '<p class="ly-home-empty">竖屏写真还在整理中，先去图库看看其他作品吧。</p>';
    return '<div class="ly-latest-grid">' + items.map(function (item) {
      var title = item.title || '竖屏写真';
      return '<button type="button" class="ly-latest-card" data-sm-lb="' + esc(item.id) + '" aria-label="' + esc('查看最新竖屏原图：' + title) + '">' +
        '<img src="' + esc(item.image_url) + '" alt="' + esc(title) + '" loading="lazy">' +
      '</button>';
    }).join('') + '</div>';
  }

  function renderDeckLinks() {
    var icons = {
      douyin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 3c.4 2.2 1.8 3.8 4 4.3v3.1a8.6 8.6 0 0 1-4-1.2v5.9a5.8 5.8 0 1 1-5.1-5.7v3.2a2.7 2.7 0 1 0 2 2.5V3h3.1Z"/></svg>',
      hongguo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="14" r="6"/><path d="M12 8c0-2.5 1.4-4.2 4.2-4.5-.2 2.6-1.6 4.2-4.2 4.5Z"/></svg>'
    };
    return '<nav class="ly-deck-links" aria-label="更多平台">' + DECK_LINKS.map(function (link) {
      return '<a class="ly-deck-link is-' + link.key + '" href="' + esc(link.href) + '" target="_blank" rel="noopener noreferrer" aria-label="前往' + link.label + '（新窗口打开）">' +
        '<span class="ly-deck-link-icon" aria-hidden="true">' + icons[link.key] + '</span>' +
        '<span class="ly-deck-link-label">' + link.label + '</span></a>';
    }).join('') + '</nav>';
  }

  function renderMasthead(star) {
    var category = String(star.category || '').trim() || 'CS2';
    var room = String(star.room_id || '').trim() || '25294100';
    var huya = star.huya_url || ('https://www.huya.com/' + encodeURIComponent(room));
    return '<section class="ly-masthead" aria-labelledby="lyHeroTitle">' +
      '<div class="ly-masthead-headline">' +
        '<h1 class="ly-masthead-title" id="lyHeroTitle">鲤鱼炫</h1>' +
        '<span class="ly-masthead-seal" aria-hidden="true">鱼塘</span>' +
      '</div>' +
      '<div class="ly-masthead-pinyin" lang="en">LIYUXUAN</div>' +
      '<p class="ly-masthead-slogan">电饭煲常相伴，炫宝天天开心</p>' +
      '<p class="ly-masthead-meta">' +
        '<span class="ly-masthead-kind"><span class="ly-masthead-category" id="lyHeroCategory">' + esc(category) + '</span><span class="ly-masthead-role">/' + HOME_ROLE_LABEL + '</span></span>' +
        '<span class="ly-masthead-meta-sep" aria-hidden="true">·</span>' +
        '<span class="ly-masthead-room">ROOM <span id="lyHeroRoom">' + esc(room) + '</span></span>' +
      '</p>' +
      '<div class="ly-masthead-actions">' +
        '<a class="ly-mast-btn is-primary" href="' + esc(huya) + '" target="_blank" rel="noopener noreferrer"><span class="ly-mast-btn-play" aria-hidden="true"><svg viewBox="0 0 12 12" fill="currentColor"><path d="M3.2 1.7v8.6a.55.55 0 0 0 .85.46l6.5-4.3a.55.55 0 0 0 0-.92l-6.5-4.3a.55.55 0 0 0-.85.46Z"/></svg></span>前往直播间</a>' +
        '<a class="ly-mast-btn" href="#/wall">去留言</a>' +
      '</div>' +
    '</section>';
  }

  function renderHomeDeck(star) {
    var photos = ui.deckPhotos || [];
    var quotes = ui.deckQuotes || [];
    var quote = quotes.length ? quotes[((ui.deckQuoteIndex % quotes.length) + quotes.length) % quotes.length] : null;
    var room = String(star.room_id || '').trim() || '25294100';
    var live = star.live || {};
    var liveOn = String(live.live_status || '').toUpperCase() === 'ON';
    var liveMinutes = Math.max(0, Math.round((Number(live.live_seconds) || 0) / 60));
    var liveChats = Math.max(0, Number(live.chats) || 0);
    var quoteHtml = quote ? '“' + esc(quote.text) + '”' : '“这里还空着，等你留下第一句话。”';
    var authorHtml = quote ? 'No.' + esc(quote.serial) + ' · 来自 @' + esc(quote.nick) : '蓝色鱼塘 · 电饭煲留言';
    var left = '<div class="ly-deck-flank is-left">' +
      '<div class="ly-deck-kicker">FAN NOTE · 电饭煲留言</div>' +
      '<p class="ly-deck-quote" id="lyDeckQuote"' + (quote ? ' data-note-id="' + esc(quote.id) + '"' : '') + '>' + quoteHtml + '</p>' +
      '<div class="ly-deck-author" id="lyDeckQuoteAuthor">' + authorHtml + '</div>' +
      renderDeckLinks() +
    '</div>';
    var stage = '';
    if (photos.length) {
      var cards = photos.map(function (photo, i) {
        var pos = ui.deckOrder.indexOf(i);
        var title = photo.title || '图库画片';
        var front = pos === 0;
        return '<button type="button" class="ly-deck-card ' + deckPositionClass(pos) + '" data-deck-card="' + i + '"' +
          (front ? '' : ' tabindex="-1" aria-hidden="true"') +
          ' aria-label="' + esc((front ? '下一张：' : '图库画片：') + title) + '"' +
          (front ? ' title="点击翻到下一张"' : '') + '>' +
          '<img src="' + esc(photo.image_url) + '" alt="' + esc(title) + '" draggable="false" loading="eager" decoding="async">' +
        '</button>';
      }).join('');
      stage = '<div class="ly-deck-stage" id="lyDeckStage" role="group" aria-roledescription="轮播" aria-label="随机图库画片，共 ' + photos.length + ' 张">' + cards + '</div>';
    } else {
      stage = '<div class="ly-deck-stage is-empty" id="lyDeckStage" role="group" aria-label="图库画片"><p class="ly-deck-empty">图库画片正在整理，请稍后再来。</p></div>';
    }
    var dots = photos.map(function (photo, i) {
      var on = i === ui.deckOrder[0];
      return '<button type="button" class="ly-deck-dot' + (on ? ' is-active' : '') + '" data-deck-jump="' + i + '" aria-label="查看第 ' + (i + 1) + ' 张画片" aria-pressed="' + (on ? 'true' : 'false') + '"></button>';
    }).join('');
    var hasControls = photos.length > 1;
    var controls = hasControls ?
      '<div class="ly-deck-controls">' +
        '<button type="button" class="ly-deck-circle" data-deck-prev aria-label="上一张画片" title="上一张">←</button>' +
        '<button type="button" class="ly-deck-circle" data-deck-next aria-label="下一张画片" title="下一张">→</button>' +
        '<button type="button" class="ly-deck-circle" data-deck-play aria-label="' + (ui.deckPlaying ? '暂停自动轮播' : '继续自动轮播') + '" aria-pressed="' + (ui.deckPlaying ? 'true' : 'false') + '" title="' + (ui.deckPlaying ? '暂停自动轮播' : '继续自动轮播') + '">' + (ui.deckPlaying ? '⏸' : '▶') + '</button>' +
      '</div>' +
      '<div class="ly-deck-dots" role="group" aria-label="选择画片">' + dots + '</div>' : '';
    var right = '<div class="ly-deck-flank is-right">' +
      '<div class="ly-deck-kicker">ROOM · ' + esc(room) + '</div>' +
      '<div class="ly-deck-live-stack">' +
        '<div class="ly-deck-status' + (liveOn ? ' is-on' : '') + '"><span class="ly-deck-live-dot"></span><span>' + (liveOn ? '开播中' : '休息中') + '</span></div>' +
        '<div class="ly-deck-stat">今日陪伴 <span class="ly-deck-num">' + fmtInt(liveMinutes) + '</span> 分钟</div>' +
        '<div class="ly-deck-stat">弹幕 <span class="ly-deck-num">' + fmtInt(liveChats) + '</span> 条</div>' +
      '</div>' +
      '<div class="ly-deck-rule" aria-hidden="true"></div>' +
      controls +
    '</div>';
    return '<section class="ly-deck-row" aria-label="精选画片与池边留言">' + left + stage + right + '</section>';
  }

  function renderHome(d) {
    var notes = d.notes || [];
    var star = d.star || {};
    var driftPool = pickDriftNotes(d, 15);
    ensureHomeDeck(d);
    return '<section class="ly-page ly-home-page" data-route-page="home">' +
      '<div class="ly-home-wrap">' +
        '<div class="ly-home-top">' + renderMasthead(star) + renderHomeDeck(star) + '</div>' +
        '<section class="ly-home-section" id="lyHomeBottles" aria-labelledby="lyHomeBottlesTitle">' +
          renderHomeSectionHead('lyHomeBottlesTitle', '01 / MESSAGES', '留言', '#/wall', '查看全部留言', '') +
          renderHomeDrift(driftPool) +
        '</section>' +
        '<section class="ly-home-section" id="lyHomeGallery" aria-labelledby="lyHomeGalleryTitle">' +
          renderHomeSectionHead('lyHomeGalleryTitle', '02 / GALLERY', '图库', '#/gallery', '查看全部图库', '') +
          renderLatestPortrait(d) +
        '</section>' +
      '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------ 漂流瓶详情弹窗 */
  function findNoteById(id) {
    var notes = (state.data && state.data.notes) || [];
    for (var i = 0; i < notes.length; i++) {
      if (String(notes[i].id) === String(id)) return notes[i];
    }
    return null;
  }

  // 留言编号按发布时间正序生成（最早 = 001），与数据库内部 id 无关。
  function noteSerials(notes) {
    var ordered = (notes || []).slice().sort(function (a, b) {
      return (Number(a.created_at) || 0) - (Number(b.created_at) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
    });
    var serials = {};
    ordered.forEach(function (note, index) {
      serials[String(note.id)] = String(index + 1).padStart(3, '0');
    });
    return serials;
  }

  function paintNoteLike(note) {
    var btn = document.getElementById('lyNoteLike');
    if (!btn || !note) return;
    var id = String(note.id);
    var liked = !!likedNoteIds[id];
    var likes = Number(note.likes) || 0;
    btn.textContent = (liked ? '♥ 已心动 ' : '♥ 心动 ') + fmtInt(likes);
    btn.classList.toggle('is-liked', liked);
    btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
    btn.setAttribute('aria-label', '给这条留言送一颗爱心，当前 ' + fmtInt(likes) + ' 颗');
    btn.disabled = !!busyNoteLikes[id];
    btn.classList.toggle('is-sending', !!busyNoteLikes[id]);
  }

  function openNoteDetail(id) {
    var dialog = document.getElementById('lyNoteDialog');
    var note = findNoteById(id);
    if (!dialog || !note) return;
    dialog.dataset.noteId = String(note.id);
    var serial = document.getElementById('lyNoteSerial');
    if (serial) serial.textContent = noteSerials(state.data && state.data.notes)[String(note.id)] || '';
    document.getElementById('lyNoteQuote').textContent = String(note.content || '');
    document.getElementById('lyNoteAuthor').textContent = '来自 @' + String(note.nick || '水友').replace(/^@/, '');
    var verified = document.getElementById('lyNoteVerified');
    if (verified) verified.hidden = Number(note.member_verified) !== 1;
    paintNoteLike(note);
    document.body.classList.add('ly-note-open');
    if (!dialog.open) dialog.showModal();
  }

  /* ------------------------------------------------------------------ 漂流瓶留言墙 */
  var BOTTLES_PER_PAGE = 12;
  function fmtNoteDate(value) {
    if (!value) return '';
    var d = typeof value === 'number' || /^\d+$/.test(String(value)) ? new Date(Number(value)) : new Date(value);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '.' + String(d.getDate()).padStart(2, '0');
  }
  function renderWall(d) {
    var notes = Array.isArray(d.notes) ? d.notes : [];
    var totalPages = Math.max(1, Math.ceil(notes.length / BOTTLES_PER_PAGE));
    ui.wallPage = Math.max(0, Math.min(totalPages - 1, Number(ui.wallPage) || 0));
    var start = ui.wallPage * BOTTLES_PER_PAGE;
    var pageNotes = notes.slice(start, start + BOTTLES_PER_PAGE);
    var serials = noteSerials(notes);
    var cards = pageNotes.map(function (n) {
      var content = esc(n.content || '');
      var nick = esc(n.nick || '水友');
      var verified = Number(n.member_verified) === 1 ? '<span class="ly-verified">✓ 已认证虎牙</span>' : '';
      var date = esc(fmtNoteDate(n.created_at));
      return '<article class="ly-note-card">' +
        '<div class="ly-note-top"><span>BOTTLE NO.' + esc(serials[String(n.id)] || '') + '</span>' + verified + '</div>' +
        '<p class="ly-note-content">' + content + '</p>' +
        '<div class="ly-note-foot"><span class="ly-note-nick">@' + nick + '</span><span class="ly-note-date">' + date + '</span>' +
          '<button type="button" class="ly-like-btn" data-sm-like="' + esc(n.id) + '">♥ ' + fmtInt(n.likes) + '</button></div>' +
      '</article>';
    }).join('');
    var pager = totalPages > 1
      ? '<div class="ly-wall-pager" role="navigation" aria-label="漂流瓶翻页">' +
          '<button type="button" class="ly-pager-btn" data-wall-prev' + (ui.wallPage <= 0 ? ' disabled' : '') + '>‹ 上一页</button>' +
          '<span class="ly-pager-info">第 ' + (ui.wallPage + 1) + ' / ' + totalPages + ' 页 · 共 ' + fmtInt(notes.length) + ' 只</span>' +
          '<button type="button" class="ly-pager-btn" data-wall-next' + (ui.wallPage >= totalPages - 1 ? ' disabled' : '') + '>下一页 ›</button>' +
        '</div>'
      : '';
    return '<section class="ly-page ly-wall-page" data-route-page="wall">' +
      '<div class="ly-page-head"><div><div class="ly-kicker">DRIFT BOTTLE BAY · 漂流瓶湾</div><h1>把一句话，放进池心</h1><p>每页 12 只漂流瓶，看见水友写给鲤鱼炫的话，也可以投一只新的。点一颗爱心，让这句话漂得更远。</p></div><span class="ly-count-badge">' + String(notes.length).padStart(2, '0') + ' 瓶</span></div>' +
      '<div class="ly-wall-layout">' +
        '<div class="ly-wall-main">' +
          (notes.length ? '<div class="ly-wall-notes">' + cards + '</div>' + pager : '<div class="sm-empty"><h3>留言湾还空着</h3><p>写下第一只漂流瓶，把想说的话放进池心吧。</p></div>') +
        '</div>' +
        '<aside class="ly-wall-aside">' +
          '<form class="ly-wall-form" id="smWallForm">' +
            '<span class="ly-card-kicker">THROW A BOTTLE · 投一只新瓶</span>' +
            '<h2 class="ly-form-title">写给鲤鱼炫的话</h2>' +
            '<p class="ly-form-help">匿名水友也可以投递，请友善留言；违规内容会被管理员下架。</p>' +
            '<label class="ly-sr-only" for="lyWallNick">你的昵称</label>' +
            '<input class="ly-input sm-inp" id="lyWallNick" name="nick" required maxlength="24" placeholder="你的昵称" autocomplete="nickname">' +
            '<label class="ly-sr-only" for="lyWallContent">留言内容</label>' +
            '<textarea class="ly-textarea sm-ta" id="lyWallContent" name="content" required maxlength="240" placeholder="写下一句给鲤鱼炫的话"></textarea>' +
            '<button type="submit" class="ly-btn ly-btn-primary">放入漂流瓶 <span aria-hidden="true">↗</span></button>' +
          '</form>' +
          '<div class="ly-wall-tip"><b>漂流瓶小贴士</b><br>留言提交后会立刻出现在留言湾，管理员会巡检违规内容。</div>' +
        '</aside>' +
      '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------ 公共页面壳 */
  function renderInner(route, content) {
    var names = { archive: '鱼塘档案', clips: '水下切片', gallery: '倒影图库', submit: '投放投稿' };
    var english = { archive: 'ARCHIVE', clips: 'CLIPS', gallery: 'GALLERY', submit: 'SUBMIT' };
    return '<section class="ly-page ly-inner-page" data-route-page="' + route + '"><div class="ly-page-head"><div><div class="ly-kicker">' + english[route] + ' · 鲤鱼炫鱼塘</div><h1>' + names[route] + '</h1><p>从池面往下看，直播档案、切片、写真和水友投稿都在这里沉着光。</p></div><span class="ly-watermark">LIYUXUAN / POND</span></div><div class="ly-inner-content">' + content + '</div></section>';
  }

  /* ------------------------------------------------------------------ 档案 · 词条管理 */
  var canManageMemes = false;
  var permissionCheck = 0;
  var deletingMemes = new Set();

  // 只在档案页查看当前管理员可管理的主播。实际删除仍由服务端按词条归属鉴权。
  async function checkMemeAccess() {
    var check = ++permissionCheck;
    canManageMemes = false;
    if (state.route !== 'archive') return;
    syncMemeActions();
    try {
      var response = await fetch('/api/admin/me', { cache: 'no-store' });
      if (!response.ok) return;
      var me = await response.json();
      if (check !== permissionCheck || state.route !== 'archive') return;
      canManageMemes = Array.isArray(me.manageable_stars) &&
        me.manageable_stars.some(function (star) { return star.slug === SLUG; });
      syncMemeActions();
    } catch { /* 无法确认权限时保持只读。 */ }
  }

  function syncMemeActions() {
    view.querySelectorAll('.ly-meme-actions').forEach(function (row) { row.remove(); });
    if (!canManageMemes || state.route !== 'archive') return;
    view.querySelectorAll('[data-sm-acc]').forEach(function (entry) {
      var id = Number(entry.dataset.smAcc);
      var body = entry.querySelector('.sm-acc-body');
      if (!body || !Number.isSafeInteger(id) || id <= 0) return;
      var row = document.createElement('div');
      row.className = 'ly-meme-actions';
      row.textContent = '词条 #' + id;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'ly-mini-btn is-danger';
      button.disabled = deletingMemes.has(id);
      button.textContent = button.disabled ? '删除中…' : '删除词条';
      button.addEventListener('click', function () { deleteMeme(id); });
      row.append(button);
      body.append(row);
    });
  }

  async function deleteMeme(id) {
    if (!canManageMemes || state.route !== 'archive' || deletingMemes.has(id)) return;
    var meme = state.data.memes.find(function (item) { return Number(item.id) === id; });
    if (!meme) { render(); toast('词条列表已更新，请重新查看。'); return; }
    var message = '永久删除词条 #' + id + '「' + meme.term + '」？\n' +
      '整理人：@' + (meme.author_nick || '水友分享') + '\n' + meme.meaning +
      '\n\n仅删除这一条，操作无法撤销。';
    if (!window.confirm(message)) return;
    deletingMemes.add(id);
    syncMemeActions();
    try {
      var response = await fetch('/api/admin/moderate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'meme', id: id, action: 'delete' })
      });
      if (response.status === 401 || response.status === 403) {
        permissionCheck++;
        canManageMemes = false;
        toast(response.status === 401 ? '管理员登录已过期，请重新登录。' : '没有管理该词条的权限。');
        return;
      }
      var result = await response.json();
      if (!response.ok || !result.ok) {
        toast(result.error || '删除失败，请稍后重试。');
        return;
      }
      state.data.memes = state.data.memes.filter(function (item) { return Number(item.id) !== id; });
      if (Number(ui.openMemeId) === id) ui.openMemeId = 0;
      if (!state.data.memes.some(function (item) { return item.category === ui.memeCat; })) ui.memeCat = 'all';
      if (state.route === 'archive') render();
      toast('已删除词条 #' + id + '「' + meme.term + '」');
    } catch {
      toast('未能确认删除结果，请刷新后核对。');
    } finally {
      deletingMemes.delete(id);
      syncMemeActions();
    }
  }

  function renderArchive(d, modules) {
    // 平台分区不代表主播定位。只调整本页档案，不改接口数据或水友投稿。
    var star = { ...d.star };
    var cs2 = /CS\s*2/i;
    if (cs2.test(star.role)) star.role = '牛牛传媒主播';
    if (cs2.test(star.bio)) star.bio = '欢迎来到鲤鱼炫的蓝色鱼塘。这里收录了直播切片、写真和水友们的漂流瓶留言。';
    if (Array.isArray(star.persona)) {
      star.persona = star.persona.map(function (card) {
        if (!cs2.test([card.title, card.desc, card.quote].join(' '))) return card;
        return {
          title: '直播间日常',
          desc: '来直播间和鲤鱼炫聊聊天，错过的精彩片段可以在「水下切片」里找到。',
          quote: cs2.test(card.quote) ? '' : card.quote
        };
      });
    }
    if (Array.isArray(star.milestones)) {
      star.milestones = star.milestones.map(function (item) {
        if (!cs2.test(item.desc)) return item;
        return { ...item, desc: item.desc.replace(/，开启\s*CS\s*2\s*直播之旅/i, '').replace(/CS\s*2\s*/gi, '') };
      });
    }
    // 公共通行证会给空分区填上默认游戏名，需连同「主玩分区」整行移除。
    var template = document.createElement('template');
    template.innerHTML = modules.renderArchivePage({ ...d, star: star }, ui);
    template.content.querySelectorAll('a[href="#/submit"]').forEach(function (link) {
      link.href = submitUrl('meme', ui.memeCat === 'all' ? null : ui.memeCat);
    });
    template.content.querySelectorAll('.sm-pass-row').forEach(function (row) {
      if (row.querySelector('span')?.textContent === '主玩分区') row.remove();
    });
    return template.innerHTML;
  }

  /* ------------------------------------------------------------------ 图库 / 切片 */
  // 这三份二创在接口中归为壁纸。按文件名识别，兼容相对路径和预览域名。
  var fanartFiles = new Set([
    'mxu5p1g3-934daa1d62d0.jpg',
    'mxtt0fo9-04fea0d04c2c.jpg',
    'mxtfm05y-2b9002d5dd2f.jpg'
  ]);

  // 旧投稿的方向可能是接口默认值。新投稿有对应的分类标签，优先尊重投稿人的选择。
  var photoDirections = new Map();
  var galleryFrame = 0;
  function checkPhotoDirections(photos) {
    photos.forEach(function (photo) {
      var url = photo.image_url;
      if (photoDirections.has(url)) return;
      if (['desktop', 'mobile'].includes(photo.aspect) && photo.tags === galleryLabels[photo.aspect]) {
        photoDirections.set(url, photo.aspect);
        return;
      }
      photoDirections.set(url, null);
      var img = new Image();
      function finish(direction) {
        photoDirections.set(url, direction);
        if (galleryFrame || state.route !== 'gallery') return;
        galleryFrame = requestAnimationFrame(function () {
          galleryFrame = 0;
          if (state.route === 'gallery') render();
        });
      }
      img.onload = function () { finish(img.naturalHeight > img.naturalWidth ? 'mobile' : 'desktop'); };
      img.onerror = function () { finish(photo.aspect === 'mobile' ? 'mobile' : 'desktop'); };
      img.src = url;
    });
  }

  // 公共切片页自带独立表情包区，本站统一使用图库的展品卡片。
  function renderMedia(route, d, modules) {
    var template = document.createElement('template');
    if (route === 'clips') {
      template.innerHTML = modules.renderClipsPage({ ...d, stickers: [] }, ui);
      template.content.querySelector('#smStickersSec')?.remove();
      return template.innerHTML;
    }

    var groups = { desktop: [], mobile: [], fanart: d.fanart.slice(), stickers: d.stickers };
    var photos = [];
    d.wallpapers.forEach(function (item) {
      var filename = String(item.image_url || '').split(/[?#]/)[0].split('/').pop();
      if (fanartFiles.has(filename)) groups.fanart.push({ ...item, kind: 'fanart' });
      else photos.push(item);
    });
    checkPhotoDirections(photos);
    var loadingPhotos = false;
    photos.forEach(function (photo) {
      var direction = photoDirections.get(photo.image_url);
      if (direction) groups[direction].push(photo);
      else loadingPhotos = true;
    });
    var candidates = loadingPhotos ? ['desktop', 'mobile'] : Object.keys(groups);
    var activeTab = ui.galFilter || candidates.find(function (key) { return groups[key].length; }) || 'desktop';
    var onlyStickers = activeTab === 'stickers';
    // 只把选中分类传给公共组件，避免按接口的默认方向重复筛选。
    var galleryData = { ...d, wallpapers: groups[activeTab], fanart: [] };
    template.innerHTML = modules.renderGalleryPage(galleryData, { ...ui, galFilter: 'all' });
    var gallery = template.content;
    var filters = gallery.querySelector('.sm-lex-bar');
    gallery.querySelector('.sm-sec-h2').textContent = '写真、二创与表情包';
    var labels = galleryLabels;
    filters.replaceChildren();
    Object.keys(groups).forEach(function (key) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'sm-fpill' + (key === activeTab ? ' is-on' : '');
      tab.dataset.smGfilt = key;
      tab.setAttribute('aria-pressed', String(key === activeTab));
      var loading = loadingPhotos && (key === 'desktop' || key === 'mobile');
      tab.textContent = labels[key] + ' (' + (loading ? '…' : groups[key].length) + ')';
      filters.append(tab);
    });
    if (!groups[activeTab].length) {
      var empty = gallery.querySelector('.sm-empty');
      if (loadingPhotos && (activeTab === 'desktop' || activeTab === 'mobile')) {
        empty.textContent = '正在整理图库…';
      } else {
        empty.querySelector('h3').textContent = '还没有' + labels[activeTab];
        empty.querySelector('p').textContent = '欢迎投递第一张' + labels[activeTab] + '！';
      }
    }
    gallery.querySelectorAll('a[href="#/submit"]').forEach(function (link) {
      link.href = onlyStickers ? submitUrl('sticker') : submitUrl('gallery', activeTab);
      link.textContent = '+ 投递' + labels[activeTab];
    });
    if (!onlyStickers) return template.innerHTML;
    gallery.querySelectorAll('[data-sm-dl]').forEach(function (save) {
      var copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'sm-gal-dl';
      copy.dataset.smCopy = save.getAttribute('href');
      copy.textContent = '复制';
      save.firstChild.textContent = '保存';
      save.before(copy);
    });
    return template.innerHTML;
  }

  function submitUrl(kind, selection) {
    var params = new URLSearchParams({ kind: kind });
    if (selection != null) params.set(kind === 'meme' ? 'category' : 'tab', selection);
    return '#/submit?' + params;
  }

  function populateMemeCategories(form, memes) {
    var select = form.querySelector('select');
    var custom = form.querySelector('.ly-new-category');
    var categories = new Set(memes.map(function (m) { return m.category; }).filter(Boolean));
    select.replaceChildren();
    categories.forEach(function (name) { select.add(new Option(name, name)); });
    select.add(new Option('自定义分类', ''));
    if (custom.value || ui.submitCategory === '' || categories.has(ui.submitCategory)) {
      select.value = custom.value ? '' : ui.submitCategory;
    }
    select.dispatchEvent(new Event('change'));
  }

  function bindMemeForm(form, memes) {
    var custom = form.elements.category;
    var select = document.createElement('select');
    select.className = 'sm-sel';
    select.style.marginTop = '6px';
    custom.before(select);
    custom.value = custom.defaultValue = '';
    custom.placeholder = '填写新分类，最多 20 个字';
    custom.setAttribute('aria-label', '自定义分类名称');
    custom.classList.add('ly-new-category');
    select.addEventListener('change', function () {
      var isCustom = !select.value;
      select.name = isCustom ? '' : 'category';
      custom.name = isCustom ? 'category' : '';
      custom.hidden = custom.disabled = !isCustom;
      custom.required = isCustom;
      if (state.realLoaded) {
        ui.submitCategory = select.value;
        history.replaceState(history.state, '', submitUrl('meme', select.value));
      }
    });
    custom.addEventListener('input', function () {
      var name = custom.value.trim();
      custom.setCustomValidity(!name ? '请填写分类名称' : name === 'all' || name === '全部' ? '请使用具体的分类名称' : '');
    });
    populateMemeCategories(form, memes);
  }

  function bindGalleryForm(form) {
    var select = form.elements.kind;
    var sticker = ui.submitKind === 'sticker';
    form.elements.title.placeholder = sticker ? '给这张表情包起个名字' : '给这幅作品起个名字';
    if (sticker) {
      select.replaceChildren(new Option(galleryLabels.stickers, 'sticker', true, true));
      select.disabled = true;
      // 禁用的选择框不会进入 FormData，显式保留接口需要的作品类型。
      form.addEventListener('formdata', function (event) {
        event.formData.set('kind', 'sticker');
      });
      return;
    }
    var file = form.elements.file;
    var hint = document.createElement('small');
    hint.className = 'ly-submit-hint';
    hint.setAttribute('role', 'status');
    select.after(hint);
    select.replaceChildren();
    ['desktop', 'mobile', 'fanart'].forEach(function (tab) {
      select.add(new Option(galleryLabels[tab], tab));
    });
    select.value = ui.submitTab;
    function isPhoto() { return ['desktop', 'mobile'].includes(select.value); }
    function sync() {
      ui.submitTab = select.value;
      hint.textContent = isPhoto() ? '选择图片后自动识别横竖屏，也可以手动调整。' : '';
      history.replaceState(history.state, '', submitUrl('gallery', select.value));
    }
    var detection = 0;
    select.addEventListener('change', function () {
      detection++;
      file.setCustomValidity('');
      sync();
    });
    file.addEventListener('change', async function () {
      var id = ++detection;
      var image = file.files[0];
      file.setCustomValidity('');
      if (!isPhoto() || !image || image.size > 8 * 1024 * 1024) return;
      var bitmap;
      try {
        file.setCustomValidity('正在识别图片方向，请稍候');
        bitmap = await createImageBitmap(image);
        if (id !== detection || !form.isConnected) return;
        select.value = bitmap.height > bitmap.width ? 'mobile' : 'desktop';
        sync();
        hint.textContent = '已识别为' + galleryLabels[select.value] + '，可手动调整。';
      } catch {
        if (id === detection) hint.textContent = '无法识别图片方向，请手动选择类别。';
      } finally {
        if (bitmap) bitmap.close();
        if (id === detection) file.setCustomValidity('');
      }
    });
    // 横屏和竖屏共用 wallpaper 类型，方向单独提交。
    form.addEventListener('formdata', function (event) {
      if (!isPhoto()) return;
      event.formData.set('kind', 'wallpaper');
      event.formData.set('aspect', select.value);
      event.formData.set('tags', galleryLabels[select.value]);
    });
    sync();
  }

  function bindClipForm(form) {
    var url = form.elements.url;
    var hint = document.createElement('small');
    hint.className = 'ly-submit-hint';
    hint.setAttribute('role', 'status');
    url.after(hint);
    url.addEventListener('input', function () {
      var host = '';
      try { host = new URL(url.value).hostname; } catch { /* 输入中的地址可能不完整。 */ }
      var platform = /(^|\.)(bilibili\.com|b23\.tv)$/.test(host) ? 'B站'
        : /(^|\.)(douyin\.com|iesdouyin\.com)$/.test(host) ? '抖音'
        : /(^|\.)huya\.com$/.test(host) ? '虎牙'
        : /(^|\.)(xiaohongshu\.com|xhslink\.com)$/.test(host) ? '小红书' : '其他平台';
      hint.textContent = host ? '识别平台 · ' + platform : '';
    });
    url.parentElement.insertAdjacentHTML('afterend',
      '<div class="sm-field"><label>视频时长（选填）</label>' +
      '<input class="sm-inp" name="duration" maxlength="16" placeholder="例如 03:25 或 1:02:30" ' +
      'pattern="([0-9]+:)?[0-5]?[0-9]:[0-5][0-9]" title="请填写分:秒或时:分:秒"></div>');
  }

  function bindSubmission(d) {
    var form = view.querySelector('#smSubmitForm');
    if (ui.submitKind === 'meme') bindMemeForm(form, d.memes);
    else if (ui.submitKind === 'clip') bindClipForm(form);
    else bindGalleryForm(form);
    form.querySelectorAll('.sm-field').forEach(function (field, i) {
      var control = field.querySelector('input, select, textarea');
      control.id = 'lySubmitField' + i;
      field.querySelector('label').htmlFor = control.id;
    });
  }

  /* ------------------------------------------------------------------ 总渲染 */
  function render() {
    if (!state.data || !window.NiuniuStarModules || !view) return;
    stopDeckTimer();
    clearDeckAnimation();
    syncNav(); updateLive(state.data); syncTopbar();
    var d = state.data, M = window.NiuniuStarModules, html = '';
    if (state.route === 'home') html = renderHome(d);
    else if (state.route === 'wall') html = renderWall(d);
    else if (state.route === 'archive') html = renderInner('archive', renderArchive(d, M));
    else if (state.route === 'clips' || state.route === 'gallery') html = renderInner(state.route, renderMedia(state.route, d, M));
    else if (state.route === 'submit') html = renderInner('submit', M.renderSubmitPage(d, ui));
    view.innerHTML = html;
    if (state.route === 'submit') bindSubmission(d);
    if (state.route === 'archive') syncMemeActions();
    if (state.route === 'home') { syncDeckUi(); startDeckTimer(); }
  }

  function refreshStarData() {
    return fetch('/api/cosmos/star/' + encodeURIComponent(SLUG), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (fresh) {
        if (fresh && fresh.star) {
          var firstLoad = !state.realLoaded;
          state.realLoaded = true;
          state.data = normalizeData(fresh);
          updateLive(state.data);
          // 接口返回时只补齐分类，保留用户已填写的内容和已选择的文件。
          if (state.route === 'submit') {
            if (firstLoad && ui.submitKind === 'meme') populateMemeCategories(view.querySelector('#smSubmitForm'), state.data.memes);
          } else if (firstLoad) render();
          else if (state.route === 'home' && !deckTimer) startDeckTimer();
        }
        return state.data;
      }).catch(function () { return state.data; });
  }

  function openLightbox(item) {
    if (!lightboxDialog || !item) return;
    lbTitle.textContent = item.title || '倒影原图';
    lbBody.innerHTML = '<img src="' + esc(item.image_url) + '" alt="' + esc(item.title || '原图') + '"><div style="margin-top:14px;text-align:center"><a class="ly-btn ly-btn-primary" href="' + esc(item.image_url) + '" download>下载原图</a></div>';
    lightboxDialog.showModal();
  }

  /* ------------------------------------------------------------------ 首页、留言墙的视图内交互 */
  view.addEventListener('click', function (event) {
    var scrollTarget = event.target.closest('[data-ly-scroll]');
    if (scrollTarget) {
      var target = document.getElementById(scrollTarget.getAttribute('data-ly-scroll'));
      if (target) target.scrollIntoView({ behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    var deckPrev = event.target.closest('[data-deck-prev]');
    if (deckPrev) { advanceDeck(-1); return; }
    var deckNext = event.target.closest('[data-deck-next]');
    if (deckNext) { advanceDeck(1); return; }
    var deckPlay = event.target.closest('[data-deck-play]');
    if (deckPlay) { toggleDeckPlay(); return; }
    var deckDot = event.target.closest('[data-deck-jump]');
    if (deckDot) { jumpDeck(Number(deckDot.getAttribute('data-deck-jump'))); return; }
    var deckCard = event.target.closest('[data-deck-card]');
    if (deckCard) {
      if (Date.now() - deckSwipedAt < 320) return;
      if (String(deckCard.getAttribute('data-deck-card')) === String(ui.deckOrder[0])) advanceDeck(1);
      return;
    }
    var noteChip = event.target.closest('[data-note-id]');
    if (noteChip) {
      if (window.__lyAmbientRipple && event.clientX) window.__lyAmbientRipple(event.clientX, event.clientY, true);
      openNoteDetail(noteChip.getAttribute('data-note-id'));
      return;
    }
    var wallPrev = event.target.closest('[data-wall-prev]');
    if (wallPrev) { if (ui.wallPage > 0) { ui.wallPage--; render(); } return; }
    var wallNext = event.target.closest('[data-wall-next]');
    if (wallNext) {
      var notesLen = state.data && Array.isArray(state.data.notes) ? state.data.notes.length : 0;
      var totalPages = Math.max(1, Math.ceil(notesLen / BOTTLES_PER_PAGE));
      if (ui.wallPage < totalPages - 1) { ui.wallPage++; render(); }
      return;
    }
    // 筛选仍由公共模块处理，地址同步后可直接分享或刷新当前分类。
    var submit = event.target.closest('[data-sm-skind]');
    if (submit) {
      var kind = submit.dataset.smSkind;
      if (kind === ui.submitKind) {
        event.stopImmediatePropagation();
        return;
      }
      ui.submitTab = 'desktop';
      ui.submitCategory = null;
      history.replaceState(history.state, '', submitUrl(kind));
    }
    var filter = event.target.closest('[data-sm-gfilt]');
    if (filter) {
      var tab = filter.dataset.smGfilt;
      history.replaceState(history.state, '', '#/gallery?tab=' + encodeURIComponent(tab));
    }
  });

  // 首页随机画片：支持鼠标/触屏左右滑动，不拦截页面纵向滚动。
  view.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!event.target.closest('.ly-deck-stage')) return;
    deckSwipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  view.addEventListener('pointerup', function (event) {
    if (!deckSwipe || event.pointerId !== deckSwipe.id) return;
    var dx = event.clientX - deckSwipe.x, dy = event.clientY - deckSwipe.y;
    var swiped = Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.15;
    deckSwipe = null;
    if (swiped) { deckSwipedAt = Date.now(); advanceDeck(dx < 0 ? 1 : -1); }
  });
  view.addEventListener('pointercancel', function () { deckSwipe = null; });
  view.addEventListener('dragstart', function (event) { if (event.target.closest('.ly-deck-stage')) event.preventDefault(); });
  view.addEventListener('keydown', function (event) {
    if (!event.target.closest('.ly-deck-row')) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); advanceDeck(-1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); advanceDeck(1); }
  });
  view.addEventListener('pointerover', function (event) {
    if (event.pointerType === 'touch') return;
    if (event.target.closest && event.target.closest('.ly-deck-stage')) ui.deckHover = true;
  });
  view.addEventListener('pointerout', function (event) {
    if (event.pointerType === 'touch') return;
    if (!event.target.closest || !event.target.closest('.ly-deck-stage')) return;
    if (!event.relatedTarget || !event.relatedTarget.closest || !event.relatedTarget.closest('.ly-deck-stage')) ui.deckHover = false;
  });

  /* ------------------------------------------------------------------ 背景色调切换 */
  var themeToggle = document.getElementById('lyThemeToggle');
  function syncThemeToggle() {
    if (!themeToggle) return;
    var dark = document.body.classList.contains('ly-dark');
    themeToggle.textContent = dark ? '☀ 浅色' : '☾ 暗色';
    themeToggle.setAttribute('aria-label', dark ? '切换为浅色背景' : '切换为深色背景');
    themeToggle.setAttribute('aria-pressed', String(dark));
    var themeColor = document.getElementById('lyThemeColor');
    if (themeColor) themeColor.setAttribute('content', dark ? '#0c131c' : '#f5fbfb');
  }
  if (themeToggle) themeToggle.addEventListener('click', function () {
    var dark = !document.body.classList.contains('ly-dark');
    document.documentElement.classList.toggle('ly-dark', dark);
    document.body.classList.toggle('ly-dark', dark);
    try { localStorage.setItem('ly-theme', dark ? 'dark' : 'light'); } catch (e) {}
    syncThemeToggle();
  });
  syncThemeToggle();

  /* ------------------------------------------------------------------ 启动 */
  if (document.getElementById('lbClose')) document.getElementById('lbClose').onclick = function () { lightboxDialog.close(); };
  lightboxDialog.addEventListener('click', function (event) { if (event.target === lightboxDialog) lightboxDialog.close(); });
  var noteDialog = document.getElementById('lyNoteDialog');
  if (noteDialog) {
    var noteClose = document.getElementById('lyNoteClose');
    var noteLike = document.getElementById('lyNoteLike');
    if (noteClose) noteClose.addEventListener('click', function () { noteDialog.close(); });
    noteDialog.addEventListener('click', function (event) { if (event.target === noteDialog) noteDialog.close(); });
    noteDialog.addEventListener('close', function () { document.body.classList.remove('ly-note-open'); });
    if (noteLike) noteLike.addEventListener('click', function () {
      var note = findNoteById(noteDialog.dataset.noteId);
      if (!note) return;
      var noteId = String(note.id);
      if (busyNoteLikes[noteId]) return;
      busyNoteLikes[noteId] = true;
      noteLike.disabled = true;
      noteLike.classList.add('is-sending');
      fetch('/api/cosmos/wall/' + encodeURIComponent(noteId) + '/like', { method: 'POST', headers: { Accept: 'application/json' } })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok || !j || !j.ok) {
              var err = new Error((j && j.error) || '点赞失败');
              err.status = r.status;
              throw err;
            }
            return j;
          });
        })
        .then(function (j) {
          var latest = findNoteById(noteId) || note;
          var likes = j.likes != null ? Number(j.likes) : (Number(latest.likes) || 0) + 1;
          likedNoteIds[noteId] = true;
          delete busyNoteLikes[noteId];
          note.likes = likes;
          latest.likes = likes;
          if (noteDialog.dataset.noteId === noteId) {
            paintNoteLike(latest);
            noteLike.classList.remove('is-popping');
            void noteLike.offsetWidth;
            noteLike.classList.add('is-popping');
          }
          toast('爱心已送到');
        })
        .catch(function (err) {
          delete busyNoteLikes[noteId];
          if (noteDialog.dataset.noteId === noteId) paintNoteLike(findNoteById(noteId) || note);
          toast(err && err.status === 429 ? '爱心送得太快啦，请稍后再试' : '爱心暂时没有送到，请稍后再试');
        });
    });
  }
  window.addEventListener('hashchange', function () {
    if (noteDialog && noteDialog.open) noteDialog.close();
    var previousRoute = state.route;
    state.route = parseRoute();
    if (previousRoute === 'home' && state.route !== 'home') resetHomeDeck();
    checkMemeAccess();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  window.NiuniuStarModules.bindInteractions({ root: view, slug: SLUG, getData: function () { return state.data; }, ui: ui, rerender: render, toast: toast, openLightbox: openLightbox });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkMemeAccess(); });
  window.addEventListener('scroll', syncTopbar, { passive: true });
  state.route = parseRoute();
  state.data = normalizeData(fallbackData());
  render();
  checkMemeAccess();
  refreshStarData();
  refreshTimer = setInterval(function () { if (!document.hidden) refreshStarData(); }, 60000);
  window.addEventListener('beforeunload', function () { clearInterval(refreshTimer); stopDeckTimer(); clearDeckAnimation(); });
})();
