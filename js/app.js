/* 진입점: 데이터 로딩 + 해시 라우팅 */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var searchEl = document.getElementById('search');
  var BLOG_TITLE = 'My Blog';
  var state = { posts: [], query: '', tag: '' };
  var token = 0; // 이전 요청이 늦게 도착해도 덮어쓰지 않도록

  document.getElementById('year').textContent = new Date().getFullYear();

  function fail(msg) {
    app.innerHTML = '<p class="empty">' + Markdown.escapeHtml(msg) + '</p>';
  }

  function parseRoute() {
    var h = location.hash;
    if (h.indexOf('#/') !== 0) return { name: 'home' };
    var parts = h.slice(2).split('/');
    try {
      if (parts[0] === 'post' && parts[1]) return { name: 'post', slug: decodeURIComponent(parts[1]) };
      if (parts[0] === 'tag' && parts[1]) return { name: 'tag', tag: decodeURIComponent(parts[1]) };
    } catch (e) { return { name: 'notfound' }; }
    return { name: 'home' };
  }

  async function route() {
    var my = ++token;
    var r = parseRoute();
    document.body.dataset.view = r.name === 'post' ? 'post' : 'list';

    if (r.name !== 'post') {
      UI.leavePost();
      state.tag = r.name === 'tag' ? r.tag : '';
      document.title = state.tag ? '#' + state.tag + ' · ' + BLOG_TITLE : BLOG_TITLE;
      UI.renderList(app, state.posts, state);
      window.scrollTo(0, 0);
      return;
    }

    var idx = state.posts.findIndex(function (p) { return p.slug === r.slug; });
    if (idx === -1) {
      UI.leavePost();
      document.title = '404 · ' + BLOG_TITLE;
      UI.renderNotFound(app);
      return;
    }
    var post = state.posts[idx];
    try {
      var res = await fetch('posts/' + encodeURIComponent(post.slug) + '.md');
      if (!res.ok) throw new Error(res.status);
      var md = await res.text();
      if (my !== token) return;
      var parsed = Markdown.parse(md, { baseUrl: 'posts/' });
      document.title = post.title + ' · ' + BLOG_TITLE;
      // 목록은 최신순이므로 index+1이 이전(더 오래된) 글
      UI.renderPost(app, post, parsed, state.posts[idx + 1], state.posts[idx - 1]);
      window.scrollTo(0, 0);
    } catch (e) {
      if (my !== token) return;
      UI.leavePost();
      UI.renderNotFound(app);
    }
  }

  searchEl.addEventListener('input', function () {
    state.query = searchEl.value.trim();
    if (document.body.dataset.view === 'post') {
      location.hash = '#/'; // hashchange가 목록을 그림
    } else {
      UI.renderList(app, state.posts, state);
    }
  });

  window.addEventListener('hashchange', route);

  (async function init() {
    try {
      var res = await fetch('posts/index.json');
      if (!res.ok) throw new Error(res.status);
      state.posts = (await res.json()).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    } catch (e) {
      fail('글 목록을 불러오지 못했습니다. file:// 대신 로컬 서버(예: python -m http.server)로 열어주세요.');
      return;
    }
    route();
  })();
})();
