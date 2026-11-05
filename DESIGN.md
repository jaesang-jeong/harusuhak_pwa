# DESIGN — 하루수학 (HaruSuhak)

## 1. 아키텍처 한 줄
클라이언트 사이드 파라메트릭 문제 생성 엔진(SeededRNG) 기반의 오프라인 퍼스트 바닐라 JS PWA (자동)

## 2. 파일 트리 (목표 상태)
```
harusuhak_pwa/
├── index.html            ← 메인 UI 및 마크업
├── styles.css            ← 반응형 CSS
├── app.js                ← 앱 UI 컨트롤러, 라우팅 및 스토리지 연동
├── problem-bank.js       ← 파라메트릭 문제 템플릿 및 생성 엔진
├── sw.js                 ← Service Worker 오프라인 캐시
├── manifest.json         ← PWA 매니페스트
├── capacitor.config.json ← Capacitor 앱 설정
├── test-bank.js          ← 문제은행 무결성 검증 스크립트
├── package.json          ← 패키지 및 실행 스크립트
└── AGENTS.md / PRD.md / DESIGN.md / Log.md / DECISIONS.md
```

## 3. 데이터 흐름
```
[날짜/시드/트랙] --problem-bank.js(SeededRNG)--> [문제·보기·해설 객체] --app.js--> [DOM 렌더링] --사용자 답안 입력--> [채점 및 LocalStorage 기록]
```
- 내부 모델: `{ id, curriculumCode, grade, title, question, choices, answerIndex, explanation, hint }` (자동)
- 에러 처리: 오류 발생 시 기본 문제 fallback 및 UI 에러 토스트 표시 (자동)

## 4. 모듈별 책임 (한 줄씩)
| 모듈 | 책임 | 하지 않는 것 |
|---|---|---|
| problem-bank.js | 난수 시드 기반 문제/보기/해설 생성 | DOM 조작, 스토리지 I/O (자동) |
| app.js | 이벤트 처리, UI 상태 변경, 로컬 저장 | 문제 수식 계산 알고리즘 직접 구현 (자동) |
| sw.js | 정적 애셋 캐싱 및 오프라인 응답 | 비즈니스 로직 (자동) |
| test-bank.js | 56개 유형별 시드 변형 및 중복/정답 검증 | 실서비스 UI 렌더링 (자동) |

## 5. 외부 의존성
- 없음 (Vanilla JS, 표준 Web API) (자동)

## 6. 비기능 요구
- 모바일 웹 및 데스크톱 반응형 뷰포트 지원 (자동)
- UTF-8 인코딩 (자동)
