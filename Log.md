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
