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


## 2026-12-10 08:07 — Service Worker(sw.js) 오프라인 캐시 전략 및 차분한 PWA 업데이트 UX 개선

[DONE]
1. 수정 파일:
- sw.js : 캐시 버전(harusuhak-v3) 갱신, 비강제 업데이트(SKIP_WAITING 메시지 기반), 네비게이션 Network-First + ./index.html 폴백, 정적 자산 Stale-While-Revalidate + event.waitUntil 보장 및 503 오프라인 폴백 응답 적용
- index.html : 헤더 하단 새 버전 업데이트 안내 배너(#update-banner) 및 설정 탭 네트워크 상태 뱃지(#net-status-badge)·수동 업데이트 확인 버튼(#sw-check-update-btn) 추가
- styles.css : 디지털 학습지 톤에 맞춘 .update-banner 및 .net-badge 스타일 추가
- app.js : Service Worker 생명주기 추적(waiting 감지, 비강제 배너 제어, controllerchange 안전 새로고침), 설정 탭 실제 SW/네트워크 상태 반영, online/offline 및 visibilitychange 업데이트 확인 연동
2. 검증:
- node --check sw.js && node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
3. 미해결 / 제안:
- 실제 HTTP/HTTPS 브라우저 환경에서 구버전 SW → 신버전 SW 전환 시 업데이트 배너 표시 및 오프라인 새로고침 동작 수동 확인 권장


## 2026-12-11 09:05 — 문제은행 부동소수점 정밀도 오차·무한소수 노출 수정 및 수식 표기 정규화

[DONE]
1. 수정 파일:
- problem-bank.js : 공용 수식·정밀도 유틸리티(`cleanNum`, `formatFraction`, `formatComplex`, `formatImagFrac`, `formatPow`, `signedTerm`, `buildChoiceSet`) 및 `BAS-01/03/04/06/08/09/10/14`, `MID-01/03/04/05/07/09/10`, `HIG-02/03/06/08/09/10`, `LIF-02/05/08/09` 템플릿의 부동소수점 오차·무한소수 노출·계수/부호/공백/폴백 보기 오류 수정
2. 검증:
- `npm test` (`node test-bank.js`) → 총 56개 교육과정 유형, 1,568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 56개 유형 × [하/중/상] × 200 시드(총 33,600문항) 정밀 스캔 → 부동소수점 오차·무한소수·계수 `1x`/`1i`·`x^1`·`(x±0)`·`0.010`·이중 공백·부호 충돌·`/1` 보기·폴백 깨짐 0건 확인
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


## 2026-12-14 11:20 — 월요일 기준 UTC 2주 순환 스케줄러 보정 및 시뮬레이터 상태 격리·연속 학습 한계 해제

[DONE]
1. 수정 파일:
- problem-bank.js : generateProblem : 월요일 기준 UTC(1970-01-05) 2주 순환 주차 계산으로 일요일 주차 튐·DST 불일치 제거
- app.js : 상태 변수, 날짜/주간 유틸, calcStreak, renderHeaderAndDevBar, renderHomeView, handleCheckAnswer, initEvents : 개발 시뮬레이터/미래 날짜 기록 격리(`isDevSimMode`, `isFutureDate`, `isSimulatorIsolated`), UTC 커서 기반 `calcStreak()` 365일 한계 해제 및 주간 키 보정
2. 검증:
- node --check problem-bank.js && node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 검증 → 월~일 동일 주차 연속성(MID-01~07 → 차주 MID-08~14), America/New_York vs Asia/Seoul DST 날짜 동일 출력, 400일 연속 학습 계산 및 시뮬레이터 답안 제출 시 localStorage 미기록 확인
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 `🧪 테스트` 날짜 이동 및 주간 요일 스탬프 클릭 동작 수동 확인 권장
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
## 2026-12-12 08:20 — 오답 보기 스포일러 문구 제거 및 제출 후 오개념 진단(optionReasons) 분리

[DONE]
1. 수정 파일:
- problem-bank.js : `buildChoiceSet`, `generateProblem`, 19개 템플릿(`BAS-08`, `BAS-13`, `MID-02`, `MID-03`, `MID-09`, `HIG-05`, `HIG-08`, `LIF-01`, `LIF-02`, `LIF-04`, `LIF-05`, `LIF-07`, `LIF-08`, `LIF-09`, `LIF-10`, `LIF-11`, `LIF-12`, `LIF-13`, `LIF-14`) : 보기 내 오개념 스포일러 및 정답 단독 괄호 제거, `optionReasons` 배열 분리 반환
- app.js : `showSolutionFeedback`, `handleCheckAnswer`, `renderHistoryView` : 제출 후 오답 선택 오개념 진단 박스(`.misconception-box`), 접이식 함정 보기 실수 안내(`.trap-details`), 오답노트 `selectedReason` 저장·표시(`escapeHtml` 적용)
- styles.css : `.misconception-box`, `.trap-details`, `.trap-list`, `.trap-letter`, `.history-reason` : 오개념 진단 및 오답노트 스타일 추가
2. 검증:
- `node --check problem-bank.js && node --check app.js` → exit code 0
- `npm test` (`node test-bank.js`) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 `node -e` 문제은행 검증 → 56유형×[하/중/상]×30회 변형 스포일러 노출 0건, 정답 단독 괄호 0건, 수정 19개 대상×200회 변형 중복 보기 0건 및 `optionReasons` 구비 100% 확인
- 일회성 `node -e` 목 DOM/localStorage 검증 → `showSolutionFeedback`(오답/정답 분기 및 XSS 이스케이프), `practiceLog.selectedReason` 저장, `renderHistoryView`(레거시 하위 호환 및 XSS 이스케이프) 통과
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 오답 선택·해설 카드·오답노트 화면 수동 확인 권장

## 2026-12-15 08:08 — 오답노트 복습 완료(정복) 자동 추적, 3단 필터 분리 및 자력 풀이 기록 도입

[DONE]
1. 수정 파일:
- index.html : `#view-history` 필터 바 : `전체 풀이 기록` / `미해결 오답` / `복습 완료` 3단 필터 마크업 추가
- styles.css : `.history-item` 영역 : 복습 완료 상태 카드, 자력 풀이/힌트 참고 메타 배지 및 개별 삭제 버튼 스타일 추가
- app.js : 상태 변수, `renderHomeView`, `handleCheckAnswer`, `renderCurriculumBankView`, `renderHistoryView`, `initEvents` : 오답 재도전 출처 추적·정답 시 자동 `resolved` 전환, `hintUsed` 기록, 3단 필터 건수 표시 및 개별 기록 삭제 구현
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 DOM/localStorage 검증 → 레거시 로그 하위 호환, 개별 삭제, 힌트 열람 오답(`hintUsed: true`), 오답 재도전 정답 시 자동 `resolved: true` 전환 및 자력 풀이(`hintUsed: false`) 표시, 3단 필터 카운트·렌더링 확인
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 `기록·오답` 탭 3단 필터 및 재도전 복습 흐름 수동 확인 권장

## 2026-12-18 07:45 — PR #7 브랜치 최신 main 병합(충돌 해소) 및 main problem-bank.js 병합 손상 복구

[DONE]
1. 수정 파일:
- Log.md : `origin/main` 병합 충돌 해소 — main 의 12-12/12-13/12-14 이력은 그대로 두고 PR #7 의 12-15 이력을 파일 끝에 append
- app.js : 병합 충돌 해소 — `handleCheckAnswer` 의 practiceLog 항목에 `selectedReason`(main) 과 `hintUsed`(PR #7) 를 함께 기록, `renderHistoryView` 기록 카드에 실수 원인 줄(main) 과 자력 풀이/힌트 참고 배지·개별 삭제 버튼(PR #7) 을 함께 렌더
- styles.css : 병합 충돌 해소 — `.history-item-meta`·`.history-item-actions`·`.history-delete-btn`(PR #7) 과 `.history-reason`(main) 규칙을 모두 유지
- problem-bank.js : main(c38f98b) 에 남아 있던 이전 병합(PR #5·#6) 손상 복구 — `buildChoiceSet()` 의 동일 스코프 `candidate` 중복 선언(파싱 실패)을 reason 객체 보기·동치 보기 중복 차단·폴백을 모두 살린 단일 구현으로 정리, BAS-03[하]·BAS-08[하/중]·HIG-03[상]·HIG-08[중] 템플릿의 중복 선언·미종료 배열·`steps` 누락 쉼표 정리
2. 검증:
- node --check problem-bank.js / app.js / sw.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1,568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 전수 점검 (56유형 × [하/중/상] × 200시드 = 33,600문항) → 보기 4개·보기 중복 0건·`optionReasons` 길이 일치·`[object Object]`/`undefined`/`NaN` 노출 0건
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 `기록·오답` 탭 3단 필터·재도전 흐름과 복소수·분수 보기 표기 수동 확인 권장
- main 의 문제은행 손상은 PR #5·#6 병합 시점(0ad8b5f, f697cc6)에 들어온 것이므로, 어느 PR 이든 main 에 병합되면 함께 복구됨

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

## 2026-12-18 07:52 — PR #8 브랜치 최신 main 병합(충돌 해소) 및 main problem-bank.js 병합 손상 복구

[DONE]
1. 수정 파일:
- Log.md : `origin/main` 병합 충돌 해소 — main 의 12-12/12-13/12-14 이력은 그대로 두고 PR #8 의 12-16 이력을 파일 끝에 append
- app.js·index.html·styles.css : 자동 병합 결과 확인 — 테마 상태/`hs_theme`·테마 선택 카드·`data-theme`/`prefers-color-scheme` 토큰(PR #8)과 업데이트 배너·네트워크 배지·기록 3단 필터·오개념 진단(main)이 모두 유지됨. `styles.css` 중괄호 균형 183/183, 남은 하드코딩 색상은 개발 패널·난이도 칩 등 의도된 17개 규칙뿐
- problem-bank.js : main(c38f98b) 에 남아 있던 이전 병합(PR #5·#6) 손상 복구 — `buildChoiceSet()` 의 동일 스코프 `candidate` 중복 선언(파싱 실패)을 reason 객체 보기·동치 보기 중복 차단·폴백을 모두 살린 단일 구현으로 정리, BAS-03[하]·BAS-08[하/중]·HIG-03[상]·HIG-08[중] 템플릿의 중복 선언·미종료 배열·`steps` 누락 쉼표 정리
2. 검증:
- node --check problem-bank.js / app.js / sw.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1,568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 시스템/다크/라이트 테마 전환과 새로 추가된 기록 카드·업데이트 배너의 다크 모드 표시 수동 확인 권장

## 2026-12-17 08:08 — 한국어 동적 조사(받침) 유틸 도입 및 성취기준 코드 오류 정정

[DONE]
1. 수정 파일:
- problem-bank.js : `getBatchimInfo`, `josa`, `mixedFrac`, 성취기준 코드 8건, 대분수·동적 조사·괄호 임시표기 라인 : 한국어 받침 기반 동적 조사·대분수 유틸 도입, 비표준 `[5수]` 코드 7건(`[6수]`) 및 `HIG-03` 중복 코드(`[10공수1-02-03]`) 정정, 괄호 조사 및 동적 조사 오류 일괄 교정
2. 검증:
- node --check problem-bank.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 전수 감사 → 56개 유형×3난이도×10시드(1,680문항) 기준 비표준 `[5수]` 코드 0건, 괄호 임시 조사 0건, 대분수·숫자 조사 불일치 0건 확인
3. 미해결 / 제안:
- 실제 브라우저에서 `index.html` 로드 후 초등(`BAS-01`·`BAS-03`) 및 고등(`HIG-03`) 문항 성취기준 배지·문장 출력 수동 확인 권장

## 2026-12-18 08:05 — PR #9 브랜치 최신 main 병합(충돌 해소) 및 main problem-bank.js 병합 손상 복구

[DONE]
1. 수정 파일:
- Log.md : `origin/main` 병합 충돌 해소 — main 의 12-12/12-13/12-14 이력은 그대로 두고 PR #9 의 12-17 이력을 파일 끝에 append
- problem-bank.js : PR #9 의 동적 조사·대분수 표기(`josa`, `mixedFrac`)와 main 쪽 변경을 함께 반영 — BAS-08[하/중/상] steps/보기는 josa·mixedFrac 표기를 유지하면서 main 의 오개념 `reason` 객체와 `wrongRem` 폴백을 채택, MID-03 은 main 의 계수 1 생략 표기 + PR #9 의 '으로/로' 조사, MID-10 은 main 의 `${correct}` 정답 표기 + PR #9 의 `formatPow` 조사, HIG-08[중] 은 main 의 도함수 인수분해 설명 + PR #9 의 '와/과'·'을/를' 조사 결합
- problem-bank.js(복구) : main(c38f98b) 에 남아 있던 이전 병합(PR #5·#6) 손상 — `buildChoiceSet()` 의 동일 스코프 `candidate` 중복 선언(파싱 실패)과 BAS-03[하]·BAS-08[하/중]·HIG-03[상]·HIG-08[중] 의 겹친 본문·미종료 배열·`steps` 누락 쉼표 정리
2. 검증:
- node --check problem-bank.js / app.js / sw.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1,568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 전수 점검 (56유형 × [하/중/상] × 200시드 = 33,600문항) → 보기 4개·보기 중복 0건·`optionReasons` 길이 일치·`[object Object]`/`undefined`/`NaN` 노출 0건
- PR #9 의 성취기준 코드 정정 유지 확인 → 비표준 `[5수…]` 코드 0건
3. 미해결 / 제안:
- BAS-08[중] 오답 보기의 `2와 2/4L` 처럼 대분수 오답이 약분되지 않는 표기는 main·PR #9 양쪽에 이미 있던 것으로, 후속으로 `mixedFrac()` 안에서 약분하도록 다듬는 제안
- 실제 브라우저에서 `index.html` 로드 후 대분수·조사 표기와 오답노트 화면 수동 확인 권장


## 2026-12-18 13:52 — 채점 직후 오답·정답 비교 요약, 해설 자동 스크롤·aria-live 및 모바일 프레임 탭 스크롤 복원

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : showSolutionFeedback, handleCheckAnswer, setTab : 오답 제출 시 '내 선택 vs 정답' 비교 블록 렌더링(HTML 이스케이프 포함), 채점 직후 해설 영역 자동 스크롤, 탭 전환 시 .app-shell 및 window 스크롤 최상단 복원
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : #feedback : 스크린 리더 채점 피드백을 위한 aria-live="polite" 속성 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .feedback-compare, .feedback-compare-row, .feedback-compare-label, .feedback-compare-val : 오답·정답 비교 요약 카드 스타일 추가
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
3. 미해결 / 제안:
- 실제 브라우저(412×844 모바일 프레임 모드 포함)에서 오답 선택 후 채점 시 비교 요약·해설 스크롤 및 탭 전환 스크롤 복원 수동 확인 권장


## 2026-12-22 19:40 — Web Speech API(speechSynthesis, ko-KR) 기반 문제·힌트·3단계 해설 음성 읽기(TTS) 및 한국어 수학 기호 발화 정규화

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : .hint-row : .hint-actions 래퍼 및 기본 hidden 상태의 #speak-question-btn 버튼 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .hint-actions, .tts-btn, .tts-btn[hidden], .tts-btn.is-speaking, .feedback-header : 다크/라이트 시맨틱 토큰 연동 음성 읽기 버튼 및 해설 헤더 정렬 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : 상태 변수(activeSpeechTarget, speechToken), isSpeechSupported/pickKoreanVoice/formatMathForSpeech/buildQuestionSpeechText/buildFeedbackSpeechText/syncSpeechButtons/stopSpeech/toggleSpeech, renderHomeView, showSolutionFeedback, setTab, initEvents : 브라우저 내장 Web Speech API(ko-KR) 기반 문제·힌트·해설 음성 읽기 토글, 한국어 수학 기호 발화 정규화, 화면/문제 전환·visibilitychange(hidden)·pagehide 자동 정지 연동
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(203/203) 및 .tts-btn[hidden] 규칙 확인, speechSynthesis 지원/미지원 환경 양쪽의 ko-KR 음성 선택·수학 기호 발화 변환·제목 중점 비오발화·토글·탭 전환/visibilitychange(hidden)/pagehide 자동 중지 통과
3. 미해결 / 제안:
- 실제 브라우저(모바일 Safari/Chrome 및 다크/라이트 테마)에서 음성 속도·한국어 수학 발화 자연스러움 및 버튼 줄바꿈 수동 확인 권장


## 2026-12-23 16:33 — 성취기준별 나만의 한 줄 개념·오답 메모(hs_notes) 저장·복습 연동 및 JSON 백업 포함

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .study-note-box, .study-note-head, .study-note-count, .study-note-input, .study-note-actions, .study-note-preview : 다크/라이트 시맨틱 토큰 연동 여백 메모 입력/미리보기 카드 및 [hidden] 방어 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : STUDY_NOTE_MAX_LEN, studyNotes, sanitizeStudyNotes/getStudyNote/saveStudyNote, showSolutionFeedback, renderCurriculumBankView, renderHistoryView, #export-btn, #reset-btn : 성취기준(templateId)별 최대 200자 로컬 메모(hs_notes) CRUD, HTML 이스케이프 렌더링, 문제은행 검색·카드 미리보기·오답노트 미리보기 연동, JSON 백업 notes 필드 및 초기화 연동
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(213/213) 및 [hidden] 규칙 확인, 채점 후 메모 UI 렌더·200자 절삭 저장·XSS 이스케이프·문제은행/기록 미리보기 동기화·메모 키워드 검색·JSON 백업 notes 포함·개별 삭제·전체 초기화 통과
3. 미해결 / 제안:
- 실제 브라우저(모바일 412×844 및 다크/라이트 테마)에서 해설 카드 메모 입력창 포커스·줄바꿈·미리보기 레이아웃 수동 확인 권장


## 2026-12-24 10:47 — 선택형 '오답 시 1회 자력 재도전' 스캐폴딩 모드 및 4트랙 오늘 완료 인디케이터 도입

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : #question-card, #view-settings : #retry-nudge-box 안내 영역 및 #retry-mode-select 설정 카드 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .level-tab, .retry-nudge-box : .level-tab.is-done-today::after 완료 점과 다크/라이트 시맨틱 토큰 기반 .retry-nudge-box([hidden] 방어 포함) 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : retryModeEnabled/eliminatedWrongIdx/usedSecondChance, updateLevelTabIndicators, renderHomeView, handleCheckAnswer/finalizeAnswer, renderHistoryView, renderSettingsView, initEvents : hs_retry_mode 기반 선택형 1회 자력 재도전 보류/단서 안내/정답 바로 보기 확정 흐름, 중복 기록 방지, secondChance 기록 및 2차 자력 해결 배지, 4트랙 오늘 완료 인디케이터(aria-label 포함) 구현
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(219/219), 기본 즉시 채점·4트랙 오늘 완료 인디케이터, 재도전 모드 1차 보류/중복 미저장/단서 노출/2차 정답(secondChance 배지)·해설 바로 보기 1회 오답 확정 통과
3. 미해결 / 제안:
- 실제 브라우저(모바일 412×844 및 다크/라이트 테마)에서 1회 자력 재도전 안내 카드 및 4트랙 탭 완료 점 가독성 수동 확인 권장


## 2026-12-25 08:06 — 주간 카드 이전 주/이번 주(2주 순환) 탐색 내비게이션, 채점 후 풀이 요약 복사(Clipboard) 및 탭별 동적 document.title 동기화

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : .week-card : #week-prev-btn, #week-range-label, #week-next-btn 주간 이동 바 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .week-nav-bar, .week-range-label, .week-nav-btn, .feedback-header-actions : 히어로 다크/라이트 시맨틱 토큰 연동 주간 이동 바 및 채점 헤더 액션 그룹 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : formatWeekRangeLabel, shiftActiveWeek, buildSolutionCopyText, fallbackCopyText, copyTextToClipboard, updateDocumentTitle, renderHomeView, showSolutionFeedback, setTab, initEvents : 2주 순환 주간 탐색(미래 주 잠금/비격리 복습 이동), 채점 후 풀이 요약 클립보드 복사(writeText + execCommand 폴백, 내 메모 포함), 탭별 동적 document.title 동기화 구현
2. 검증:
- node --check app.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(224/224), 이번 주/지난 주 이동·미래 주 클램프·비격리 복습, Clipboard API 및 execCommand('copy') 폴백(문제/내 선택/정답/단계별 풀이/공식/내 메모 포함), 4개 탭 document.title 동기화 통과
3. 미해결 / 제안:
- 실제 브라우저(모바일 412×844, 다크/라이트 테마)에서 주간 이동 바 및 채점 헤더 액션 버튼(풀이 복사/해설 듣기) 줄바꿈과 실제 클립보드 복사 수동 확인 권장


## 2026-12-26 08:11 — 로컬 학습 데이터 안전 계층 강화 (JSON 백업 복원·localStorage 안전 래퍼·멀티탭 동기화·영속 보호)

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : #view-settings 학습 데이터 관리 카드 : 브라우저 저장소 보호 상태 행(#storage-persist-status, #storage-persist-badge), 복원 방식 선택(#import-mode-select), JSON 백업 복원 버튼·파일 입력(#import-btn, #import-file-input) 및 영속 보호 요청 버튼(#storage-persist-btn) 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .net-badge.is-warn, .import-mode-group, #storage-persist-btn[hidden] : 다크/라이트 시맨틱 토큰 기반 최소 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : 스토리지 안전 래퍼(safeGetStorage/safeSetStorage/safeRemoveStorage), 스키마 검증·정규화 및 JSON 백업 내보내기(schemaVersion=2)·복원(병합/덮어쓰기), storage 이벤트 멀티탭 동기화(reloadStateFromStorage), navigator.storage.persist()/estimate() 연동 및 전체 localStorage 직접 호출 치환
2. 검증:
- node --check app.js && node --check problem-bank.js && node --check sw.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(229/229), export schemaVersion=2, persist/estimate, 비정상 JSON/프로토타입 오염 차단, merge/overwrite 복원, storage 이벤트 멀티탭 동기화, QuotaExceededError 자동 절삭 재시도, SecurityError 무중단 통과
3. 미해결 / 제안:
- 실제 브라우저(모바일 Safari/Chrome 및 다크/라이트 테마)에서 JSON 파일 백업·복원 다이얼로그 및 저장소 영속 보호 표시 수동 확인 권장


## 2026-12-28 08:06 — 네이티브 HTML `<dialog>` 확인·안내 모달 전환 및 History API 모바일 뒤로가기 탭 탐색 지원

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : #nav-home aria-current="page" 및 공용 <dialog id="app-dialog"> 모달 마크업 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .app-dialog, ::backdrop, @starting-style, .app-dialog-card/.app-dialog-title/.app-dialog-body/.app-dialog-list/.app-dialog-actions/.app-dialog-cancel[hidden]/.app-dialog-confirm.is-danger 및 prefers-reduced-motion 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : VALID_TABS, closeActiveDialog/showAppDialog(레거시 confirm/alert 폴백 포함), syncHistoryState, setTab(pushHistory·aria-current), popstate 리스너, 백업 복원·전체 초기화·PWA 설치 안내 모달 전환 및 초기 history 상태 동기화
2. 검증:
- node --check app.js && node --check problem-bank.js && node --check sw.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- grep -nE "\b(confirm|alert)\s*\(" app.js → showAppDialog 내부 레거시 폴백(2104, 2106번 줄) 외 직접 호출 0건
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(247/247), History API pushState/replaceState/popstate 및 aria-current, 모달 취소/배경 클릭/ESC/포커스 복원/popstate 닫힘, showCancel=false 안내 모달, 백업 덮어쓰기/초기화 모달, 레거시 폴백 및 SecurityError 방어 통과
3. 미해결 / 제안:
- 실제 모바일 브라우저(Android Chrome / iOS Safari 및 PWA 독립 실행 모드)에서 뒤로가기 제스처 탭 복귀, `<dialog>` 애니메이션·다크/라이트 `::backdrop` 대비 수동 확인 권장


## 2026-12-29 08:07 — PWA 자정 날짜 전환(Day-Rollover) 자동 감지 및 런타임 장애 복구 계층 도입

[DONE]
1. 수정 파일:
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/index.html : #day-rollover-banner(자정 날짜 전환 안내), #error-recovery-banner(런타임 오류 복구 안내) 마크업 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/styles.css : .update-banner.is-error-banner 다크/라이트 시맨틱 토큰 변형 스타일 추가
- /home/jsjeong/agy/agent-loop/.worktrees/harusuhak_pwa/app.js : buildEmergencyFallbackProblem/isValidGeneratedProblem/safeGenerateProblem(2차 기본 문항 및 비상 폴백), hasInProgressUnansweredAttempt/checkDateRollover/applyDayRollover/scheduleMidnightRollover/clearMidnightRolloverTimer, isSameOriginErrorEvent/handleRuntimeError/recoverToTodayProblem, visibilitychange(오프라인 우선)·focus·pagehide·error·unhandledrejection 연동
2. 검증:
- node --check app.js && node --check problem-bank.js && node --check sw.js → exit code 0
- npm test (node test-bank.js) → 총 56개 교육과정 유형, 1568개 변형 문항 전체 무결성 검증 통과 (exit code 0)
- 일회성 node -e 목 검증 → styles.css 중괄호 균형(249/249), 오프라인 자동 자정 전환, 진행 중 풀이/시뮬레이터 배너 보존 및 수동 전환, 1차 실패 복구·전면 예외 비상 문항 폴백, 동일/타 출처 error 필터·5초 쿨다운·복구 버튼 통과
3. 미해결 / 제안:
- 실제 모바일 PWA 환경에서 백그라운드 자정 경과 후 재진입 시 날짜 전환 배너/자동 전환 및 다크/라이트 오류 배너 대비 수동 확인 권장
