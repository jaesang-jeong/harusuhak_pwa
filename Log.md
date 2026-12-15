# Log — <프로젝트명>

> append-only. 기존 줄은 수정·삭제하지 않는다. 새 항목은 항상 파일 끝에.
> 형식: `## YYYY-MM-DD HH:MM — <작업 제목>` + [DONE] 블록

---


## 2026-11-05 13:45 — 핵심 단원 상·중·하 난이도(응용/고난도 기출) 보강 및 UI 연동

[DONE]
1. 수정 파일:
- problem-bank.js : CURRICULUM_PACKS 및 generateProblem : 4개 트랙 핵심 단원별 상·중·하 난이도(응용/고난도 기출 포함) 파라메트릭 로직 및 difficulty 옵션 지원
- index.html : #question-card .curriculum-meta-bar : 문제 카드 상단 [하 | 중 | 상] 난이도 선택 칩 UI 마크업 추가
- styles.css : .diff-selector 및 .diff-chip : 상·중·하 난이도 선택 칩 및 뱃지 반응형 스타일 추가
- app.js : 상태 관리 및 렌더링 함수 : currentDifficulty 상태 및 난이도 칩 클릭 이벤트 연동, 문제 재출제 로직 구현
- test-bank.js : 검증 루프 : 상·중·하 난이도별 변형 생성 및 정답/보기 무결성 자동 검증 (사용자 승인 완료)
2. 검증:
- npm test (node test-bank.js) -> 총 56개 교육과정 유형, 1,568개 변형 문항 전체 무결성 검증 통과
3. 미해결 / 제안:
- 향후 나머지 43개 비핵심 단원에 대해서도 상/하 난이도 전용 기출 알고리즘 단계별 추가 확장 제안


## 2026-11-05 14:00 — 56개 전 유형 한국 수학 교육과정 [하/중/상] 난이도 분기 및 심화·기출 문제 완성

[DONE]
1. 수정 파일:
- problem-bank.js : CURRICULUM_PACKS (BAS-01~14, MID-01~14, HIG-01~14, LIF-01~14) : 56개 전 템플릿에 대해 기초(하), 표준(중), 심화·기출 응용(상) 3단계 분기 및 단계별 상세 해설(steps 2단계 이상) 구축 완료
2. 검증:
- npm test (node test-bank.js) → 총 56개 교육과정 유형 × [하/중/상] 난이도 1,568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
3. 미해결 / 제안:
- 없음 (전체 56개 단원 상·중·하 난이도 완성 및 무결성 검증 완료)


## 2026-11-05 14:08 — GitHub 원격 저장소 동기화 (commit & push)

[DONE]
1. 수정 파일:
- .gitignore : Windows Zone.Identifier 메타데이터 파일 제외 설정 추가
2. 검증:
- git status & git push origin main → https://github.com/jaesang-jeong/harusuhak_pwa.git main 브랜치 푸시 성공 (ea9fdec)
3. 미해결 / 제안:
- 없음


## 2026-12-09 21:43 — 난이도별 공식 풀이 기록 충돌 수정 및 수식·오답노트 HTML 이스케이프 적용

[DONE]
1. 수정 파일:
- app.js : 상태 초기화/유틸리티, calcStreak, renderHomeView, showSolutionFeedback, handleCheckAnswer, renderCurriculumBankView, renderHistoryView, 난이도 칩 핸들러 : 난이도별 공식 풀이 기록 키(`level_dateKey_difficulty`) 분리 및 레거시 키 하위 호환 조회, `escapeHtml()` 적용으로 부등호 깨짐 및 Stored-XSS 방어
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 DOM/localStorage 검증 → 난이도별 독립 기록·레거시 하위 호환·연속 학습(3일) 계산·부등호 및 XSS payload 이스케이프·오답노트 재도전 난이도 복원 통과
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 난이도 전환 및 오답노트 UI 수동 확인 권장


## 2026-12-16 08:08 — 시스템 연동 다크/라이트 테마 및 시맨틱 컬러 토큰 도입

[DONE]
1. 수정 파일:
- index.html : `<head>` 메타, `.week-card`, `#view-settings` : `color-scheme`/`#theme-color-meta` 메타 보강, 화면 테마 선택 카드(`#theme-select`) 추가 및 인라인 색상 클래스(`hero-eyebrow`, `danger-btn`) 치환
- styles.css : `:root`, 다크 테마 토큰, 각 컴포넌트 색상 규칙 : 라이트/다크 시맨틱 컬러 토큰 체계 및 `@media (prefers-color-scheme: dark)`·`:root[data-theme]` 연동 도입, 컴포넌트 하드코딩 색상 토큰화
- app.js : 테마 상태/적용 함수, `renderHomeView`, `showSolutionFeedback`, `renderSettingsView`, `initEvents` : `hs_theme` 저장·시스템 다크모드 연동·`theme-color` 동기화 및 인라인 색상 클래스화
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 검증 → `styles.css` 중괄호 균형(160/160)·다크 토큰·라이트 전용 하드코딩 제거 확인, 목 DOM에서 `system`→`dark`→`light` 테마 전환 시 `data-theme`, `hs_theme`, `#theme-color-meta`, `#variant-tag` 클래스 정상 동작 확인
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 다크/라이트/시스템 테마 전환 및 PWA 상태바 색상 반영 수동 확인 권장
