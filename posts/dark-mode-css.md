---
title: CSS 변수로 다크모드 만들기
date: 2026-12-12
tags: [CSS, 가이드]
---

다크모드는 라이브러리 없이도 CSS 변수만으로 충분히 구현할 수 있습니다.

## 1. 색상을 변수로 분리하기

```css
:root[data-theme="light"] {
  --bg: #fafaf9;
  --text: #1c1917;
}
:root[data-theme="dark"] {
  --bg: #121214;
  --text: #e7e5e4;
}
body {
  background: var(--bg);
  color: var(--text);
}
```

## 2. 초기 테마 결정

저장된 선택이 있으면 그것을, 없으면 운영체제 설정을 따릅니다.

```javascript
const saved = localStorage.getItem('theme');
const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
document.documentElement.dataset.theme = saved || system;
```

### 깜빡임 방지

이 코드를 `<head>` 안의 인라인 스크립트로 두면, 페이지가 그려지기 전에 테마가 적용되어 흰 화면이 번쩍이는 현상을 막을 수 있습니다.

## 3. 대비 확인하기

- 본문 글자는 배경과 충분한 대비(4.5:1 이상)를 유지합니다.
- 순수한 `#000`, `#fff` 대신 약간 부드러운 색을 쓰면 눈이 덜 피로합니다.
