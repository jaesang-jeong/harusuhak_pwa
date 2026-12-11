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
