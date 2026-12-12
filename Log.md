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


## 2026-12-13 08:15 — 문제은행 수학적 오답 4개 유형 수정 및 buildChoiceSet 폴백·동치 보기 정비

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa-20261213-080700/problem-bank.js : 공용 유틸(`formatFrac`, `parseCanonicalNumericKey`, `generateFallbackChoice`), `buildChoiceSet()`, `BAS-03[하/중]`(섀도잉 해소), `BAS-08[하/중/상]`, `MID-14[중]`, `HIG-03[중/상]`, `HIG-08[중]`, `HIG-14[중]`, `LIF-06[중]` : 수학적 오답 4개 유형(`HIG-14[중]`, `BAS-08[상]`, `LIF-06[중]`, `HIG-03[중]`) 파라미터 제약 교정, `buildChoiceSet()` 포맷 보존형 숫자/분수 폴백 및 동치 수치·분수 중복 차단 도입, `MID-14[중]` 복수정답(`1/6` vs `6/36`) 및 미약분·`/1` 분모 보기 제거
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa-20261213-080700/Log.md : 파일 끝 : 작업 완료 이력 append
2. 검증:
- `node --check problem-bank.js` → exit code 0
- `npm test` (`node test-bank.js`) → 총 56개 교육과정 유형, 1,568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 `node -e` 전수 점검 (56유형 × 3난이도 × 50변형 = 8,400문항) → `Total audited: 8400 problems`, `Issues found: 0` (exit code 0)
3. 미해결 / 제안:
- `HIG-09[중]` 등 소수 결과 무한소수 반올림 표기 개선은 기존 별도 백로그/후속 작업으로 유지
- 실제 브라우저에서 `index.html` 로드 후 수정된 유형 렌더링 및 선택 동작 수동 확인 권장
