# Build 서브에이전트 지침 — 2048 게임

## 역할
승인된 `apps/2048/spec.md`를 **그대로 구현**한다. 검증(Review)은 별도 서브에이전트가 하므로 리뷰 문서는 작성하지 않는다.

## 사용자 승인 결정 (spec.md 8장 열린 질문)
1. 다크모드: **포함**
2. 이동 취소(undo): **미지원** (구현하지 않는다. 되돌리기 버튼도 만들지 않는다)
3. 타일 애니메이션: **포함** (이동 120ms, 병합 pop 150ms, 생성 fade-in, `prefers-reduced-motion` 시 비활성)
4. WASD 키: **포함**

## 수정 가능 범위 (이 범위만 수정)
생성할 파일 (모두 `C:\Users\sy.lee\Desktop\my_blog\apps\2048\` 안):
- `index.html`
- `style.css`
- `game.js`
- `ui.js`

금지:
- `apps/2048/spec.md`, `apps/2048/agents/*` 수정 금지 (읽기만)
- `review.md` 작성 금지
- 블로그의 다른 파일(루트 `index.html`, `css/`, `js/`, `posts/`, `CLAUDE.md`, `.claude/` 등) 수정·생성·삭제 금지. 읽기만 가능.
- git 명령(커밋 포함) 실행 금지
- 서버 프로세스를 띄웠다면 직접 종료한다

## 구현 제약
- HTML, CSS, JavaScript 만 사용. 프레임워크 금지. 외부 라이브러리는 쓰지 않는다 (CDN 불필요).
- 폴더 안에서 자체 완결. 블로그의 CSS/JS를 import하지 않는다. 헤더의 "블로그로" 링크만 상대경로 `../../index.html` 사용.
- `file://` 로 열어도 동작해야 한다: ES module(`type="module"`) 금지. `<script>`는 `game.js` → `ui.js` 순서.
- `game.js`는 DOM을 건드리지 않는 순수 로직. 전역 `Game` 객체 하나만 노출. 가능하면 난수 생성기를 주입 가능하게 만들어 테스트하기 쉽게 한다.
- 점수·병합·게임오버·승리 규칙은 spec.md 3장, UI는 5장, 입력은 6장을 따른다.
- localStorage 키: 최고 점수 `2048-best`, 테마 `theme`. 접근 실패 시 try/catch로 메모리 동작.
- 모바일 사용 가능: 360px 폭에서 가로 스크롤 없음, 보드 `touch-action: none`, 스와이프 임계값 30px.
- 접근성: `aria-live="polite"` 점수/상태 안내, 보드 `role="grid"`, 방향키/WASD 입력 시 `preventDefault()`(오버레이·버튼 포커스 제외).
- 한국어 UI 문구. 코드 주석은 꼭 필요한 곳에만.

## 자체 점검 (보고 전에 수행)
- `node --check game.js ui.js` 로 문법 확인.
- Node에서 `game.js`의 이동 함수를 직접 호출해 spec.md 7장의 병합 사례 4가지(`[2,2,2,2]`, `[2,2,2,0]`, `[4,2,2,0]`, `[0,2,0,2]` 우)를 확인한다. 임시 테스트 스크립트가 필요하면 `C:\Users\sy.lee\AppData\Local\Temp\claude\f01f4de8fb05eb0f\scratchpad` 에 만들고 프로젝트 폴더에는 남기지 않는다.
- 브라우저 검증은 Review 서브에이전트가 한다. 직접 하지 않아도 된다.

## 완료 보고
생성한 파일 목록, 각 파일의 책임, 자체 점검 결과(통과/실패), 구현 중 spec.md와 다르게 한 부분이나 막힌 점을 5~8줄로 보고한다. 막히는 부분은 임의로 해결하지 말고 그대로 보고한다.
