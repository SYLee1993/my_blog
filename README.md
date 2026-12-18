# My Blog

마크다운 파일을 읽어 블로그로 변환하는 정적 사이트. 프레임워크·빌드 없이 HTML/CSS/JS만 사용합니다.

## 실행

브라우저가 `fetch`로 파일을 읽기 때문에 `file://`로 열면 동작하지 않습니다. 로컬 서버가 필요합니다.

```powershell
python -m http.server 8000
```

그다음 http://localhost:8000 을 엽니다.

## 새 글 추가

1. `posts/<slug>.md` 작성 (상단 front matter는 선택)
2. `posts/index.json`에 항목 추가: `slug`, `title`, `date`(YYYY-MM-DD), `tags`, `summary`
3. 이미지는 `posts/images/`에 두고 마크다운에서 `images/파일명`으로 참조

## 구조

- `index.html` — 페이지 셸
- `css/style.css` — 라이트/다크 테마, 반응형
- `js/markdown.js` — 경량 마크다운 파서
- `js/theme.js` — 다크모드 토글
- `js/ui.js` — 목록/상세/목차/진행바 렌더링
- `js/app.js` — 해시 라우터(`#/`, `#/post/<slug>`, `#/tag/<name>`)
