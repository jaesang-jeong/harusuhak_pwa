/**
 * 하루수학 (HaruSuhak) 메인 애플리케이션 로직
 * - 일일 문제 스케줄러 및 파라메트릭 변수 변형 출제 제어
 * - 브라우저 학습 기록(localStorage) 저장, 연속 학습(Streak), 주간 스탬프 진행률
 * - 웹브라우저 개발/테스트 워크벤치(날짜 시뮬레이터, 시드 변형기, 모바일 뷰포트 프레임)
 */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
  const STUDY_NOTE_MAX_LEN = 200;
  const BACKUP_SCHEMA_VERSION = 2;
  const MAX_BACKUP_FILE_BYTES = 2 * 1024 * 1024;
  const MAX_PRACTICE_LOG_ITEMS = 100;
  const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const VALID_LEVELS = new Set(['basic', 'middle', 'high', 'life']);
  const VALID_TABS = new Set(['home', 'curriculum', 'history', 'settings']);
  const SYNCED_STORAGE_KEYS = new Set([
    'hs_level',
    'hs_difficulty',
    'hs_theme',
    'hs_retry_mode',
    'hs_progress',
    'hs_history',
    'hs_practice_log',
    'hs_notes',
    'hs_variation_count'
  ]);
  const PROGRESS_KEY_RE = /^\d{4}-\d{2}-\d{2}_(basic|middle|high|life)$/;
  const HISTORY_KEY_RE = /^(basic|middle|high|life)_\d{4}-\d{2}-\d{2}(?:_(?:하|중|상))?$/;
  const TEMPLATE_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

  let storageWarningShown = false;
  let storagePersistenceState = 'checking'; // 'checking' | 'persisted' | 'not-persisted' | 'unsupported'
  let storageUsageText = '';
  let autoPersistAttempted = false;

  // ---------------------------------------------------------------------------
  // 1. 상태 관리 및 로컬 스토리지 연동
  // ---------------------------------------------------------------------------
  function isQuotaExceededError(err) {
    if (!err) return false;
    return err.name === 'QuotaExceededError'
      || err.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      || err.code === 22
      || err.code === 1014;
  }

  function safeGetStorage(key, fallback = null) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return fallback;
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  }

  function notifyStorageWriteFailure() {
    if (storageWarningShown) return;
    storageWarningShown = true;
    if (typeof document !== 'undefined' && document.getElementById('toast')) {
      toast('브라우저 저장 공간이 부족하거나 제한되어 기록을 저장하지 못했어요. JSON 백업을 권장해요.');
    }
  }

  function safeSetStorage(key, value) {
    const serialized = String(value);
    try {
      if (typeof localStorage === 'undefined' || !localStorage) {
        notifyStorageWriteFailure();
        return false;
      }
      localStorage.setItem(key, serialized);
      return true;
    } catch (err) {
      if (isQuotaExceededError(err) && Array.isArray(practiceLog) && practiceLog.length > 20) {
        const reducedCount = Math.max(20, Math.floor(practiceLog.length / 2));
        practiceLog = practiceLog.slice(0, reducedCount);
        try {
          localStorage.setItem('hs_practice_log', JSON.stringify(practiceLog));
          if (key === 'hs_practice_log') {
            toast(`저장 공간이 부족해 오래된 풀이 로그를 정리하고 최근 ${reducedCount}건을 유지했어요.`);
            return true;
          }
          localStorage.setItem(key, serialized);
          toast(`저장 공간이 부족해 오래된 풀이 로그를 정리하고 기록을 저장했어요.`);
          return true;
        } catch (_) {
          notifyStorageWriteFailure();
          return false;
        }
      }
      notifyStorageWriteFailure();
      return false;
    }
  }

  function safeRemoveStorage(key) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return false;
      localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function isSafeKey(key) {
    return typeof key === 'string' && key.length > 0 && key.length <= 120 && !DANGEROUS_KEYS.has(key);
  }

  function sanitizeProgressMap(raw) {
    const cleaned = {};
    if (!isPlainObject(raw)) return cleaned;
    for (const [key, val] of Object.entries(raw)) {
      if (!isSafeKey(key) || !PROGRESS_KEY_RE.test(key) || !Array.isArray(val)) continue;
      const days = Array.from(new Set(
        val
          .map(n => Number(n))
          .filter(n => Number.isInteger(n) && n >= 0 && n <= 6)
      )).sort((a, b) => a - b);
      if (days.length > 0) {
        cleaned[key] = days;
      }
    }
    return cleaned;
  }

  function sanitizeHistoryRecord(val) {
    if (typeof val === 'number') {
      return Number.isInteger(val) && val >= 0 && val <= 3 ? val : null;
    }
    if (!isPlainObject(val)) return null;
    const choice = Number(val.choice);
    if (!Number.isInteger(choice) || choice < 0 || choice > 3) return null;
    const rec = { choice };
    if (typeof val.answerIndex === 'number' && Number.isInteger(val.answerIndex) && val.answerIndex >= 0 && val.answerIndex <= 3) {
      rec.answerIndex = val.answerIndex;
    }
    if (typeof val.isCorrect === 'boolean') rec.isCorrect = val.isCorrect;
    if (typeof val.templateId === 'string' && TEMPLATE_ID_RE.test(val.templateId)) {
      rec.templateId = val.templateId;
    }
    if (typeof val.difficultyLevel === 'string') {
      rec.difficultyLevel = normalizeDifficulty(val.difficultyLevel);
    }
    if (typeof val.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.dateKey)) {
      rec.dateKey = val.dateKey;
    }
    return rec;
  }

  function sanitizeHistoryMap(raw) {
    const cleaned = {};
    if (!isPlainObject(raw)) return cleaned;
    for (const [key, val] of Object.entries(raw)) {
      if (!isSafeKey(key) || !HISTORY_KEY_RE.test(key)) continue;
      const rec = sanitizeHistoryRecord(val);
      if (rec !== null) {
        cleaned[key] = rec;
      }
    }
    return cleaned;
  }

  function sanitizePracticeLog(raw) {
    if (!Array.isArray(raw)) return [];
    const cleaned = [];
    for (const item of raw) {
      if (!isPlainObject(item)) continue;
      const dateKey = typeof item.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dateKey)
        ? item.dateKey
        : '';
      const templateId = typeof item.templateId === 'string' && TEMPLATE_ID_RE.test(item.templateId)
        ? item.templateId
        : '';
      const question = String(item.question ?? '').slice(0, 1000);
      if (!dateKey && !templateId && !question) continue;
      const entry = {
        id: typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 100)
          : `${Date.now()}_${cleaned.length}_${Math.random().toString(36).slice(2, 6)}`,
        dateKey,
        timestamp: typeof item.timestamp === 'string' ? item.timestamp.slice(0, 60) : '',
        level: VALID_LEVELS.has(item.level) ? item.level : 'middle',
        levelName: String(item.levelName ?? '').slice(0, 80),
        templateId,
        standardCode: String(item.standardCode ?? '').slice(0, 40),
        unit: String(item.unit ?? '').slice(0, 120),
        difficultyLevel: normalizeDifficulty(item.difficultyLevel),
        difficulty: String(item.difficulty ?? '').slice(0, 60),
        variant: Number.isFinite(Number(item.variant)) && Number(item.variant) >= 0 ? Math.floor(Number(item.variant)) : 0,
        question,
        selectedText: String(item.selectedText ?? '').slice(0, 300),
        correctText: String(item.correctText ?? '').slice(0, 300),
        selectedReason: String(item.selectedReason ?? '').slice(0, 300),
        isCorrect: Boolean(item.isCorrect)
      };
      if (typeof item.hintUsed === 'boolean') entry.hintUsed = item.hintUsed;
      if (typeof item.secondChance === 'boolean') entry.secondChance = item.secondChance;
      if (typeof item.resolved === 'boolean') entry.resolved = item.resolved;
      if (typeof item.resolvedAt === 'string') entry.resolvedAt = item.resolvedAt.slice(0, 60);
      if (typeof item.resolvedDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.resolvedDateKey)) {
        entry.resolvedDateKey = item.resolvedDateKey;
      }
      cleaned.push(entry);
      if (cleaned.length >= MAX_PRACTICE_LOG_ITEMS) break;
    }
    return cleaned;
  }

  function sanitizeVariationCount(raw) {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.floor(num);
  }

  let level = safeGetStorage('hs_level', 'middle') || 'middle';
  if (!HaruProblemBank.CURRICULUM_PACKS[level]) level = 'middle';

  let progress = sanitizeProgressMap(safeParseJSON(safeGetStorage('hs_progress'), {}));
  let history = sanitizeHistoryMap(safeParseJSON(safeGetStorage('hs_history'), {}));
  let practiceLog = sanitizePracticeLog(safeParseJSON(safeGetStorage('hs_practice_log'), []));
  let studyNotes = sanitizeStudyNotes(safeParseJSON(safeGetStorage('hs_notes'), {}));
  let variationSolvedCount = sanitizeVariationCount(safeGetStorage('hs_variation_count', '0'));

  // 현재 화면 제어 상태
  let activeTab = 'home'; // 'home' | 'curriculum' | 'history' | 'settings'
  let bankFilter = 'all';
  let bankSearchQuery = '';
  let historyFilter = 'all'; // 'all' | 'wrong' | 'resolved'

  // 개발/테스트용 날짜 시뮬레이션 오프셋 (기본 0 = 실제 오늘)
  let simDateObj = null; // null이면 실제 오늘 날짜 사용
  let isDevSimMode = false; // 개발 시뮬레이터/미래 날짜 격리 여부 (실제 기록 미저장)
  let currentVariant = 0; // 0이면 오늘의 공식 문제, 1 이상이면 숫자 변형 연습 문제
  let currentDifficulty = normalizeDifficulty(safeGetStorage('hs_difficulty')); // '하' | '중' | '상'
  let themePreference = normalizeTheme(safeGetStorage('hs_theme')); // 'system' | 'light' | 'dark'
  let retryModeEnabled = safeGetStorage('hs_retry_mode') === 'on';
  let customTemplateId = null; // 교육과정 문제은행에서 특정 유형을 직접 선택한 경우
  let activeRetryLogId = null; // 오답노트에서 재도전 중인 원본 practiceLog 항목 ID
  let currentHintUsed = false; // 현재 문제 제출 전 힌트 열람 여부
  let eliminatedWrongIdx = null;
  let usedSecondChance = false;

  let currentProblem = null;
  let selectedOption = null;
  let isAnswered = false;
  let deferredInstallPrompt = null;
  let swRegistration = null;
  let waitingWorker = null;
  let updateRequestedByUser = false;
  let isRefreshingForUpdate = false;
  let lastUpdateCheckAt = 0;
  const RUNTIME_ERROR_COOLDOWN_MS = 5000;
  let lastObservedRealDateKey = '';
  let midnightRolloverTimer = null;
  let lastRuntimeErrorNoticeAt = 0;

  let activeSpeechTarget = null; // 'question' | 'feedback' | null
  let speechToken = 0;
  let activeDialogResolve = null;
  let activeDialogTrigger = null;

  function safeParseJSON(str, fallback) {
    try {
      return str ? JSON.parse(str) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function normalizeDifficulty(diff) {
    if (diff === '하' || diff === 'easy' || diff === 'low') return '하';
    if (diff === '상' || diff === 'hard' || diff === 'high') return '상';
    return '중';
  }

  function normalizeTheme(theme) {
    if (theme === 'light' || theme === 'dark') return theme;
    return 'system';
  }

  function isDarkThemeActive(pref = themePreference) {
    if (pref === 'dark') return true;
    if (pref === 'light') return false;
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function applyTheme(pref = themePreference) {
    themePreference = normalizeTheme(pref);
    const root = document.documentElement;
    if (root) {
      if (themePreference === 'system') {
        root.removeAttribute('data-theme');
      } else {
        root.setAttribute('data-theme', themePreference);
      }
    }
    const meta = $('theme-color-meta') || document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDarkThemeActive(themePreference) ? '#151814' : '#f6f7f1');
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeStudyNotes(raw) {
    const cleanedMap = {};
    if (!isPlainObject(raw)) return cleanedMap;
    for (const [key, val] of Object.entries(raw)) {
      if (!isSafeKey(key) || !TEMPLATE_ID_RE.test(key)) continue;
      const rawText = typeof val === 'string'
        ? val
        : (isPlainObject(val) ? val.text : '');
      const text = String(rawText ?? '').trim().slice(0, STUDY_NOTE_MAX_LEN);
      if (!text) continue;
      const updatedAt = (isPlainObject(val) && typeof val.updatedAt === 'string')
        ? val.updatedAt.slice(0, 60)
        : '';
      cleanedMap[key] = updatedAt ? { text, updatedAt } : { text };
    }
    return cleanedMap;
  }

  function validateAndNormalizeBackup(raw) {
    if (!isPlainObject(raw)) {
      return { ok: false, error: '백업 파일 형식이 올바르지 않아요. (최상위 JSON 객체 필요)' };
    }
    const recognizedKeys = [
      'progress',
      'history',
      'practiceLog',
      'notes',
      'variationSolvedCount',
      'level',
      'difficulty',
      'theme',
      'retryMode'
    ];
    const hasRecognized = recognizedKeys.some(k => Object.prototype.hasOwnProperty.call(raw, k));
    if (!hasRecognized) {
      return { ok: false, error: '하루수학 학습 기록 백업 파일이 아닌 것 같아요.' };
    }

    if (Object.prototype.hasOwnProperty.call(raw, 'progress') && !isPlainObject(raw.progress)) {
      return { ok: false, error: '주간 달성도(progress) 형식이 손상되었어요.' };
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'history') && !isPlainObject(raw.history)) {
      return { ok: false, error: '일일 풀이 기록(history) 형식이 손상되었어요.' };
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'practiceLog') && !Array.isArray(raw.practiceLog)) {
      return { ok: false, error: '상세 풀이 로그(practiceLog) 형식이 손상되었어요.' };
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'notes') && !isPlainObject(raw.notes)) {
      return { ok: false, error: '성취기준 메모(notes) 형식이 손상되었어요.' };
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'variationSolvedCount') && !Number.isFinite(Number(raw.variationSolvedCount))) {
      return { ok: false, error: '변형 문제 횟수(variationSolvedCount) 형식이 손상되었어요.' };
    }

    const data = {
      hasProgress: Object.prototype.hasOwnProperty.call(raw, 'progress'),
      hasHistory: Object.prototype.hasOwnProperty.call(raw, 'history'),
      hasPracticeLog: Object.prototype.hasOwnProperty.call(raw, 'practiceLog'),
      hasNotes: Object.prototype.hasOwnProperty.call(raw, 'notes'),
      hasVariationCount: Object.prototype.hasOwnProperty.call(raw, 'variationSolvedCount'),
      hasLevel: Object.prototype.hasOwnProperty.call(raw, 'level') && VALID_LEVELS.has(raw.level),
      hasDifficulty: Object.prototype.hasOwnProperty.call(raw, 'difficulty'),
      hasTheme: Object.prototype.hasOwnProperty.call(raw, 'theme'),
      hasRetryMode: Object.prototype.hasOwnProperty.call(raw, 'retryMode'),
      progress: sanitizeProgressMap(raw.progress),
      history: sanitizeHistoryMap(raw.history),
      practiceLog: sanitizePracticeLog(raw.practiceLog),
      notes: sanitizeStudyNotes(raw.notes),
      variationSolvedCount: sanitizeVariationCount(raw.variationSolvedCount),
      level: VALID_LEVELS.has(raw.level) ? raw.level : level,
      difficulty: normalizeDifficulty(raw.difficulty),
      theme: normalizeTheme(raw.theme),
      retryMode: raw.retryMode === 'on' || raw.retryMode === true
    };

    const summary = {
      historyCount: Object.keys(data.history).length,
      weekCount: Object.keys(data.progress).length,
      logCount: data.practiceLog.length,
      noteCount: Object.keys(data.notes).length
    };
    return { ok: true, data, summary };
  }

  function mergePracticeLogs(existing, incoming) {
    const byKey = new Map();
    const getLogKey = entry => {
      if (entry.id) return `id:${entry.id}`;
      return `sig:${entry.dateKey}|${entry.templateId}|${entry.timestamp}|${entry.question}`;
    };
    const upsert = entry => {
      const k = getLogKey(entry);
      if (!byKey.has(k)) {
        byKey.set(k, { ...entry });
        return;
      }
      const prev = byKey.get(k);
      const merged = { ...prev };
      if (entry.resolved && !prev.resolved) {
        merged.resolved = true;
        if (entry.resolvedAt) merged.resolvedAt = entry.resolvedAt;
        if (entry.resolvedDateKey) merged.resolvedDateKey = entry.resolvedDateKey;
      }
      if (!merged.selectedReason && entry.selectedReason) merged.selectedReason = entry.selectedReason;
      if (typeof merged.hintUsed !== 'boolean' && typeof entry.hintUsed === 'boolean') merged.hintUsed = entry.hintUsed;
      if (typeof merged.secondChance !== 'boolean' && typeof entry.secondChance === 'boolean') merged.secondChance = entry.secondChance;
      byKey.set(k, merged);
    };
    existing.forEach(upsert);
    incoming.forEach(upsert);

    return Array.from(byKey.values())
      .sort((a, b) => {
        const ta = a.timestamp || a.dateKey || '';
        const tb = b.timestamp || b.dateKey || '';
        if (ta === tb) return 0;
        return tb > ta ? 1 : -1;
      })
      .slice(0, MAX_PRACTICE_LOG_ITEMS);
  }

  function applyBackupData(data, mode = 'merge') {
    if (mode === 'overwrite') {
      progress = data.hasProgress ? data.progress : {};
      history = data.hasHistory ? data.history : {};
      practiceLog = data.hasPracticeLog ? data.practiceLog : [];
      studyNotes = data.hasNotes ? data.notes : {};
      variationSolvedCount = data.hasVariationCount ? data.variationSolvedCount : 0;
      if (data.hasLevel) level = data.level;
      if (data.hasDifficulty) currentDifficulty = data.difficulty;
      if (data.hasTheme) themePreference = data.theme;
      if (data.hasRetryMode) retryModeEnabled = data.retryMode;
    } else {
      const mergedProgress = sanitizeProgressMap(progress);
      for (const [wkKey, days] of Object.entries(data.progress)) {
        const combined = new Set([...(mergedProgress[wkKey] || []), ...days]);
        mergedProgress[wkKey] = Array.from(combined).sort((a, b) => a - b);
      }
      progress = mergedProgress;

      const mergedHistory = sanitizeHistoryMap(history);
      for (const [hKey, rec] of Object.entries(data.history)) {
        if (!Object.prototype.hasOwnProperty.call(mergedHistory, hKey)) {
          mergedHistory[hKey] = rec;
        } else if (typeof mergedHistory[hKey] !== 'object' && typeof rec === 'object') {
          mergedHistory[hKey] = rec;
        }
      }
      history = mergedHistory;

      practiceLog = mergePracticeLogs(practiceLog, data.practiceLog);

      const mergedNotes = sanitizeStudyNotes(studyNotes);
      for (const [tplId, entry] of Object.entries(data.notes)) {
        if (!Object.prototype.hasOwnProperty.call(mergedNotes, tplId)) {
          mergedNotes[tplId] = entry;
          continue;
        }
        const curTs = mergedNotes[tplId].updatedAt || '';
        const newTs = entry.updatedAt || '';
        if (newTs && (!curTs || newTs > curTs)) {
          mergedNotes[tplId] = entry;
        }
      }
      studyNotes = mergedNotes;

      variationSolvedCount = Math.max(variationSolvedCount, data.variationSolvedCount);
    }

    const okProgress = safeSetStorage('hs_progress', JSON.stringify(progress));
    const okHistory = safeSetStorage('hs_history', JSON.stringify(history));
    const okLog = safeSetStorage('hs_practice_log', JSON.stringify(practiceLog));
    const okNotes = safeSetStorage('hs_notes', JSON.stringify(studyNotes));
    const okVar = safeSetStorage('hs_variation_count', String(variationSolvedCount));
    if (mode === 'overwrite') {
      if (data.hasLevel) safeSetStorage('hs_level', level);
      if (data.hasDifficulty) safeSetStorage('hs_difficulty', currentDifficulty);
      if (data.hasTheme) safeSetStorage('hs_theme', themePreference);
      if (data.hasRetryMode) safeSetStorage('hs_retry_mode', retryModeEnabled ? 'on' : 'off');
    }

    applyTheme(themePreference);
    currentVariant = 0;
    customTemplateId = null;
    activeRetryLogId = null;
    renderAll();

    const allSaved = okProgress && okHistory && okLog && okNotes && okVar;
    if (allSaved) {
      requestStoragePersistenceIfNeeded();
    }
    return allSaved;
  }

  function readFileAsText(file) {
    if (file && typeof file.text === 'function') {
      return file.text();
    }
    return new Promise((resolve, reject) => {
      if (typeof FileReader !== 'function') {
        reject(new Error('FileReader unavailable'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(reader.error || new Error('File read error'));
      reader.readAsText(file, 'utf-8');
    });
  }

  function reloadStateFromStorage(changedKey = null) {
    if (changedKey !== null && !SYNCED_STORAGE_KEYS.has(changedKey)) return;

    const storedLevel = safeGetStorage('hs_level', level);
    if (storedLevel && HaruProblemBank.CURRICULUM_PACKS[storedLevel]) {
      level = storedLevel;
    }
    currentDifficulty = normalizeDifficulty(safeGetStorage('hs_difficulty', currentDifficulty));
    themePreference = normalizeTheme(safeGetStorage('hs_theme', themePreference));
    retryModeEnabled = safeGetStorage('hs_retry_mode', retryModeEnabled ? 'on' : 'off') === 'on';
    progress = sanitizeProgressMap(safeParseJSON(safeGetStorage('hs_progress'), {}));
    history = sanitizeHistoryMap(safeParseJSON(safeGetStorage('hs_history'), {}));
    practiceLog = sanitizePracticeLog(safeParseJSON(safeGetStorage('hs_practice_log'), []));
    studyNotes = sanitizeStudyNotes(safeParseJSON(safeGetStorage('hs_notes'), {}));
    variationSolvedCount = sanitizeVariationCount(safeGetStorage('hs_variation_count', '0'));

    applyTheme(themePreference);
    renderAll();
  }

  function formatBytesKo(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n < 0) return '';
    if (n < 1024) return `${Math.round(n)} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function refreshStoragePersistenceStatus(requestPersist = false) {
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.persisted !== 'function') {
      storagePersistenceState = 'unsupported';
      storageUsageText = '';
      renderSettingsView();
      return storagePersistenceState;
    }
    try {
      let persisted = await navigator.storage.persisted();
      if (requestPersist && !persisted && typeof navigator.storage.persist === 'function') {
        persisted = await navigator.storage.persist();
      }
      storagePersistenceState = persisted ? 'persisted' : 'not-persisted';
    } catch (_) {
      storagePersistenceState = 'unsupported';
    }

    try {
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        if (est && typeof est.usage === 'number') {
          storageUsageText = formatBytesKo(est.usage);
        }
      }
    } catch (_) {
      storageUsageText = '';
    }

    renderSettingsView();
    return storagePersistenceState;
  }

  function requestStoragePersistenceIfNeeded() {
    if (autoPersistAttempted || storagePersistenceState !== 'not-persisted') return;
    autoPersistAttempted = true;
    refreshStoragePersistenceStatus(true).catch(() => {});
  }

  function getStudyNote(templateId) {
    if (!templateId || !Object.prototype.hasOwnProperty.call(studyNotes, templateId)) {
      return '';
    }
    const entry = studyNotes[templateId];
    return entry && typeof entry.text === 'string' ? entry.text : '';
  }

  function saveStudyNote(templateId, rawText) {
    if (!templateId) return { saved: false, text: '' };
    const cleaned = String(rawText ?? '').trim().slice(0, STUDY_NOTE_MAX_LEN);
    if (!cleaned) {
      delete studyNotes[templateId];
    } else {
      studyNotes[templateId] = {
        text: cleaned,
        updatedAt: new Date().toISOString()
      };
    }
    safeSetStorage('hs_notes', JSON.stringify(studyNotes));
    return { saved: Boolean(cleaned), text: cleaned };
  }

  function isSpeechSupported() {
    return typeof window !== 'undefined'
      && 'speechSynthesis' in window
      && window.speechSynthesis != null
      && typeof window.speechSynthesis.speak === 'function'
      && typeof window.speechSynthesis.cancel === 'function'
      && typeof window.SpeechSynthesisUtterance === 'function';
  }

  function pickKoreanVoice() {
    if (!isSpeechSupported() || typeof window.speechSynthesis.getVoices !== 'function') {
      return null;
    }
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!Array.isArray(voices) || voices.length === 0) return null;
      const exactKo = voices.find(v => String(v && v.lang || '').toLowerCase() === 'ko-kr');
      if (exactKo) return exactKo;
      return voices.find(v => String(v && v.lang || '').toLowerCase().startsWith('ko')) || null;
    } catch (_) {
      return null;
    }
  }

  function formatMathForSpeech(rawText) {
    return String(rawText ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/%p/g, ' 퍼센트포인트')
      .replace(/%/g, ' 퍼센트')
      .replace(/°/g, ' 도')
      .replace(/㎠|cm²/g, ' 제곱센티미터')
      .replace(/㎡|m²/g, ' 제곱미터')
      .replace(/㎤|cm³/g, ' 세제곱센티미터')
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$2분의 $1')
      .replace(/\^\(([^)]+)\)/g, '의 $1제곱')
      .replace(/\^2\b/g, '의 제곱')
      .replace(/\^3\b/g, '의 세제곱')
      .replace(/\^([0-9a-zA-Z]+)/g, '의 $1제곱')
      .replace(/²/g, '의 제곱')
      .replace(/³/g, '의 세제곱')
      .replace(/⁴/g, '의 4제곱')
      .replace(/⁵/g, '의 5제곱')
      .replace(/⁶/g, '의 6제곱')
      .replace(/⁷/g, '의 7제곱')
      .replace(/⁸/g, '의 8제곱')
      .replace(/⁹/g, '의 9제곱')
      .replace(/⁰/g, '의 0제곱')
      .replace(/√/g, '루트 ')
      .replace(/π/g, '파이')
      .replace(/≈/g, ' 약 ')
      .replace(/≤/g, ' 이하 ')
      .replace(/≥/g, ' 이상 ')
      .replace(/≠/g, ' 같지 않다 ')
      .replace(/±/g, ' 플러스 마이너스 ')
      .replace(/×/g, ' 곱하기 ')
      .replace(/÷/g, ' 나누기 ')
      .replace(/−/g, ' 빼기 ')
      .replace(/=/g, ' 는 ')
      .replace(/</g, ' 미만 ')
      .replace(/>/g, ' 초과 ')
      .replace(/(\d|[a-zA-Z])\s*·\s*(\d|[a-zA-Z])/g, '$1 곱하기 $2')
      .replace(/·/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildQuestionSpeechText(problem) {
    if (!problem) return '';
    const parts = [problem.question];
    const hintBox = $('hint-box');
    if (hintBox && hintBox.classList.contains('show') && problem.hint) {
      parts.push(`힌트. ${problem.hint}.`);
    }
    if (Array.isArray(problem.options)) {
      problem.options.forEach((opt, idx) => {
        const letter = String.fromCharCode(65 + idx);
        parts.push(`${letter}번, ${opt}.`);
      });
    }
    return formatMathForSpeech(parts.join(' '));
  }

  function buildFeedbackSpeechText(problem, chosenIdx) {
    if (!problem) return '';
    const isCorrect = chosenIdx === problem.answerIndex;
    const correctLetter = String.fromCharCode(65 + problem.answerIndex);
    const parts = [];
    if (isCorrect) {
      parts.push('정답입니다.');
    } else {
      const correctOpt = Array.isArray(problem.options) ? problem.options[problem.answerIndex] : '';
      parts.push(`아쉽지만 오답입니다. 정답은 ${correctLetter}번, ${correctOpt}입니다.`);
      const reasons = Array.isArray(problem.optionReasons) ? problem.optionReasons : [];
      if (reasons[chosenIdx]) {
        parts.push(`오개념 진단. ${reasons[chosenIdx]}.`);
      }
    }
    if (Array.isArray(problem.steps)) {
      problem.steps.forEach((step, idx) => {
        parts.push(`${idx + 1}단계, ${step}.`);
      });
    }
    return formatMathForSpeech(parts.join(' '));
  }

  function syncSpeechButtons() {
    const supported = isSpeechSupported();
    const qBtn = $('speak-question-btn');
    if (qBtn) {
      qBtn.hidden = !supported;
      const speaking = supported && activeSpeechTarget === 'question';
      qBtn.classList.toggle('is-speaking', speaking);
      qBtn.setAttribute('aria-pressed', String(speaking));
      qBtn.textContent = speaking ? '⏹ 읽기 중지' : '🔊 문제 듣기';
    }
    const fBtn = $('speak-feedback-btn');
    if (fBtn) {
      fBtn.hidden = !supported;
      const speaking = supported && activeSpeechTarget === 'feedback';
      fBtn.classList.toggle('is-speaking', speaking);
      fBtn.setAttribute('aria-pressed', String(speaking));
      fBtn.textContent = speaking ? '⏹ 읽기 중지' : '🔊 해설 듣기';
    }
  }

  function stopSpeech() {
    speechToken += 1;
    activeSpeechTarget = null;
    if (isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    syncSpeechButtons();
  }

  function toggleSpeech(target, rawText) {
    if (!isSpeechSupported()) return;
    if (activeSpeechTarget === target) {
      stopSpeech();
      return;
    }
    stopSpeech();
    const spoken = formatMathForSpeech(rawText);
    if (!spoken) return;
    const token = ++speechToken;
    const utterance = new window.SpeechSynthesisUtterance(spoken);
    utterance.lang = 'ko-KR';
    utterance.rate = 0.96;
    const voice = pickKoreanVoice();
    if (voice) utterance.voice = voice;
    utterance.onend = () => {
      if (speechToken === token) {
        activeSpeechTarget = null;
        syncSpeechButtons();
      }
    };
    utterance.onerror = () => {
      if (speechToken === token) {
        activeSpeechTarget = null;
        syncSpeechButtons();
      }
    };
    activeSpeechTarget = target;
    syncSpeechButtons();
    try {
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      stopSpeech();
    }
  }

  function getOfficialHistoryKey(targetLevel, dateKey, diffLevel) {
    return `${targetLevel}_${dateKey}_${normalizeDifficulty(diffLevel)}`;
  }

  function getSavedOfficialRecord(targetLevel, dateKey, diffLevel, problem) {
    const normDiff = normalizeDifficulty(diffLevel);
    const scopedKey = getOfficialHistoryKey(targetLevel, dateKey, normDiff);
    if (Object.prototype.hasOwnProperty.call(history, scopedKey) && history[scopedKey] != null) {
      return history[scopedKey];
    }

    // 하위 호환: 기존 난이도 미구분 키(`${level}_${dateKey}`)는 난이도가 일치할 때만 복원 (미기록 레거시는 '중')
    const legacyKey = `${targetLevel}_${dateKey}`;
    if (!Object.prototype.hasOwnProperty.call(history, legacyKey) || history[legacyKey] == null) {
      return null;
    }
    const legacyRecord = history[legacyKey];
    const legacyDiff = (typeof legacyRecord === 'object' && legacyRecord.difficultyLevel)
      ? normalizeDifficulty(legacyRecord.difficultyLevel)
      : '중';
    if (legacyDiff !== normDiff) return null;

    if (problem && typeof legacyRecord === 'object') {
      if (legacyRecord.templateId && legacyRecord.templateId !== problem.templateId) {
        return null;
      }
      if (typeof legacyRecord.answerIndex === 'number' && legacyRecord.answerIndex !== problem.answerIndex) {
        return null;
      }
    }
    return legacyRecord;
  }

  function extractHistoryDateKey(key, record) {
    if (record && typeof record === 'object' && typeof record.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.dateKey)) {
      return record.dateKey;
    }
    const match = String(key).match(/_(\d{4}-\d{2}-\d{2})(?:_(?:하|중|상))?$/);
    return match ? match[1] : null;
  }

  function getSolvedDateSet() {
    const solvedDates = new Set();
    for (const [key, record] of Object.entries(history)) {
      if (record === null || record === undefined) continue;
      const dateKey = extractHistoryDateKey(key, record);
      if (dateKey) solvedDates.add(dateKey);
    }
    return solvedDates;
  }

  // ---------------------------------------------------------------------------
  // 2. 날짜 및 주간 키 계산 유틸리티
  // ---------------------------------------------------------------------------
  function getActiveDate() {
    if (simDateObj) {
      return new Date(simDateObj.getTime());
    }
    return new Date();
  }

  function formatDateKey(d = getActiveDate()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatUtcDateKey(utcDate) {
    const y = utcDate.getUTCFullYear();
    const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(utcDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getMondayWeekKey(d = getActiveDate()) {
    const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const diff = (utc.getUTCDay() + 6) % 7; // 월=0 ... 일=6
    utc.setUTCDate(utc.getUTCDate() - diff);
    return formatUtcDateKey(utc);
  }

  function getDayIndexOfWeek(d = getActiveDate()) {
    return (d.getDay() + 6) % 7; // 0(월) ~ 6(일)
  }

  function isSimulatedDate() {
    if (!simDateObj) return false;
    return formatDateKey(simDateObj) !== formatDateKey(new Date());
  }

  function isFutureDate(d = getActiveDate()) {
    return formatDateKey(d) > formatDateKey(new Date());
  }

  function isSimulatorIsolated() {
    return isDevSimMode || isFutureDate();
  }

  // 연속 학습 일수 계산 (현재 활성 날짜 기준 역산, UTC 커서 사용)
  function calcStreak() {
    const solvedDates = getSolvedDateSet();
    if (solvedDates.size === 0) return 0;

    const active = getActiveDate();
    const cursor = new Date(Date.UTC(active.getFullYear(), active.getMonth(), active.getDate()));
    if (!solvedDates.has(formatUtcDateKey(cursor))) {
      // 오늘 아직 안 풀었더라도 어제까지 연속 기록이 있는지 확인
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      if (!solvedDates.has(formatUtcDateKey(cursor))) {
        return 0;
      }
    }

    let count = 0;
    const maxSteps = solvedDates.size + 1;
    while (count < maxSteps && solvedDates.has(formatUtcDateKey(cursor))) {
      count++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return count;
  }

  // ---------------------------------------------------------------------------
  // 3. 문제 생성 및 홈 화면 렌더링
  // ---------------------------------------------------------------------------
  function renderAll() {
    renderHeaderAndDevBar();
    renderHomeView();
    renderCurriculumBankView();
    renderHistoryView();
    renderSettingsView();
  }

  function renderHeaderAndDevBar() {
    const activeDate = getActiveDate();
    const dKey = formatDateKey(activeDate);
    $('streak').textContent = `✦ 연속 학습 ${calcStreak()}일`;

    // 날짜 표시
    const dateStr = activeDate.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });
    $('date-label').textContent = dateStr;

    const simBadge = $('sim-indicator');
    if (isSimulatorIsolated()) {
      simBadge.textContent = `🧪 테스트 날짜: ${dKey} (미저장)`;
      simBadge.classList.add('show');
    } else if (isSimulatedDate()) {
      simBadge.textContent = `📅 복습 날짜: ${dKey}`;
      simBadge.classList.add('show');
    } else {
      simBadge.classList.remove('show');
    }

    const dateInput = $('dev-date-picker');
    if (dateInput) dateInput.value = dKey;
  }

  function formatWeekRangeLabel(dateObj) {
    const copy = new Date(dateObj.getTime());
    copy.setHours(12, 0, 0, 0);
    const diff = (copy.getDay() + 6) % 7;
    const mon = new Date(copy.getFullYear(), copy.getMonth(), copy.getDate() - diff, 12, 0, 0);
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6, 12, 0, 0);
    const range = `${mon.getMonth() + 1}/${mon.getDate()}~${sun.getMonth() + 1}/${sun.getDate()}`;
    const curWk = getMondayWeekKey(copy);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const todayWk = getMondayWeekKey(today);
    if (curWk === todayWk) return `이번 주 (${range})`;
    const prevRef = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7, 12, 0, 0);
    if (curWk === getMondayWeekKey(prevRef)) return `지난 주 (${range})`;
    return range;
  }

  function shiftActiveWeek(deltaWeeks) {
    const base = getActiveDate();
    const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaWeeks * 7, 12, 0, 0);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const todayKey = formatDateKey(today);
    const targetKey = formatDateKey(target);
    if (deltaWeeks > 0 && targetKey >= todayKey) {
      simDateObj = null;
      isDevSimMode = false;
    } else if (targetKey === todayKey) {
      simDateObj = null;
      isDevSimMode = false;
    } else {
      simDateObj = target;
      isDevSimMode = false;
    }
    currentVariant = 0;
    customTemplateId = null;
    activeRetryLogId = null;
    renderAll();
    toast(simDateObj ? `${formatWeekRangeLabel(simDateObj)} 주간으로 이동했어요` : '이번 주(오늘)로 돌아왔어요');
  }

  function buildSolutionCopyText(problem, chosenIdx) {
    if (!problem) return '';
    const isCorrect = chosenIdx === problem.answerIndex;
    const correctLetter = String.fromCharCode(65 + problem.answerIndex);
    const chosenLetter = Number.isInteger(chosenIdx) && chosenIdx >= 0 && chosenIdx < problem.options.length
      ? String.fromCharCode(65 + chosenIdx)
      : '';
    const lines = [
      `[하루수학 · ${problem.unit} ${problem.standardCode}] (${problem.difficulty})`,
      `문제: ${problem.question}`
    ];
    if (chosenLetter) {
      lines.push(`내 선택: ${chosenLetter}. ${problem.options[chosenIdx]} (${isCorrect ? '정답' : '오답'})`);
    }
    lines.push(`정답: ${correctLetter}. ${problem.options[problem.answerIndex]}`);
    const reasons = Array.isArray(problem.optionReasons) ? problem.optionReasons : [];
    if (!isCorrect && reasons[chosenIdx]) {
      lines.push(`[오개념 진단] ${reasons[chosenIdx]}`);
    }
    if (Array.isArray(problem.steps) && problem.steps.length > 0) {
      lines.push('[단계별 풀이]');
      problem.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    }
    if (problem.formula) {
      lines.push(`[핵심 공식] ${problem.formula}`);
    }
    const savedNote = getStudyNote(problem.templateId);
    if (savedNote) {
      lines.push(`[내 메모] ${savedNote}`);
    }
    return lines.join('\n');
  }

  function fallbackCopyText(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      if (typeof ta.setAttribute === 'function') ta.setAttribute('readonly', '');
      if (ta.style) {
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
      }
      if (!document.body || typeof document.body.appendChild !== 'function') return false;
      document.body.appendChild(ta);
      if (typeof ta.select === 'function') ta.select();
      const ok = typeof document.execCommand === 'function' && Boolean(document.execCommand('copy'));
      if (ta.parentNode && typeof ta.parentNode.removeChild === 'function') {
        ta.parentNode.removeChild(ta);
      }
      return ok;
    } catch (_) {
      return false;
    }
  }

  function copyTextToClipboard(text) {
    if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return Promise.resolve(navigator.clipboard.writeText(text))
        .then(() => true)
        .catch(() => fallbackCopyText(text));
    }
    return Promise.resolve(fallbackCopyText(text));
  }

  function updateDocumentTitle() {
    if (typeof document === 'undefined') return;
    if (activeTab === 'home') {
      document.title = currentProblem && currentProblem.unit
        ? `오늘의 문제 (${currentProblem.unit}) · 하루수학`
        : '하루수학 · 한국 교육과정 일일 수학';
    } else if (activeTab === 'curriculum') {
      document.title = '교육과정 문제은행 · 하루수학';
    } else if (activeTab === 'history') {
      document.title = '학습 기록 · 오답노트 · 하루수학';
    } else if (activeTab === 'settings') {
      document.title = '설정 · 하루수학';
    }
  }

  function updateLevelTabIndicators(dateKey, diffLevel) {
    const normDiff = normalizeDifficulty(diffLevel);
    const isolated = isSimulatorIsolated();
    document.querySelectorAll('.level-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.level === level);
      if (!btn.dataset.baseLabel) {
        btn.dataset.baseLabel = (btn.textContent || '').trim();
      }
      const doneToday = !isolated && Boolean(getSavedOfficialRecord(btn.dataset.level, dateKey, normDiff, null));
      btn.classList.toggle('is-done-today', doneToday);
      if (doneToday) {
        btn.setAttribute('aria-label', `${btn.dataset.baseLabel} (오늘 완료)`);
      } else {
        btn.removeAttribute('aria-label');
      }
    });
  }

  function renderHomeView() {
    stopSpeech();
    eliminatedWrongIdx = null;
    usedSecondChance = false;
    const nudgeBox = $('retry-nudge-box');
    if (nudgeBox) {
      nudgeBox.hidden = true;
      nudgeBox.innerHTML = '';
    }
    const pack = HaruProblemBank.CURRICULUM_PACKS[level];
    const activeDate = getActiveDate();
    const dKey = formatDateKey(activeDate);
    const dayIdx = getDayIndexOfWeek(activeDate);
    const wkKey = `${getMondayWeekKey(activeDate)}_${level}`;
    const doneDays = progress[wkKey] || [];

    // 수준 전환 탭 활성화 및 오늘 완료 표시 동기화
    updateLevelTabIndicators(dKey, currentDifficulty);

    // 주간 카드 업데이트
    $('level-pill').textContent = `${pack.level} · ${pack.targetGrade}`;
    $('concept-title').textContent = pack.title;
    $('concept-desc').textContent = pack.desc;
    const weekRangeLabel = $('week-range-label');
    if (weekRangeLabel) weekRangeLabel.textContent = formatWeekRangeLabel(activeDate);
    const weekNextBtn = $('week-next-btn');
    if (weekNextBtn) {
      weekNextBtn.disabled = getMondayWeekKey(activeDate) >= getMondayWeekKey(new Date());
    }
    $('progress-text').textContent = `${doneDays.length} / 7일`;
    $('progress-bar').style.width = `${(doneDays.length / 7) * 100}%`;

    // 주간 요일별 스탬프 캘린더 렌더링
    const daysGrid = $('week-days-grid');
    daysGrid.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isDone = doneDays.includes(i);
      const isCurrent = i === dayIdx && !customTemplateId;
      btn.className = `day-chip${isDone ? ' done' : ''}${isCurrent ? ' current' : ''}`;
      btn.innerHTML = `
        <span>${DAY_NAMES[i]}</span>
        <span class="day-dot">${isDone ? '✓' : i + 1}</span>
      `;
      btn.title = `${DAY_NAMES[i]}요일 문제 보기`;
      btn.onclick = () => {
        // 해당 요일로 날짜 이동
        const base = getActiveDate();
        const currentDayIdx = getDayIndexOfWeek(base);
        const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + (i - currentDayIdx), 12, 0, 0);
        const targetKey = formatDateKey(target);
        const todayKey = formatDateKey(new Date());
        if (targetKey === todayKey) {
          simDateObj = null;
          isDevSimMode = false;
        } else {
          simDateObj = target;
          if (targetKey > todayKey) {
            isDevSimMode = true;
          }
        }
        currentVariant = 0;
        customTemplateId = null;
        activeRetryLogId = null;
        renderAll();
        toast(isSimulatorIsolated()
          ? `${DAY_NAMES[i]}요일 (${targetKey}) 미리보기(기록 미저장)`
          : `${DAY_NAMES[i]}요일 (${targetKey}) 문제로 이동했어`);
      };
      daysGrid.appendChild(btn);
    }

    // 현재 조건에 맞는 문제 생성 (장애 시 2차 기본 문항 -> 비상 폴백 안전 전환)
    currentProblem = safeGenerateProblem({
      level,
      dayIdx,
      dateKey: dKey,
      variant: currentVariant,
      templateId: customTemplateId,
      difficulty: currentDifficulty
    });

    // 메타데이터 표시
    $('day-label').textContent = customTemplateId
      ? `선택 유형 · ${currentProblem.templateId}`
      : `DAY ${dayIdx + 1} / 7 (${DAY_NAMES[dayIdx]}요일)`;

    $('std-badge').textContent = currentProblem.standardCode;
    $('unit-badge').textContent = currentProblem.unit;
    $('diff-badge').textContent = currentProblem.difficulty;
    $('source-ref-text').textContent = `📚 출처: ${currentProblem.sourceRef}`;

    // 난이도 칩 선택 상태 동기화
    const diffSelector = $('diff-selector');
    if (diffSelector) {
      diffSelector.querySelectorAll('.diff-chip').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.diff === (currentProblem.difficultyLevel || currentDifficulty));
      });
    }

    const varTag = $('variant-tag');
    if (currentVariant === 0 && !customTemplateId) {
      varTag.textContent = '오늘의 공식 문제';
      varTag.className = 'variant-tag is-official';
    } else if (activeRetryLogId) {
      varTag.textContent = `오답 복습 재도전 #${currentVariant + 1}`;
      varTag.className = 'variant-tag is-retry';
    } else {
      varTag.textContent = `변형 출제 #${currentVariant + 1}`;
      varTag.className = 'variant-tag is-variation';
    }

    $('question-text').textContent = currentProblem.question;

    // 힌트 초기화
    currentHintUsed = false;
    $('hint-box').classList.remove('show');
    $('hint-box').textContent = `💡 힌트: ${currentProblem.hint}`;

    // 오늘의 공식 문제인지 확인하여 기존 풀이 기록 복원
    const activeDiff = normalizeDifficulty(currentProblem.difficultyLevel || currentDifficulty);
    const savedRecord = (currentVariant === 0 && !customTemplateId && !isSimulatorIsolated())
      ? getSavedOfficialRecord(level, dKey, activeDiff, currentProblem)
      : null;
    selectedOption = null;
    const savedChoice = savedRecord !== null && savedRecord !== undefined
      ? (typeof savedRecord === 'object' ? Number(savedRecord.choice) : Number(savedRecord))
      : NaN;
    isAnswered = Number.isInteger(savedChoice) && savedChoice >= 0 && savedChoice < currentProblem.options.length;

    // 4지선다 보기 생성
    const optionsEl = $('options');
    optionsEl.innerHTML = '';
    currentProblem.options.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option';
      const letter = document.createElement('span');
      letter.className = 'letter';
      letter.textContent = String.fromCharCode(65 + idx);
      const label = document.createElement('span');
      label.textContent = optText;
      btn.append(letter, label);

      btn.onclick = () => {
        if (isAnswered || idx === eliminatedWrongIdx) return;
        selectedOption = idx;
        document.querySelectorAll('#options .option').forEach(el => el.classList.remove('selected'));
        btn.classList.add('selected');
        $('check-btn').disabled = false;
      };
      optionsEl.appendChild(btn);
    });

    // 피드백 영역 초기화 또는 복원
    const feedbackEl = $('feedback');
    feedbackEl.className = 'feedback';
    feedbackEl.innerHTML = '';

    if (isAnswered) {
      showSolutionFeedback(currentProblem, savedChoice);
      $('check-btn').disabled = true;
      $('check-btn').textContent = '오늘 공식 학습 완료 ✓';
    } else {
      $('check-btn').disabled = true;
      $('check-btn').textContent = '정답 확인';
    }

    // 하단 1분 개념 카드 업데이트 (현재 문제의 개념과 연동)
    $('mini-title').textContent = `${currentProblem.unit} 핵심 개념`;
    $('mini-desc').textContent = currentProblem.conceptSummary;
    $('formula').textContent = currentProblem.formula;
    $('example').textContent = `성취기준 ${currentProblem.standardCode}: ${currentProblem.standardName}`;

    // 개발/테스트 인스펙터 업데이트
    const inspector = $('dev-inspector');
    if (inspector) {
      const varsStr = Object.entries(currentProblem.variablesInfo)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ');
      inspector.textContent =
        `[문항ID] ${currentProblem.templateId} | [성취기준] ${currentProblem.standardCode} | [시드] ${currentProblem.seedString}\n` +
        `[동적 생성 변수] ${varsStr} | [정답 보기] ${String.fromCharCode(65 + currentProblem.answerIndex)}번`;
    }
    syncSpeechButtons();
    updateDocumentTitle();
  }

  function showSolutionFeedback(problem, chosenIdx) {
    const optionButtons = document.querySelectorAll('#options .option');
    optionButtons.forEach((btn, i) => {
      btn.disabled = true;
      if (i === problem.answerIndex) {
        btn.classList.add('correct');
      } else if (i === chosenIdx) {
        btn.classList.add('wrong');
      }
    });

    const isCorrect = chosenIdx === problem.answerIndex;
    const correctLetter = String.fromCharCode(65 + problem.answerIndex);
    const chosenLetter = Number.isInteger(chosenIdx) && chosenIdx >= 0 && chosenIdx < problem.options.length
      ? String.fromCharCode(65 + chosenIdx)
      : '';
    const compareHtml = !isCorrect && chosenLetter
      ? `
        <div class="feedback-compare">
          <div class="feedback-compare-row">
            <span class="feedback-compare-label">내 선택</span>
            <span class="feedback-compare-val is-wrong">${escapeHtml(chosenLetter)}. ${escapeHtml(problem.options[chosenIdx])}</span>
          </div>
          <div class="feedback-compare-row">
            <span class="feedback-compare-label">정답</span>
            <span class="feedback-compare-val is-correct">${escapeHtml(correctLetter)}. ${escapeHtml(problem.options[problem.answerIndex])}</span>
          </div>
        </div>
      `
      : '';
    const reasons = Array.isArray(problem.optionReasons) ? problem.optionReasons : [];
    const chosenReason = (!isCorrect && reasons[chosenIdx]) ? String(reasons[chosenIdx]) : '';
    const misconceptionHtml = chosenReason
      ? `<div class="misconception-box"><strong>🔍 내가 고른 ${escapeHtml(chosenLetter)}번 보기 오개념 진단</strong><p>${escapeHtml(chosenReason)}</p></div>`
      : '';
    const otherTraps = reasons
      .map((reason, idx) => ({ reason: String(reason || ''), idx }))
      .filter(item => item.reason && item.idx !== problem.answerIndex && !(!isCorrect && item.idx === chosenIdx));
    const trapDetailsHtml = otherTraps.length > 0
      ? `<details class="trap-details"><summary>함정 보기별 자주 하는 실수 보기 (${otherTraps.length}건)</summary><ul class="trap-list">${otherTraps.map(item => `<li><span class="trap-letter">${escapeHtml(String.fromCharCode(65 + item.idx))}</span><span>${escapeHtml(item.reason)}</span></li>`).join('')}</ul></details>`
      : '';
    const stepsHtml = problem.steps
      .map((s, idx) => `<div class="step-item"><span class="step-num">STEP ${idx + 1}</span>${escapeHtml(s)}</div>`)
      .join('');

    const feedbackSpeakBtnHtml = isSpeechSupported()
      ? '<button type="button" class="tts-btn" id="speak-feedback-btn" aria-pressed="false">🔊 해설 듣기</button>'
      : '';
    const savedNote = getStudyNote(problem.templateId);
    const feedbackEl = $('feedback');
    feedbackEl.className = 'feedback show';
    feedbackEl.innerHTML = `
      <div class="feedback-header ${isCorrect ? 'is-correct' : 'is-wrong'}">
        <span>${isCorrect ? '🎉 정답이야! 정확하게 풀었어.' : `🌱 아쉽지만 오답이야. 정답은 ${escapeHtml(correctLetter)}번이야!`}</span>
        <div class="feedback-header-actions">
          <button type="button" class="tts-btn" id="copy-solution-btn">📋 풀이 복사</button>
          ${feedbackSpeakBtnHtml}
        </div>
      </div>
      ${compareHtml}
      ${misconceptionHtml}
      <div class="solution-steps">${stepsHtml}</div>
      ${trapDetailsHtml}
      <div class="std-summary-box">
        <strong>📌 한국 교육과정 성취기준 ${escapeHtml(problem.standardCode)}</strong><br>
        ${escapeHtml(problem.standardName)}<br>
        <span class="std-summary-tip">💡 같은 유형을 숫자를 바꿔 한 번 더 풀어보면 개념이 완벽히 내 것이 돼!</span>
      </div>
      <div class="study-note-box">
        <div class="study-note-head">
          <strong>📝 나만의 한 줄 메모 (${escapeHtml(problem.templateId)})</strong>
          <span class="study-note-count" id="study-note-count">${savedNote.length} / ${STUDY_NOTE_MAX_LEN}</span>
        </div>
        <textarea class="study-note-input" id="study-note-input" rows="2" maxlength="${STUDY_NOTE_MAX_LEN}" placeholder="실수한 이유나 꼭 기억할 공식 요령을 한 줄로 남겨 보세요" aria-label="이 유형 나만의 메모">${escapeHtml(savedNote)}</textarea>
        <div class="study-note-actions">
          <button type="button" class="small-action-btn primary-lite" id="study-note-save-btn">메모 저장</button>
          <button type="button" class="small-action-btn" id="study-note-clear-btn"${savedNote ? '' : ' hidden'}>삭제</button>
        </div>
      </div>
    `;
    const noteInput = $('study-note-input');
    const noteCount = $('study-note-count');
    const noteSaveBtn = $('study-note-save-btn');
    const noteClearBtn = $('study-note-clear-btn');
    if (noteInput && noteCount) {
      noteInput.oninput = () => {
        noteCount.textContent = `${noteInput.value.length} / ${STUDY_NOTE_MAX_LEN}`;
      };
    }
    if (noteSaveBtn && noteInput) {
      noteSaveBtn.onclick = () => {
        const res = saveStudyNote(problem.templateId, noteInput.value);
        noteInput.value = res.text;
        if (noteCount) noteCount.textContent = `${res.text.length} / ${STUDY_NOTE_MAX_LEN}`;
        if (noteClearBtn) noteClearBtn.hidden = !res.saved;
        renderCurriculumBankView();
        renderHistoryView();
        toast(res.saved ? '이 유형의 나만의 메모를 저장했어요 📝' : '메모를 삭제했어요');
      };
    }
    if (noteClearBtn && noteInput) {
      noteClearBtn.onclick = () => {
        saveStudyNote(problem.templateId, '');
        noteInput.value = '';
        if (noteCount) noteCount.textContent = `0 / ${STUDY_NOTE_MAX_LEN}`;
        noteClearBtn.hidden = true;
        renderCurriculumBankView();
        renderHistoryView();
        toast('메모를 삭제했어요');
      };
    }
    const copyBtn = $('copy-solution-btn');
    if (copyBtn) {
      copyBtn.onclick = () => {
        const text = buildSolutionCopyText(problem, chosenIdx);
        copyTextToClipboard(text).then(ok => {
          toast(ok
            ? '문제와 3단계 풀이를 클립보드에 복사했어요 📋'
            : '클립보드 복사를 지원하지 않는 환경이에요');
        });
      };
    }
    const speakFeedbackBtn = $('speak-feedback-btn');
    if (speakFeedbackBtn) {
      speakFeedbackBtn.onclick = () => {
        toggleSpeech('feedback', buildFeedbackSpeechText(problem, chosenIdx));
      };
    }
    syncSpeechButtons();
  }

  // ---------------------------------------------------------------------------
  // 4. 정답 제출 및 변형 문제 생성 핸들러
  // ---------------------------------------------------------------------------
  function handleCheckAnswer() {
    if (selectedOption === null || isAnswered) return;

    const isCorrect = selectedOption === currentProblem.answerIndex;
    if (retryModeEnabled && !isCorrect && eliminatedWrongIdx === null) {
      eliminatedWrongIdx = selectedOption;
      usedSecondChance = true;
      selectedOption = null;

      const optionButtons = document.querySelectorAll('#options .option');
      const wrongBtn = optionButtons[eliminatedWrongIdx];
      if (wrongBtn) {
        wrongBtn.disabled = true;
        wrongBtn.classList.remove('selected');
        wrongBtn.classList.add('wrong');
      }

      $('check-btn').disabled = true;
      $('check-btn').textContent = '다시 정답 확인';

      const nudgeBox = $('retry-nudge-box');
      if (nudgeBox) {
        const chosenLetter = String.fromCharCode(65 + eliminatedWrongIdx);
        const reasons = Array.isArray(currentProblem.optionReasons) ? currentProblem.optionReasons : [];
        const clueText = reasons[eliminatedWrongIdx]
          ? `오개념 단서: ${reasons[eliminatedWrongIdx]}`
          : `개념 힌트: ${currentProblem.hint}`;
        nudgeBox.hidden = false;
        nudgeBox.innerHTML = `
          <span class="retry-nudge-title">💡 ${escapeHtml(chosenLetter)}번은 정답이 아니에요. 한 번 더 생각해 볼까요?</span>
          <p class="retry-nudge-text">${escapeHtml(clueText)}</p>
          <div class="retry-nudge-actions">
            <button type="button" class="small-action-btn" id="reveal-answer-btn">정답·해설 바로 보기</button>
          </div>
        `;
        const revealBtn = $('reveal-answer-btn');
        if (revealBtn) {
          revealBtn.onclick = () => {
            finalizeAnswer(eliminatedWrongIdx);
          };
        }
      }

      toast('한 번 더 생각해 보세요! 다른 보기를 고르거나 해설을 바로 볼 수 있어요 💡');
      return;
    }

    finalizeAnswer(selectedOption);
  }

  function finalizeAnswer(finalChoice) {
    if (isAnswered) return;
    const nudgeBox = $('retry-nudge-box');
    if (nudgeBox) {
      nudgeBox.hidden = true;
      nudgeBox.innerHTML = '';
    }

    const isolated = isSimulatorIsolated();
    if (isolated) {
      isAnswered = true;
      showSolutionFeedback(currentProblem, finalChoice);
      $('check-btn').disabled = true;
      $('check-btn').textContent = '테스트 모드 확인 완료 (미저장)';
      toast('시뮬레이터 모드에서는 실제 학습 기록에 저장되지 않아요 🧪');
      return;
    }

    const dKey = formatDateKey(getActiveDate());
    const dayIdx = getDayIndexOfWeek(getActiveDate());
    const isCorrect = finalChoice === currentProblem.answerIndex;

    // 1) 오늘의 공식 문제(variant === 0, customTemplateId === null)인 경우 일일 학습 완료 기록
    if (currentVariant === 0 && !customTemplateId) {
      const activeDiff = normalizeDifficulty(currentProblem.difficultyLevel || currentDifficulty);
      const historyKey = getOfficialHistoryKey(level, dKey, activeDiff);
      history[historyKey] = {
        choice: finalChoice,
        answerIndex: currentProblem.answerIndex,
        isCorrect,
        templateId: currentProblem.templateId,
        difficultyLevel: activeDiff,
        dateKey: dKey
      };
      safeSetStorage('hs_history', JSON.stringify(history));

      const wkKey = `${getMondayWeekKey(getActiveDate())}_${level}`;
      progress[wkKey] = progress[wkKey] || [];
      if (!progress[wkKey].includes(dayIdx)) {
        progress[wkKey].push(dayIdx);
      }
      safeSetStorage('hs_progress', JSON.stringify(progress));
    } else {
      // 변형 문제 연습 횟수 증가
      variationSolvedCount++;
      safeSetStorage('hs_variation_count', String(variationSolvedCount));
    }

    // 2) 오답노트 재도전 성공 시 원본 미해결 오답을 복습 완료 상태로 전환
    let resolvedWrongEntry = false;
    if (isCorrect && activeRetryLogId) {
      const targetEntry = practiceLog.find(
        entry => entry && entry.id === activeRetryLogId && !entry.isCorrect
      );
      if (targetEntry && !targetEntry.resolved) {
        targetEntry.resolved = true;
        targetEntry.resolvedAt = new Date().toISOString();
        targetEntry.resolvedDateKey = dKey;
        resolvedWrongEntry = true;
      }
      activeRetryLogId = null;
    }

    // 3) 상세 풀이 로그(오답노트 및 학습 이력용) 저장
    practiceLog.unshift({
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      dateKey: dKey,
      timestamp: new Date().toISOString(),
      level,
      levelName: currentProblem.levelName,
      templateId: currentProblem.templateId,
      standardCode: currentProblem.standardCode,
      unit: currentProblem.unit,
      difficultyLevel: currentProblem.difficultyLevel || currentDifficulty,
      difficulty: currentProblem.difficulty,
      variant: currentVariant,
      question: currentProblem.question,
      selectedText: currentProblem.options[finalChoice],
      correctText: currentProblem.options[currentProblem.answerIndex],
      selectedReason: (!isCorrect && Array.isArray(currentProblem.optionReasons) && currentProblem.optionReasons[finalChoice])
        ? currentProblem.optionReasons[finalChoice]
        : '',
      isCorrect,
      hintUsed: currentHintUsed,
      secondChance: usedSecondChance
    });
    if (practiceLog.length > MAX_PRACTICE_LOG_ITEMS) practiceLog = practiceLog.slice(0, MAX_PRACTICE_LOG_ITEMS);
    safeSetStorage('hs_practice_log', JSON.stringify(practiceLog));
    requestStoragePersistenceIfNeeded();

    isAnswered = true;
    showSolutionFeedback(currentProblem, finalChoice);
    const feedbackEl = $('feedback');
    if (feedbackEl && typeof feedbackEl.scrollIntoView === 'function') {
      feedbackEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    $('check-btn').disabled = true;
    $('check-btn').textContent = (currentVariant === 0 && !customTemplateId)
      ? '오늘 공식 학습 완료 ✓'
      : '변형 문제 확인 완료 ✓';

    // 상단 연속 학습 및 주간 스탬프 즉시 갱신
    const wkKey = `${getMondayWeekKey(getActiveDate())}_${level}`;
    const doneDays = progress[wkKey] || [];
    $('progress-text').textContent = `${doneDays.length} / 7일`;
    $('progress-bar').style.width = `${(doneDays.length / 7) * 100}%`;
    $('streak').textContent = `✦ 연속 학습 ${calcStreak()}일`;

    // 요일 스탬프 갱신
    const chips = document.querySelectorAll('#week-days-grid .day-chip');
    if (chips[dayIdx] && doneDays.includes(dayIdx)) {
      chips[dayIdx].classList.add('done');
      const dot = chips[dayIdx].querySelector('.day-dot');
      if (dot) dot.textContent = '✓';
    }

    updateLevelTabIndicators(dKey, currentProblem.difficultyLevel || currentDifficulty);
    renderHistoryView();
    toast(
      resolvedWrongEntry
        ? '오답 복습 완료! 해당 오답이 복습 완료로 정리되었어요 ✓'
        : (isCorrect && usedSecondChance
            ? '두 번째 시도에 스스로 풀어냈어요! 👏'
            : (isCorrect ? '정답입니다! 훌륭해요 🎯' : '해설을 읽고 변형 문제로 복습해 보세요 💪'))
    );
  }

  function generateNewVariation() {
    currentVariant += 1;
    renderHomeView();
    $('question-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    toast(`숫자와 조건을 바꾼 변형 문제 #${currentVariant + 1} 출제!`);
  }

  // ---------------------------------------------------------------------------
  // 5. 탭 2: 한국 교육과정 문제은행 브라우저 렌더링
  // ---------------------------------------------------------------------------
  function renderCurriculumBankView() {
    const container = $('bank-list');
    if (!container) return;

    document.querySelectorAll('.filter-chip[data-bank-filter]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.bankFilter === bankFilter);
    });

    let templates = bankFilter === 'all'
      ? HaruProblemBank.getAllTemplates()
      : HaruProblemBank.getAllTemplates(bankFilter).map(t => ({
          ...t,
          level: bankFilter,
          levelName: HaruProblemBank.CURRICULUM_PACKS[bankFilter].level
        }));

    // 검색어 필터링 적용 (단원명, 성취기준 코드, 내용, 공식 등)
    if (bankSearchQuery.trim()) {
      const q = bankSearchQuery.trim().toLowerCase();
      templates = templates.filter(t =>
        (t.unit && t.unit.toLowerCase().includes(q)) ||
        (t.standardCode && t.standardCode.toLowerCase().includes(q)) ||
        (t.standardName && t.standardName.toLowerCase().includes(q)) ||
        (t.sourceRef && t.sourceRef.toLowerCase().includes(q)) ||
        (t.levelName && t.levelName.toLowerCase().includes(q)) ||
        (t.formula && t.formula.toLowerCase().includes(q)) ||
        getStudyNote(t.id).toLowerCase().includes(q)
      );
    }

    const countInfo = $('bank-count-info');
    if (countInfo) {
      countInfo.textContent = bankSearchQuery.trim()
        ? `검색 결과: 총 ${templates.length}개 유형 발견`
        : `현재 필터: 총 ${templates.length}개 유형 탐색 가능`;
    }

    if (templates.length === 0) {
      container.innerHTML = `
        <div class="bank-card" style="text-align:center;padding:32px 16px;color:var(--muted)">
          검색 조건에 맞는 문제 유형을 찾을 수 없습니다.<br>다른 키워드나 필터를 선택해 보세요.
        </div>
      `;
      return;
    }

    container.innerHTML = templates
      .map(t => {
        const noteText = getStudyNote(t.id);
        const notePreviewHtml = noteText
          ? `<div class="study-note-preview"><strong>📝 내 메모</strong><span>${escapeHtml(noteText)}</span></div>`
          : '';
        return `
        <div class="bank-card">
          <div class="bank-card-top">
            <span class="std-badge">${escapeHtml(t.standardCode)}</span>
            <span class="unit-badge">${escapeHtml(t.levelName)} · ${escapeHtml(t.unit)}</span>
            <span class="diff-badge">${escapeHtml(t.difficulty)}</span>
          </div>
          <h4>${escapeHtml(t.standardName)}</h4>
          <p>
            <strong>핵심 공식:</strong> <code>${escapeHtml(t.formula)}</code><br>
            <strong>참고 자료:</strong> ${escapeHtml(t.sourceRef)}
          </p>
          ${notePreviewHtml}
          <div class="bank-card-actions">
            <button type="button" class="small-action-btn primary-lite" data-action="solve-template" data-level="${escapeHtml(t.level)}" data-id="${escapeHtml(t.id)}" data-day="${escapeHtml(t.dayIndex)}">
              ✏️ 이 유형 문제 풀기
            </button>
            <button type="button" class="small-action-btn" data-action="mutate-template" data-level="${escapeHtml(t.level)}" data-id="${escapeHtml(t.id)}" data-day="${escapeHtml(t.dayIndex)}">
              🎲 새 변수로 변형 출제
            </button>
          </div>
        </div>
      `;
      })
      .join('');

    container.querySelectorAll('button[data-action]').forEach(btn => {
      btn.onclick = () => {
        const targetLevel = btn.dataset.level;
        const tId = btn.dataset.id;
        const action = btn.dataset.action;

        level = targetLevel;
        safeSetStorage('hs_level', level);
        customTemplateId = tId;
        activeRetryLogId = null;
        currentVariant = action === 'mutate-template' ? Math.floor(Math.random() * 50) + 1 : 0;

        setTab('home');
        renderAll();
        toast(`${tId} 유형 문제를 불러왔어!`);
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 6. 탭 3: 학습 기록 & 오답노트 렌더링
  // ---------------------------------------------------------------------------
  function renderHistoryView() {
    const totalDaily = Object.values(history).filter(v => v !== null && v !== undefined).length;
    const totalLogged = practiceLog.length;
    const correctLogged = practiceLog.filter(item => item.isCorrect).length;
    const accuracy = totalLogged > 0 ? Math.round((correctLogged / totalLogged) * 100) : 0;
    const unresolvedWrongCount = practiceLog.filter(item => !item.isCorrect && !item.resolved).length;
    const resolvedWrongCount = practiceLog.filter(item => !item.isCorrect && Boolean(item.resolved)).length;

    $('stat-streak').textContent = `${calcStreak()}일`;
    $('stat-daily').textContent = `${totalDaily}회`;
    $('stat-variation').textContent = `${variationSolvedCount}회`;
    $('stat-accuracy').textContent = `${accuracy}%`;

    const allFilterBtn = $('history-filter-all');
    const wrongFilterBtn = $('history-filter-wrong');
    const resolvedFilterBtn = $('history-filter-resolved');
    if (allFilterBtn) allFilterBtn.textContent = `전체 풀이 기록 (${totalLogged})`;
    if (wrongFilterBtn) wrongFilterBtn.textContent = `미해결 오답 (${unresolvedWrongCount})`;
    if (resolvedFilterBtn) resolvedFilterBtn.textContent = `복습 완료 (${resolvedWrongCount})`;

    document.querySelectorAll('.filter-chip[data-history-filter]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.historyFilter === historyFilter);
    });

    const listEl = $('history-list');
    let filtered = practiceLog;
    if (historyFilter === 'wrong') {
      filtered = practiceLog.filter(item => !item.isCorrect && !item.resolved);
    } else if (historyFilter === 'resolved') {
      filtered = practiceLog.filter(item => !item.isCorrect && Boolean(item.resolved));
    }

    if (filtered.length === 0) {
      let emptyMsg = '아직 풀이 기록이 없어요. 오늘의 문제를 풀어 첫 기록을 남겨 보세요!';
      if (historyFilter === 'wrong') {
        emptyMsg = resolvedWrongCount > 0
          ? '🎉 미해결 오답이 모두 정리되었어요! 복습 완료 탭에서 정복한 문제를 확인할 수 있어요.'
          : '🎉 아직 기록된 미해결 오답이 없어요! 문제를 풀고 틀린 문제가 생기면 이곳에서 변형 문제로 복습할 수 있어요.';
      } else if (historyFilter === 'resolved') {
        emptyMsg = '아직 복습 완료된 오답이 없어요. 미해결 오답에서 숫자 바꾼 유사 문제에 성공하면 이곳에 기록돼요.';
      }
      listEl.innerHTML = `
        <div class="history-item" style="text-align:center;color:var(--muted);padding:28px 16px">
          ${emptyMsg}
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map(item => {
        const diffTag = item.difficultyLevel ? ` [${escapeHtml(normalizeDifficulty(item.difficultyLevel))}]` : '';
        const isResolved = !item.isCorrect && Boolean(item.resolved);
        const statusClass = item.isCorrect ? 'ok' : (isResolved ? 'resolved' : 'no');
        const statusLabel = item.isCorrect ? '정답 ✓' : (isResolved ? '복습 완료 ✓' : '오답 ✗');
        const hintBadge = typeof item.hintUsed === 'boolean'
          ? `<span class="meta-pill ${item.hintUsed ? 'hint-used' : 'self-solved'}">${item.hintUsed ? '힌트 참고' : '자력 풀이'}</span>`
          : '';
        const secondChanceBadge = item.secondChance && item.isCorrect
          ? '<span class="meta-pill self-solved">2차 자력 해결</span>'
          : '';
        const resolvedNote = isResolved && item.resolvedDateKey
          ? ` · ${escapeHtml(item.resolvedDateKey)} 재도전 완료`
          : '';
        const retryLabel = (!item.isCorrect && !isResolved)
          ? '🔄 숫자 바꿔 오답 다시 도전'
          : '🔄 숫자 바꿔 유사 문제 연습';
        const noteText = getStudyNote(item.templateId);
        const notePreviewHtml = noteText
          ? `<div class="study-note-preview"><strong>📝 내 메모</strong><span>${escapeHtml(noteText)}</span></div>`
          : '';
        return `
        <div class="history-item${isResolved ? ' is-resolved' : ''}">
          <div class="history-item-head">
            <span>${escapeHtml(item.dateKey)} · <strong>${escapeHtml(item.standardCode)}</strong> ${escapeHtml(item.unit)}${diffTag}</span>
            <span class="history-pills">
              ${secondChanceBadge}
              ${hintBadge}
              <span class="status-pill ${statusClass}">
                ${statusLabel}
              </span>
            </span>
          </div>
          <div class="history-q">${escapeHtml(item.question)}</div>
          <div class="history-item-meta">
            내 선택: <strong>${escapeHtml(item.selectedText)}</strong>
            ${!item.isCorrect ? ` | 정답: <strong style="color:var(--correct-ink)">${escapeHtml(item.correctText)}</strong>` : ''}${resolvedNote}
          </div>
          <div class="history-item-actions">
            <button type="button" class="small-action-btn" data-retry-log-id="${escapeHtml(item.id || '')}" data-retry-unresolved="${(!item.isCorrect && !isResolved) ? 'true' : 'false'}" data-retry-level="${escapeHtml(item.level || '')}" data-retry-id="${escapeHtml(item.templateId || '')}" data-retry-diff="${escapeHtml(item.difficultyLevel || '')}">
              ${retryLabel}
            </button>
            ${item.id ? `<button type="button" class="history-delete-btn" data-delete-log-id="${escapeHtml(item.id)}" aria-label="이 풀이 기록 삭제">삭제</button>` : ''}
          </div>
          ${!item.isCorrect && item.selectedReason ? `<div class="history-reason">🔍 실수 원인: ${escapeHtml(item.selectedReason)}</div>` : ''}
          ${notePreviewHtml}
        </div>
      `;
      })
      .join('');

    listEl.querySelectorAll('button[data-retry-id]').forEach(btn => {
      btn.onclick = () => {
        const retryLevel = btn.dataset.retryLevel;
        if (retryLevel && HaruProblemBank.CURRICULUM_PACKS[retryLevel]) {
          level = retryLevel;
          safeSetStorage('hs_level', level);
        }
        if (btn.dataset.retryDiff) {
          currentDifficulty = normalizeDifficulty(btn.dataset.retryDiff);
          safeSetStorage('hs_difficulty', currentDifficulty);
        }
        activeRetryLogId = (btn.dataset.retryUnresolved === 'true' && btn.dataset.retryLogId)
          ? btn.dataset.retryLogId
          : null;
        customTemplateId = btn.dataset.retryId;
        currentVariant = Math.floor(Math.random() * 90) + 1;
        setTab('home');
        renderAll();
        toast(activeRetryLogId ? '오답 복습용 숫자 변형 문제를 생성했어!' : '유사한 숫자 변형 문제를 생성했어!');
      };
    });

    listEl.querySelectorAll('button[data-delete-log-id]').forEach(btn => {
      btn.onclick = () => {
        const deleteId = btn.dataset.deleteLogId;
        if (!deleteId) return;
        practiceLog = practiceLog.filter(entry => entry && entry.id !== deleteId);
        safeSetStorage('hs_practice_log', JSON.stringify(practiceLog));
        if (activeRetryLogId === deleteId) {
          activeRetryLogId = null;
        }
        renderHistoryView();
        toast('풀이 기록을 삭제했어요');
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 7. 탭 4: 설정 및 PWA/모바일 환경 제어
  // ---------------------------------------------------------------------------
  function showUpdateBanner(worker) {
    waitingWorker = worker || waitingWorker;
    const banner = $('update-banner');
    if (banner) banner.hidden = false;

    const applyBtn = $('update-apply-btn');
    if (applyBtn) {
      applyBtn.disabled = false;
      applyBtn.textContent = '지금 업데이트';
    }
    renderSettingsView();
  }

  function hideUpdateBanner() {
    const banner = $('update-banner');
    if (banner) banner.hidden = true;
  }

  function applyPendingUpdate() {
    const worker = waitingWorker || (swRegistration && swRegistration.waiting);
    if (!worker) {
      hideUpdateBanner();
      toast('현재 최신 버전을 사용 중이에요.');
      return;
    }
    updateRequestedByUser = true;
    const applyBtn = $('update-apply-btn');
    if (applyBtn) {
      applyBtn.disabled = true;
      applyBtn.textContent = '업데이트 적용 중…';
    }
    worker.postMessage({ type: 'SKIP_WAITING' });
  }

  function bindServiceWorkerLifecycle(reg) {
    swRegistration = reg;
    if (reg.waiting) {
      showUpdateBanner(reg.waiting);
    }

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;

      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed') {
          if (navigator.serviceWorker.controller) {
            showUpdateBanner(installing);
          } else {
            renderSettingsView();
            toast('오프라인 학습 캐시 준비가 완료되었어요 ✓');
          }
        } else if (installing.state === 'activated') {
          renderSettingsView();
        }
      });
    });
  }

  async function checkForAppUpdate() {
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) {
      toast('현재 환경에서는 오프라인 캐시 업데이트를 지원하지 않아요.');
      return;
    }
    if (!navigator.onLine) {
      toast('오프라인 상태에서는 새 버전을 확인할 수 없어요.');
      return;
    }
    if (waitingWorker || (swRegistration && swRegistration.waiting)) {
      applyPendingUpdate();
      return;
    }
    if (!swRegistration) {
      toast('오프라인 캐시가 아직 초기화 중이에요. 잠시 후 다시 시도해 주세요.');
      return;
    }

    const checkBtn = $('sw-check-update-btn');
    if (checkBtn) {
      checkBtn.disabled = true;
      checkBtn.textContent = '🔄 업데이트 확인 중…';
    }

    try {
      lastUpdateCheckAt = Date.now();
      await swRegistration.update();
      if (swRegistration.waiting) {
        showUpdateBanner(swRegistration.waiting);
        toast('새 버전이 준비되어 상단 안내를 표시했어요.');
      } else if (swRegistration.installing) {
        toast('새 버전을 백그라운드에서 내려받고 있어요…');
      } else {
        toast('현재 최신 버전을 사용 중이에요 ✓');
      }
    } catch (_) {
      toast('업데이트 확인 중 문제가 발생했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      renderSettingsView();
    }
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) {
      return;
    }

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateRequestedByUser && !isRefreshingForUpdate) {
        isRefreshingForUpdate = true;
        window.location.reload();
        return;
      }
      waitingWorker = null;
      hideUpdateBanner();
      renderSettingsView();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then(reg => {
          bindServiceWorkerLifecycle(reg);
          renderSettingsView();
        })
        .catch(() => {
          renderSettingsView();
        });
    });
  }

  function renderSettingsView() {
    $('level-select').value = level;
    const themeSelect = $('theme-select');
    if (themeSelect) themeSelect.value = themePreference;
    const retryModeSelect = $('retry-mode-select');
    if (retryModeSelect) retryModeSelect.value = retryModeEnabled ? 'on' : 'off';
    const swStatus = $('sw-status');
    const netBadge = $('net-status-badge');
    const checkBtn = $('sw-check-update-btn');
    const hasPendingUpdate = Boolean(waitingWorker || (swRegistration && swRegistration.waiting));
    const swSupported = 'serviceWorker' in navigator && location.protocol.startsWith('http');

    if (netBadge) {
      netBadge.classList.remove('is-offline', 'is-update');
      if (!navigator.onLine) {
        netBadge.textContent = '오프라인';
        netBadge.classList.add('is-offline');
      } else if (hasPendingUpdate) {
        netBadge.textContent = '업데이트 대기';
        netBadge.classList.add('is-update');
      } else {
        netBadge.textContent = '온라인';
      }
    }

    if (swStatus) {
      if (!('serviceWorker' in navigator)) {
        swStatus.textContent = '현재 브라우저 환경에서 Service Worker 미지원';
      } else if (!location.protocol.startsWith('http')) {
        swStatus.textContent = '로컬 파일 환경(HTTP/HTTPS 접속 시 오프라인 캐시 활성화)';
      } else if (hasPendingUpdate) {
        swStatus.textContent = '새 버전이 캐시되어 적용을 기다리고 있습니다.';
      } else if (!navigator.onLine) {
        swStatus.textContent = '오프라인 모드 (캐시된 문제은행으로 학습 가능)';
      } else if (swRegistration && (swRegistration.active || navigator.serviceWorker.controller)) {
        swStatus.textContent = '오프라인 캐시 활성화됨 (최신 상태 유지 중)';
      } else {
        swStatus.textContent = '오프라인 캐시 준비 중…';
      }
    }

    if (checkBtn) {
      checkBtn.disabled = !swSupported;
      checkBtn.textContent = hasPendingUpdate
        ? '✨ 새 버전 지금 적용하기'
        : '🔄 앱 업데이트 확인';
    }

    const persistStatus = $('storage-persist-status');
    const persistBadge = $('storage-persist-badge');
    const persistBtn = $('storage-persist-btn');
    const usageSuffix = storageUsageText ? ` · 사용량 약 ${storageUsageText}` : '';

    if (persistBadge) {
      persistBadge.classList.remove('is-offline', 'is-update', 'is-warn');
      if (storagePersistenceState === 'persisted') {
        persistBadge.textContent = '보호됨';
      } else if (storagePersistenceState === 'not-persisted') {
        persistBadge.textContent = '미보호';
        persistBadge.classList.add('is-warn');
      } else if (storagePersistenceState === 'unsupported') {
        persistBadge.textContent = '미지원';
        persistBadge.classList.add('is-offline');
      } else {
        persistBadge.textContent = '확인 중';
        persistBadge.classList.add('is-offline');
      }
    }

    if (persistStatus) {
      if (storagePersistenceState === 'persisted') {
        persistStatus.textContent = `영속 저장 보호 활성화됨 (자동 삭제 방지)${usageSuffix}`;
      } else if (storagePersistenceState === 'not-persisted') {
        persistStatus.textContent = `저장 공간 부족 시 브라우저가 데이터를 정리할 수 있어요. 보호 요청 또는 주기적 백업을 권장해요.${usageSuffix}`;
      } else if (storagePersistenceState === 'unsupported') {
        persistStatus.textContent = `이 브라우저는 영속 보호 API를 지원하지 않아요. 주기적인 JSON 백업을 권장해요.${usageSuffix}`;
      } else {
        persistStatus.textContent = '저장소 보호 상태 확인 중…';
      }
    }

    if (persistBtn) {
      const canRequest = storagePersistenceState === 'not-persisted'
        && typeof navigator !== 'undefined'
        && navigator.storage
        && typeof navigator.storage.persist === 'function';
      persistBtn.hidden = !canRequest;
    }
  }

  function closeActiveDialog(result = false) {
    const resolve = activeDialogResolve;
    const trigger = activeDialogTrigger;
    activeDialogResolve = null;
    activeDialogTrigger = null;
    const dialogEl = $('app-dialog');
    if (dialogEl) {
      if (dialogEl.open && typeof dialogEl.close === 'function') {
        try { dialogEl.close(result ? 'confirm' : 'cancel'); } catch (_) {}
      }
      dialogEl.onclose = null;
      dialogEl.oncancel = null;
      dialogEl.onclick = null;
    }
    const confirmBtn = $('app-dialog-confirm');
    const cancelBtn = $('app-dialog-cancel');
    if (confirmBtn) confirmBtn.onclick = null;
    if (cancelBtn) cancelBtn.onclick = null;
    if (trigger && typeof trigger.focus === 'function') {
      try { trigger.focus(); } catch (_) {}
    }
    if (typeof resolve === 'function') resolve(Boolean(result));
  }

  function showAppDialog({
    title = '',
    body = '',
    items = [],
    confirmLabel = '확인',
    cancelLabel = '취소',
    showCancel = true,
    danger = false
  } = {}) {
    const fallbackText = () => {
      const parts = [];
      if (title) parts.push(title);
      if (body) parts.push(body);
      if (Array.isArray(items) && items.length > 0) {
        parts.push(items.map(item => `• ${item}`).join('\n'));
      }
      const msg = parts.join('\n\n');
      if (showCancel) {
        return Promise.resolve(typeof confirm === 'function' ? Boolean(confirm(msg)) : false);
      }
      if (typeof alert === 'function') alert(msg);
      return Promise.resolve(true);
    };

    const dialogEl = $('app-dialog');
    const titleEl = $('app-dialog-title');
    const bodyEl = $('app-dialog-body');
    const confirmBtn = $('app-dialog-confirm');
    const cancelBtn = $('app-dialog-cancel');

    const supported = dialogEl
      && titleEl
      && bodyEl
      && confirmBtn
      && cancelBtn
      && typeof dialogEl.showModal === 'function'
      && typeof dialogEl.close === 'function';

    if (!supported) {
      return fallbackText();
    }

    if (activeDialogResolve || dialogEl.open) {
      closeActiveDialog(false);
    }

    activeDialogTrigger = (typeof document !== 'undefined' && document.activeElement) ? document.activeElement : null;
    titleEl.textContent = title;
    bodyEl.innerHTML = '';
    if (body) {
      const p = document.createElement('p');
      p.textContent = body;
      bodyEl.appendChild(p);
    }
    if (Array.isArray(items) && items.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'app-dialog-list';
      items.forEach(text => {
        const li = document.createElement('li');
        li.textContent = text;
        ul.appendChild(li);
      });
      bodyEl.appendChild(ul);
    }

    confirmBtn.textContent = confirmLabel;
    confirmBtn.classList.toggle('is-danger', Boolean(danger));
    cancelBtn.textContent = cancelLabel;
    cancelBtn.hidden = !showCancel;

    return new Promise(resolve => {
      activeDialogResolve = resolve;
      let settled = false;

      const finish = confirmed => {
        if (settled) return;
        settled = true;
        closeActiveDialog(confirmed);
      };

      confirmBtn.onclick = () => {
        try {
          dialogEl.returnValue = 'confirm';
          dialogEl.close('confirm');
        } catch (_) {
          finish(true);
        }
        if (!dialogEl.open) finish(true);
      };

      cancelBtn.onclick = () => {
        try {
          dialogEl.returnValue = 'cancel';
          dialogEl.close('cancel');
        } catch (_) {
          finish(false);
        }
        if (!dialogEl.open) finish(false);
      };

      dialogEl.onclick = e => {
        if (e && e.target === dialogEl) {
          try {
            dialogEl.returnValue = 'cancel';
            dialogEl.close('cancel');
          } catch (_) {
            finish(false);
          }
          if (!dialogEl.open) finish(false);
        }
      };

      dialogEl.oncancel = e => {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        try {
          dialogEl.returnValue = 'cancel';
          dialogEl.close('cancel');
        } catch (_) {
          finish(false);
        }
        if (!dialogEl.open) finish(false);
      };

      dialogEl.onclose = () => {
        finish(dialogEl.returnValue === 'confirm');
      };

      try {
        dialogEl.returnValue = '';
        dialogEl.showModal();
        if (showCancel && typeof cancelBtn.focus === 'function' && danger) {
          cancelBtn.focus();
        } else if (typeof confirmBtn.focus === 'function') {
          confirmBtn.focus();
        }
      } catch (_) {
        activeDialogResolve = null;
        activeDialogTrigger = null;
        dialogEl.onclose = null;
        dialogEl.oncancel = null;
        dialogEl.onclick = null;
        confirmBtn.onclick = null;
        cancelBtn.onclick = null;
        fallbackText().then(resolve);
      }
    });
  }

  function syncHistoryState(method, tabName) {
    try {
      if (typeof window !== 'undefined' && window.history && typeof window.history[method] === 'function') {
        window.history[method]({ hsTab: tabName }, '');
      }
    } catch (_) {}
  }

  function setTab(tabName, options = {}) {
    const normalizedTab = VALID_TABS.has(tabName) ? tabName : 'home';
    const prevTab = activeTab;
    stopSpeech();
    activeTab = normalizedTab;
    ['home', 'curriculum', 'history', 'settings'].forEach(t => {
      const view = $(`view-${t}`);
      const nav = $(`nav-${t}`);
      if (view) view.classList.toggle('active', t === normalizedTab);
      if (nav) {
        const isCurrent = t === normalizedTab;
        nav.classList.toggle('active', isCurrent);
        if (isCurrent) {
          nav.setAttribute('aria-current', 'page');
        } else {
          nav.removeAttribute('aria-current');
        }
      }
    });
    const appShell = typeof document.querySelector === 'function' ? document.querySelector('.app-shell') : null;
    if (appShell) {
      if (typeof appShell.scrollTo === 'function') {
        appShell.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        appShell.scrollTop = 0;
      }
    }
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    updateDocumentTitle();
    if (options.pushHistory !== false && prevTab !== normalizedTab) {
      syncHistoryState('pushState', normalizedTab);
    }
  }

  function buildEmergencyFallbackProblem(params = {}) {
    const fallbackLevel = (params.level && HaruProblemBank && HaruProblemBank.CURRICULUM_PACKS && HaruProblemBank.CURRICULUM_PACKS[params.level])
      ? params.level
      : 'middle';
    const pack = (HaruProblemBank && HaruProblemBank.CURRICULUM_PACKS && HaruProblemBank.CURRICULUM_PACKS[fallbackLevel]) || null;
    const dateKey = params.dateKey || formatDateKey(new Date());
    return {
      templateId: 'FALLBACK-01',
      level: fallbackLevel,
      levelName: pack ? pack.level : '중등 수학',
      targetGrade: pack ? pack.targetGrade : '공통 복구 문항',
      dayIndex: 0,
      unit: '일차방정식 · 복구 연습',
      standardCode: '[9수02-04]',
      standardName: '일차방정식을 풀 수 있고, 이를 활용하여 문제를 해결할 수 있다.',
      sourceRef: '내장 안전 복구 문항',
      difficulty: '★★☆ 표준 (중)',
      difficultyLevel: '중',
      conceptSummary: '양변에 같은 수를 더하거나 빼고 0이 아닌 같은 수로 나누어 x의 값을 구합니다.',
      formula: 'ax + b = c  ⇒  x = (c − b) / a',
      seedString: `FALLBACK-01::${dateKey}::중::v0`,
      variant: 0,
      dateKey,
      question: '일차방정식 2x + 3 = 11 의 해는 얼마인가요?',
      variablesInfo: { 식: '2x + 3 = 11', 해: 4 },
      options: ['3', '4', '5', '7'],
      answerIndex: 1,
      optionReasons: [
        '11에서 3을 뺀 값을 다시 확인해 보세요.',
        '',
        '상수항 3을 우변으로 이항할 때 부호를 반대로 바꾸어야 합니다.',
        '2로 나누는 마지막 단계를 빠뜨렸습니다.'
      ],
      hint: '먼저 양변에서 3을 빼서 2x의 값을 구한 뒤, 양변을 2로 나누어 보세요.',
      steps: [
        '양변에서 3을 빼면 2x = 11 − 3 = 8 입니다.',
        '양변을 2로 나누면 x = 8 ÷ 2 = 4 입니다.',
        '원래 식에 x = 4를 대입하면 2(4) + 3 = 11로 성립합니다.'
      ],
      isFallback: true
    };
  }

  function isValidGeneratedProblem(p) {
    return Boolean(
      p
      && typeof p === 'object'
      && typeof p.question === 'string'
      && p.question.trim().length > 0
      && Array.isArray(p.options)
      && p.options.length === 4
      && Number.isInteger(p.answerIndex)
      && p.answerIndex >= 0
      && p.answerIndex < 4
      && Array.isArray(p.steps)
      && p.steps.length >= 1
    );
  }

  function showDayRolloverBanner(newDateKey) {
    const banner = $('day-rollover-banner');
    const desc = $('day-rollover-desc');
    if (desc) {
      desc.textContent = newDateKey
        ? `날짜가 ${newDateKey}로 바뀌었어요. 풀이 중인 작업을 마친 뒤 오늘의 공식 문제로 전환할 수 있습니다.`
        : '날짜가 바뀌어 오늘의 공식 문제를 풀 수 있습니다.';
    }
    if (banner) banner.hidden = false;
  }

  function hideDayRolloverBanner() {
    const banner = $('day-rollover-banner');
    if (banner) banner.hidden = true;
  }

  function showErrorRecoveryBanner(message) {
    const banner = $('error-recovery-banner');
    const desc = $('error-recovery-desc');
    if (desc && message) {
      desc.textContent = message;
    }
    if (banner) banner.hidden = false;
  }

  function hideErrorRecoveryBanner() {
    const banner = $('error-recovery-banner');
    if (banner) banner.hidden = true;
  }

  function safeGenerateProblem(params) {
    try {
      const generated = HaruProblemBank.generateProblem(params);
      if (isValidGeneratedProblem(generated)) {
        return generated;
      }
      throw new Error('Invalid generated problem payload');
    } catch (_) {
      try {
        const retryParams = {
          level: (params.level && HaruProblemBank.CURRICULUM_PACKS[params.level]) ? params.level : 'middle',
          dayIdx: getDayIndexOfWeek(new Date()),
          dateKey: formatDateKey(new Date()),
          variant: 0,
          templateId: null,
          difficulty: '중'
        };
        const recovered = HaruProblemBank.generateProblem(retryParams);
        if (isValidGeneratedProblem(recovered)) {
          customTemplateId = null;
          currentVariant = 0;
          activeRetryLogId = null;
          showErrorRecoveryBanner('선택한 문항을 불러오지 못해 오늘의 기본 표준 문제로 안전하게 복구했어요.');
          return recovered;
        }
      } catch (_) {}
      showErrorRecoveryBanner('문제 생성 중 예기치 않은 오류가 발생해 내장 기본 연습 문제로 전환했어요.');
      return buildEmergencyFallbackProblem(params);
    }
  }

  function hasInProgressUnansweredAttempt() {
    return !isAnswered && (
      selectedOption !== null
      || eliminatedWrongIdx !== null
      || currentVariant > 0
      || customTemplateId !== null
      || activeRetryLogId !== null
    );
  }

  function applyDayRollover() {
    lastObservedRealDateKey = formatDateKey(new Date());
    simDateObj = null;
    isDevSimMode = false;
    currentVariant = 0;
    customTemplateId = null;
    activeRetryLogId = null;
    hideDayRolloverBanner();
    renderAll();
    toast('새로운 하루의 공식 문제가 도착했어요 ☀️');
  }

  function checkDateRollover() {
    const realTodayKey = formatDateKey(new Date());
    if (!lastObservedRealDateKey) {
      lastObservedRealDateKey = realTodayKey;
      return false;
    }
    if (realTodayKey === lastObservedRealDateKey) {
      return false;
    }
    if (isDevSimMode || simDateObj || hasInProgressUnansweredAttempt()) {
      lastObservedRealDateKey = realTodayKey;
      showDayRolloverBanner(realTodayKey);
      return true;
    }
    applyDayRollover();
    return true;
  }

  function clearMidnightRolloverTimer() {
    if (midnightRolloverTimer !== null) {
      clearTimeout(midnightRolloverTimer);
      midnightRolloverTimer = null;
    }
  }

  function scheduleMidnightRollover() {
    clearMidnightRolloverTimer();
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0);
    const delayMs = Math.min(Math.max(nextMidnight.getTime() - now.getTime(), 1000), 24 * 60 * 60 * 1000 + 2000);
    midnightRolloverTimer = setTimeout(() => {
      midnightRolloverTimer = null;
      checkDateRollover();
      scheduleMidnightRollover();
    }, delayMs);
    if (midnightRolloverTimer && typeof midnightRolloverTimer.unref === 'function') {
      midnightRolloverTimer.unref();
    }
  }

  function isSameOriginErrorEvent(e) {
    if (!e || !e.filename) return true;
    try {
      if (typeof location === 'undefined' || !location.origin || location.origin === 'null') {
        return true;
      }
      const errUrl = new URL(e.filename, location.href);
      return errUrl.origin === location.origin;
    } catch (_) {
      return true;
    }
  }

  function handleRuntimeError(detailMsg) {
    const now = Date.now();
    if (now - lastRuntimeErrorNoticeAt < RUNTIME_ERROR_COOLDOWN_MS) return;
    lastRuntimeErrorNoticeAt = now;
    showErrorRecoveryBanner(
      detailMsg || '화면 처리 중 일시적인 오류가 발생했어요. 아래 버튼으로 오늘의 공식 문제로 복구할 수 있어요.'
    );
    if (typeof document !== 'undefined' && document.getElementById('toast')) {
      toast('일시적인 오류가 발생했어요. 상단 안내에서 복구할 수 있어요.');
    }
  }

  function recoverToTodayProblem() {
    lastObservedRealDateKey = formatDateKey(new Date());
    simDateObj = null;
    isDevSimMode = false;
    currentVariant = 0;
    customTemplateId = null;
    activeRetryLogId = null;
    hideErrorRecoveryBanner();
    hideDayRolloverBanner();
    if (activeTab !== 'home') {
      setTab('home');
    }
    renderAll();
    toast('오늘의 공식 문제로 안전하게 복구했어요.');
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      t.style.display = 'none';
    }, 2400);
  }

  // ---------------------------------------------------------------------------
  // 8. 이벤트 바인딩 및 초기화
  // ---------------------------------------------------------------------------
  function initEvents() {
    // 상단 수준 전환 탭
    document.querySelectorAll('.level-tab').forEach(btn => {
      btn.onclick = () => {
        level = btn.dataset.level;
        safeSetStorage('hs_level', level);
        currentVariant = 0;
        customTemplateId = null;
        activeRetryLogId = null;
        renderAll();
        toast(`${HaruProblemBank.CURRICULUM_PACKS[level].level} 과정으로 전환했어`);
      };
    });

    const weekPrevBtn = $('week-prev-btn');
    if (weekPrevBtn) weekPrevBtn.onclick = () => shiftActiveWeek(-1);

    const weekNextBtn = $('week-next-btn');
    if (weekNextBtn) weekNextBtn.onclick = () => shiftActiveWeek(1);

    // 힌트 토글
    $('hint-btn').onclick = () => {
      const isNowShown = $('hint-box').classList.toggle('show');
      if (isNowShown && !isAnswered) {
        currentHintUsed = true;
      }
    };

    const speakQuestionBtn = $('speak-question-btn');
    if (speakQuestionBtn) {
      speakQuestionBtn.onclick = () => {
        if (currentProblem) {
          toggleSpeech('question', buildQuestionSpeechText(currentProblem));
        }
      };
    }

    // 난이도 선택 칩 이벤트
    const diffSelector = $('diff-selector');
    if (diffSelector) {
      diffSelector.querySelectorAll('.diff-chip').forEach(btn => {
        btn.onclick = () => {
          const newDiff = normalizeDifficulty(btn.dataset.diff);
          if (currentDifficulty !== newDiff) {
            currentDifficulty = newDiff;
            safeSetStorage('hs_difficulty', currentDifficulty);
            activeRetryLogId = null;
            renderHomeView();
            toast(`난이도를 [${newDiff}]으로 변경하여 새로운 문제를 출제했어!`);
          }
        };
      });
    }

    // 정답 확인 및 숫자 변형 문제 풀기
    $('check-btn').onclick = handleCheckAnswer;
    $('mutate-btn').onclick = generateNewVariation;

    // 오늘의 공식 문제로 돌아가기 버튼 (변형 문제 풀이 중일 때)
    $('today-origin-btn').onclick = () => {
      lastObservedRealDateKey = formatDateKey(new Date());
      simDateObj = null;
      isDevSimMode = false;
      currentVariant = 0;
      customTemplateId = null;
      activeRetryLogId = null;
      hideDayRolloverBanner();
      renderAll();
      toast('오늘 날짜의 공식 문제로 돌아왔어');
    };

    // 하단 내비게이션
    $('nav-home').onclick = () => setTab('home');
    $('nav-curriculum').onclick = () => setTab('curriculum');
    $('nav-history').onclick = () => setTab('history');
    $('nav-settings').onclick = () => setTab('settings');

    // 교육과정 문제은행 필터 및 실시간 검색
    const searchInput = $('bank-search-input');
    if (searchInput) {
      searchInput.oninput = e => {
        bankSearchQuery = e.target.value;
        renderCurriculumBankView();
      };
    }

    document.querySelectorAll('.filter-chip[data-bank-filter]').forEach(btn => {
      btn.onclick = () => {
        bankFilter = btn.dataset.bankFilter;
        renderCurriculumBankView();
      };
    });

    // 기록/오답 필터
    document.querySelectorAll('.filter-chip[data-history-filter]').forEach(btn => {
      btn.onclick = () => {
        historyFilter = btn.dataset.historyFilter;
        renderHistoryView();
      };
    });

    // 개발/테스트 워크벤치 토글 및 컨트롤
    $('dev-toggle-btn').onclick = () => {
      $('dev-workbench').classList.toggle('show');
    };

    $('dev-prev-day').onclick = () => {
      const base = getActiveDate();
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1, 12, 0, 0);
      simDateObj = d;
      isDevSimMode = formatDateKey(d) !== formatDateKey(new Date());
      currentVariant = 0;
      customTemplateId = null;
      activeRetryLogId = null;
      renderAll();
      toast(`날짜 이동: ${formatDateKey(d)}`);
    };

    $('dev-next-day').onclick = () => {
      const base = getActiveDate();
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, 12, 0, 0);
      simDateObj = d;
      isDevSimMode = formatDateKey(d) !== formatDateKey(new Date());
      currentVariant = 0;
      customTemplateId = null;
      activeRetryLogId = null;
      renderAll();
      toast(`날짜 이동: ${formatDateKey(d)}`);
    };

    $('dev-today-btn').onclick = () => {
      lastObservedRealDateKey = formatDateKey(new Date());
      simDateObj = null;
      isDevSimMode = false;
      currentVariant = 0;
      customTemplateId = null;
      activeRetryLogId = null;
      hideDayRolloverBanner();
      renderAll();
      toast('실제 오늘 날짜로 복귀했어');
    };

    $('dev-date-picker').onchange = e => {
      if (!e.target.value) return;
      const parts = e.target.value.split('-').map(Number);
      simDateObj = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
      isDevSimMode = e.target.value !== formatDateKey(new Date());
      currentVariant = 0;
      customTemplateId = null;
      activeRetryLogId = null;
      renderAll();
      toast(`테스트 날짜 설정: ${e.target.value}`);
    };

    $('dev-mutate-seed').onclick = generateNewVariation;

    $('dev-frame-toggle').onclick = () => {
      document.body.classList.toggle('mobile-frame-mode');
      const isFrame = document.body.classList.contains('mobile-frame-mode');
      toast(isFrame ? '📱 모바일 기기 프레임 미리보기 활성화' : '🖥️ 전체 브라우저 화면으로 전환');
    };

    // 설정 탭 이벤트
    $('level-select').onchange = e => {
      level = e.target.value;
      safeSetStorage('hs_level', level);
      currentVariant = 0;
      customTemplateId = null;
      activeRetryLogId = null;
      renderAll();
      toast('학습 수준을 변경했어');
    };

    const themeSelect = $('theme-select');
    if (themeSelect) {
      themeSelect.onchange = e => {
        themePreference = normalizeTheme(e.target.value);
        safeSetStorage('hs_theme', themePreference);
        applyTheme(themePreference);
        const labelMap = {
          system: '시스템 설정 따름',
          light: '라이트 모드',
          dark: '다크 모드'
        };
        toast(`화면 테마를 [${labelMap[themePreference]}]로 변경했어`);
      };
    }

    const retryModeSelect = $('retry-mode-select');
    if (retryModeSelect) {
      retryModeSelect.onchange = e => {
        retryModeEnabled = e.target.value === 'on';
        safeSetStorage('hs_retry_mode', retryModeEnabled ? 'on' : 'off');
        toast(retryModeEnabled
          ? '1회 자력 재도전 모드를 켰어요 💡'
          : '즉시 채점 모드로 전환했어요');
      };
    }

    if (typeof window.matchMedia === 'function') {
      const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
      const handleMediaChange = () => {
        if (themePreference === 'system') {
          applyTheme('system');
        }
      };
      if (typeof darkMedia.addEventListener === 'function') {
        darkMedia.addEventListener('change', handleMediaChange);
      } else if (typeof darkMedia.addListener === 'function') {
        darkMedia.addListener(handleMediaChange);
      }
    }

    $('frame-mode-btn').onclick = () => {
      document.body.classList.toggle('mobile-frame-mode');
      const isFrame = document.body.classList.contains('mobile-frame-mode');
      toast(isFrame ? '📱 모바일 기기 프레임 모드 켜짐' : '🖥️ 기본 반응형 화면 모드 켜짐');
    };

    $('export-btn').onclick = () => {
      const backup = {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        level,
        difficulty: currentDifficulty,
        theme: themePreference,
        retryMode: retryModeEnabled ? 'on' : 'off',
        progress,
        history,
        practiceLog,
        variationSolvedCount,
        notes: studyNotes
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `harusuhak_backup_${formatDateKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('학습 기록 JSON 백업 파일을 저장했어');
    };

    const importBtn = $('import-btn');
    const importFileInput = $('import-file-input');
    if (importBtn && importFileInput) {
      importBtn.onclick = () => {
        importFileInput.click();
      };
      importFileInput.onchange = async e => {
        const file = e.target && e.target.files ? e.target.files[0] : null;
        if (!file) return;
        try {
          if (file.size > MAX_BACKUP_FILE_BYTES) {
            toast('백업 파일이 너무 커요. (최대 2MB)');
            return;
          }
          const rawText = await readFileAsText(file);
          const parsed = JSON.parse(rawText);
          const validated = validateAndNormalizeBackup(parsed);
          if (!validated.ok) {
            toast(validated.error);
            return;
          }
          const modeSelect = $('import-mode-select');
          const mode = modeSelect && modeSelect.value === 'overwrite' ? 'overwrite' : 'merge';
          const modeLabel = mode === 'overwrite' ? '기존 기록 덮어쓰기' : '기존 기록과 병합';
          const { historyCount, weekCount, logCount, noteCount } = validated.summary;
          const confirmed = await showAppDialog({
            title: `백업 파일을 복원할까요? (${modeLabel})`,
            body: mode === 'overwrite'
              ? '현재 기기의 기록을 백업 파일 내용으로 교체합니다. 복원 전 필요한 기록은 먼저 백업해 두세요.'
              : '기존 학습 기록을 유지한 채 백업 파일의 기록을 안전하게 합칩니다.',
            items: [
              `일일 학습 기록: ${historyCount}건`,
              `주간 달성도: ${weekCount}주`,
              `상세 풀이 로그: ${logCount}건`,
              `내 메모: ${noteCount}건`
            ],
            confirmLabel: mode === 'overwrite' ? '덮어쓰기 복원' : '병합 복원',
            cancelLabel: '취소',
            showCancel: true,
            danger: mode === 'overwrite'
          });
          if (!confirmed) {
            toast('백업 복원을 취소했어요');
            return;
          }
          const saved = applyBackupData(validated.data, mode);
          toast(saved
            ? `백업 복원을 완료했어요! (${modeLabel})`
            : '백업을 화면에 반영했지만 일부 브라우저 저장에 실패했어요.');
        } catch (_) {
          toast('JSON 백업 파일을 읽을 수 없어요. 올바른 파일인지 확인해 주세요.');
        } finally {
          importFileInput.value = '';
        }
      };
    }

    const storagePersistBtn = $('storage-persist-btn');
    if (storagePersistBtn) {
      storagePersistBtn.onclick = async () => {
        const state = await refreshStoragePersistenceStatus(true);
        if (state === 'persisted') {
          toast('브라우저 데이터 영속 보호가 활성화되었어요 🛡️');
        } else if (state === 'not-persisted') {
          toast('브라우저가 자동 보호 요청을 허용하지 않았어요. 주기적 JSON 백업을 권장해요.');
        } else {
          toast('이 브라우저는 영속 보호 요청을 지원하지 않아요.');
        }
      };
    }

    $('reset-btn').onclick = async () => {
      const confirmed = await showAppDialog({
        title: '학습 기록을 모두 초기화할까요?',
        body: '이 기기 브라우저에 저장된 일일 학습 기록, 주간 달성도, 오답노트, 내 메모가 모두 삭제되며 되돌릴 수 없어요.',
        confirmLabel: '전체 초기화',
        cancelLabel: '취소',
        showCancel: true,
        danger: true
      });
      if (confirmed) {
        progress = {};
        history = {};
        practiceLog = [];
        studyNotes = {};
        variationSolvedCount = 0;
        safeRemoveStorage('hs_progress');
        safeRemoveStorage('hs_history');
        safeRemoveStorage('hs_practice_log');
        safeRemoveStorage('hs_notes');
        safeRemoveStorage('hs_variation_count');
        currentVariant = 0;
        customTemplateId = null;
        activeRetryLogId = null;
        renderAll();
        toast('모든 학습 기록을 초기화했어');
      }
    };

    window.addEventListener('popstate', e => {
      const dialogEl = $('app-dialog');
      if (dialogEl && dialogEl.open && typeof dialogEl.close === 'function') {
        closeActiveDialog(false);
      }
      const stateTab = e && e.state ? e.state.hsTab : null;
      const targetTab = VALID_TABS.has(stateTab) ? stateTab : 'home';
      if (targetTab !== activeTab) {
        setTab(targetTab, { pushHistory: false });
      }
    });

    window.addEventListener('storage', e => {
      try {
        if (e && e.storageArea && typeof localStorage !== 'undefined' && e.storageArea !== localStorage) {
          return;
        }
      } catch (_) {}
      reloadStateFromStorage(e ? e.key : null);
    });

    // PWA 홈 화면 설치 이벤트
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const installBtn = $('pwa-install-btn');
      if (installBtn) installBtn.style.display = 'block';
    });

    $('pwa-install-btn').onclick = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
      } else {
        await showAppDialog({
          title: '📱 모바일 홈 화면 설치 안내',
          body: '아래 방법으로 홈 화면에 추가하면 앱처럼 오프라인에서도 바로 학습할 수 있어요.',
          items: [
            'iPhone (Safari): 하단 [공유] 버튼 → [홈 화면에 추가] 선택',
            'Android (Chrome): 우측 상단 메뉴(⋮) → [앱 설치] 또는 [홈 화면에 추가] 선택'
          ],
          confirmLabel: '확인',
          showCancel: false
        });
      }
    };

    // 자정 날짜 전환 및 오류 복구 배너 이벤트
    const rolloverApplyBtn = $('day-rollover-apply-btn');
    if (rolloverApplyBtn) rolloverApplyBtn.onclick = applyDayRollover;

    const rolloverDismissBtn = $('day-rollover-dismiss-btn');
    if (rolloverDismissBtn) rolloverDismissBtn.onclick = hideDayRolloverBanner;

    const errorRecoveryBtn = $('error-recovery-btn');
    if (errorRecoveryBtn) errorRecoveryBtn.onclick = recoverToTodayProblem;

    const errorRecoveryDismissBtn = $('error-recovery-dismiss-btn');
    if (errorRecoveryDismissBtn) errorRecoveryDismissBtn.onclick = hideErrorRecoveryBanner;

    // PWA 업데이트 배너 및 네트워크 상태 이벤트
    const applyUpdateBtn = $('update-apply-btn');
    if (applyUpdateBtn) applyUpdateBtn.onclick = applyPendingUpdate;

    const dismissUpdateBtn = $('update-dismiss-btn');
    if (dismissUpdateBtn) {
      dismissUpdateBtn.onclick = () => {
        hideUpdateBanner();
        toast('설정 탭에서 언제든 업데이트를 적용할 수 있어요.');
      };
    }

    const checkUpdateBtn = $('sw-check-update-btn');
    if (checkUpdateBtn) checkUpdateBtn.onclick = checkForAppUpdate;

    window.addEventListener('online', () => {
      renderSettingsView();
      toast('인터넷에 다시 연결되었어요.');
    });

    window.addEventListener('offline', () => {
      renderSettingsView();
      toast('오프라인 모드로 전환되었어요. 캐시된 문제로 계속 학습할 수 있어요.');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        stopSpeech();
        clearMidnightRolloverTimer();
        return;
      }
      if (document.visibilityState !== 'visible') return;
      checkDateRollover();
      scheduleMidnightRollover();
      if (!swRegistration || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastUpdateCheckAt >= 30 * 60 * 1000) {
        lastUpdateCheckAt = now;
        swRegistration.update().catch(() => {});
      }
    });

    window.addEventListener('focus', () => {
      checkDateRollover();
    });

    window.addEventListener('pagehide', () => {
      stopSpeech();
      clearMidnightRolloverTimer();
    });

    window.addEventListener('error', e => {
      if (!isSameOriginErrorEvent(e)) return;
      handleRuntimeError();
    });

    window.addEventListener('unhandledrejection', () => {
      handleRuntimeError();
    });

    // Service Worker 등록 및 생명주기 연동
    initServiceWorker();
  }

  applyTheme(themePreference);
  initEvents();
  const initialHistoryTab = (typeof window !== 'undefined' && window.history && window.history.state)
    ? window.history.state.hsTab
    : null;
  if (VALID_TABS.has(initialHistoryTab)) {
    setTab(initialHistoryTab, { pushHistory: false });
  } else {
    syncHistoryState('replaceState', activeTab);
  }
  renderAll();
  lastObservedRealDateKey = formatDateKey(new Date());
  scheduleMidnightRollover();
  refreshStoragePersistenceStatus(false).catch(() => {});
})();
