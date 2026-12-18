/* 다크모드 토글: 시스템 설정 기본값 + 수동 선택 저장 */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY = 'theme';
  var mq = window.matchMedia('(prefers-color-scheme: dark)');

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function apply(theme) {
    root.dataset.theme = theme;
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    apply(root.dataset.theme || 'light');
    document.getElementById('theme-toggle').addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  });

  // 사용자가 직접 고르지 않았다면 OS 설정 변화를 따라감
  mq.addEventListener('change', function (e) {
    if (!stored()) apply(e.matches ? 'dark' : 'light');
  });
})();
