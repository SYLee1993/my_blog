/* 화면 렌더링: 목록, 글 상세, TOC, 진행바 */
(function (global) {
  'use strict';
  var esc = Markdown.escapeHtml;
  var tocObserver = null;
  var progressEl = null;
  var articleEl = null;

  function formatDate(d) {
    var p = String(d).split('-');
    return p.length === 3 ? p[0] + '. ' + Number(p[1]) + '. ' + Number(p[2]) + '.' : esc(d);
  }

  function tagLink(t) {
    return '<a class="tag" href="#/tag/' + encodeURIComponent(t) + '">#' + esc(t) + '</a>';
  }

  function matches(p, query) {
    if (!query) return true;
    var q = query.toLowerCase();
    return (p.title + ' ' + (p.summary || '') + ' ' + (p.tags || []).join(' ')).toLowerCase().indexOf(q) !== -1;
  }

  function renderList(el, posts, state) {
    var counts = {};
    posts.forEach(function (p) { (p.tags || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
    var tags = Object.keys(counts).sort();

    var chips = '<a class="chip" href="#/" ' + (!state.tag ? 'aria-current="true"' : '') + '>전체<small>' + posts.length + '</small></a>' +
      tags.map(function (t) {
        return '<a class="chip" href="#/tag/' + encodeURIComponent(t) + '" ' + (state.tag === t ? 'aria-current="true"' : '') + '>' +
          esc(t) + '<small>' + counts[t] + '</small></a>';
      }).join('');

    var shown = posts.filter(function (p) {
      return (!state.tag || (p.tags || []).indexOf(state.tag) !== -1) && matches(p, state.query);
    });

    var cards = shown.length
      ? '<ul class="cards">' + shown.map(function (p) {
        return '<li><a class="card" href="#/post/' + encodeURIComponent(p.slug) + '">' +
          '<h2>' + esc(p.title) + '</h2>' +
          (p.summary ? '<p>' + esc(p.summary) + '</p>' : '') +
          '<div class="meta"><time datetime="' + esc(p.date) + '">' + formatDate(p.date) + '</time>' +
          (p.tags || []).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('') +
          '</div></a></li>';
      }).join('') + '</ul>'
      : '<p class="empty">조건에 맞는 글이 없습니다.</p>';

    el.innerHTML = '<section class="list-view">' +
      '<h1 class="page-title">' + (state.tag ? '#' + esc(state.tag) : '최근 글') + '</h1>' +
      '<nav class="chips" aria-label="태그 필터">' + chips + '</nav>' + cards + '</section>';
  }

  function tocHtml(headings) {
    var items = headings.filter(function (h) { return h.level === 2 || h.level === 3; });
    if (items.length < 2) return '';
    return '<ul>' + items.map(function (h) {
      return '<li class="l' + h.level + '"><a href="#' + esc(h.id) + '" data-id="' + esc(h.id) + '">' + esc(h.text) + '</a></li>';
    }).join('') + '</ul>';
  }

  function renderPost(el, post, parsed, prev, next) {
    var toc = tocHtml(parsed.headings);
    var nav = '';
    if (prev || next) {
      nav = '<nav class="post-nav" aria-label="이전/다음 글">' +
        (prev ? '<a class="prev" href="#/post/' + encodeURIComponent(prev.slug) + '"><small>← 이전 글</small>' + esc(prev.title) + '</a>' : '') +
        (next ? '<a class="next" href="#/post/' + encodeURIComponent(next.slug) + '"><small>다음 글 →</small>' + esc(next.title) + '</a>' : '') +
        '</nav>';
    }

    el.innerHTML = '<div class="post-layout"><div>' +
      '<a class="back" href="#/">← 글 목록</a>' +
      '<article id="article"><header class="post-header"><h1>' + esc(post.title) + '</h1>' +
      '<div class="meta"><time datetime="' + esc(post.date) + '">' + formatDate(post.date) + '</time>' +
      (post.tags || []).map(tagLink).join('') + '</div></header>' +
      (toc ? '<details class="toc-mobile"><summary>목차</summary><nav class="toc" aria-label="목차">' + toc + '</nav></details>' : '') +
      '<div class="prose">' + parsed.html + '</div></article>' + nav + '</div>' +
      (toc ? '<aside class="toc-side"><p class="toc-title">목차</p><nav class="toc" aria-label="목차">' + toc + '</nav></aside>' : '') +
      '</div>';

    articleEl = el.querySelector('#article');
    bindToc(el, parsed.headings);
    updateProgress();
  }

  function scrollToId(id) {
    var t = document.getElementById(id);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bindToc(el, headings) {
    // 해시 라우터와 충돌하지 않도록 문서 내 앵커는 직접 스크롤
    el.querySelectorAll('.toc a, .prose a[href^="#"]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (href.indexOf('#/') === 0) return;
      a.addEventListener('click', function (e) {
        e.preventDefault();
        scrollToId(decodeURIComponent(href.slice(1)));
        var d = a.closest('details');
        if (d) d.open = false;
      });
    });

    if (tocObserver) tocObserver.disconnect();
    var links = el.querySelectorAll('.toc-side a[data-id]');
    if (!links.length || !('IntersectionObserver' in window)) return;
    tocObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('active', a.dataset.id === en.target.id); });
      });
    }, { rootMargin: '-70px 0px -70% 0px' });
    headings.forEach(function (h) {
      var t = document.getElementById(h.id);
      if (t) tocObserver.observe(t);
    });
  }

  function updateProgress() {
    if (!progressEl) progressEl = document.getElementById('progress');
    if (!articleEl || !document.body.contains(articleEl)) { progressEl.style.transform = 'scaleX(0)'; return; }
    var top = articleEl.getBoundingClientRect().top + window.scrollY;
    var denom = Math.max(articleEl.offsetHeight - window.innerHeight * 0.6, 1);
    var p = Math.min(Math.max((window.scrollY - top) / denom, 0), 1);
    progressEl.style.transform = 'scaleX(' + p + ')';
  }

  function leavePost() {
    articleEl = null;
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    updateProgress();
  }

  function renderNotFound(el) {
    el.innerHTML = '<section class="notfound"><h1>404</h1><p>찾을 수 없는 글입니다.</p><a href="#/">글 목록으로 돌아가기</a></section>';
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { updateProgress(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', updateProgress);

  global.UI = { renderList: renderList, renderPost: renderPost, renderNotFound: renderNotFound, leavePost: leavePost };
})(window);
