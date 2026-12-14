/**
 * 하루수학 (HaruSuhak) - 한국 교육과정 기반 파라메트릭 문제은행 엔진
 *
 * 특징:
 * 1. 2015/2022 개정 한국 수학과 교육과정 성취기준 전 영역 반영 (총 56개 대표 유형 템플릿)
 *    - 기초 수학 (초등 4~6학년 14개 성취기준)
 *    - 중등 수학 (중학교 1~3학년 14개 성취기준)
 *    - 고등 수학 (공통수학1·2, 대수, 미적분Ⅰ 14개 성취기준)
 *    - 생활 속 수학 (실용수학, 경제수학, 디지털 수리 14개 성취기준)
 * 2. 초·중·고 교과서, EBS, 전국연합학력평가 대표 기출 및 실생활 수리 문항 정밀 참고
 * 3. 시드 기반 난수 생성기(SeededRNG)를 통해:
 *    - 같은 날짜에는 일관된 '오늘의 문제' 출제
 *    - 2주 주기(14일) 요일별 자동 순환 스케줄러 지원
 *    - '숫자 바꿔 변형 문제 풀기' 선택 시 변수·수치·보기가 무제한 동적 변형 출제
 * 4. 학생들의 대표적 오개념(부호 실수, 역수 혼동, 단위 착오, 공식 혼동 등)을 반영한 매력적 오답 자동 생성
 */

(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // 1. 시드 기반 의사난수 생성기 (Mulberry32 알고리즘) & 수학 유틸리티
  // ---------------------------------------------------------------------------
  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  class SeededRNG {
    constructor(seedInput) {
      this.state = typeof seedInput === 'number'
        ? (seedInput >>> 0)
        : hashString(String(seedInput || 'harusuhak'));
      if (this.state === 0) this.state = 123456789;
    }

    next() {
      let t = (this.state += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    int(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    }

    pick(arr) {
      return arr[this.int(0, arr.length - 1)];
    }

    shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = this.int(0, i);
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  function lcm(a, b) {
    return Math.abs(a * b) / gcd(a, b);
  }

  function comma(n) {
    return Number(n).toLocaleString('ko-KR');
  }

  function cleanNum(n, maxDecimals = 6) {
    if (!Number.isFinite(n)) return n;
    const val = Number(n.toFixed(maxDecimals));
    return val === 0 ? 0 : val;
  }

  function formatFraction(num, den) {
    if (den === 0) return String(num);
    if (num === 0) return '0';
    const sign = (num < 0) !== (den < 0) ? '-' : '';
    const a = Math.abs(num);
    const b = Math.abs(den);
    const g = gcd(a, b);
    const rn = a / g;
    const rd = b / g;
    return rd === 1 ? `${sign}${rn}` : `${sign}${rn}/${rd}`;
  }

  function formatComplex(re, im) {
    if (re === 0 && im === 0) return '0';
    if (re === 0) return signedTerm(im, 'i', true);
    if (im === 0) return String(re);
    return `${re} ${signedTerm(im, 'i', false)}`;
  }

  function formatImagFrac(num, den) {
    const g = gcd(num, den);
    const rn = num / g;
    const rd = den / g;
    if (rd === 1) return rn === 1 ? 'i' : `${rn}i`;
    return `${rn}/${rd}i`;
  }

  function formatPow(base, exp) {
    if (exp === 0) return '1';
    if (exp === 1) return String(base);
    return `${base}^${exp}`;
  }

  function signedTerm(coef, variable = '', isFirst = false) {
    if (coef === 0) return '';
    const abs = Math.abs(coef);
    const numStr = (abs === 1 && variable) ? '' : String(abs);
    if (isFirst) {
      return (coef < 0 ? '−' : '') + numStr + variable;
    }
    return (coef < 0 ? '− ' : '+ ') + numStr + variable;
  }

  function formatFrac(num, den) {
    if (den < 0) {
      num = -num;
      den = -den;
    }
    if (num === 0) return '0';
    const g = gcd(num, den);
    const n = num / g;
    const d = den / g;
    return d === 1 ? String(n) : `${n}/${d}`;
  }

  function parseCanonicalNumericKey(str) {
    const s = String(str).trim();
    const fracMatch = s.match(/^([−-])?(\d+)\/(\d+)(\s*[%a-zA-Z°²³가-힣]+)?$/);
    if (fracMatch) {
      const sign = fracMatch[1] ? -1 : 1;
      const num = parseInt(fracMatch[2], 10);
      const den = parseInt(fracMatch[3], 10);
      if (den === 0) return null;
      const unit = (fracMatch[4] || '').trim();
      const g = gcd(num, den);
      const n = (sign * num) / g;
      const d = den / g;
      return `${n === 0 ? 0 : n}/${n === 0 ? 1 : d}|${unit}`;
    }
    const numMatch = s.match(/^([−-])?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(\s*[%a-zA-Z°²³가-힣]+)?$/);
    if (numMatch) {
      const intPart = numMatch[2].replace(/,/g, '');
      const decPart = numMatch[3] || '';
      if (intPart.length > 10 || decPart.length > 6) return null;
      const sign = numMatch[1] ? -1 : 1;
      const scale = Math.pow(10, decPart.length);
      const raw = Number(intPart) * scale + (decPart ? Number(decPart) : 0);
      const g = gcd(raw, scale);
      const n = (sign * raw) / g;
      const d = scale / g;
      const unit = (numMatch[4] || '').trim();
      return `${n === 0 ? 0 : n}/${n === 0 ? 1 : d}|${unit}`;
    }
    return null;
  }

  function generateFallbackChoice(correctStr, attempt) {
    const tokenRegex = /([−-])?(\d+\/\d+|\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)/g;
    const matches = [];
    let m;
    while ((m = tokenRegex.exec(correctStr)) !== null) {
      let sign = m[1] || '';
      let rawNum = m[2];
      let index = m.index;
      let length = m[0].length;
      const prevChar = index > 0 ? correctStr[index - 1] : '';
      if (sign && /[0-9a-zA-Z)]/.test(prevChar)) {
        sign = '';
        index += 1;
        length -= 1;
      } else if (!sign && /[a-zA-Z]/.test(prevChar)) {
        continue;
      }
      matches.push({ sign, rawNum, index, length });
    }

    if (matches.length === 0) {
      return `${correctStr} (${attempt})`;
    }

    const tok = matches[matches.length - 1];
    const prefix = correctStr.slice(0, tok.index);
    const suffix = correctStr.slice(tok.index + tok.length);
    const mag = Math.ceil(attempt / 2);
    const dir = attempt % 2 === 1 ? -1 : 1;
    const offset = dir * mag;

    if (tok.rawNum.includes('/')) {
      const [numStr, denStr] = tok.rawNum.split('/');
      const rawNum = parseInt(numStr, 10);
      const den = parseInt(denStr, 10) || 1;
      const origNum = tok.sign ? -rawNum : rawNum;
      let newNum = origNum + offset;
      const hasBinaryPrefix = /[+\-−]\s*$/.test(prefix);
      const hasUnitOrTextSuffix = suffix.trim().length > 0;
      const mustStayPositive = origNum > 0 && (hasBinaryPrefix || hasUnitOrTextSuffix || prefix.length === 0);
      if (mustStayPositive && newNum <= 0) {
        newNum = origNum + mag;
      }
      let formatted = formatFrac(newNum, den);
      if (newNum < 0 && tok.sign === '−' && formatted.startsWith('-')) {
        formatted = '−' + formatted.slice(1);
      }
      return `${prefix}${formatted}${suffix}`;
    }

    const hasComma = tok.rawNum.includes(',');
    const decMatch = tok.rawNum.match(/\.(\d+)/);
    const decPlaces = decMatch ? decMatch[1].length : 0;
    const rawVal = Number(tok.rawNum.replace(/,/g, ''));
    const origVal = tok.sign ? -rawVal : rawVal;

    let step = 1;
    if (decPlaces === 0 && /^\s*원/.test(suffix)) {
      const absOrig = Math.abs(origVal);
      if (absOrig >= 10000 && origVal % 5000 === 0) step = 5000;
      else if (absOrig >= 1000 && origVal % 1000 === 0) step = 1000;
      else if (absOrig >= 100 && origVal % 100 === 0) step = 100;
      else if (absOrig >= 10 && origVal % 10 === 0) step = 10;
    }

    let newVal = origVal + dir * mag * step;
    const isPositiveContext = /[+\-−^]\s*$/.test(prefix) || /반지름\s*$/.test(prefix);
    const isUnitSuffix = /^\s*(원|%|cm|km|m(?:\b|[^a-zA-Z])|L(?:\b|[^a-zA-Z])|명|개|가지|자리|분|초|시간|일|도막)/.test(suffix);
    if (origVal > 0 && (isPositiveContext || isUnitSuffix) && newVal <= 0) {
      newVal = origVal + mag * step;
    } else if (origVal >= 0 && isUnitSuffix && newVal < 0) {
      newVal = origVal + mag * step;
    }

    let formatted;
    if (decPlaces > 0) {
      const rounded = Number(newVal.toFixed(decPlaces));
      const absStr = String(Math.abs(rounded));
      if (rounded < 0) {
        formatted = (tok.sign === '−' ? '−' : '-') + absStr;
      } else {
        formatted = absStr;
      }
    } else {
      const absStr = hasComma ? comma(Math.abs(newVal)) : String(Math.abs(newVal));
      if (newVal < 0) {
        formatted = (tok.sign === '−' ? '−' : '-') + absStr;
      } else {
        formatted = absStr;
      }
    }

    return `${prefix}${formatted}${suffix}`;
  }

  function buildChoiceSet(rng, correct, distractors, fallbackGenerator) {
    const correctStr = String(correct);
    const unique = [correctStr];
    const seenKeys = new Set();
    const correctKey = parseCanonicalNumericKey(correctStr);
    if (correctKey) seenKeys.add(correctKey);

    function tryAdd(rawCandidate) {
      const s = String(rawCandidate);
      if (!s || unique.includes(s)) return false;
      const key = parseCanonicalNumericKey(s);
      if (key) {
        if (seenKeys.has(key)) return false;
        seenKeys.add(key);
      }
      unique.push(s);
      return true;
    }

    for (const d of distractors) {
      tryAdd(d);
    const norm = (s) => String(s).replace(/ {2,}/g, ' ').trim();
    const normalizeChoice = (item) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        return {
          text: norm(item.text ?? ''),
          reason: item.reason ? String(item.reason) : ''
        };
      }
      return { text: norm(item), reason: '' };
    };

    const correctEntry = normalizeChoice(correct);
    const correctStr = correctEntry.text;
    const unique = [correctEntry];

    for (const d of distractors) {
      const entry = normalizeChoice(d);
      if (entry.text && !unique.some((u) => u.text === entry.text)) {
        unique.push(entry);
      }
      if (unique.length === 4) break;
    }

    const numMatches = Array.from(correctStr.matchAll(/-?\d+(?:,\d{3})*(?:\.\d+)?/g));
    const lastMatch = numMatches.length > 0 ? numMatches[numMatches.length - 1] : null;

    let attempt = 1;
    while (unique.length < 4) {
      const candidate = typeof fallbackGenerator === 'function'
        ? fallbackGenerator(attempt)
        : generateFallbackChoice(correctStr, attempt);
      tryAdd(candidate);
      let candidate = '';
      if (typeof fallbackGenerator === 'function') {
        candidate = norm(fallbackGenerator(attempt));
      } else if (lastMatch) {
        const rawToken = lastMatch[0];
        const idx = lastMatch.index;
        const num = parseFloat(rawToken.replace(/,/g, ''));
        const prevChar = idx > 0 ? correctStr[idx - 1] : '';
        const step = Math.ceil(attempt / 2);
        const delta = attempt % 2 === 1 ? step : -step;
        const nextVal = cleanNum(num + delta);

        const invalidPowerOrDen = (prevChar === '^' || prevChar === '/') && nextVal <= 1;
        const invalidNonPositive = num > 0 && (prevChar === '' || prevChar === ' ') && nextVal <= 0;
        if (!invalidPowerOrDen && !invalidNonPositive && !Number.isNaN(nextVal)) {
          const formatted = rawToken.includes(',') ? comma(nextVal) : String(nextVal);
          candidate = norm(
            correctStr.slice(0, idx) + formatted + correctStr.slice(idx + rawToken.length)
          );
        }
      } else {
        candidate = correctStr + ' (' + attempt + ')';
      }

      if (candidate && !unique.some((u) => u.text === candidate)) {
        unique.push({ text: candidate, reason: '' });
      }
      attempt++;
      if (attempt > 40) break;
    }

    const shuffled = rng.shuffle(unique.slice(0, 4));
    const options = shuffled.map((item) => item.text);
    const optionReasons = shuffled.map((item) => item.reason);
    const answerIndex = options.indexOf(correctStr);
    return {
      options,
      answerIndex: answerIndex >= 0 ? answerIndex : 0,
      optionReasons
    };
  }

  // ---------------------------------------------------------------------------
  // 2. 수준별 교육과정 메타데이터 및 56개 문제은행 템플릿 정의
  // ---------------------------------------------------------------------------
  const CURRICULUM_PACKS = {
    // =========================================================================
    // [1] 기초 수학 (초등 4~6학년 교육과정 14개 대표 유형)
    // =========================================================================
    basic: {
      id: 'basic',
      level: '기초 수학',
      targetGrade: '초등 4~6학년 과정',
      title: '수와 연산·도형·비율·측정의 기초',
      desc: '초등 수학 교과서의 핵심인 약분과 통분, 약수와 배수, 분수와 소수의 사칙연산, 비와 비율, 다각형과 원의 넓이, 입체도형의 부피를 탄탄하게 다져 보자.',
      miniTitle: '기준과 단위, 수학의 첫걸음',
      miniDesc: '기준량과 단위(분모, cm, L 등)가 서로 다르면 직접 더하거나 비교할 수 없어. 공통된 기준으로 맞추는 통분과 단위 환산은 중·고등학교 대수와 기하의 가장 중요한 밑거름이야.',
      formula: 'a/b = (a×k)/(b×k),  비율 = 비교하는 양 ÷ 기준량',
      example: '예: 2/3와 3/4을 비교할 때 최소공배수 12로 통분하면 8/12 < 9/12이므로 3/4이 더 커.',
      templates: [
        {
          id: 'BAS-01',
          dayIndex: 0,
          unit: '초5-1 · 약분과 통분',
          standardCode: '[5수01-04]',
          standardName: '분모가 다른 분수의 크기를 비교할 수 있다.',
          sourceRef: '초등 수학 5-1 교과서 4단원 (약분과 통분)',
          difficulty: '★☆☆ 기초',
          conceptSummary: '분모가 다른 두 분수는 두 분모의 최소공배수를 공통분모로 하여 통분한 뒤 분자의 크기를 비교합니다.',
          formula: 'a/b 와 c/d 비교 → (a×d)/(b×d) 와 (c×b)/(b×d)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const bases = [[2, 4], [2, 6], [3, 6], [2, 8], [4, 8], [3, 9], [5, 10]];
              const [b, d] = rng.pick(bases);
              const a = rng.int(1, b - 1);
              let c = rng.int(1, d - 1);
              if (a * (d / b) === c) c = c > 1 ? c - 1 : c + 1;
              const na = a * (d / b);
              const nc = c;
              const f1 = `${a}/${b}`;
              const f2 = `${c}/${d}`;
              const bigger = na > nc ? f1 : f2;
              const smaller = na > nc ? f2 : f1;
              const diffVal = Math.abs(na - nc);

              const correct = `${bigger}가 ${diffVal}/${d}만큼 더 크다`;
              const distractors = [
                `${smaller}가 ${diffVal}/${d}만큼 더 크다`,
                `두 분수의 크기가 같다`,
                `${smaller}가 ${diffVal === 1 ? 2 : 1}/${d}만큼 더 크다`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-1 교과서 (배수 관계 분모의 통분)',
                question: `두 분수 ${f1}와 ${f2}의 크기를 비교할 때, 올바른 설명은 어느 것인가요?`,
                variablesInfo: { 분수1: f1, 분수2: f2, 공통분모: d },
                options,
                answerIndex,
                hint: `분모 ${d}는 ${b}의 배수이므로, ${f1}의 분모와 분자에 각각 ${d / b}를 곱해 통분해 보세요.`,
                steps: [
                  `분모 ${b}와 ${d}에서 ${d}는 ${b}의 배수입니다.`,
                  `${f1} = (${a}×${d / b})/(${b}×${d / b}) = ${na}/${d}입니다.`,
                  `${na}/${d}와 ${nc}/${d}의 분자를 비교하면 ${na} ${na > nc ? '>' : '<'} ${nc}이므로 ${bigger}가 ${diffVal}/${d}만큼 더 큽니다.`
                ]
              };
            }

            if (diff === '상') {
              const triples = [
                [[2, 3], [3, 4], [4, 5]],
                [[1, 2], [2, 3], [3, 5]],
                [[2, 5], [1, 2], [4, 7]],
                [[3, 4], [5, 6], [7, 8]],
                [[3, 5], [2, 3], [5, 7]]
              ];
              const picked = rng.pick(triples);
              const shuffledFracs = rng.shuffle(picked.map(([num, den]) => ({ num, den, str: `${num}/${den}`, val: num / den })));
              const sorted = shuffledFracs.slice().sort((a, b) => a.val - b.val);
              const correct = sorted.map(f => f.str).join(' < ');
              const wrong1 = sorted.slice().reverse().map(f => f.str).join(' < ');
              const wrong2 = [sorted[1].str, sorted[0].str, sorted[2].str].join(' < ');
              const wrong3 = [sorted[0].str, sorted[2].str, sorted[1].str].join(' < ');
              const { options, answerIndex } = buildChoiceSet(rng, correct, [wrong1, wrong2, wrong3]);

              const commDen = lcm(lcm(shuffledFracs[0].den, shuffledFracs[1].den), shuffledFracs[2].den);
              const stepInfo = shuffledFracs.map(f => `${f.str} = ${(f.num * (commDen / f.den))}/${commDen}`).join(', ');

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-1 최상위수학 / 교육청 영재원 기출 (세 분수의 대소 비교)',
                question: `세 분수 ${shuffledFracs.map(f => f.str).join(', ')}의 크기를 작은 것부터 차례대로 바르게 나열한 것은?`,
                variablesInfo: { 세분수: shuffledFracs.map(f => f.str).join(', '), 공통분모: commDen },
                options,
                answerIndex,
                hint: `세 분모의 최소공배수인 ${commDen}(으)로 모두 통분하여 분자의 크기를 비교해 보세요.`,
                steps: [
                  `세 분모의 최소공배수인 ${commDen}(으)로 세 분수를 각각 통분합니다.`,
                  `${stepInfo} 입니다.`,
                  `분자의 크기를 비교하면 작은 것부터 순서대로 ${correct} 입니다.`
                ]
              };
            }

            const denoms = [[3, 4], [3, 5], [4, 5], [4, 7], [5, 6], [5, 8], [6, 7], [7, 9]];
            const [b, d] = rng.pick(denoms);
            const a = rng.int(1, b - 1);
            let c = rng.int(1, d - 1);
            if (a * d === c * b) {
              c = Math.min(d - 1, c + 1);
              if (a * d === c * b) c = Math.max(1, c - 2);
            }
            const common = lcm(b, d);
            const na = a * (common / b);
            const nc = c * (common / d);
            const f1 = `${a}/${b}`;
            const f2 = `${c}/${d}`;
            const bigger = na > nc ? f1 : f2;
            const diffVal = Math.abs(na - nc);

            const correct = `${bigger}가 ${diffVal}/${common}만큼 더 크다`;
            const smaller = na > nc ? f2 : f1;
            const distractors = [
              `${smaller}가 ${diffVal}/${common}만큼 더 크다`,
              `${bigger}가 ${Math.abs(a - c) || 1}/${b + d}만큼 더 크다`,
              `두 분수의 크기가 같다`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `두 분수 ${f1}와 ${f2}의 크기를 비교한 설명으로 옳은 것은?`,
              variablesInfo: { 분수1: f1, 분수2: f2, 공통분모: common },
              options,
              answerIndex,
              hint: `두 분모 ${b}와 ${d}의 최소공배수인 ${common}(으)로 통분해 보세요.`,
              steps: [
                `두 분모 ${b}와 ${d}의 최소공배수는 ${common}입니다.`,
                `${f1} = (${a}×${common / b})/(${b}×${common / b}) = ${na}/${common}이고, ${f2} = (${c}×${common / d})/(${d}×${common / d}) = ${nc}/${common}입니다.`,
                `분자를 비교하면 ${na} ${na > nc ? '>' : '<'} ${nc}이므로, ${bigger}가 ${diffVal}/${common}만큼 더 큽니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-02',
          dayIndex: 1,
          unit: '초5-1 · 약수와 배수',
          standardCode: '[5수01-02]',
          standardName: '최대공약수와 최소공배수의 의미를 알고 이를 구할 수 있다.',
          sourceRef: '초등 수학 5-1 교과서 2단원 (약수와 배수 실생활 활용)',
          difficulty: '★★☆ 표준',
          conceptSummary: '남김없이 똑같이 나누어 주는 최대 인원수를 구할 때는 최대공약수를 이용합니다.',
          formula: '(최대 인원수) = 두 수의 최대공약수(GCD)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const g = rng.pick([4, 6, 8, 9, 12, 14, 15]);
              const m1 = rng.pick([2, 3, 5]);
              let m2 = rng.pick([3, 4, 7]);
              while (gcd(m1, m2) !== 1) m2++;
              const numA = g * m1;
              const numB = g * m2;
              const correct = `${g}`;
              const distractors = [`${g * 2}`, `${Math.max(1, Math.floor(g / 2))}`, `${g + 3}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-1 교과서 2단원 (최대공약수 구하기)',
                question: `두 자연수 ${numA}와(과) ${numB}의 최대공약수를 구하시오.`,
                variablesInfo: { 첫째수: numA, 둘째수: numB },
                options,
                answerIndex,
                hint: `두 수를 공약수로 동시에 나누어 떨어지지 않을 때까지 나누어 보세요.`,
                steps: [
                  `${numA} = ${g} × ${m1}, ${numB} = ${g} × ${m2} 입니다.`,
                  `${m1}와(과) ${m2}는 서로소이므로 두 수의 최대공약수는 ${g}입니다.`
                ]
              };
            }

            if (diff === '상') {
              const g = rng.pick([6, 7, 8, 9, 11, 12]);
              const r1 = rng.int(1, Math.min(3, g - 2));
              const r2 = rng.int(1, Math.min(4, g - 2));
              const m1 = rng.int(3, 7);
              let m2 = rng.int(4, 9);
              while (gcd(m1, m2) !== 1 || m1 === m2) m2++;

              const N1 = g * m1 + r1;
              const N2 = g * m2 + r2;

              const correct = `${g}`;
              const distractors = [`${g * 2}`, `${g - 1}`, `${g + 2}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-1 쎈수학 C단계 / 일품 (나머지가 생기는 최대공약수 응용)',
                question: `어떤 자연수로 ${N1}을(를) 나누면 ${r1}이(가) 남고, ${N2}을(를) 나누면 ${r2}이(가) 남는다고 합니다. 이러한 자연수 중 가장 큰 수는 얼마인가요?`,
                variablesInfo: { 수1: N1, 나머지1: r1, 수2: N2, 나머지2: r2, 구하는수: g },
                options,
                answerIndex,
                hint: `나누어떨어지게 만들려면 각각의 수에서 남는 양(나머지)을 먼저 빼 보세요! (${N1} − ${r1}, ${N2} − ${r2})`,
                steps: [
                  `어떤 자연수로 나누어떨어지게 하려면 남은 나머지를 빼주어야 합니다.`,
                  `${N1} − ${r1} = ${N1 - r1},  ${N2} − ${r2} = ${N2 - r2} 입니다.`,
                  `따라서 구하는 가장 큰 수는 ${N1 - r1}과(와) ${N2 - r2}의 최대공약수입니다.`,
                  `${N1 - r1} = ${g} × ${m1}, ${N2 - r2} = ${g} × ${m2} (단, ${g} > 나머지 ${Math.max(r1, r2)}) 이므로 가장 큰 자연수는 ${g}입니다.`
                ]
              };
            }

            const g = rng.pick([4, 5, 6, 7, 8, 9, 12]);
            const pairs = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7]];
            const [m1, m2] = rng.pick(pairs);
            const itemA = g * m1;
            const itemB = g * m2;
            const items = rng.pick([
              ['공책', '연필', '권', '자루'],
              ['사과', '귤', '개', '개'],
              ['초콜릿', '사탕', '개', '개']
            ]);

            const correct = `${g}명 (1명당 ${items[0]} ${m1}${items[2]}, ${items[1]} ${m2}${items[3]})`;
            const distractors = [
              `${g}명 (1명당 ${items[0]} ${m2}${items[2]}, ${items[1]} ${m1}${items[3]})`,
              `${m1 * m2}명 (1명당 ${items[0]} ${g}${items[2]}, ${items[1]} ${g}${items[3]})`,
              `${g * 2}명 (1명당 ${items[0]} ${Math.max(1, m1 - 1)}${items[2]}, ${items[1]} ${m2}${items[3]})`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `${items[0]} ${itemA}${items[2]}와 ${items[1]} ${itemB}${items[3]}를 남김없이 최대한 많은 학생에게 똑같이 나누어 주려고 합니다. 최대 몇 명에게 나누어 줄 수 있으며, 한 명이 받는 양은 얼마인가요?`,
              variablesInfo: { [items[0]]: itemA, [items[1]]: itemB, 최대공약수: g },
              options,
              answerIndex,
              hint: `${itemA}과 ${itemB}을 동시에 나누어떨어지게 하는 가장 큰 수(최대공약수)를 구해 보세요.`,
              steps: [
                `남김없이 최대한 많은 학생에게 똑같이 나누어 주어야 하므로 ${itemA}과 ${itemB}의 최대공약수를 구합니다.`,
                `${itemA} = ${g} × ${m1}, ${itemB} = ${g} × ${m2} (${m1}, ${m2}는 서로소)이므로 최대공약수는 ${g}입니다.`,
                `따라서 최대 ${g}명에게 나누어 줄 수 있고, 한 명당 ${items[0]} ${itemA}÷${g}=${m1}${items[2]}, ${items[1]} ${itemB}÷${g}=${m2}${items[3]}씩 받습니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-03',
          dayIndex: 2,
          unit: '초5-1 · 분수의 덧셈과 뺄셈',
          standardCode: '[5수01-05]',
          standardName: '분모가 다른 분수의 덧셈과 뺄셈의 계산 원리를 이해하고 그 계산을 할 수 있다.',
          sourceRef: '초등 수학 5-1 교과서 5단원 (분수의 덧셈과 뺄셈)',
          difficulty: '★★☆ 표준',
          conceptSummary: '분모가 다른 분수의 덧셈은 통분하여 분모를 같게 만든 뒤 분자끼리 더하고, 기약분수로 나타냅니다.',
          formula: 'a/b + c/d = (ad + bc) / bd',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const b = rng.pick([4, 5, 6, 8, 10, 12]);
              const a = rng.int(1, Math.floor(b / 2));
              const c = rng.int(1, Math.floor(b / 2));
              const num = a + c;
              const correct = formatFrac(num, b);
              const distractors = [
                formatFrac(num, b * 2),
                formatFrac(Math.abs(a - c) || 1, b),
                formatFrac(num + 1, b),
                formatFrac(num + 2, b)
              ];
              const g = gcd(num, b);
              const rNum = num / g;
              const rDen = b / g;
              const correct = rNum === rDen ? '1' : `${rNum}/${rDen}`;
              const wrong3 = rDen === 1 ? `${rNum + 1}` : `${rNum + 1}/${rDen}`;
              const distractors = [`${a + c}/${b * 2}`, `${Math.abs(a - c) || 1}/${b}`, wrong3];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-1 교과서 (분모가 같은 분수의 덧셈)',
                question: `다음 분수의 덧셈을 계산하여 기약분수로 나타내시오. [ ${a}/${b} + ${c}/${b} ]`,
                variablesInfo: { 첫째분수: `${a}/${b}`, 둘째분수: `${c}/${b}` },
                options,
                answerIndex,
                hint: `분모가 같을 때는 분모는 그대로 두고 분자끼리만 더합니다.`,
                steps: [
                  `분모가 ${b}(으)로 같으므로 분자끼리 더하면 (${a} + ${c})/${b} = ${num}/${b} 입니다.`,
                  `기약분수로 약분하면 ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 대분수의 뺄셈과 받아내림 (초5 최상위수학 심화)
              const w1 = rng.int(3, 5);
              const w2 = rng.int(1, w1 - 2);
              const pairs = [[2, 3], [3, 4], [3, 5], [4, 5]];
              const [b, d] = rng.pick(pairs);
              const a = 1;
              const c = d - 1; // a/b < c/d 보장
              const den = lcm(b, d);
              const na = a * (den / b);
              const nc = c * (den / d);
              // (w1 - 1) + (den + na - nc)/den
              const wAns = w1 - 1 - w2;
              const numAns = den + na - nc;
              const g = gcd(numAns, den);
              const rNum = numAns / g;
              const rDen = den / g;
              const correct = `${wAns}와 ${rNum}/${rDen}`;
              const distractors = [
                `${w1 - w2}와 ${Math.abs(na - nc)}/${den}`,
                `${wAns}와 ${rNum + 1}/${rDen}`,
                `${wAns + 1}와 ${rNum}/${rDen}`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-1 최상위수학 / 디딤돌 심화 (받아내림이 있는 대분수의 뺄셈)',
                question: `다음 대분수의 뺄셈을 계산한 결과는? [ ${w1}과 ${a}/${b} − ${w2}과 ${c}/${d} ]`,
                variablesInfo: { 첫째대분수: `${w1}과 ${a}/${b}`, 둘째대분수: `${w2}과 ${c}/${d}` },
                options,
                answerIndex,
                hint: `통분한 후 분수 부분끼리 뺄 수 없으므로 자연수 부분에서 1을 받아내려 가분수로 바꾼 뒤 빼 보세요.`,
                steps: [
                  `두 분수를 통분하면 ${w1}과 ${na}/${den} − ${w2}과 ${nc}/${den} 입니다.`,
                  `${na} < ${nc}이므로 자연수에서 1을 받아내리면 ${w1 - 1}과 ${den + na}/${den} − ${w2}과 ${nc}/${den} 입니다.`,
                  `자연수는 자연수끼리, 분수는 분수끼리 빼면 (${w1 - 1} − ${w2}) + (${den + na - nc})/${den} = ${wAns}와 ${rNum}/${rDen} 입니다.`
                ]
              };
            }

            const pairs = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7], [5, 6]];
            const [b, d] = rng.pick(pairs);
            const a = rng.int(1, b - 1);
            const c = rng.int(1, d - 1);
            const den = lcm(b, d);
            const num = a * (den / b) + c * (den / d);
            const g = gcd(num, den);
            const rNum = num / g;
            const rDen = den / g;

            function formatMixedFrac(n, m) {
              if (n >= m) {
                const whole = Math.floor(n / m);
                const rem = n % m;
                return rem === 0 ? `${whole}` : `${whole}과 ${rem}/${m} (${n}/${m})`;
              }
              return `${n}/${m}`;
            }

            const correct = formatMixedFrac(rNum, rDen);
            const wrong1 = `${a + c}/${b + d}`;
            const wrong2 = formatMixedFrac(Math.abs(a * (den / b) - c * (den / d)) || 1, den);
            const wrong3 = formatMixedFrac(rNum + 1, rDen);
            const { options, answerIndex } = buildChoiceSet(rng, correct, [wrong1, wrong2, wrong3]);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다음 분수의 덧셈을 계산하여 기약분수로 나타낸 값은?  [ ${a}/${b} + ${c}/${d} ]`,
              variablesInfo: { 첫째분수: `${a}/${b}`, 둘째분수: `${c}/${d}` },
              options,
              answerIndex,
              hint: `분모끼리 직접 더하면 안 돼요! 두 분모 ${b}와 ${d}의 최소공배수 ${den}(으)로 통분한 뒤 분자끼리 더해 보세요.`,
              steps: [
                `분모 ${b}와 ${d}의 최소공배수는 ${den}입니다.`,
                `${a}/${b} = ${a * (den / b)}/${den}, ${c}/${d} = ${c * (den / d)}/${den}로 통분합니다.`,
                `두 분수를 더하면 (${a * (den / b)} + ${c * (den / d)})/${den} = ${num}/${den}이며, 기약분수로 정리하면 ${correct}입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-04',
          dayIndex: 3,
          unit: '초6-1 · 비와 비율',
          standardCode: '[6수04-03]',
          standardName: '비율을 분수, 소수, 백분율로 나타낼 수 있다.',
          sourceRef: '초등 수학 6-1 교과서 4단원 (비와 비율)',
          difficulty: '★★☆ 표준',
          conceptSummary: '백분율(%)은 기준량을 100으로 할 때의 비율입니다. (비율) = (비교하는 양) ÷ (기준량) × 100',
          formula: '백분율(%) = (비교하는 양 / 기준량) × 100',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const den = rng.pick([5, 10, 20, 25, 50]);
              const num = rng.int(1, den - 1);
              const pct = cleanNum((num * 100) / den);
              const correct = `${pct}%`;
              const distractors = [`${cleanNum(pct / 10)}%`, `${cleanNum(pct + 10)}%`, `${cleanNum(100 - pct)}%`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-1 교과서 4단원 (비율과 백분율)',
                question: `비율 ${num}/${den}을(를) 백분율(%)로 나타낸 것은?`,
                variablesInfo: { 분수: `${num}/${den}`, 백분율: `${pct}%` },
                options,
                answerIndex,
                hint: `비율에 100을 곱하면 백분율(%)이 됩니다.`,
                steps: [
                  `백분율은 기준량을 100으로 할 때의 비율입니다.`,
                  `${num}/${den} × 100 = ${pct}% 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 초6 최상위수학 심화: 소금물 농도 비율 (정확한 유한 백분율 보장)
              const [salt, water] = rng.pick([
                [15, 185], [20, 180], [30, 170], [40, 160],
                [30, 270], [45, 255], [60, 240], [75, 225],
                [40, 360], [60, 340], [80, 320], [25, 225]
              ]);
              const total = salt + water;
              const pct = cleanNum((salt * 100) / total);
              const correct = `${pct}%`;
              const naivePct = Math.round((salt * 100) / water);
              const distractors = [`${naivePct}%`, `${cleanNum(pct + 5)}%`, `${cleanNum(pct / 2)}%`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-1 최상위수학 (소금물과 전체 기준량의 비율)',
                question: `물 ${water}g에 소금 ${salt}g을 녹여 소금물을 만들었습니다. 이 소금물의 소금 농도(백분율)는 몇 %인가요?`,
                variablesInfo: { 물: water, 소금: salt, 소금물: total, 농도: pct },
                options,
                answerIndex,
                hint: `기준량은 '물'의 양이 아니라 '소금물 전체'의 양(물 + 소금)이어야 합니다!`,
                steps: [
                  `기준량인 소금물 전체의 양은 물(${water}g) + 소금(${salt}g) = ${total}g 입니다.`,
                  `비율은 (비교하는 양) ÷ (기준량) = ${salt} ÷ ${total} = ${salt}/${total} 입니다.`,
                  `백분율로 환산하면 (${salt} / ${total}) × 100 = ${pct}% 입니다.`
                ]
              };
            }

            const total = rng.pick([20, 25, 40, 50]);
            const success = rng.int(Math.floor(total * 0.5), Math.floor(total * 0.95));
            const pct = cleanNum((success * 100) / total);
            const ratio = cleanNum(success / total);
            const correct = `${pct}%`;
            const distractors = [
              `${cleanNum(100 - pct)}%`,
              `${Math.round((success * 100) / (total - success))}%`,
              `${cleanNum(pct - 5)}%`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `농구 경기에서 한 선수가 자유투를 총 ${total}번 던져 ${success}번 성공했습니다. 이 선수의 자유투 성공률(백분율)은 얼마인가요?`,
              variablesInfo: { 전체시도: total, 성공횟수: success, 성공률: `${pct}%` },
              options,
              answerIndex,
              hint: `백분율은 (비교하는 양 ÷ 기준량) × 100 입니다. 전체 시도 횟수가 기준량(${total})입니다.`,
              steps: [
                `기준량은 전체 시도 횟수 ${total}이고, 비교하는 양은 성공 횟수 ${success}입니다.`,
                `비율은 ${success} ÷ ${total} = ${ratio} 입니다.`,
                `이를 백분율(%)로 나타내면 ${ratio} × 100 = ${pct}% 입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-05',
          dayIndex: 4,
          unit: '초5-1 · 다각형의 둘레와 넓이',
          standardCode: '[5수03-06]',
          standardName: '평행사변형, 삼각형, 사다리꼴, 마름모의 넓이를 구할 수 있다.',
          sourceRef: '초등 수학 5-1 교과서 6단원 (다각형의 둘레와 넓이)',
          difficulty: '★★☆ 표준',
          conceptSummary: '사다리꼴의 넓이는 합동인 사다리꼴 2개를 이어 붙여 만든 평행사변형의 넓이의 절반과 같습니다.',
          formula: '사다리꼴의 넓이 = (윗변 + 아랫변) × 높이 ÷ 2',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const top = rng.int(3, 8);
              const bot = rng.int(top + 2, top + 8);
              const h = rng.pick([2, 4, 6]);
              const area = ((top + bot) * h) / 2;
              const correct = `${area} cm²`;
              const distractors = [`${(top + bot) * h} cm²`, `${area + 4} cm²`, `${(top * bot) / 2} cm²`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-1 교과서 6단원 (사다리꼴의 넓이 공식)',
                question: `윗변이 ${top} cm, 아랫변이 ${bot} cm, 높이가 ${h} cm인 사다리꼴의 넓이는?`,
                variablesInfo: { 윗변: top, 아랫변: bot, 높이: h, 넓이: area },
                options,
                answerIndex,
                hint: `사다리꼴의 넓이 공식 = (윗변 + 아랫변) × 높이 ÷ 2 입니다.`,
                steps: [
                  `공식에 대입하면 (${top} + ${bot}) × ${h} ÷ 2 입니다.`,
                  `${top + bot} × ${h} ÷ 2 = ${area} cm² 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 넓이에서 아랫변의 길이 역산 (최상위 심화)
              const top = rng.int(4, 9);
              const bot = rng.int(top + 3, top + 10);
              const h = rng.pick([4, 6, 8, 10]);
              const area = ((top + bot) * h) / 2;
              const correct = `${bot} cm`;
              const distractors = [`${bot + 2} cm`, `${bot - 3} cm`, `${Math.round(area / h)} cm`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-1 디딤돌 최상위수학 (사다리꼴 넓이 역산 킬러)',
                question: `넓이가 ${area} cm²이고, 윗변의 길이가 ${top} cm, 높이가 ${h} cm인 사다리꼴의 아랫변의 길이는 몇 cm인가요?`,
                variablesInfo: { 넓이: area, 윗변: top, 높이: h, 아랫변: bot },
                options,
                answerIndex,
                hint: `사다리꼴 넓이 공식 (윗변 + 아랫변) × 높이 ÷ 2 = 넓이 에서 거꾸로 계산해 보세요.`,
                steps: [
                  `사다리꼴의 넓이 공식: (윗변 + 아랫변) × 높이 ÷ 2 = ${area} cm²`,
                  `양변에 2를 곱하면 (${top} + 아랫변) × ${h} = ${area * 2}`,
                  `양변을 ${h}(으)로 나누면 ${top} + 아랫변 = ${area * 2 / h}`,
                  `따라서 아랫변의 길이는 ${area * 2 / h} − ${top} = ${bot} cm입니다.`
                ]
              };
            }

            const top = rng.int(4, 12);
            const bottom = top + rng.int(2, 10);
            const height = rng.int(4, 14);
            const area = ((top + bottom) * height) / 2;

            const correct = `${area} cm²`;
            const distractors = [
              `${(top + bottom) * height} cm²`,
              `${(top * height) + (bottom * height / 2)} cm²`,
              `${area + height} cm²`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `윗변의 길이가 ${top}cm, 아랫변의 길이가 ${bottom}cm, 높이가 ${height}cm인 사다리꼴의 넓이는 몇 cm²인가요?`,
              variablesInfo: { 윗변: `${top}cm`, 아랫변: `${bottom}cm`, 높이: `${height}cm` },
              options,
              answerIndex,
              hint: `사다리꼴의 넓이 = (윗변 + 아랫변) × 높이 ÷ 2 공식을 적용해 보세요. 나누기 2를 잊지 마세요!`,
              steps: [
                `사다리꼴 넓이 공식은 (윗변 + 아랫변) × 높이 ÷ 2 입니다.`,
                `윗변과 아랫변의 합은 ${top} + ${bottom} = ${top + bottom}cm 입니다.`,
                `따라서 넓이는 ${top + bottom} × ${height} ÷ 2 = ${area}cm² 입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-06',
          dayIndex: 5,
          unit: '초6-2 · 비례식과 비례배분',
          standardCode: '[6수04-05]',
          standardName: '비례배분의 의미를 알고, 주어진 양을 비례배분할 수 있다.',
          sourceRef: '초등 수학 6-2 교과서 4단원 (비례식과 비례배분)',
          difficulty: '★★☆ 표준',
          conceptSummary: '전체를 주어진 비로 나누는 것을 비례배분이라 하며, 전체의 양에 (각 항) ÷ (전항+후항)을 곱하여 구합니다.',
          formula: '비 a : b로 전체 T를 나눌 때 → T × a/(a+b), T × b/(a+b)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.int(2, 6);
              const b = rng.int(3, 9);
              const k = rng.int(2, 5);
              const c = a * k;
              const xVal = b * k;
              const correct = `□ = ${xVal}`;
              const distractors = [`□ = ${xVal + k}`, `□ = ${xVal - a}`, `□ = ${c + b}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-2 교과서 4단원 (비례식의 성질)',
                question: `비례식 ${a} : ${b} = ${c} : □ 에서 □ 안에 알맞은 수는?`,
                variablesInfo: { 전항1: a, 후항1: b, 전항2: c, 미지수: xVal },
                options,
                answerIndex,
                hint: `비례식에서는 외항의 곱과 내항의 곱이 서로 같습니다. (${a} × □ = ${b} × ${c})`,
                steps: [
                  `비례식의 성질에 의해 외항의 곱은 내항의 곱과 같습니다.`,
                  `${a} × □ = ${b} × ${c} = ${b * c} 입니다.`,
                  `따라서 □ = ${b * c} ÷ ${a} = ${xVal} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const ratios = [[2, 3, 5], [3, 4, 5], [2, 5, 7], [1, 3, 4]];
              const [rA, rB, rC] = rng.pick(ratios);
              const sumR = rA + rB + rC;
              const diffRatio = rC - rA;
              const unit = rng.int(5, 15) * 1000;
              const diffMoney = diffRatio * unit;
              const totalMoney = sumR * unit;

              const correct = `${comma(totalMoney)}원`;
              const distractors = [
                `${comma(totalMoney - unit * 2)}원`,
                `${comma(totalMoney + unit * 3)}원`,
                `${comma(diffMoney * 2)}원`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-2 디딤돌 최상위수학 (3단 비례배분 차이 역산 킬러)',
                question: `세 사람 A, B, C가 어떤 상금을 ${rA} : ${rB} : ${rC}의 비로 나누어 가졌습니다. 가장 많이 받은 사람과 가장 적게 받은 사람의 상금 차이가 ${comma(diffMoney)}원일 때, 세 사람이 나눈 상금의 총액은 얼마인가요?`,
                variablesInfo: { 비례배분: `${rA}:${rB}:${rC}`, 상금차이: diffMoney, 총상금: totalMoney },
                options,
                answerIndex,
                hint: `비의 차이(${rC} − ${rA} = ${diffRatio})에 해당하는 실제 금액이 ${comma(diffMoney)}원임을 이용해 비 1당 금액을 먼저 구해 보세요.`,
                steps: [
                  `가장 많이 받은 C(비 ${rC})와 가장 적게 받은 A(비 ${rA})의 비의 차는 ${rC} − ${rA} = ${diffRatio}입니다.`,
                  `비 ${diffRatio}에 해당하는 금액이 ${comma(diffMoney)}원이므로, 비 1당 금액은 ${comma(diffMoney)} ÷ ${diffRatio} = ${comma(unit)}원입니다.`,
                  `세 사람의 비의 총합은 ${rA} + ${rB} + ${rC} = ${sumR}입니다.`,
                  `따라서 상금의 총액은 ${sumR} × ${comma(unit)}원 = ${comma(totalMoney)}원입니다.`
                ]
              };
            }

            const ratios = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7]];
            const [r1, r2] = rng.pick(ratios);
            const sumR = r1 + r2;
            const unit = rng.int(4, 15);
            const total = sumR * unit;
            const askLarger = rng.next() > 0.5;
            const targetRatio = askLarger ? Math.max(r1, r2) : Math.min(r1, r2);
            const otherRatio = askLarger ? Math.min(r1, r2) : Math.max(r1, r2);
            const ans = unit * targetRatio;

            const correct = `${ans}개`;
            const distractors = [
              `${unit * otherRatio}개`,
              `${Math.round(total / targetRatio)}개`,
              `${ans + sumR}개`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `구슬 ${total}개를 민수와 지영이가 ${r1} : ${r2}의 비로 나누어 가지려고 합니다. ${askLarger ? '더 많이' : '더 적게'} 가지는 사람의 구슬은 몇 개인가요?`,
              variablesInfo: { 전체구슬: total, 비: `${r1}:${r2}`, 구하는비율: `${targetRatio}/${sumR}` },
              options,
              answerIndex,
              hint: `비의 전항과 후항의 합은 ${r1} + ${r2} = ${sumR}입니다. 전체 ${total}개 중 ${targetRatio}/${sumR}만큼을 계산해 보세요.`,
              steps: [
                `전체를 나누는 비의 합은 ${r1} + ${r2} = ${sumR}입니다.`,
                `${askLarger ? '더 많이' : '더 적게'} 가지는 쪽은 전체의 ${targetRatio}/${sumR}를 차지합니다.`,
                `따라서 ${total} × (${targetRatio}/${sumR}) = ${ans}개입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-07',
          dayIndex: 6,
          unit: '초5-2 · 평균과 가능성',
          standardCode: '[5수05-01]',
          standardName: '평균의 의미를 알고, 주어진 자료의 평균을 구할 수 있다.',
          sourceRef: '초등 수학 5-2 교과서 6단원 (평균과 가능성) 역산 유형',
          difficulty: '★★★ 실력',
          conceptSummary: '(평균) = (자료의 값의 합) ÷ (자료의 수)이므로, (자료의 값의 합) = (평균) × (자료의 수)를 이용해 빠진 값을 구할 수 있습니다.',
          formula: '자료의 총합 = 평균 × 자료의 개수',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const scores = [rng.int(70, 95), rng.int(70, 95), rng.int(70, 95), rng.int(70, 95)];
              const sum = scores.reduce((a, b) => a + b, 0);
              const avg = Math.round(sum / 4);
              const correct = `${avg}점`;
              const distractors = [`${avg + 2}점`, `${avg - 3}점`, `${Math.round(sum / 3)}점`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-2 교과서 6단원 (평균 구하기 기본)',
                question: `수호의 4회 단원평가 점수가 각각 ${scores.join('점, ')}점일 때, 네 과목의 평균 점수는? (반올림하여 정수로 나타냄)`,
                variablesInfo: { 점수들: scores.join(', '), 총합: sum, 평균: avg },
                options,
                answerIndex,
                hint: `자료의 값을 모두 더한 뒤 자료의 개수(4)로 나누어 보세요.`,
                steps: [
                  `점수의 총합은 ${scores.join(' + ')} = ${sum}점입니다.`,
                  `평균은 ${sum} ÷ 4 = ${avg}점입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 남녀 통합 평균 (최상위수학 가중평균 킬러)
              const nBoys = 10;
              const nGirls = 10;
              const boyAvg = rng.pick([76, 80, 84]);
              const girlAvg = rng.pick([86, 90, 92]);
              const totalAvg = (boyAvg * nBoys + girlAvg * nGirls) / (nBoys + nGirls);
              const correct = `${totalAvg}점`;
              const distractors = [`${Math.round((boyAvg + girlAvg) / 2) + 2}점`, `${boyAvg}점`, `${girlAvg}점`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-2 최상위수학 (가중평균과 전체 총합)',
                question: `어느 반의 남학생 ${nBoys}명의 수학 평균은 ${boyAvg}점이고, 여학생 ${nGirls}명의 평균은 ${girlAvg}점입니다. 이 반 전체 학생의 수학 평균은 몇 점인가요?`,
                variablesInfo: { 남학생수: nBoys, 남학생평균: boyAvg, 여학생수: nGirls, 여학생평균: girlAvg, 전체평균: totalAvg },
                options,
                answerIndex,
                hint: `남학생들의 점수 총합과 여학생들의 점수 총합을 각각 구한 뒤 전체 인원으로 나누어 보세요.`,
                steps: [
                  `남학생 점수 총합: ${nBoys} × ${boyAvg} = ${nBoys * boyAvg}점`,
                  `여학생 점수 총합: ${nGirls} × ${girlAvg} = ${nGirls * girlAvg}점`,
                  `전체 점수 총합: ${nBoys * boyAvg + nGirls * girlAvg}점, 전체 학생 수: ${nBoys + nGirls}명`,
                  `따라서 전체 평균은 ${nBoys * boyAvg + nGirls * girlAvg} ÷ ${nBoys + nGirls} = ${totalAvg}점입니다.`
                ]
              };
            }

            const targetAvg = rng.int(85, 95);
            const count = 4;
            const neededTotal = targetAvg * count;
            const past = [
              targetAvg - rng.int(4, 10),
              targetAvg + rng.int(1, 6),
              targetAvg - rng.int(2, 8)
            ];
            const pastSum = past.reduce((acc, v) => acc + v, 0);
            const lastScore = neededTotal - pastSum;

            const correct = `${lastScore}점`;
            const distractors = [
              `${targetAvg}점`,
              `${lastScore - 4}점`,
              `${Math.min(100, lastScore + 5)}점`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `민수는 지금까지 세 번의 수학 시험에서 각각 ${past[0]}점, ${past[1]}점, ${past[2]}점을 받았습니다. 네 번째 시험까지의 평균이 정확히 ${targetAvg}점이 되려면, 네 번째 시험에서 몇 점을 받아야 하나요?`,
              variablesInfo: { 목표평균: targetAvg, '1회점수': past[0], '2회점수': past[1], '3회점수': past[2] },
              options,
              answerIndex,
              hint: `4회 시험의 평균이 ${targetAvg}점이 되려면 4회 시험 점수의 총합은 ${targetAvg} × 4점이어야 합니다.`,
              steps: [
                `4회 전체 시험의 목표 총점은 ${targetAvg} × 4 = ${neededTotal}점입니다.`,
                `지금까지 3회 동안 얻은 점수의 합은 ${past[0]} + ${past[1]} + ${past[2]} = ${pastSum}점입니다.`,
                `따라서 네 번째 시험에서 받아야 할 점수는 ${neededTotal} − ${pastSum} = ${lastScore}점입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-08',
          dayIndex: 7,
          unit: '초6-1 · 분수의 나눗셈',
          standardCode: '[6수01-08]',
          standardName: '(자연수)÷(분수), (분수)÷(분수)의 계산 원리를 이해하고 그 계산을 할 수 있다.',
          sourceRef: '초등 수학 6-1 교과서 1단원 (분수의 나눗셈)',
          difficulty: '★★☆ 표준',
          conceptSummary: '분수로 나누는 것은 그 분수의 분모와 분자를 바꾼 역수를 곱하는 것과 같습니다.',
          formula: 'A ÷ (b/c) = A × (c/b)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const [num, den] = rng.pick([[2, 3], [2, 5], [4, 5], [2, 7], [4, 7], [6, 7]]);
              const div = rng.pick([2, 3, 4]);
              const resNum = num;
              const resDen = den * div;
              const g = gcd(resNum, resDen);
              const correct = formatFrac(resNum, resDen);
              const distractors = [
                formatFrac(num * div, den),
                formatFrac(resNum, den + div),
                formatFrac(resNum / g + 1, resDen / g),
                formatFrac(resNum / g, resDen / g + 1)
              ];
              const rNum = resNum / g;
              const rDen = resDen / g;
              const correct = formatFraction(resNum, resDen);
              const wrong3 = rDen === 1 ? `${rNum + 1}` : `${rNum + 1}/${rDen}`;
              const distractors = [formatFraction(num * div, den), `${resNum}/${den + div}`, wrong3];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-1 교과서 1단원 (분수 나누기 자연수)',
                question: `다음 분수의 나눗셈을 계산한 결과는? [ ${num}/${den} ÷ ${div} ]`,
                variablesInfo: { 분수: `${num}/${den}`, 자연수: div },
                options,
                answerIndex,
                hint: `분수 나누기 자연수는 분모에 자연수를 곱하여 계산합니다. (${num}/(${den}×${div}))`,
                steps: [
                  `${num}/${den} ÷ ${div} = ${num} / (${den} × ${div}) = ${resNum}/${resDen} 입니다.`,
                  `약분하여 기약분수로 나타내면 ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 대분수 나눗셈 실생활 역산
              const liters = rng.pick([[2, 1, 2], [3, 1, 2], [1, 3, 4], [2, 1, 4], [1, 2, 3]]); // w, n, d
              const [w, n, d] = liters;
              const impNum = w * d + n;
              const k = rng.pick([4, 5, 6, 7]);
              const wDist = impNum * k;
              const kmPerLiter = k * d;
              const correct = `${kmPerLiter} km`;
              const distractors = [`${kmPerLiter + 2} km`, `${Math.round((wDist * impNum) / d)} km`, `${kmPerLiter - 3} km`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-1 최상위수학 (대분수 나눗셈 실생활 역산)',
                question: `어떤 자동차가 휘발유 ${w}와 ${n}/${d} L로 ${wDist} km를 달렸습니다. 이 자동차는 휘발유 1 L로 몇 km를 달릴 수 있나요?`,
                variablesInfo: { 거리: `${wDist}km`, 휘발유: `${w}와 ${n}/${d}L`, 연비: `${kmPerLiter}km/L` },
                options,
                answerIndex,
                hint: `1 L당 달릴 수 있는 거리는 (전체 달린 거리) ÷ (사용한 휘발유 양)으로 계산합니다.`,
                steps: [
                  `${w}와 ${n}/${d}를 가분수로 고치면 ${impNum}/${d} L 입니다.`,
                  `1 L당 거리는 ${wDist} ÷ (${impNum}/${d}) = ${wDist} × (${d}/${impNum}) 입니다.`,
                  `계산하면 ${wDist} × (${d}/${impNum}) = ${correct} 입니다.`
                ]
              };
            }

            const bottles = rng.pick([3, 4, 5, 6, 7]);
            const validTotals = [7, 8, 9, 10, 11, 12, 13, 14].filter(t => t > bottles && t % bottles !== 0);
            const totalLit = rng.pick(validTotals);
            const g = gcd(totalLit, bottles);
            const redFrac = formatFrac(totalLit, bottles);
            const whole = Math.floor(totalLit / bottles);
            const rem = totalLit % bottles;
            const mixedStr = `${whole}과 ${formatFrac(rem, bottles)}L`;
            const altRem = rem + 1 < bottles ? rem + 1 : rem - 1;
            const bottles = rng.int(3, 7);
            const totalLit = rng.pick([6, 8, 10, 12]);
            const g = gcd(totalLit, bottles);
            const redFrac = formatFraction(totalLit, bottles);
            const whole = Math.floor(totalLit / bottles);
            const rem = totalLit % bottles;
            const mixedStr = rem === 0 ? `${whole}L` : `${whole}과 ${rem / g}/${bottles / g}L`;
            const wrongRem = rem + 1 < bottles ? rem + 1 : (rem > 1 ? rem - 1 : 1);

            const correct = `${mixedStr}`;
            const distractors = [
              `${formatFrac(bottles, totalLit)}L`,
              `${whole}과 ${formatFrac(altRem, bottles)}L`,
              `${whole + 1}L`
              { text: `${formatFraction(bottles, totalLit)}L`, reason: '나누는 수(병의 수)와 나누어지는 수(물의 양)의 분자·분모를 거꾸로 놓은 오답입니다.' },
              { text: `${whole}과 ${wrongRem}/${bottles}L`, reason: '가분수를 대분수로 고치는 과정에서 나머지를 잘못 구한 오답입니다.' },
              { text: `${whole + 1}L`, reason: '나머지 분수 부분을 무시하고 몫을 올림해 정수로 계산한 오답입니다.' },
              { text: `${Math.max(1, whole - 1)}L`, reason: '나눗셈의 몫을 실제보다 작게 어림한 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `물 ${totalLit}L를 똑같은 크기의 병 ${bottles}개에 남김없이 나누어 담으려고 합니다. 한 병에 담기는 물의 양은 몇 L인가요?`,
              variablesInfo: { 전체물: `${totalLit}L`, 병수: `${bottles}개` },
              options,
              answerIndex,
              optionReasons,
              hint: `(전체 물의 양) ÷ (병의 개수) = ${totalLit} ÷ ${bottles} = ${totalLit}/${bottles} 로 나타낸 뒤 대분수로 정리해 보세요.`,
              steps: [
                `한 병에 담기는 물의 양은 전체 양을 병의 개수로 나눈 ${totalLit} ÷ ${bottles} = ${totalLit}/${bottles}L 입니다.`,
                `대분수로 나타내면 ${totalLit} ÷ ${bottles} = 몫이 ${whole}, 나머지가 ${rem}이므로 ${correct}입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-09',
          dayIndex: 8,
          unit: '초6-2 · 소수의 나눗셈',
          standardCode: '[6수01-11]',
          standardName: '소수의 나눗셈의 계산 원리를 이해하고 몫과 남는 양을 구할 수 있다.',
          sourceRef: '초등 수학 6-2 교과서 2단원 (소수의 나눗셈 몫과 남는 양)',
          difficulty: '★★☆ 표준',
          conceptSummary: '소수의 나눗셈에서 몫을 자연수까지 구할 때, 남는 양의 소수점은 원래 나누어지는 수의 소수점 위치를 그대로 따릅니다.',
          formula: '(나누어지는 수) = (나누는 수) × (몫) + (남는 양)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const div = rng.pick([2, 4, 5]);
              const ans = rng.pick([1.2, 1.4, 2.3, 3.1, 4.2]);
              const num = cleanNum(ans * div);
              const correct = `${ans}`;
              const distractors = [`${Math.round(ans * 10)}`, `${cleanNum(ans + 0.3)}`, `${cleanNum(ans / 2)}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-2 교과서 2단원 (소수 나누기 자연수)',
                question: `다음 나눗셈의 몫을 구하시오. [ ${num} ÷ ${div} ]`,
                variablesInfo: { 나누어지는수: num, 나누는수: div, 몫: ans },
                options,
                answerIndex,
                hint: `자연수 나눗셈과 같은 방법으로 계산하고 소수점 위치를 그대로 올려 찍으세요.`,
                steps: [
                  `소수의 나눗셈은 자연수 나눗셈과 같은 방법으로 계산합니다.`,
                  `${num} ÷ ${div} = ${ans} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 소수 나눗셈에서 남는 양(소수점 위치 착오 킬러)
              const total = rng.pick([15.8, 17.5, 19.4, 21.6]);
              const piece = rng.pick([3, 4, 5]);
              const count = Math.floor(total / piece);
              const rem = Math.round((total - piece * count) * 10) / 10;
              const correct = `${count}도막, 남는 양 ${rem} m`;
              const distractors = [
                `${count}도막, 남는 양 ${(rem * 10).toFixed(0)} m`,
                `${count}도막, 남는 양 ${(rem / 10).toFixed(2)} m`,
                `${count + 1}도막, 남는 양 0 m`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-2 최상위수학 (소수 나눗셈에서 남는 양의 소수점 위치)',
                question: `길이가 ${total} m인 철사를 ${piece} m씩 자르려고 합니다. 만들 수 있는 가장 많은 도막 수와 남는 철사의 길이는?`,
                variablesInfo: { 전체철사: `${total}m`, 한도막: `${piece}m`, 도막수: count, 남는양: `${rem}m` },
                options,
                answerIndex,
                hint: `남는 양의 소수점은 원래 나누어지는 수(${total})의 소수점 자리에 맞추어 찍어야 합니다!`,
                steps: [
                  `${total} ÷ ${piece} 에서 자연수 몫은 ${count}입니다. (${piece} × ${count} = ${piece * count} m)`,
                  `남는 철사의 길이는 원래의 소수점 위치를 그대로 내려찍으므로 ${total} − ${piece * count} = ${rem} m 입니다.`,
                  `따라서 ${count}도막을 만들고 ${rem} m가 남습니다.`
                ]
              };
            }

            const total = rng.pick([12.6, 14.4, 15.6, 18.2, 21.6]);
            const piece = rng.pick([1.2, 1.4, 1.8, 2.4]);
            const quotient = Math.floor(total / piece);
            const remainder = Math.round((total - quotient * piece) * 10) / 10;

            const correct = `${quotient}도막 (남는 리본 ${remainder}m)`;
            const distractors = [
              `${quotient}도막 (남는 리본 ${(remainder * 10).toFixed(0)}m)`,
              `${quotient + 1}도막 (남김없이 사용)`,
              `${quotient}도막 (남는 리본 ${(remainder / 10).toFixed(2)}m)`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `길이가 ${total}m인 리본을 ${piece}m씩 잘라 선물 상자를 묶으려고 합니다. 최대 몇 도막을 만들 수 있고, 남는 리본은 몇 m인가요?`,
              variablesInfo: { 전체길이: `${total}m`, 자르는단위: `${piece}m` },
              options,
              answerIndex,
              hint: `소수의 나눗셈에서 남는 양(나머지)의 소수점은 원래 나누어지는 수(${total}m)의 소수점 자리를 그대로 내려찍어야 합니다!`,
              steps: [
                `${total} ÷ ${piece} 에서 몫을 자연수 자리까지 구하면 ${quotient}도막이 됩니다. (${piece} × ${quotient} = ${(piece * quotient).toFixed(1)}m 사용)`,
                `남는 리본의 길이는 ${total} − ${(piece * quotient).toFixed(1)} = ${remainder}m 입니다. (나머지의 소수점 위치 주의)`
              ]
            };
          }
        },
        {
          id: 'BAS-10',
          dayIndex: 9,
          unit: '초6-2 · 원의 넓이',
          standardCode: '[6수03-03]',
          standardName: '원주와 원의 넓이를 구하는 방법을 이해하고, 이를 구할 수 있다.',
          sourceRef: '초등 수학 6-2 교과서 5단원 (원의 넓이)',
          difficulty: '★★☆ 표준',
          conceptSummary: '원의 넓이는 반지름 × 반지름 × 원주율(3.14)로 계산합니다.',
          formula: '원의 넓이 = 반지름 × 반지름 × 원주율',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const r = rng.pick([2, 3, 5, 10]);
              const area = cleanNum(r * r * 3.14, 2);
              const correct = `${area} cm²`;
              const distractors = [`${cleanNum(2 * r * 3.14, 2)} cm²`, `${cleanNum(area + 3.14, 2)} cm²`, `${r * r} cm²`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-2 교과서 5단원 (원의 넓이 기본 공식)',
                question: `반지름의 길이가 ${r} cm인 원의 넓이는? (원주율: 3.14)`,
                variablesInfo: { 반지름: r, 원주율: 3.14, 넓이: area },
                options,
                answerIndex,
                hint: `원의 넓이 공식 = (반지름) × (반지름) × (원주율 3.14) 입니다.`,
                steps: [
                  `원의 넓이 공식은 (반지름) × (반지름) × (원주율) 입니다.`,
                  `${r} × ${r} × 3.14 = ${area} cm² 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 동심원 도넛 모양 넓이 (최상위 심화)
              const rIn = rng.pick([3, 4, 5]);
              const rOut = rIn + rng.pick([2, 3]);
              const areaOut = cleanNum(rOut * rOut * 3.14, 2);
              const areaIn = cleanNum(rIn * rIn * 3.14, 2);
              const area = cleanNum((rOut * rOut - rIn * rIn) * 3.14, 2);
              const correct = `${area} cm²`;
              const distractors = [`${cleanNum((rOut - rIn) * (rOut - rIn) * 3.14, 2)} cm²`, `${cleanNum(area + 6.28, 2)} cm²`, `${rOut * rOut - rIn * rIn} cm²`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-2 디딤돌 최상위수학 (동심원으로 둘러싸인 도넛 모양의 넓이)',
                question: `한 점을 중심으로 하는 두 원이 있습니다. 큰 원의 반지름은 ${rOut} cm이고 작은 원의 반지름은 ${rIn} cm일 때, 두 원 사이의 도넛 모양 부분의 넓이는? (원주율: 3.14)`,
                variablesInfo: { 큰원반지름: rOut, 작은원반지름: rIn, 넓이차: area },
                options,
                answerIndex,
                hint: `(큰 원의 넓이) − (작은 원의 넓이) = (${rOut}² − ${rIn}²) × 3.14 로 묶어서 계산해 보세요.`,
                steps: [
                  `큰 원의 넓이: ${rOut} × ${rOut} × 3.14 = ${areaOut} cm²`,
                  `작은 원의 넓이: ${rIn} × ${rIn} × 3.14 = ${areaIn} cm²`,
                  `두 원 사이의 넓이 = (${rOut}² − ${rIn}²) × 3.14 = ${rOut * rOut - rIn * rIn} × 3.14 = ${area} cm² 입니다.`
                ]
              };
            }

            const r = rng.pick([3, 4, 5, 6, 8, 10]);
            const pi = 3.14;
            const area = Math.round(r * r * pi * 100) / 100;
            const circumference = Math.round(2 * r * pi * 100) / 100;

            const correct = `넓이 ${area}cm², 원주 ${circumference}cm`;
            const distractors = [
              `넓이 ${circumference}cm², 원주 ${area}cm`,
              `넓이 ${Math.round(r * r * 3.1 * 100) / 100}cm², 원주 ${circumference}cm`,
              `넓이 ${area}cm², 원주 ${Math.round(r * pi * 100) / 100}cm`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `반지름의 길이가 ${r}cm인 원 모양 화단의 넓이와 둘레(원주)를 바르게 짝지은 것은? (원주율: 3.14)`,
              variablesInfo: { 반지름: `${r}cm`, 원주율: pi },
              options,
              answerIndex,
              hint: `(원주) = 지름 × 3.14 = 2 × 반지름 × 3.14 이고, (원의 넓이) = 반지름 × 반지름 × 3.14 입니다.`,
              steps: [
                `원주는 지름 × 원주율이므로 2 × ${r} × 3.14 = ${circumference}cm 입니다.`,
                `원의 넓이는 반지름 × 반지름 × 원주율이므로 ${r} × ${r} × 3.14 = ${area}cm² 입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-11',
          dayIndex: 10,
          unit: '초6-1 · 직육면체의 부피와 겉넓이',
          standardCode: '[6수03-08]',
          standardName: '직육면체와 정육면체의 겉넓이와 부피를 구하는 방법을 이해하고 구할 수 있다.',
          sourceRef: '초등 수학 6-1 교과서 6단원 (직육면체의 부피와 겉넓이)',
          difficulty: '★★☆ 표준',
          conceptSummary: '직육면체의 부피 = 가로 × 세로 × 높이, 겉넓이 = 2 × (가로×세로 + 세로×높이 + 가로×높이) 입니다.',
          formula: '부피 = a × b × h,  겉넓이 = 2(ab + bh + ha)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.int(2, 5);
              const b = rng.int(3, 6);
              const c = rng.int(4, 8);
              const vol = a * b * c;
              const correct = `${vol} cm³`;
              const distractors = [`${(a + b + c) * 4} cm³`, `${vol + 10} cm³`, `${a * b + c} cm³`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-1 교과서 6단원 (직육면체의 부피)',
                question: `가로 ${a} cm, 세로 ${b} cm, 높이 ${c} cm인 직육면체의 부피는?`,
                variablesInfo: { 가로: a, 세로: b, 높이: c, 부피: vol },
                options,
                answerIndex,
                hint: `직육면체의 부피 = (가로) × (세로) × (높이) 입니다.`,
                steps: [
                  `직육면체의 부피 = (가로) × (세로) × (높이) 입니다.`,
                  `부피 = ${a} × ${b} × ${c} = ${vol} cm³ 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 정육면체 겉넓이에서 부피 역산
              const a = rng.pick([2, 3, 4, 5, 6]);
              const surf = 6 * a * a;
              const vol = a * a * a;
              const correct = `${vol} cm³`;
              const distractors = [`${surf} cm³`, `${a * a} cm³`, `${vol + 8} cm³`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-1 최상위수학 (정육면체 겉넓이와 부피의 상호 역산)',
                question: `겉넓이가 ${surf} cm²인 정육면체의 부피는 몇 cm³인가요?`,
                variablesInfo: { 겉넓이: surf, 한모서리: a, 부피: vol },
                options,
                answerIndex,
                hint: `정육면체는 6개의 면의 넓이가 모두 같으므로 한 면의 넓이는 (겉넓이 ÷ 6)입니다. 한 모서리의 길이를 구한 뒤 세제곱하세요.`,
                steps: [
                  `정육면체의 겉넓이는 (한 모서리)² × 6 = ${surf} cm² 입니다.`,
                  `한 면의 넓이는 ${surf} ÷ 6 = ${a * a} cm² 이므로, 한 모서리의 길이는 ${a} cm입니다.`,
                  `따라서 정육면체의 부피는 ${a} × ${a} × ${a} = ${vol} cm³ 입니다.`
                ]
              };
            }

            const a = rng.int(3, 7);
            const b = rng.int(3, 8);
            const c = rng.int(4, 9);

            const vol = a * b * c;
            const surf = 2 * (a * b + b * c + c * a);

            const correct = `부피 ${vol}cm³, 겉넓이 ${surf}cm²`;
            const distractors = [
              `부피 ${surf}cm³, 겉넓이 ${vol}cm²`,
              `부피 ${vol}cm³, 겉넓이 ${a * b + b * c + c * a}cm²`,
              `부피 ${(a + b + c) * 4}cm³, 겉넓이 ${surf}cm²`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체 모양 상자의 부피와 겉넓이를 바르게 짝지은 것은?`,
              variablesInfo: { 가로: `${a}cm`, 세로: `${b}cm`, 높이: `${c}cm` },
              options,
              answerIndex,
              hint: `(부피) = 가로 × 세로 × 높이, (겉넓이) = 2 × (가로×세로 + 세로×높이 + 가로×높이) 입니다.`,
              steps: [
                `부피는 가로 × 세로 × 높이 = ${a} × ${b} × ${c} = ${vol}cm³ 입니다.`,
                `겉넓이는 서로 마주 보는 세 쌍의 면의 넓이 합이므로 2 × (${a * b} + ${b * c} + ${c * a}) = ${surf}cm² 입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-12',
          dayIndex: 11,
          unit: '초5-1 · 다각형의 둘레와 넓이 (마름모)',
          standardCode: '[5수03-05]',
          standardName: '마름모의 넓이를 구하는 방법을 이해하고 이를 구할 수 있다.',
          sourceRef: '초등 수학 5-1 교과서 6단원 (마름모의 넓이)',
          difficulty: '★☆☆ 기초',
          conceptSummary: '마름모의 넓이는 두 대각선에 접하는 직사각형 넓이의 절반과 같습니다.',
          formula: '마름모의 넓이 = (한 대각선 × 다른 대각선) ÷ 2',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const d1 = rng.pick([4, 6, 8, 10]);
              const d2 = rng.pick([6, 8, 12]);
              const area = (d1 * d2) / 2;
              const correct = `${area} cm²`;
              const distractors = [`${d1 * d2} cm²`, `${area + 4} cm²`, `${(d1 + d2) * 2} cm²`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-1 교과서 6단원 (마름모의 넓이)',
                question: `두 대각선의 길이가 각각 ${d1} cm, ${d2} cm인 마름모의 넓이는?`,
                variablesInfo: { 대각선1: d1, 대각선2: d2, 넓이: area },
                options,
                answerIndex,
                hint: `마름모의 넓이 = (한 대각선) × (다른 대각선) ÷ 2 입니다.`,
                steps: [
                  `마름모의 넓이 공식은 (한 대각선 × 다른 대각선) ÷ 2 입니다.`,
                  `${d1} × ${d2} ÷ 2 = ${area} cm² 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 마름모 넓이와 한 대각선에서 다른 대각선 역산
              const d1 = rng.pick([6, 8, 10, 12]);
              const d2 = rng.pick([5, 7, 9, 11]);
              const area = (d1 * d2) / 2;
              const correct = `${d2} cm`;
              const distractors = [`${d2 + 2} cm`, `${d2 - 1} cm`, `${Math.round(area / d1)} cm`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-1 최상위수학 (마름모 대각선 길이 역산)',
                question: `넓이가 ${area} cm²이고 한 대각선의 길이가 ${d1} cm인 마름모의 다른 대각선의 길이는 몇 cm인가요?`,
                variablesInfo: { 넓이: area, 대각선1: d1, 대각선2: d2 },
                options,
                answerIndex,
                hint: `마름모 넓이 공식 (대각선1 × 대각선2 ÷ 2 = 넓이)에서 양변에 2를 곱하고 ${d1}(으)로 나누어 보세요.`,
                steps: [
                  `마름모의 넓이 = ${d1} × (다른 대각선) ÷ 2 = ${area} cm²`,
                  `${d1} × (다른 대각선) = ${area * 2}`,
                  `따라서 다른 대각선의 길이는 ${area * 2} ÷ ${d1} = ${d2} cm입니다.`
                ]
              };
            }

            const d1 = rng.int(6, 16);
            const d2 = rng.int(4, 14);
            const area = (d1 * d2) / 2;

            const correct = `${area} cm²`;
            const distractors = [
              `${d1 * d2} cm²`,
              `${(d1 + d2) * 2} cm²`,
              `${area + d1} cm²`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `두 대각선의 길이가 각각 ${d1}cm, ${d2}cm인 마름모 모양 연의 넓이는 몇 cm²인가요?`,
              variablesInfo: { 대각선1: `${d1}cm`, 대각선2: `${d2}cm` },
              options,
              answerIndex,
              hint: `마름모의 넓이 = (한 대각선의 길이 × 다른 대각선의 길이) ÷ 2 공식을 적용해 보세요. 직사각형 넓이의 절반입니다.`,
              steps: [
                `마름모의 넓이 공식은 (한 대각선 × 다른 대각선) ÷ 2 입니다.`,
                `두 대각선의 곱은 ${d1} × ${d2} = ${d1 * d2} 입니다.`,
                `따라서 넓이는 ${d1 * d2} ÷ 2 = ${area} cm² 입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-13',
          dayIndex: 12,
          unit: '초5-2 · 규칙과 대응',
          standardCode: '[5수02-02]',
          standardName: '두 양 사이의 대응 관계를 표와 식으로 나타낼 수 있다.',
          sourceRef: '초등 수학 5-2 교과서 3단원 (규칙과 대응)',
          difficulty: '★★☆ 표준',
          conceptSummary: '도형을 연속하여 만들 때 필요한 부품 수는 (기본 고정 개수) + (추가 도형 수 × 도형당 추가 개수)의 일차식 대응 관계를 갖습니다.',
          formula: 'y = a × x + b (x: 도형의 개수, y: 필요한 성냥개비 수)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const step = rng.pick([3, 4, 5]);
              const n = rng.int(3, 7);
              const total = step * n;
              const correct = `${total}개`;
              const distractors = [`${total + step}개`, `${total - 1}개`, `${n * 2}개`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 5-2 교과서 3단원 (규칙과 대응 기본)',
                question: `정${step}각형을 1개 만드는 데 성냥개비가 ${step}개 필요합니다. 떨어진 정${step}각형을 총 ${n}개 만드는 데 필요한 성냥개비는?`,
                variablesInfo: { 도형: `정${step}각형`, 개수: n, 총성냥: total },
                options,
                answerIndex,
                hint: `도형 1개당 필요한 성냥개비 수에 도형의 개수를 곱하세요.`,
                steps: [
                  `도형의 수와 성냥개비의 수는 ${step}배의 대응 관계입니다.`,
                  `${step} × ${n} = ${total}개입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 성냥개비 총 개수에서 도형 수 역산 (최상위 심화)
              const n = rng.int(10, 20);
              const totalMatches = 2 * n + 1; // 정삼각형 이어붙이기
              const correct = `${n}개`;
              const distractors = [`${n - 1}개`, `${n + 1}개`, `${Math.floor(totalMatches / 3)}개`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 5-2 디딤돌 최상위수학 (성냥개비 규칙과 대응 역산 킬러)',
                question: `정삼각형을 한 변씩 이어 붙여 긴 띠를 만듭니다. 사용한 성냥개비가 총 ${totalMatches}개일 때, 만들어진 정삼각형은 모두 몇 개인가요?`,
                variablesInfo: { 총성냥개비: totalMatches, 정삼각형수: n },
                options,
                answerIndex,
                hint: `첫 번째 정삼각형은 3개, 이후 추가되는 정삼각형마다 2개씩 늘어나므로 식은 (성냥개비 수) = 2 × (삼각형 수) + 1 입니다.`,
                steps: [
                  `정삼각형을 이어 붙일 때 필요한 성냥개비의 규칙은 (성냥개비 수) = 2 × (삼각형 수) + 1 입니다.`,
                  `2 × (삼각형 수) + 1 = ${totalMatches}`,
                  `2 × (삼각형 수) = ${totalMatches - 1}`,
                  `따라서 정삼각형의 수는 ${totalMatches - 1} ÷ 2 = ${n}개입니다.`
                ]
              };
            }

            const shape = rng.pick([
              { name: '정사각형', base: 4, diff: 3, rule: '3 × □ + 1' },
              { name: '정삼각형', base: 3, diff: 2, rule: '2 × □ + 1' },
              { name: '정육각형', base: 6, diff: 5, rule: '5 × □ + 1' }
            ]);

            const n = rng.int(8, 15);
            const totalMatches = shape.diff * n + 1;

            const correct = `${totalMatches}개 (대응식: ${shape.rule})`;
            const distractors = [
              { text: `${shape.base * n}개 (대응식: ${shape.base} × □)`, reason: '도형을 이어 붙일 때 겹치는 변 1개를 고려하지 않고 변의 수를 그대로 곱한 오답입니다.' },
              { text: `${shape.diff * n}개 (대응식: ${shape.diff} × □)`, reason: '첫 번째 도형을 완성하는 데 필요한 추가 변 1개(+1)를 누락한 오답입니다.' },
              { text: `${totalMatches + shape.diff}개 (대응식: ${shape.diff} × □ + ${shape.diff + 1})`, reason: '대응 관계식의 상수항을 잘못 세워 성냥개비가 더 많게 계산된 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `성냥개비로 한 변씩 겹치게 하여 ${shape.name}을 가로로 ${n}개 이어 붙이려고 합니다. 필요한 성냥개비는 총 몇 개이며, 도형의 수(□)와 성냥개비 수(○) 사이의 대응 관계식으로 옳은 것은?`,
              variablesInfo: { 도형: shape.name, 도형개수: n, 필요한성냥개비: totalMatches },
              options,
              answerIndex,
              optionReasons,
              hint: `첫 번째 도형에는 ${shape.base}개가 필요하지만, 다음 도형부터는 겹치는 변 1개를 제외하고 ${shape.diff}개씩만 추가됩니다. 대응식은 ○ = ${shape.rule} 입니다.`,
              steps: [
                `첫 번째 ${shape.name}에 성냥개비 ${shape.base}개가 필요하고, 이후 1개 이어 붙일 때마다 변 1개가 겹치므로 ${shape.diff}개씩 늘어납니다.`,
                `따라서 도형의 수(□)와 성냥개비 수(○) 사이의 대응 관계는 ○ = ${shape.diff} × □ + 1 입니다.`,
                `도형 ${n}개를 만드는 데 필요한 성냥개비는 ${shape.diff} × ${n} + 1 = ${totalMatches}개입니다.`
              ]
            };
          }
        },
        {
          id: 'BAS-14',
          dayIndex: 13,
          unit: '초6-2 · 원그래프와 띠그래프',
          standardCode: '[6수05-02]',
          standardName: '띠그래프와 원그래프를 알고, 이를 해석할 수 있다.',
          sourceRef: '초등 수학 6-2 교과서 4단원 (비율그래프의 해석)',
          difficulty: '★★☆ 표준',
          conceptSummary: '원그래프의 전체 각도는 360°이고 전체 백분율은 100%입니다. 특정 항목의 실제 수량은 (전체 수량) × (비율 / 100)으로 구합니다.',
          formula: '항목의 수량 = 전체 수량 × (백분율 / 100)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const total = rng.pick([50, 100, 200]);
              const count = rng.pick([15, 25, 30, 40]);
              const pct = (count / total) * 100;
              const correct = `${pct}%`;
              const distractors = [`${pct / 2}%`, `${pct + 5}%`, `${100 - pct}%`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '초등 수학 6-2 교과서 4단원 (원그래프와 백분율)',
                question: `전체 학생 ${total}명 중 축구를 좋아하는 학생이 ${count}명입니다. 이를 원그래프에 나타낼 때 백분율은 몇 %인가요?`,
                variablesInfo: { 전체학생: total, 축구학생: count, 백분율: `${pct}%` },
                options,
                answerIndex,
                hint: `(좋아하는 학생 수 ÷ 전체 학생 수) × 100 으로 계산합니다.`,
                steps: [
                  `백분율은 (비교하는 양 ÷ 기준량) × 100 으로 계산합니다.`,
                  `(${count} / ${total}) × 100 = ${pct}% 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 백분율 차이를 통한 전체 인원수 역산 (최상위 심화)
              const pctA = 40;
              const pctB = 25;
              const diffPct = pctA - pctB; // 15%
              const total = rng.pick([200, 300, 400]);
              const diffStudents = (total * diffPct) / 100;
              const correct = `${total}명`;
              const distractors = [`${total - 50}명`, `${total + 100}명`, `${diffStudents * 10}명`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '초등 6-2 디딤돌 최상위수학 (원그래프 백분율 차이와 전체 인원수 역산)',
                question: `어느 학교 학생들의 취미를 조사하여 띠그래프로 나타내었습니다. 독서(${pctA}%)를 좋아하는 학생이 운동(${pctB}%)을 좋아하는 학생보다 ${diffStudents}명 더 많을 때, 조사에 참여한 전체 학생 수는 몇 명인가요?`,
                variablesInfo: { 독서비율: `${pctA}%`, 운동비율: `${pctB}%`, 학생수차이: diffStudents, 전체학생수: total },
                options,
                answerIndex,
                hint: `두 항목의 백분율 차이(${pctA}% − ${pctB}% = ${diffPct}%)가 실제 ${diffStudents}명에 해당합니다.`,
                steps: [
                  `독서와 운동의 백분율 차이는 ${pctA}% − ${pctB}% = ${diffPct}% 입니다.`,
                  `전체 학생의 ${diffPct}%가 ${diffStudents}명이므로, 전체 학생 수 × (${diffPct}/100) = ${diffStudents} 입니다.`,
                  `따라서 전체 학생 수는 ${diffStudents} × (100 / ${diffPct}) = ${total}명입니다.`
                ]
              };
            }

            const total = rng.pick([200, 300, 400, 500]);
            const p1 = rng.pick([30, 35, 40]);
            const p2 = rng.pick([20, 25]);
            const p3 = 100 - p1 - p2;

            const count1 = cleanNum((total * p1) / 100);
            const angle1 = cleanNum((p1 * 360) / 100);

            const correct = `${count1}명 (원그래프 중심각: ${angle1}°)`;
            const distractors = [
              `${count1}명 (원그래프 중심각: ${p1}°)`,
              `${cleanNum((total * p2) / 100)}명 (원그래프 중심각: ${angle1}°)`,
              `${count1 + 10}명 (원그래프 중심각: ${cleanNum(angle1 + 10)}°)`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `어느 학교 학생 ${total}명을 대상으로 가장 좋아하는 계절을 조사했더니 봄이 ${p1}%, 여름이 ${p2}%, 기타가 ${p3}%였습니다. 봄을 선택한 학생 수와 이를 원그래프로 나타낼 때 부채꼴의 중심각 크기는?`,
              variablesInfo: { 전체학생수: `${total}명`, 봄비율: `${p1}%` },
              options,
              answerIndex,
              hint: `학생 수는 전체 × (백분율/100)이고, 원그래프의 전체 중심각은 360°이므로 360 × (백분율/100)으로 중심각을 구합니다.`,
              steps: [
                `봄을 선택한 학생 수는 전체 ${total}명의 ${p1}%이므로 ${total} × (${p1}/100) = ${count1}명입니다.`,
                `원 전체의 중심각은 360°이므로 봄에 해당하는 부채꼴의 중심각은 360° × (${p1}/100) = ${angle1}° 입니다.`
              ]
            };
          }
        }
      ]
    },

    // =========================================================================
    // [2] 중등 수학 (중학교 1~3학년 교육과정 14개 대표 유형)
    // =========================================================================
    middle: {
      id: 'middle',
      level: '중등 수학',
      targetGrade: '중학교 1~3학년 과정',
      title: '수와 연산·문자와 식·함수·기하의 완성',
      desc: '소인수분해와 정수·유리수, 일차·연립방정식과 부등식, 일차·이차함수 그래프, 피타고라스 정리, 삼각비와 확률까지 중학교 3개년의 핵심 개념을 총망라해 학습해 보자.',
      miniTitle: '등식의 변형과 함수적 사고',
      miniDesc: '문자를 사용하여 수학적 관계를 일반화하고, 등식과 부등식의 성질로 해를 추론하며, 그래프로 두 변수의 상관관계를 시각화하는 능력이 중등 수학의 핵심이야.',
      formula: 'ax + b = cx + d  ⇒  (a − c)x = d − b',
      example: '예: 3(x − 2) = x + 4에서 괄호를 풀고 이항하면 2x = 10, 따라서 x = 5.',
      templates: [
        {
          id: 'MID-01',
          dayIndex: 0,
          unit: '중1 · 문자와 식 (일차방정식)',
          standardCode: '[9수02-04]',
          standardName: '일차방정식을 풀 수 있고, 이를 활용하여 문제를 해결할 수 있다.',
          sourceRef: '중학교 수학 1 교과서 (문자와 식 - 괄호가 있는 일차방정식)',
          difficulty: '★☆☆ 기초',
          conceptSummary: '괄호가 있는 일차방정식은 분배법칙으로 괄호를 먼저 전개한 뒤, 일차항은 좌변으로, 상수항은 우변으로 이항하여 풉니다.',
          formula: 'a(x + b) = cx + d  →  (a − c)x = d − ab',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([2, 3, 4, 5]);
              const x = rng.int(2, 9);
              const b = rng.int(1, 15);
              const c = a * x + b;
              const correct = `x = ${x}`;
              const distractors = [`x = ${x + 2}`, `x = ${Math.max(1, x - 1)}`, `x = ${x + 4}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 1 교과서 (일차방정식의 기본 풀이)',
                question: `일차방정식 ${a}x + ${b} = ${c} 의 해는?`,
                variablesInfo: { 일차항: `${a}x`, 상수: b, 우변: c, 해: x },
                options,
                answerIndex,
                hint: `상수항 ${b}을 우변으로 이항한 뒤 양변을 x의 계수인 ${a}(으)로 나누어 보세요.`,
                steps: [
                  `상수항 ${b}을 우변으로 이항하면 ${a}x = ${c} − ${b} = ${c - b} 입니다.`,
                  `양변을 ${a}(으)로 나누면 x = ${c - b} ÷ ${a} = ${x} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const denom = rng.pick([3, 4, 5]);
              const b = rng.int(1, 10);
              let minA = 1;
              while ((b + minA) % denom !== 0) minA++;

              const correct = `a = ${minA}`;
              const distractors = [`a = ${minA + 1}`, `a = ${minA + denom}`, `a = ${Math.max(1, denom - 1)}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중1 쎈수학 C단계 / 내신 기출 킬러 (해가 자연수가 되는 상수 조건)',
                question: `x에 대한 일차방정식 ${denom}x − a = ${b} 의 해가 자연수가 되도록 하는 가장 작은 자연수 a의 값은?`,
                variablesInfo: { 방정식: `${denom}x − a = ${b}`, 나누는수: denom, 상수b: b, 정답a: minA },
                options,
                answerIndex,
                hint: `방정식을 풀어 x = (${b} + a) / ${denom} 형태로 나타낸 후, 분자 (${b} + a)가 ${denom}의 배수가 되는 가장 작은 자연수 a를 찾아보세요.`,
                steps: [
                  `${denom}x − a = ${b} 에서 미지수 x에 대해 정리하면 ${denom}x = ${b} + a 이므로 x = (${b} + a) / ${denom} 입니다.`,
                  `해 x가 자연수가 되려면 분자인 (${b} + a)가 ${denom}의 양의 배수이어야 합니다.`,
                  `a가 자연수(a ≥ 1)이므로 (${b} + a) ≥ ${b + 1} 입니다.`,
                  `${b + 1} 이상의 수 중 ${denom}의 배수가 되는 가장 작은 수는 ${b + minA}이므로, a = ${minA} 입니다.`
                ]
              };
            }

            const x = rng.int(2, 11) * (rng.next() > 0.25 ? 1 : -1);
            const a = rng.int(3, 6);
            const c = rng.int(1, a - 1);
            const b = rng.int(-6, 6) || 2;
            const d = a * (x + b) - c * x;

            const bStr = b > 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
            const dStr = d === 0 ? '' : (d > 0 ? ` + ${d}` : ` − ${Math.abs(d)}`);
            const cStr = c === 1 ? 'x' : `${c}x`;

            const correct = `x = ${x}`;
            const wrongDist = Math.round((d - b) / (a - c));
            const wrongSign = Math.round((d + a * b) / (a - c));
            const distractors = [
              `x = ${-x}`,
              `x = ${wrongSign !== x ? wrongSign : x + 2}`,
              `x = ${wrongDist !== x ? wrongDist : x - 3}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `일차방정식 ${a}(x ${bStr}) = ${cStr}${dStr} 의 해를 구하면?`,
              variablesInfo: { 계수a: a, 상수b: b, 우변일차항계수: c, 해x: x },
              options,
              answerIndex,
              hint: `좌변에 분배법칙을 적용할 때 ${a}를 x와 ${b} 모두에 곱해야 합니다!`,
              steps: [
                `분배법칙을 이용하여 좌변의 괄호를 풀면 ${a}x ${a * b >= 0 ? '+ ' + (a * b) : '− ' + Math.abs(a * b)} = ${cStr}${dStr} 입니다.`,
                `미지수 x가 있는 항을 좌변으로, 상수항을 우변으로 이항하면 (${a} − ${c})x = ${d} − (${a * b}) 입니다.`,
                `정리하면 ${a - c === 1 ? '' : a - c}x = ${d - a * b} 이므로 양변을 ${a - c}(으)로 나누면 x = ${x} 입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-02',
          dayIndex: 1,
          unit: '중1 · 수와 연산 (소인수분해)',
          standardCode: '[9수01-01]',
          standardName: '소인수분해의 뜻을 알고, 자연수를 소인수분해할 수 있다.',
          sourceRef: '중학교 수학 1 교과서 1단원 (소인수분해와 약수의 개수)',
          difficulty: '★★☆ 표준',
          conceptSummary: '자연수 N이 N = a^m × b^n (a, b는 서로 다른 소수)으로 소인수분해될 때, N의 약수의 개수는 (m + 1) × (n + 1)개입니다.',
          formula: 'N = p^a × q^b 의 약수의 개수 = (a + 1)(b + 1)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const p1 = rng.pick([2, 3]);
              const p2 = rng.pick([5, 7]);
              const num = p1 * p1 * p2;
              const correct = `${p1}² × ${p2}`;
              const distractors = [`${p1} × ${p2}²`, `${p1 * p2} × ${p1}`, `${p1}³ × ${p2}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 1 교과서 1단원 (소인수분해 기본)',
                question: `자연수 ${num}을(를) 바르게 소인수분해한 것은?`,
                variablesInfo: { 자연수: num, 소인수분해: correct },
                options,
                answerIndex,
                hint: `소수 2, 3, 5, 7로 나누어 떨어지지 않을 때까지 차례대로 나누어 보세요.`,
                steps: [
                  `${num}을 가장 작은 소수인 ${p1}(으)로 나누면 몫은 ${num / p1}입니다.`,
                  `${num / p1}을 다시 ${p1}(으)로 나누면 몫은 ${p2}입니다.`,
                  `따라서 ${num} = ${p1} × ${p1} × ${p2} = ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 제곱수 만들기 (블랙라벨 / 쎈C 킬러)
              const a = rng.pick([1, 2, 3]);
              const b = rng.pick([1, 3]); // 홀수 지수들
              const c = rng.pick([2, 4]); // 짝수 지수
              // N = 2^a * 3^b * 5^c
              // 제곱수가 되려면 모든 지수가 짝수여야 하므로 곱해야 할 가장 작은 자연수는 2^(a%2) * 3^(b%2)
              const pA = a % 2 === 1 ? 2 : 1;
              const pB = b % 2 === 1 ? 3 : 1;
              const minK = pA * pB;
              const N = Math.pow(2, a) * Math.pow(3, b) * (c === 2 ? 25 : 1);
              const correct = `${minK}`;
              const distractors = [`${minK * 2}`, `${minK * 4}`, `${minK + 1}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중1 쎈수학 C단계 / 블랙라벨 (자연수를 곱하여 제곱수 만들기)',
                question: `${N}에 가장 작은 자연수 k를 곱하여 어떤 자연수의 제곱이 되도록 하려고 합니다. 자연수 k의 값은?`,
                variablesInfo: { 자연수: N, 곱하는수: minK },
                options,
                answerIndex,
                hint: `어떤 자연수의 제곱이 되려면 소인수분해했을 때 모든 소인수의 지수가 '짝수'이어야 합니다.`,
                steps: [
                  `${N}을 소인수분해하면 소인수의 지수 중 홀수인 소인수를 찾습니다.`,
                  `지수가 홀수인 소인수는 ${pA > 1 ? '2' : ''}${pA > 1 && pB > 1 ? ', ' : ''}${pB > 1 ? '3' : ''}입니다.`,
                  `모든 지수를 짝수로 만들어 주기 위해 곱해야 하는 가장 작은 자연수는 k = ${minK}입니다.`
                ]
              };
            }

            const p1 = rng.pick([2, 3]);
            const p2 = p1 === 2 ? rng.pick([3, 5, 7]) : rng.pick([5, 7]);
            const e1 = rng.int(2, 4);
            const e2 = rng.int(1, 2);
            const num = Math.pow(p1, e1) * Math.pow(p2, e2);
            const divisorCount = (e1 + 1) * (e2 + 1);

            const correct = `${divisorCount}개`;
            const distractors = [
              { text: `${e1 * e2}개`, reason: '각 소인수의 지수에 1을 더하지 않고 지수끼리만 곱한 오답입니다.' },
              { text: `${(e1 + 1) + (e2 + 1)}개`, reason: '각 지수에 1을 더한 뒤 곱하지 않고 서로 더한 오답입니다.' },
              { text: `${divisorCount + 2}개`, reason: '소인수분해의 지수를 잘못 구해 약수 개수가 2개 더 크게 나온 오답입니다.' },
              { text: `${e1 + e2}개`, reason: '지수에 1을 더하지 않고 소인수의 지수끼리만 단순 합산한 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `자연수 ${num}의 약수의 총개수를 구하시오.`,
              variablesInfo: { 수: num, 소인수분해: `${p1}^${e1} × ${p2}^${e2}`, 약수개수: divisorCount },
              options,
              answerIndex,
              optionReasons,
              hint: `어떤 자연수가 a^m × b^n으로 소인수분해될 때, 약수의 총개수는 (m + 1) × (n + 1)개입니다.`,
              steps: [
                `${num}을 소인수분해하면 ${p1}^${e1} × ${p2}^${e2} 입니다.`,
                `약수의 개수는 각 소인수의 지수에 1을 더한 뒤 곱하여 구합니다.`,
                `따라서 약수의 총개수는 (${e1} + 1) × (${e2} + 1) = ${e1 + 1} × ${e2 + 1} = ${divisorCount}개입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-03',
          dayIndex: 2,
          unit: '중1 · 일차방정식의 활용',
          standardCode: '[9수02-05]',
          standardName: '다양한 실생활 문제를 일차방정식으로 나타내어 해결할 수 있다.',
          sourceRef: '중학교 수학 1 교과서 (거리·속력·시간 방정식 활용 대표 유형)',
          difficulty: '★★☆ 표준',
          conceptSummary: '왕복하거나 속력이 바뀔 때 전체 걸린 시간은 (갈 때 걸린 시간) + (올 때 걸린 시간) = (거리/갈 때 속력) + (거리/올 때 속력)으로 식을 세웁니다.',
          formula: '시간 = 거리 ÷ 속력',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const speed = rng.pick([4, 5, 6, 10, 60]);
              const time = rng.pick([2, 3, 4]);
              const dist = speed * time;
              const correct = `${dist} km`;
              const distractors = [`${speed + time} km`, `${dist + 10} km`, `${Math.round(dist / 2)} km`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 1 교과서 (거리·속력·시간 기본 관계)',
                question: `시속 ${speed} km로 ${time}시간 동안 쉬지 않고 달렸을 때 이동한 거리는?`,
                variablesInfo: { 속력: `시속 ${speed}km`, 시간: `${time}시간`, 거리: `${dist}km` },
                options,
                answerIndex,
                hint: `거리 = 속력 × 시간 입니다.`,
                steps: [
                  `거리 = 속력 × 시간 공식에 대입합니다.`,
                  `${speed} × ${time} = ${dist} km 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 트랙 달리기 반대 방향 마주치기 (내신 킬러 - 정수 시간 보장)
              const [vA, vB] = rng.pick([
                [120, 80], [150, 100], [180, 120],
                [140, 60], [160, 90], [130, 70]
              ]);
              const t = rng.pick([4, 5, 6, 8, 10]);
              const track = (vA + vB) * t;
              const correct = `${t}분 후`;
              const distractors = [`${t + 2}분 후`, `${Math.round(track / vA)}분 후`, `${Math.round(track / vB)}분 후`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중1 쎈수학 C단계 / 일품 (호수 둘레 반대 방향 달리기 킬러)',
                question: `둘레의 길이가 ${track} m인 호수 트랙의 같은 지점에서 A와 B가 동시에 출발하여 서로 반대 방향으로 달립니다. A는 분속 ${vA} m, B는 분속 ${vB} m로 달릴 때, 두 사람이 처음으로 다시 만나는 것은 출발한 지 몇 분 후인가요?`,
                variablesInfo: { 트랙둘레: `${track}m`, A속력: `분속 ${vA}m`, B속력: `분속 ${vB}m`, 만나는시간: t },
                options,
                answerIndex,
                hint: `두 사람이 서로 반대 방향으로 달려 마주칠 때까지 달린 거리의 합은 호수의 둘레(${track} m)와 같습니다.`,
                steps: [
                  `t분 동안 A가 달린 거리는 ${vA}t m, B가 달린 거리는 ${vB}t m입니다.`,
                  `반대 방향으로 달려 만났으므로 두 사람이 달린 거리의 합이 호수 둘레가 됩니다: ${vA}t + ${vB}t = ${track}`,
                  `(${vA} + ${vB})t = ${vA + vB}t = ${track} 이므로 t = ${track} ÷ ${vA + vB} = ${t}분 후입니다.`
                ]
              };
            }

            const [dist, vGo, vBack] = rng.pick([
              [12, 6, 4], [24, 6, 4], [12, 6, 2], [18, 6, 2],
              [12, 4, 2], [24, 4, 2], [15, 5, 3], [30, 5, 3],
              [18, 6, 3], [24, 8, 4]
            ]);
            const tGo = cleanNum(dist / vGo);
            const tBack = cleanNum(dist / vBack);
            const totalHours = cleanNum(tGo + tBack);
            const avgSpeed = cleanNum((vGo + vBack) / 2);

            const avgSpeedDist = Number((((vGo + vBack) / 2) * totalHours / 2).toFixed(1));
            const sumSpeedDist = Math.round((vGo + vBack) * totalHours);
            const correct = `${dist} km`;
            const distractors = [
              { text: `${avgSpeedDist} km`, reason: '왕복 속력의 단순 산술평균((갈 때 + 올 때) ÷ 2)으로 편도 거리를 계산한 오답입니다.' },
              { text: `${dist * 2} km`, reason: '편도 거리가 아니라 왕복 전체 거리를 답으로 구한 오답입니다.' },
              { text: `${sumSpeedDist} km`, reason: '갈 때와 올 때의 속력을 더해 총 시간에 그대로 곱한 오답입니다.' },
              { text: `${dist + 4} km`, reason: '분수 방정식의 통분·정리 과정에서 계산 착오가 생긴 오답입니다.' },
              { text: `${Math.max(2, dist - 4)} km`, reason: '갈 때와 올 때의 시간 식을 세우는 과정에서 계산 착오가 생긴 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `집에서 도서관까지 갈 때는 시속 ${vGo}km로 걷고, 올 때는 시속 ${vBack}km로 걸어서 왕복하는 데 총 ${totalHours}시간이 걸렸습니다. 집에서 도서관까지의 거리는 몇 km인가요?`,
              variablesInfo: { 갈때속력: `시속 ${vGo}km`, 올때속력: `시속 ${vBack}km`, 총시간: `${totalHours}시간` },
              options,
              answerIndex,
              optionReasons,
              hint: `거리 x km에 대하여 (갈 때 걸린 시간) + (올 때 걸린 시간) = 총 시간으로 방정식을 세우세요. 시간 = 거리 / 속력 입니다.`,
              steps: [
                `집에서 도서관까지의 편도 거리를 x km라 하면, 갈 때 걸린 시간은 x/${vGo}시간, 올 때 걸린 시간은 x/${vBack}시간입니다.`,
                `왕복 총 시간이 ${totalHours}시간이므로 방정식은 x/${vGo} + x/${vBack} = ${totalHours} 입니다.`,
                `양변에 분모의 최소공배수를 곱하여 정리하면 x = ${dist}km 입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-04',
          dayIndex: 3,
          unit: '중2 · 일차함수와 그래프',
          standardCode: '[9수02-15]',
          standardName: '일차함수의 그래프의 성질을 이해하고, 이를 활용하여 문제를 해결할 수 있다.',
          sourceRef: '중학교 수학 2 교과서 (일차함수의 기울기와 절편)',
          difficulty: '★★☆ 표준',
          conceptSummary: '일차함수 y = ax + b에서 기울기 a는 (y 증가량)/(x 증가량)이고, x절편은 y=0일 때 x값(−b/a), y절편은 b입니다.',
          formula: 'y = ax + b 의 x절편: −b/a,  y절편: b',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([-4, -3, -2, 2, 3, 4]);
              const b = rng.int(-7, 7) || 3;
              const bSign = b > 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
              const correct = `기울기: ${a}, y절편: ${b}`;
              const distractors = [
                `기울기: ${b}, y절편: ${a}`,
                `기울기: ${-a}, y절편: ${b}`,
                `기울기: ${a}, y절편: ${-b}`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 2 교과서 (일차함수의 기울기와 절편)',
                question: `일차함수 y = ${a}x ${bSign} 의 그래프의 기울기와 y절편은?`,
                variablesInfo: { 식: `y = ${a}x ${bSign}`, 기울기: a, y절편: b },
                options,
                answerIndex,
                hint: `일차함수 y = ax + b에서 x의 계수 a는 기울기, 상수항 b는 y절편입니다.`,
                steps: [
                  `일차함수의 식 y = ax + b에서 x의 계수가 기울기이고 상수항이 y절편입니다.`,
                  `따라서 기울기는 ${a}이고 y절편은 ${b}입니다.`
                ]
              };
            }

            if (diff === '상') {
              const m = rng.pick([1, 2, 3, 4]);
              const x0 = rng.pick([2, 4, 6]);
              const b = m * x0;
              const area = cleanNum((x0 * b) / 2);
              const correct = `${area}`;
              const distractors = [`${area * 2}`, `${area + m}`, `${Math.max(1, area - 4)}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중2 일품 / 내신 고난도 기출 (직선과 좌표축으로 둘러싸인 도형의 넓이)',
                question: `일차함수 y = −${m === 1 ? '' : m}x + ${b} 의 그래프와 x축, y축으로 둘러싸인 삼각형의 넓이는?`,
                variablesInfo: { 함수식: `y = -${m}x + ${b}`, x절편: x0, y절편: b, 넓이: area },
                options,
                answerIndex,
                hint: `x절편(y=0일 때 x값)과 y절편(x=0일 때 y값)을 구한 뒤 직각삼각형의 넓이 공식을 적용해 보세요.`,
                steps: [
                  `y = 0을 대입하면 0 = −${m === 1 ? '' : m}x + ${b} 이므로 x절편은 ${x0}입니다.`,
                  `x = 0을 대입하면 y절편은 ${b}입니다.`,
                  `이 일차함수의 그래프는 원점(0, 0), (${x0}, 0), (0, ${b})를 세 꼭짓점으로 하는 직각삼각형을 이룹니다.`,
                  `따라서 삼각형의 넓이는 1/2 × 밑변(${x0}) × 높이(${b}) = ${area}입니다.`
                ]
              };
            }

            const a = rng.pick([-4, -3, -2, 2, 3, 4]);
            const xInt = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5]);
            const b = -a * xInt;
            const yInt = b;
            const sum = xInt + yInt;

            const bStr = b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
            const correct = `${sum}`;
            const distractors = [
              `${-xInt + yInt}`,
              `${a + b}`,
              `${xInt - yInt}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `일차함수 y = ${a}x ${bStr} 의 그래프의 x절편을 p, y절편을 q라 할 때, p + q의 값은?`,
              variablesInfo: { 기울기: a, x절편p: xInt, y절편q: yInt },
              options,
              answerIndex,
              hint: `y절편 q는 x=0일 때의 y값이고, x절편 p는 y=0일 때의 방정식 ${a}x ${bStr} = 0의 해입니다.`,
              steps: [
                `x = 0을 대입하면 y = ${b}이므로 y절편 q = ${yInt}입니다.`,
                `y = 0을 대입하면 ${a}x ${bStr} = 0 → ${a}x = ${-b} 이므로 x절편 p = ${xInt}입니다.`,
                `따라서 p + q = (${xInt}) + (${yInt}) = ${sum}입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-05',
          dayIndex: 4,
          unit: '중2 · 연립일차방정식',
          standardCode: '[9수02-09]',
          standardName: '미지수가 2개인 연립일차방정식을 풀 수 있다.',
          sourceRef: '중학교 수학 2 교과서 (가감법과 대입법을 이용한 연립방정식)',
          difficulty: '★★☆ 표준',
          conceptSummary: '두 일차방정식을 더하거나 빼서 한 미지수를 소거(가감법)하면 연립방정식의 해 (x, y)를 구할 수 있습니다.',
          formula: '{ ax + by = p,  cx − by = q } ⇒ (a + c)x = p + q',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const x = rng.int(1, 5);
              const y = rng.int(1, 5);
              const s1 = x + y;
              const s2 = x - y;
              const correct = `x = ${x}, y = ${y}`;
              const distractors = [`x = ${y}, y = ${x}`, `x = ${x + 1}, y = ${y - 1}`, `x = ${x * 2}, y = ${y}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 2 교과서 2단원 (연립방정식 기본 가감법)',
                question: `연립방정식 [ x + y = ${s1}, x − y = ${s2} ] 의 해는?`,
                variablesInfo: { 합: s1, 차: s2, x: x, y: y },
                options,
                answerIndex,
                hint: `두 식을 변끼리 더하면 y가 소거되어 2x = ${s1 + s2} 가 됩니다.`,
                steps: [
                  `두 식을 변끼리 더하면 (x + y) + (x − y) = 2x = ${s1 + s2} 입니다.`,
                  `양변을 2로 나누면 x = ${x} 입니다.`,
                  `x = ${x}를 첫 번째 식에 대입하면 ${x} + y = ${s1} 이므로 y = ${y} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 해가 무수히 많거나 없을 조건 (내신 킬러)
              const a = rng.pick([2, 3, 4]);
              const k = rng.pick([2, 3]);
              // 2x + ay = 4, 4x + 6y = 8 => a = 3이면 해가 무수히 많음
              const aVal = 3;
              const c1 = 4;
              const c2 = 8;
              const correct = `a = ${aVal}`;
              const distractors = [`a = ${aVal * 2}`, `a = ${aVal + 1}`, `a = -${aVal}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중2 일품 / 내신 기출 킬러 (연립방정식의 해가 무수히 많을 조건)',
                question: `연립방정식 [ 2x + ay = ${c1}, 4x + 6y = ${c2} ] 의 해가 무수히 많을 때, 상수 a의 값은?`,
                variablesInfo: { 식1: `2x + ay = ${c1}`, 식2: `4x + 6y = ${c2}`, a: aVal },
                options,
                answerIndex,
                hint: `연립방정식의 해가 무수히 많으려면 두 일차방정식의 x의 계수비, y의 계수비, 상수항의 비가 모두 같아야 합니다. (2/4 = a/6 = 4/8)`,
                steps: [
                  `해가 무수히 많을 조건은 2/4 = a/6 = ${c1}/${c2} 입니다.`,
                  `2/4 = 1/2 이므로 a/6 = 1/2 이어야 합니다.`,
                  `따라서 a = 6 × (1/2) = ${aVal} 입니다.`
                ]
              };
            }

            const x = rng.int(1, 6);
            const y = rng.int(1, 6);
            const a1 = rng.int(2, 4);
            const b1 = rng.int(1, 3);
            const c1 = a1 * x + b1 * y;
            const a2 = rng.int(1, 2);
            const b2 = rng.int(2, 4);
            const c2 = a2 * x + b2 * y;

            const eq1 = `${a1 === 1 ? '' : a1}x + ${b1 === 1 ? '' : b1}y = ${c1}`;
            const eq2 = `${a2 === 1 ? '' : a2}x + ${b2 === 1 ? '' : b2}y = ${c2}`;
            const correct = `x = ${x}, y = ${y}`;
            const distractors = [
              `x = ${y}, y = ${x}`,
              `x = ${x + 1}, y = ${Math.max(1, y - 1)}`,
              `x = ${x + 2}, y = ${y + 1}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다음 연립일차방정식을 풀어 x와 y의 순서쌍을 바르게 구한 것은?
[ ${eq1} ]
[ ${eq2} ]`,
              variablesInfo: { 계수1: eq1, 계수2: eq2 },
              options,
              answerIndex,
              hint: `가감법을 사용하여 한 미지수의 계수를 맞춘 뒤 두 식을 빼서 한 문자를 소거해 보세요.`,
              steps: [
                `계수를 맞추어 가감법을 적용하면 한 문자가 소거되어 일차방정식이 됩니다.`,
                `방정식을 풀면 x = ${x}를 얻고, 이를 원래 식에 대입하면 y = ${y}를 얻습니다.`,
                `따라서 해는 x = ${x}, y = ${y} 입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-06',
          dayIndex: 5,
          unit: '중2·3 · 피타고라스 정리',
          standardCode: '[9수03-11]',
          standardName: '피타고라스 정리를 이해하고 설명할 수 있다.',
          sourceRef: '중학교 수학 2 교과서 (도형의 성질 - 피타고라스 정리)',
          difficulty: '★★☆ 표준',
          conceptSummary: '직각삼각형에서 직각을 낀 두 변의 길이를 각각 a, b라 하고 빗변의 길이를 c라 하면 a² + b² = c²이 성립합니다.',
          formula: 'a² + b² = c²  (c는 빗변의 길이)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]];
              const [a, b, c] = rng.pick(triples);
              const correct = `${c} cm`;
              const distractors = [`${a + b} cm`, `${c + 2} cm`, `${Math.round(Math.sqrt(a + b))} cm`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 2 교과서 (피타고라스 정리 기본)',
                question: `직각을 낀 두 변의 길이가 각각 ${a} cm, ${b} cm인 직각삼각형의 빗변의 길이는?`,
                variablesInfo: { 밑변: a, 높이: b, 빗변: c },
                options,
                answerIndex,
                hint: `피타고라스 정리: 직각삼각형에서 (빗변의 길이)² = (밑변)² + (높이)² 입니다.`,
                steps: [
                  `피타고라스 정리에 의해 c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c} 입니다.`,
                  `c > 0이므로 빗변의 길이는 ${c} cm입니다.`
                ]
              };
            }

            if (diff === '상') {
              const triples3d = [
                [2, 3, 6, 7],
                [1, 4, 8, 9],
                [2, 4, 4, 6],
                [3, 4, 12, 13],
                [4, 12, 3, 13]
              ];
              const [w, l, h, diag] = rng.pick(triples3d);
              const correct = `${diag} cm`;
              const distractors = [`${w + l + h} cm`, `${diag + 2} cm`, `${Math.round(Math.sqrt(w * l * h))} cm`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중3 피타고라스 입체도형 기출 (직육면체의 대각선의 길이)',
                question: `가로의 길이가 ${w} cm, 세로의 길이가 ${l} cm, 높이가 ${h} cm인 직육면체의 대각선의 길이는?`,
                variablesInfo: { 가로: w, 세로: l, 높이: h, 대각선: diag },
                options,
                answerIndex,
                hint: `직육면체의 대각선 길이 l = √(가로² + 세로² + 높이²) 공식에 대입해 보세요.`,
                steps: [
                  `밑면의 대각선 길이를 d라 하면 피타고라스 정리에 의해 d² = ${w}² + ${l}² = ${w * w + l * l}입니다.`,
                  `직육면체의 대각선 l은 밑면 대각선 d와 높이 h로 이루어진 직각삼각형의 빗변이므로, l² = d² + ${h}² = ${w * w + l * l} + ${h * h} = ${diag * diag}입니다.`,
                  `따라서 직육면체의 대각선의 길이는 √(${diag * diag}) = ${diag} cm입니다.`
                ]
              };
            }

            const triples = [
              [3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17],
              [9, 12, 15], [7, 24, 25], [12, 16, 20]
            ];
            const [a, b, c] = rng.pick(triples);
            const askHypotenuse = rng.next() > 0.4;

            if (askHypotenuse) {
              const correct = `${c} cm`;
              const distractors = [
                `${a + b} cm`,
                `${c + 2} cm`,
                `${Math.abs(b - a) + 3} cm`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★☆ 표준 (중)',
                question: `직각을 낀 두 변의 길이가 각각 ${a}cm, ${b}cm인 직각삼각형에서 빗변의 길이는 몇 cm인가요?`,
                variablesInfo: { 밑변: `${a}cm`, 높이: `${b}cm`, 빗변: `${c}cm` },
                options,
                answerIndex,
                hint: `피타고라스 정리 a² + b² = c² 에 ${a}과 ${b}를 대입해 보세요.`,
                steps: [
                  `빗변의 길이를 c cm라 하면 c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c} 입니다.`,
                  `c > 0이므로 c = ${c}(cm)입니다.`
                ]
              };
            } else {
              const correct = `${b} cm`;
              const distractors = [
                `${c - a} cm`,
                `${b + 2} cm`,
                `${a + c} cm`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★☆ 표준 (중)',
                question: `빗변의 길이가 ${c}cm이고 다른 한 변의 길이가 ${a}cm인 직각삼각형의 나머지 한 변의 길이는 몇 cm인가요?`,
                variablesInfo: { 빗변: `${c}cm`, 한변: `${a}cm`, 구하는변: `${b}cm` },
                options,
                answerIndex,
                hint: `빗변이 가장 긴 변(${c}cm)이므로 ${a}² + x² = ${c}² 으로 식을 세워야 합니다.`,
                steps: [
                  `x² = ${c}² − ${a}² = ${c * c} − ${a * a} = ${b * b} 입니다.`,
                  `x > 0이므로 x = ${b}(cm)입니다.`
                ]
              };
            }
          }
        },
        {
          id: 'MID-07',
          dayIndex: 6,
          unit: '중3 · 이차방정식과 이차함수',
          standardCode: '[9수02-22]',
          standardName: '이차함수의 그래프의 성질을 이해하고 꼭짓점과 축의 방정식을 구할 수 있다.',
          sourceRef: '중학교 수학 3 교과서 (이차함수 y = a(x-p)² + q의 그래프)',
          difficulty: '★★★ 실력',
          conceptSummary: '이차함수 y = a(x − p)² + q의 그래프의 꼭짓점의 좌표는 (p, q)이고, 대칭축의 방정식은 x = p입니다.',
          formula: 'y = a(x − p)² + q  ⇒  꼭짓점: (p, q), 축: x = p',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const p = rng.int(-4, 4) || 2;
              const q = rng.int(-5, 5) || 1;
              const a = rng.pick([-2, -1, 1, 2]);
              const pStr = p > 0 ? `− ${p}` : `+ ${Math.abs(p)}`;
              const qStr = q > 0 ? `+ ${q}` : `− ${Math.abs(q)}`;
              const correct = `(${p}, ${q})`;
              const distractors = [`(${-p}, ${q})`, `(${p}, ${-q})`, `(${-p}, ${-q})`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 3 교과서 (이차함수 표준형의 꼭짓점)',
                question: `이차함수 y = ${a === 1 ? '' : (a === -1 ? '−' : a)}(x ${pStr})² ${qStr} 의 그래프의 꼭짓점의 좌표는?`,
                variablesInfo: { 표준형: `y = ${a}(x ${pStr})^2 ${qStr}`, 꼭짓점: `(${p}, ${q})` },
                options,
                answerIndex,
                hint: `y = a(x − p)² + q의 꼭짓점 좌표는 (p, q)입니다. 괄호 안의 부호에 주의하세요!`,
                steps: [
                  `이차함수의 표준형 y = a(x − p)² + q에서 꼭짓점의 좌표는 (p, q)입니다.`,
                  `따라서 꼭짓점의 x좌표는 ${p}, y좌표는 ${q}이므로 (${p}, ${q})입니다.`
                ]
              };
            }

            if (diff === '상') {
              const alpha = rng.int(-3, 2);
              const dist = rng.pick([4, 6, 8]);
              const beta = alpha + dist;
              const sumRoots = alpha + beta;
              const prodRoots = alpha * beta;
              const correct = `${dist}`;
              const distractors = [`${dist + 2}`, `${Math.abs(sumRoots)}`, `${Math.max(2, dist - 2)}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중3/고1 학력평가 기출 킬러 (이차함수와 x축의 두 교점 사이 거리)',
                question: `이차함수 y = x² ${signedTerm(-sumRoots, 'x')} ${signedTerm(prodRoots, '')} 의 그래프가 x축과 만나는 두 점 사이의 거리는?`,
                variablesInfo: { 식: `y = x^2 - ${sumRoots}x + ${prodRoots}`, x절편1: alpha, x절편2: beta, 거리: dist },
                options,
                answerIndex,
                hint: `y = 0으로 두고 이차방정식의 두 실근 α, β를 구한 뒤 두 점 사이의 거리 |β − α|를 계산해 보세요.`,
                steps: [
                  `x축과 만나는 점의 x좌표는 y = 0일 때의 해이므로 x² ${signedTerm(-sumRoots, 'x')} ${signedTerm(prodRoots, '')} = 0 입니다.`,
                  `인수분해하면 ${alpha === 0 ? 'x' : `(x ${alpha > 0 ? '− ' + alpha : '+ ' + Math.abs(alpha)})`}${beta === 0 ? 'x' : `(x ${beta > 0 ? '− ' + beta : '+ ' + Math.abs(beta)})`} = 0 이므로 두 근은 x = ${alpha}, x = ${beta} 입니다.`,
                  `따라서 두 점 사이의 거리는 |${beta} − (${alpha})| = ${dist} 입니다.`
                ]
              };
            }

            const a = rng.pick([-2, -1, 1, 2, 3]);
            const p = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5]);
            const q = rng.pick([-6, -4, -2, 1, 3, 5, 7]);
            const aStr = a === 1 ? '' : (a === -1 ? '−' : String(a));
            const pInside = p > 0 ? `x − ${p}` : `x + ${Math.abs(p)}`;
            const qStr = q >= 0 ? `+ ${q}` : `− ${Math.abs(q)}`;

            const correct = `꼭짓점 (${p}, ${q}), 축 x = ${p}`;
            const distractors = [
              `꼭짓점 (${-p}, ${q}), 축 x = ${-p}`,
              `꼭짓점 (${p}, ${-q}), 축 x = ${p}`,
              `꼭짓점 (${-p}, ${-q}), 축 x = ${q}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `이차함수 y = ${aStr}(${pInside})² ${qStr} 의 그래프의 꼭짓점의 좌표와 축의 방정식을 바르게 짝지은 것은?`,
              variablesInfo: { 이차항계수: a, 꼭짓점x: p, 꼭짓점y: q },
              options,
              answerIndex,
              hint: `완전제곱식 (${pInside})² 이 0이 되게 하는 x의 값이 꼭짓점의 x좌표입니다! 부호에 주의하세요.`,
              steps: [
                `이차함수 표준형 y = a(x − p)² + q에서 (${pInside}) = 0이 되는 x의 값은 x = ${p}입니다.`,
                `x = ${p}일 때 y = ${q}이므로 꼭짓점의 좌표는 (${p}, ${q})입니다.`,
                `대칭축은 꼭짓점을 지나고 y축에 평행한 직선이므로 축의 방정식은 x = ${p}입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-08',
          dayIndex: 7,
          unit: '중1 · 정수와 유리수의 혼합계산',
          standardCode: '[9수01-07]',
          standardName: '정수와 유리수의 사칙계산의 원리를 이해하고 그 계산을 할 수 있다.',
          sourceRef: '중학교 수학 1 교과서 (거듭제곱과 사칙 혼합계산)',
          difficulty: '★★☆ 표준',
          conceptSummary: '거듭제곱을 가장 먼저 계산하고, (−a)² = a²이지만 −a² = −(a²)임을 명확히 구분해야 합니다.',
          formula: '(−a)² = a²,  −a² = −(a²)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([-5, -4, -3, 3, 4, 5]);
              const b = rng.pick([-4, -2, 2, 4]);
              const c = rng.int(1, 5);
              const ans = a * b - c;
              const correct = `${ans}`;
              const distractors = [`${-ans}`, `${ans + 4}`, `${a * b + c}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 1 교과서 2단원 (정수의 곱셈과 뺄셈)',
                question: `다음 식을 계산한 결과는? [ (${a}) × (${b}) − ${c} ]`,
                variablesInfo: { 계산식: `(${a}) × (${b}) - ${c}`, 정답: ans },
                options,
                answerIndex,
                hint: `곱셈을 먼저 계산한 뒤 뺄셈을 합니다. 음수끼리의 곱은 양수가 됩니다!`,
                steps: [
                  `(${a}) × (${b}) = ${a * b} 입니다. (부호 규칙: 음수 × 음수 = 양수)`,
                  `${a * b} − ${c} = ${ans} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 거듭제곱과 부호 규칙성 킬러 (쎈C / 일품)
              // (-1)^1 + (-1)^2 + (-1)^3 + ... + (-1)^n
              const n = rng.pick([49, 51, 99, 101]);
              const correct = `-1`;
              const distractors = [`0`, `1`, `${-n}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중1 쎈수학 C단계 / 일품 (거듭제곱 부호 규칙성 킬러)',
                question: `다음 식의 값을 계산하시오. [ (−1)¹ + (−1)² + (−1)³ + (−1)⁴ + ⋯ + (−1)${n > 50 ? '^' + n : '⁴⁹'} ] (단, 총 ${n}개 항)`,
                variablesInfo: { 총항수: n, 정답: -1 },
                options,
                answerIndex,
                hint: `(−1)의 홀수 거듭제곱은 −1이고, 짝수 거듭제곱은 +1입니다. 두 개씩 묶으면 합이 0이 되는 규칙을 찾아보세요.`,
                steps: [
                  `(−1)¹ = −1, (−1)² = 1 이므로 (−1)¹ + (−1)² = 0 입니다.`,
                  `연속하는 두 항의 합은 항상 0입니다. (−1 + 1 = 0)`,
                  `총 ${n}개의 항 중 앞의 ${n - 1}개 항은 2개씩 묶여 0이 되고 마지막 항인 (−1)^${n} = −1 만 남습니다.`,
                  `따라서 전체 식의 값은 −1 입니다.`
                ]
              };
            }

            const a = rng.pick([-2, -3, 2, 3]);
            const b = rng.pick([-4, -2, 2, 4]);
            const c = rng.pick([-5, -3, 3, 5]);
            const power = rng.pick([2, 3]);
            const powVal = Math.pow(a, power);
            const result = powVal + b * c;

            const correct = `${result}`;
            const distractors = [
              `${(power === 2 && a < 0 ? -powVal : powVal) + b * c - 2}`,
              `${-result}`,
              `${result + (a < 0 ? -4 : 4)}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다음 혼합계산의 결과로 옳은 것은?
[ (${a})^${power} + (${b}) × (${c}) ]`,
              variablesInfo: { 거듭제곱밑: a, 지수: power, 곱1: b, 곱2: c },
              options,
              answerIndex,
              hint: `사칙연산 순서: ① 거듭제곱 먼저 계산 → ② 곱셈 계산 → ③ 덧셈 계산. (${a})^${power}의 부호에 주의하세요.`,
              steps: [
                `먼저 거듭제곱을 계산하면 (${a})^${power} = ${powVal} 입니다. (음수의 짝수 거듭제곱은 양수, 홀수는 음수)`,
                `다음으로 곱셈을 계산하면 (${b}) × (${c}) = ${b * c} 입니다.`,
                `마지막으로 더하면 ${powVal} + (${b * c}) = ${result} 입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-09',
          dayIndex: 8,
          unit: '중2 · 일차부등식',
          standardCode: '[9수02-06]',
          standardName: '일차부등식을 풀 수 있고, 이를 활용하여 문제를 해결할 수 있다.',
          sourceRef: '중학교 수학 2 교과서 (음수로 나눌 때의 부등호 방향 전환)',
          difficulty: '★★☆ 표준',
          conceptSummary: '부등식의 양변에 같은 음수를 곱하거나 양변을 같은 음수로 나누면 부등호의 방향이 반대로 바뀝니다.',
          formula: '−kx < c  (k > 0)  ⇒  x > −c/k',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([-5, -4, -3, -2]);
              const b = rng.pick([6, 9, 12, 15]);
              const ans = cleanNum(b / a);
              const correct = `x < ${ans}`;
              const distractors = [`x > ${ans}`, `x < ${-ans}`, `x > ${-ans}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 2 교과서 2단원 (일차부등식의 성질)',
                question: `일차부등식 ${a}x > ${b} 의 해는?`,
                variablesInfo: { 계수: a, 우변: b, 해: `x < ${ans}` },
                options,
                answerIndex,
                hint: `부등식의 양변을 음수로 나누면 부등호의 방향이 반대로 바뀝니다!`,
                steps: [
                  `양변을 x의 계수인 ${a}(으)로 나눕니다.`,
                  `음수로 나누었으므로 부등호 방향이 > 에서 < 로 바뀝니다.`,
                  `따라서 x < ${b} ÷ (${a}) = ${ans} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 부등식을 만족시키는 자연수 개수 조건 (내신 킬러)
              // x < a 에서 자연수 x의 개수가 3개 => 3 < a <= 4
              const count = rng.pick([2, 3, 4]);
              const correct = `${count} < a ≤ ${count + 1}`;
              const distractors = [
                `${count} ≤ a < ${count + 1}`,
                `${count - 1} < a ≤ ${count}`,
                `a > ${count}`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중2 쎈수학 C단계 / 내신 킬러 (자연수 해의 개수와 상수의 범위)',
                question: `x에 대한 일차부등식 x < a 를 만족시키는 자연수 x의 개수가 정확히 ${count}개일 때, 실수 a의 값의 범위는?`,
                variablesInfo: { 자연수해개수: count, 범위: correct },
                options,
                answerIndex,
                hint: `수직선 위에 1, 2, ..., ${count}, ${count + 1}을 표시하고 a의 위치를 생각해 보세요. a가 ${count} 또는 ${count + 1}일 때 등호가 들어갈 수 있는지 확인하세요.`,
                steps: [
                  `만족시키는 자연수가 ${count}개이려면 자연수 1, 2, ..., ${count}는 포함되고 ${count + 1}은 포함되지 않아야 합니다.`,
                  `따라서 a는 ${count}와 ${count + 1} 사이에 있어야 합니다.`,
                  `a = ${count}이면 x < ${count}이므로 자연수가 ${count - 1}개가 되어 조건을 만족하지 않습니다.`,
                  `a = ${count + 1}이면 x < ${count + 1}이므로 자연수는 1부터 ${count}까지 정확히 ${count}개가 되어 조건을 만족합니다.`,
                  `따라서 구하는 a의 범위는 ${count} < a ≤ ${count + 1} 입니다.`
                ]
              };
            }

            const a = rng.pick([-4, -3, -2]);
            const b = rng.int(1, 9);
            const bound = rng.int(2, 6);
            const ansNum = a * bound;
            const c = ansNum + b;

            const correct = `x < ${bound}`;
            const distractors = [
              { text: `x > ${bound}`, reason: `부등식의 양변을 음수(${a})로 나눌 때 부등호 방향을 반대로 바꾸지 않은 오답입니다.` },
              { text: `x < ${-bound}`, reason: `양변을 음수(${a})로 나눌 때 우변의 부호를 잘못 계산한 오답입니다.` },
              { text: `x > ${-bound}`, reason: `음수로 나눌 때 부등호 방향 반전과 부호 계산을 모두 놓친 오답입니다.` }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다음 일차부등식을 바르게 푼 것은?
[ ${a}x + ${b} > ${c} ]`,
              variablesInfo: { 일차항계수: a, 상수: b, 우변: c },
              options,
              answerIndex,
              optionReasons,
              hint: `부등식의 양변을 '음수(${a})'로 나눌 때는 부등호의 방향이 반대로 바뀝니다!`,
              steps: [
                `상수항 ${b}를 우변으로 이항하면 ${a}x > ${c} − ${b} = ${ansNum} 입니다.`,
                `양변을 x의 계수인 음수 ${a}(으)로 나누면 부등호 방향이 반대로 바뀌어 x < ${ansNum} ÷ (${a}) = ${bound} 가 됩니다.`
              ]
            };
          }
        },
        {
          id: 'MID-10',
          dayIndex: 9,
          unit: '중2 · 지수법칙과 단항식의 계산',
          standardCode: '[9수01-12]',
          standardName: '지수법칙을 이해하고, 다항식의 곱셈과 나눗셈을 할 수 있다.',
          sourceRef: '중학교 수학 2 교과서 (지수법칙 종합)',
          difficulty: '★★☆ 표준',
          conceptSummary: '(a^m)^n = a^(mn) 이고, a^m × a^n = a^(m+n), a^m ÷ a^n = a^(m−n) 입니다.',
          formula: '(a^m)^n = a^(mn),  (ab)^n = a^n b^n',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const m = rng.int(2, 5);
              const n = rng.int(2, 5);
              const sumExp = m + n;
              const correct = `a^${sumExp}`;
              const distractors = [`a^${m * n}`, `a^${sumExp + 1}`, `${m + n}a`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 2 교과서 1단원 (지수법칙 기본)',
                question: `식 a^${m} × a^${n} 을(를) 간단히 한 것은?`,
                variablesInfo: { 밑: 'a', 지수1: m, 지수2: n, 결과: correct },
                options,
                answerIndex,
                hint: `밑이 같은 거듭제곱의 곱셈에서는 지수끼리 더합니다: a^m × a^n = a^(m+n)`,
                steps: [
                  `지수법칙에 의해 a^${m} × a^${n} = a^(${m} + ${n}) 입니다.`,
                  `따라서 간단히 하면 a^${sumExp} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 거듭제곱의 자릿수 구하기 (쎈C / 일품 킬러)
              // 2^10 * 5^8 = 2^2 * (2*5)^8 = 4 * 10^8 -> 9자리 수
              const diffExp = rng.pick([2, 3]);
              const n = rng.pick([7, 8, 9]);
              const m = n + diffExp;
              const coef = Math.pow(2, diffExp);
              const digits = n + 1; // coef가 한 자리 수 (4 또는 8)
              const correct = `${digits}자리 수`;
              const distractors = [`${n}자리 수`, `${m}자리 수`, `${digits + 1}자리 수`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중2 쎈수학 C단계 / 일품 (10의 거듭제곱과 자릿수 킬러)',
                question: `자연수 N = 2^${m} × 5^${n} 은 몇 자리 자연수인가요?`,
                variablesInfo: { '2의지수': m, '5의지수': n, 자릿수: digits },
                options,
                answerIndex,
                hint: `2와 5를 묶어 10^n 꼴로 변형해 보세요: 2^${m} × 5^${n} = 2^${diffExp} × (2 × 5)^${n} = ${coef} × 10^${n}`,
                steps: [
                  `N = 2^${diffExp} × (2^${n} × 5^${n}) = ${coef} × (2 × 5)^${n} = ${coef} × 10^${n} 입니다.`,
                  `${coef} × 10^${n} 은 ${coef} 뒤에 0이 ${n}개 붙는 수입니다.`,
                  `따라서 ${coef}(1자리) + 0의 개수(${n}자리) = ${digits}자리 자연수입니다.`
                ]
              };
            }

            const p1 = rng.int(2, 4);
            const p2 = rng.int(2, 3);
            const p3 = rng.int(1, 3);
            const totalP = p1 * p2 - p3;

            const correct = formatPow('x', totalP);
            const distractors = [
              formatPow('x', p1 * p2 * p3),
              formatPow('x', (p1 + p2) - p3),
              formatPow('x', totalP + 1),
              formatPow('x', totalP + 2)
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다음 지수법칙 식을 간단히 계산한 결과는?
[ (x^${p1})^${p2} ÷ ${formatPow('x', p3)} ]`,
              variablesInfo: { 거듭제곱1: `(x^${p1})^${p2}`, 나눗셈: formatPow('x', p3) },
              options,
              answerIndex,
              hint: `지수법칙: (x^a)^b = x^(a×b) 이고, 밑이 같을 때 나눗셈은 지수끼리 뺍니다: x^m ÷ x^n = x^(m−n).`,
              steps: [
                `(x^${p1})^${p2} = x^(${p1} × ${p2}) = x^${p1 * p2} 입니다.`,
                `이를 ${formatPow('x', p3)}(으)로 나누면 x^(${p1 * p2} − ${p3}) = ${correct} 가 됩니다.`
              ]
            };
          }
        },
        {
          id: 'MID-11',
          dayIndex: 10,
          unit: '중3 · 인수분해',
          standardCode: '[9수02-17]',
          standardName: '다항식의 인수분해를 할 수 있다.',
          sourceRef: '중학교 수학 3 교과서 (이차식의 인수분해)',
          difficulty: '★★☆ 표준',
          conceptSummary: 'x² + (a+b)x + ab = (x + a)(x + b) 공식을 이용해 합과 곱이 맞는 두 정수를 찾습니다.',
          formula: 'x² + (a + b)x + ab = (x + a)(x + b)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.int(2, 6);
              const correct = `(x + ${a})²`;
              const distractors = [`(x − ${a})²`, `(x + ${a})(x − ${a})`, `x(x + ${2 * a})`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 3 교과서 2단원 (완전제곱식 인수분해)',
                question: `다음 다항식을 인수분해한 것은? [ x² + ${2 * a}x + ${a * a} ]`,
                variablesInfo: { 다항식: `x² + ${2 * a}x + ${a * a}`, 정답: correct },
                options,
                answerIndex,
                hint: `상수항 ${a * a}이 (${a})²이고 일차항 계수가 2 × ${a}이므로 완전제곱식 (x + a)² 형태입니다.`,
                steps: [
                  `x² + 2×${a}×x + ${a}² 꼴이므로 완전제곱식입니다.`,
                  `따라서 인수분해하면 ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 치환을 이용한 복잡한 인수분해 (내신 킬러)
              // (x + 1)(x + 2)(x + 3)(x + 4) - 24 또는 공통부분 치환
              // (x^2 + 2x)^2 - 2(x^2 + 2x) - 3 = (X - 3)(X + 1)
              const correct = `(x² + 2x − 3)(x² + 2x + 1)`;
              const distractors = [
                `(x² + 2x + 3)(x² + 2x − 1)`,
                `(x² − 2x − 3)(x² − 2x + 1)`,
                `(x + 3)(x − 1)(x + 1)`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중3 쎈수학 C단계 / 고1 공통수학 (공통부분 치환 인수분해)',
                question: `다항식 (x² + 2x)² − 2(x² + 2x) − 3 을(를) 인수분해한 것은?`,
                variablesInfo: { 치환식: 'X = x^2 + 2x', 결과: correct },
                options,
                answerIndex,
                hint: `공통부분인 (x² + 2x)를 대문자 X로 치환하여 X² − 2X − 3 을 먼저 인수분해해 보세요.`,
                steps: [
                  `x² + 2x = X 로 치환하면 주어진 식은 X² − 2X − 3 입니다.`,
                  `이를 인수분해하면 (X − 3)(X + 1) 입니다.`,
                  `X 자리에 원래 식 x² + 2x를 다시 대입하면 (x² + 2x − 3)(x² + 2x + 1) 입니다.`
                ]
              };
            }

            const a = rng.pick([2, 3, 4, 5]);
            const b = rng.pick([1, 2, 3, 6]);
            const sum = a + b;
            const prod = a * b;

            const correct = `(x + ${a})(x + ${b})`;
            const distractors = [
              `(x − ${a})(x − ${b})`,
              `(x + ${sum})(x + ${prod})`,
              `(x + ${a})(x − ${b})`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다항식 x² + ${sum}x + ${prod} 를 인수분해한 것으로 옳은 것은?`,
              variablesInfo: { 곱: prod, 합: sum },
              options,
              answerIndex,
              hint: `곱해서 ${prod}가 되고 더해서 ${sum}이 되는 두 정수를 찾아 (x + a)(x + b) 꼴로 만드세요.`,
              steps: [
                `상수항 ${prod}의 약수 중 두 수의 합이 ${sum}이 되는 쌍은 ${a}와 ${b}입니다. (${a} × ${b} = ${prod}, ${a} + ${b} = ${sum})`,
                `따라서 주어진 다항식은 (x + ${a})(x + ${b})로 인수분해됩니다.`
              ]
            };
          }
        },
        {
          id: 'MID-12',
          dayIndex: 11,
          unit: '중3 · 실수와 그 연산 (무리수의 정수·소수 부분)',
          standardCode: '[9수01-14]',
          standardName: '제곱근의 뜻과 성질을 알고, 무리수의 대소 관계를 판단할 수 있다.',
          sourceRef: '중학교 수학 3 교과서 (무리수의 정수 부분과 소수 부분)',
          difficulty: '★★★ 실력',
          conceptSummary: 'n² < N < (n+1)² 이면 n < √N < n+1 이므로, √N의 정수 부분 a = n, 소수 부분 b = √N − n 입니다.',
          formula: '소수 부분 = 원래 수 − 정수 부분',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([2, 3, 4, 5, 6, 7]);
              const sq = a * a;
              const correct = `${a}`;
              const distractors = [`${sq}`, `±${a}`, `${a * 2}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 3 교과서 1단원 (제곱근의 뜻)',
                question: `√${sq} 의 값을 구하시오.`,
                variablesInfo: { 근호안: sq, 정답: a },
                options,
                answerIndex,
                hint: `√a는 제곱하여 a가 되는 양수를 의미합니다.`,
                steps: [
                  `${sq} = ${a}² 이므로 √${sq} = √(${a}²) 입니다.`,
                  `따라서 값은 ${a} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 무리수의 정수/소수 부분 식의 값 킬러 (내신 킬러)
              // x = sqrt(N) - a  =>  x + a = sqrt(N)  =>  (x + a)^2 = N  =>  x^2 + 2ax = N - a^2
              const nBase = rng.pick([2, 3]);
              const rootVal = nBase === 2 ? 7 : 11; // sqrt(7): 2 < root < 3 -> a = 2, sqrt(11): 3 < root < 4 -> a = 3
              const aVal = nBase === 2 ? 2 : 3;
              const ansVal = rootVal - aVal * aVal;
              const correct = `${ansVal}`;
              const distractors = [`${ansVal + 2}`, `${rootVal}`, `${aVal * 2}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중3 쎈수학 C단계 / 일품 (무리수의 소수 부분을 이용한 식의 값 킬러)',
                question: `√${rootVal}의 소수 부분을 x라 할 때, x² + ${2 * aVal}x 의 값은?`,
                variablesInfo: { 무리수: `√${rootVal}`, 정수부분: aVal, 정답: ansVal },
                options,
                answerIndex,
                hint: `소수 부분 x = √${rootVal} − ${aVal} 에서 ${aVal}을 이항하여 x + ${aVal} = √${rootVal} 로 만든 뒤 양변을 제곱해 보세요.`,
                steps: [
                  `${aVal}² < ${rootVal} < ${aVal + 1}² 이므로 √${rootVal}의 정수 부분은 ${aVal}입니다.`,
                  `소수 부분은 원래 수에서 정수 부분을 뺀 것이므로 x = √${rootVal} − ${aVal} 입니다.`,
                  `x + ${aVal} = √${rootVal} 의 양변을 제곱하면 (x + ${aVal})² = (${rootVal}) 입니다.`,
                  `전개하면 x² + ${2 * aVal}x + ${aVal * aVal} = ${rootVal} 이므로 x² + ${2 * aVal}x = ${rootVal} − ${aVal * aVal} = ${ansVal} 입니다.`
                ]
              };
            }

            const roots = [
              { n: 5, intPart: 2 },
              { n: 7, intPart: 2 },
              { n: 8, intPart: 2 },
              { n: 10, intPart: 3 },
              { n: 11, intPart: 3 },
              { n: 13, intPart: 3 },
              { n: 15, intPart: 3 }
            ];
            const pick = rng.pick(roots);
            const a = pick.intPart;
            const bExpr = `√${pick.n} − ${a}`;

            const correct = `정수 부분: ${a}, 소수 부분: ${bExpr}`;
            const distractors = [
              `정수 부분: ${a + 1}, 소수 부분: √${pick.n} − ${a + 1}`,
              `정수 부분: ${a}, 소수 부분: √${pick.n} − 0.${pick.n}`,
              `정수 부분: ${a - 1}, 소수 부분: √${pick.n} − ${a - 1}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `무리수 √${pick.n} 의 정수 부분 a와 소수 부분 b를 바르게 짝지은 것은?`,
              variablesInfo: { 무리수: `√${pick.n}`, 정수부분: a },
              options,
              answerIndex,
              hint: `${a}² < ${pick.n} < ${a + 1}² 임을 이용하여 정수 부분을 먼저 찾고, 소수 부분은 (원래 수) − (정수 부분)으로 구하세요.`,
              steps: [
                `${a}² = ${a * a} 이고 (${a + 1})² = ${(a + 1) * (a + 1)} 이므로 ${a}² < ${pick.n} < (${a + 1})² 입니다.`,
                `따라서 ${a} < √${pick.n} < ${a + 1} 이므로 정수 부분 a = ${a} 입니다.`,
                `소수 부분 b는 원래 무리수에서 정수 부분을 뺀 값이므로 b = ${bExpr} 입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-13',
          dayIndex: 12,
          unit: '중3 · 삼각비의 뜻과 특수각',
          standardCode: '[9수03-12]',
          standardName: '삼각비의 뜻을 알고, 간단한 삼각비의 값을 구할 수 있다.',
          sourceRef: '중학교 수학 3 교과서 (특수각 30°, 45°, 60°의 삼각비)',
          difficulty: '★★☆ 표준',
          conceptSummary: '직각삼각형에서 sin = 높이/빗변, cos = 밑변/빗변, tan = 높이/밑변이며 특수각(30°, 45°, 60°)의 값을 암기하여 활용합니다.',
          formula: 'sin 30° = 1/2,  cos 60° = 1/2,  tan 45° = 1',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const angles = [
                { q: 'sin 30°', ans: '1/2', dist: ['√3/2', '√2/2', '1'] },
                { q: 'cos 60°', ans: '1/2', dist: ['√3/2', '√2/2', '0'] },
                { q: 'tan 45°', ans: '1', dist: ['√3', '√3/3', '1/2'] },
                { q: 'sin 45°', ans: '√2/2', dist: ['1/2', '√3/2', '1'] }
              ];
              const p = rng.pick(angles);
              const { options, answerIndex } = buildChoiceSet(rng, p.ans, p.dist);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 3 교과서 5단원 (특수각의 삼각비 값)',
                question: `특수각의 삼각비 값으로 옳은 것은? [ ${p.q} ]`,
                variablesInfo: { 삼각비: p.q, 정답: p.ans },
                options,
                answerIndex,
                hint: `30°, 45°, 60° 직각삼각형의 변의 길이 비율(1 : √3 : 2 또는 1 : 1 : √2)을 기억해 보세요.`,
                steps: [
                  `직각삼각형의 특수각(30°, 45°, 60°) 삼각비 공식을 적용합니다.`,
                  `특수각의 삼각비 값에 의해 ${p.q} = ${p.ans} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 건물 높이 측정 탄젠트 킬러 (내신/학평 기출)
              // 건물에서 d미터 떨어진 곳에서 올려다본 각 45도, 눈높이 h
              const d = rng.pick([20, 30, 40, 50]);
              const eyeH = 1.5;
              const totalH = d + eyeH;
              const correct = `${totalH} m`;
              const distractors = [`${d} m`, `${totalH + 5} m`, `${d * 2} m`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중3 내신 기출 / 학력평가 (삼각비의 활용 - 건물의 높이 측정)',
                question: `어떤 건물에서 ${d} m 떨어진 지점에서 건물의 꼭대기를 올려다본 각의 크기가 45°였습니다. 관측자의 눈높이가 ${eyeH} m일 때, 이 건물의 실제 높이는 몇 m인가요?`,
                variablesInfo: { 거리: `${d}m`, 각도: '45°', 눈높이: `${eyeH}m`, 건물높이: `${totalH}m` },
                options,
                answerIndex,
                hint: `tan 45° = 1 임을 이용하여 눈높이 위쪽의 건물 높이를 구한 뒤 관측자의 눈높이를 더해 주세요.`,
                steps: [
                  `눈높이 위쪽의 건물 높이를 h라 하면 tan 45° = h / ${d} = 1 입니다.`,
                  `따라서 h = ${d} × 1 = ${d} m입니다.`,
                  `건물의 실제 높이는 눈높이를 더해야 하므로 ${d} + ${eyeH} = ${totalH} m입니다.`
                ]
              };
            }

            const items = [
              { angle: 30, ratio: 'sin 30° = 1/2', hyp: 10, opp: 5 },
              { angle: 45, ratio: 'cos 45° = √2/2', hyp: 8, opp: '4√2' },
              { angle: 60, ratio: 'tan 60° = √3', adj: 4, opp: '4√3' }
            ];
            const pick = rng.pick(items);

            const correct = `${pick.opp}`;
            const distractors = [
              `${pick.angle === 30 ? 6 : (pick.angle === 45 ? 6 : '8√3')}`,
              `${pick.angle === 30 ? 10 : (pick.angle === 45 ? 8 : 4)}`,
              `${pick.angle === 30 ? '5√3' : (pick.angle === 45 ? '8√2' : '2√3')}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: pick.angle === 60
                ? `밑변의 길이가 ${pick.adj}이고 기준각이 60°인 직각삼각형에서 높이의 길이는 얼마인가요? (tan 60° = √3)`
                : `빗변의 길이가 ${pick.hyp}이고 기준각이 ${pick.angle}°인 직각삼각형에서 높이의 길이는 얼마인가요?`,
              variablesInfo: { 각도: `${pick.angle}°` },
              options,
              answerIndex,
              hint: `삼각비 정의: sin θ = 높이/빗변, cos θ = 밑변/빗변, tan θ = 높이/밑변 입니다.`,
              steps: [
                `특수각의 삼각비 정의에 따라 식을 세웁니다.`,
                `계산하면 높이의 길이는 ${correct} 입니다.`
              ]
            };
          }
        },
        {
          id: 'MID-14',
          dayIndex: 13,
          unit: '중2 · 확률 (주사위 두 개의 합)',
          standardCode: '[9수05-05]',
          standardName: '확률의 개념을 이해하고, 간단한 확률을 구할 수 있다.',
          sourceRef: '중학교 수학 2 교과서 (경우의 수와 확률)',
          difficulty: '★★☆ 표준',
          conceptSummary: '서로 다른 두 개의 주사위를 던질 때 일어날 수 있는 모든 경우의 수는 6 × 6 = 36가지입니다.',
          formula: '확률 = (사건이 일어나는 경우의 수) ÷ (모든 경우의 수)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const correct = `1/2`;
              const distractors = [`1/3`, `1/6`, `2/3`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '중학교 수학 2 교과서 6단원 (확률의 뜻)',
                question: `주사위 1개를 던질 때, 짝수의 눈이 나올 확률은?`,
                variablesInfo: { 사건: '짝수(2, 4, 6)', 전체: 6, 확률: '1/2' },
                options,
                answerIndex,
                hint: `주사위의 전체 눈의 수는 6개이고, 짝수의 눈은 2, 4, 6의 3개입니다.`,
                steps: [
                  `모든 경우의 수는 6가지입니다.`,
                  `짝수가 나오는 경우의 수는 {2, 4, 6}의 3가지입니다.`,
                  `따라서 확률은 3/6 = 1/2 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 주사위 2개로 만든 직선 또는 방정식 실근 확률 (내신 킬러)
              // x^2 + 2ax + b = 0 이 중근을 가질 확률: D/4 = a^2 - b = 0 => b = a^2
              // (1, 1), (2, 4) -> 2가지 / 36 = 1/18
              const correct = `1/18`;
              const distractors = [`1/12`, `1/36`, `1/9`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중2 쎈수학 C단계 / 고1 학평 기출 (주사위 눈과 이차방정식 중근 확률)',
                question: `두 개의 주사위 A, B를 동시에 던져 나오는 눈의 수를 각각 a, b라 할 때, 이차방정식 x² + 2ax + b = 0 이 중근을 가질 확률은?`,
                variablesInfo: { 전체경우: 36, 중근조건: 'a^2 = b', 정답: '1/18' },
                options,
                answerIndex,
                hint: `중근을 가질 조건은 짝수 판별식 D/4 = a² − b = 0, 즉 b = a² 이어야 합니다. 주사위 눈(1~6) 중 만족하는 순서쌍 (a, b)를 찾아보세요.`,
                steps: [
                  `두 주사위를 던질 때 일어날 수 있는 모든 경우의 수는 6 × 6 = 36가지입니다.`,
                  `이차방정식이 중근을 가질 조건은 D/4 = a² − b = 0 이므로 b = a² 입니다.`,
                  `a = 1일 때 b = 1² = 1  → (1, 1)`,
                  `a = 2일 때 b = 2² = 4  → (2, 4)`,
                  `a ≥ 3이면 b = a² ≥ 9이므로 주사위 눈의 범위(1 ≤ b ≤ 6)를 벗어납니다.`,
                  `조건을 만족하는 경우의 수는 (1, 1), (2, 4)의 2가지입니다.`,
                  `따라서 구하는 확률은 2/36 = 1/18 입니다.`
                ]
              };
            }

            const targetSum = rng.int(4, 10);
            let favCount = 0;
            for (let a = 1; a <= 6; a++) {
              for (let b = 1; b <= 6; b++) {
                if (a + b === targetSum) favCount++;
              }
            }
            const correct = formatFrac(favCount, 36);
            const distractors = [
              formatFrac(favCount + 1, 36),
              formatFrac(favCount - 1, 36),
              formatFrac(favCount >= 5 ? favCount - 2 : favCount + 2, 36)
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `서로 다른 두 개의 주사위를 동시에 던질 때, 나오는 두 눈의 수의 합이 ${targetSum}이 될 확률을 기약분수로 나타내면?`,
              variablesInfo: { 목표합: targetSum, 경우의수: favCount },
              options,
              answerIndex,
              hint: `두 주사위를 던져 나오는 모든 경우의 수는 6 × 6 = 36가지입니다. 합이 ${targetSum}이 되는 순서쌍 (a, b)의 개수를 세어 보세요.`,
              steps: [
                `모든 경우의 수는 6 × 6 = 36가지입니다.`,
                `두 눈의 합이 ${targetSum}이 되는 순서쌍의 개수는 ${favCount}가지입니다.`,
                `따라서 구하는 확률은 ${favCount}/36 = ${correct} 입니다.`
              ]
            };
          }
        }
      ]
    },

    // =========================================================================
    // [3] 고등 수학 (공통수학1·2, 대수, 미적분Ⅰ 14개 대표 유형)
    // =========================================================================
    high: {
      id: 'high',
      level: '고등 수학',
      targetGrade: '고등학교 공통수학·대수·미적분Ⅰ',
      title: '방정식·함수·도형의 방정식·수열과 미분',
      desc: '다항식의 연산과 나머지정리, 판별식과 근과 계수의 관계, 점과 원의 방정식, 지수·로그와 등차·등비수열, 도함수의 활용까지 수능·내신의 필수 14개 핵심 유형을 정복해 보자.',
      miniTitle: '구조적 해석과 논리적 추론',
      miniDesc: '식을 일일이 계산하지 않고도 대칭성, 계수의 관계, 그래프의 개형, 미분계수의 기하학적 성질을 통해 조건의 필요충분성을 추론하는 것이 고등 수학의 진수야.',
      formula: 'D = b² − 4ac,  (x − a)² + (y − b)² = r²,  f\'(a) = lim [f(x)−f(a)]/(x−a)',
      example: '예: x² − 4x + k = 0이 서로 다른 두 실근을 가질 조건은 D/4 = 4 − k > 0, 즉 k < 4.',
      templates: [
        {
          id: 'HIG-01',
          dayIndex: 0,
          unit: '공통수학1 · 나머지정리',
          standardCode: '[10공수1-01-02]',
          standardName: '항등식의 성질과 나머지정리의 의미를 이해하고, 이를 활용하여 문제를 해결할 수 있다.',
          sourceRef: '고1 전국연합학력평가 3점 대표 유형 (나머지정리)',
          difficulty: '★★☆ 표준',
          conceptSummary: '다항식 P(x)를 일차식 (x − α)로 나누었을 때의 나머지 R은 R = P(α)와 같습니다.',
          formula: 'P(x) = (x − α)Q(x) + R  ⇒  R = P(α)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const alpha = rng.pick([-2, -1, 1, 2]);
              const a = rng.pick([1, 2]);
              const b = rng.int(-3, 3) || 1;
              const c = rng.int(-4, 4);
              const val = a * alpha * alpha + b * alpha + c;
              const poly = `${a === 1 ? '' : a}x² ${signedTerm(b, 'x')} ${signedTerm(c, '')}`;
              const divStr = alpha > 0 ? `x − ${alpha}` : `x + ${Math.abs(alpha)}`;
              const correct = `${val}`;
              const distractors = [`${val + 3}`, `${-val}`, `${val - 4}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학1 교과서 (나머지정리 기본 대입)',
                question: `다항식 P(x) = ${poly} 을(를) 일차식 (${divStr})(으)로 나누었을 때의 나머지는?`,
                variablesInfo: { 다항식: poly, 일차식: divStr, 대입값: alpha, 나머지: val },
                options,
                answerIndex,
                hint: `나머지정리에 의해 구하는 나머지는 P(${alpha})의 값과 같습니다.`,
                steps: [
                  `나누는 일차식 ${divStr} = 0 에서 x = ${alpha}입니다.`,
                  `나머지정리에 의해 나머지 R = P(${alpha}) = ${a}×(${alpha})² + (${b})×(${alpha}) + (${c}) = ${val}입니다.`
                ]
              };
            }

            if (diff === '상') {
              const a = rng.pick([1, 2]);
              const b = rng.pick([-2, -1, 3]);
              const r1 = rng.int(2, 9);
              const m = rng.int(1, 4) * (rng.next() > 0.5 ? 1 : -1);
              const n = r1 - m * a;
              const valB = m * b + n;
              const correct = `${n}`;
              const distractors = [`${n + 2}`, `${-n || n + 4}`, `${m + n}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              const divA = a > 0 ? `x − ${a}` : `x + ${Math.abs(a)}`;
              const divB = b > 0 ? `x − ${b}` : `x + ${Math.abs(b)}`;

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 전국연합학력평가 4점 기출 킬러 (이차식으로 나눈 나머지)',
                question: `다항식 f(x)를 (${divA})(으)로 나눈 나머지는 ${r1}이고, (${divB})(으)로 나눈 나머지는 ${valB}이다. f(x)를 (${divA})(${divB})(으)로 나눈 나머지를 R(x)라 할 때, R(0)의 값은?`,
                variablesInfo: { 나눗셈1: divA, 나머지1: r1, 나눗셈2: divB, 나머지2: valB, R0: n },
                options,
                answerIndex,
                hint: `이차식으로 나눈 나머지는 일차 이하의 다항식이므로 R(x) = mx + n으로 놓고 f(${a}) = ${r1}, f(${b}) = ${valB}를 대입해 연립방정식을 세우세요.`,
                steps: [
                  `f(x)를 이차식 (${divA})(${divB})로 나눈 몫을 Q(x), 나머지를 R(x) = mx + n이라 하면`,
                  `f(x) = (${divA})(${divB})Q(x) + mx + n 입니다.`,
                  `나머지정리에 의해 f(${a}) = ${a}m + n = ${r1}, f(${b}) = ${b}m + n = ${valB} 입니다.`,
                  `두 식을 연립하여 풀면 m = ${m}, n = ${n} 입니다.`,
                  `따라서 구하는 나머지 R(x) = ${m === 1 ? '' : (m === -1 ? '−' : m)}x ${signedTerm(n, '')} 이므로, R(0) = ${n} 입니다.`
                ]
              };
            }

            const alpha = rng.pick([-2, -1, 1, 2, 3]);
            const a = rng.pick([1, 2]);
            const b = rng.int(-4, 4) || 1;
            const c = rng.int(-5, 5);
            const val = a * Math.pow(alpha, 3) + b * Math.pow(alpha, 2) + c;

            const poly = `${a === 1 ? '' : a}x³ ${signedTerm(b, 'x²')} ${signedTerm(c, '')}`;
            const divStr = alpha > 0 ? `x − ${alpha}` : `x + ${Math.abs(alpha)}`;

            const correct = `${val}`;
            const valWrongSign = a * Math.pow(-alpha, 3) + b * Math.pow(-alpha, 2) + c;
            const distractors = [
              `${valWrongSign !== val ? valWrongSign : val + 4}`,
              `${val - 2 * c || val - 3}`,
              `${a + b + c}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다항식 P(x) = ${poly} 을(를) 일차식 (${divStr})(으)로 나누었을 때의 나머지는?`,
              variablesInfo: { 다항식: `P(x) = ${poly}`, 나누는식: divStr, 대입값: alpha },
              options,
              answerIndex,
              hint: `나머지정리에 의해 다항식 P(x)를 (${divStr})로 나눈 나머지는 P(${alpha})의 값과 같습니다.`,
              steps: [
                `나누는 일차식 ${divStr} = 0이 되는 x의 값은 x = ${alpha}입니다.`,
                `나머지정리에 의해 구하는 나머지는 P(${alpha})입니다.`,
                `P(${alpha}) = ${a}×(${alpha})³ + (${b})×(${alpha})² + (${c}) = ${val}입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-02',
          dayIndex: 1,
          unit: '공통수학1 · 이차방정식의 판별식',
          standardCode: '[10공수1-02-02]',
          standardName: '이차방정식의 실근과 허근의 뜻을 알고, 판별식을 이용하여 이차방정식의 근을 판별할 수 있다.',
          sourceRef: '공통수학1 교과서 및 학력평가 빈출 유형 (판별식과 정수 k의 최댓값)',
          difficulty: '★★☆ 표준',
          conceptSummary: '이차방정식 x² + 2b\'x + c = 0이 서로 다른 두 실근을 가지려면 짝수 판별식 D/4 = (b\')² − ac > 0이어야 합니다.',
          formula: '서로 다른 두 실근 조건: D/4 = (b\')² − ac > 0',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const bHalf = rng.pick([2, 3, 4]);
              const k = rng.int(1, bHalf * bHalf - 1);
              const correct = `서로 다른 두 실근`;
              const distractors = [`중근 (서로 같은 두 실근)`, `서로 다른 두 허근`, `근이 존재하지 않는다`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학1 교과서 (판별식에 의한 실근 판별)',
                question: `이차방정식 x² + ${2 * bHalf}x + ${k} = 0 의 근의 개수와 종류로 옳은 것은?`,
                variablesInfo: { 방정식: `x² + ${2 * bHalf}x + ${k} = 0`, D_4: bHalf * bHalf - k },
                options,
                answerIndex,
                hint: `짝수 판별식 D/4 = b'² − ac의 부호(양수/0/음수)를 조사해 보세요.`,
                steps: [
                  `짝수 판별식을 계산하면 D/4 = (${bHalf})² − 1×(${k}) = ${bHalf * bHalf} − ${k} = ${bHalf * bHalf - k} 입니다.`,
                  `D/4 > 0 이므로 이 이차방정식은 서로 다른 두 실근을 갖습니다.`
                ]
              };
            }

            if (diff === '상') {
              const aVal = rng.pick([1, 2, 3, 4]);
              const cVal = -2 * aVal;
              const bVal = aVal * aVal;
              const sumAns = aVal + bVal;

              const correct = `${sumAns}`;
              const distractors = [`${sumAns + 2}`, `${bVal - aVal}`, `${aVal * 2}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 전국연합학력평가/내신 킬러 (항등식과 판별식 융합)',
                question: `x에 대한 이차방정식 x² + 2(k − a)x + (k² ${signedTerm(cVal, 'k')} + b) = 0 이 실수 k의 값에 관계없이 항상 중근을 가질 때, 두 실수 a, b에 대하여 a + b의 값은?`,
                variablesInfo: { a: aVal, b: bVal, 합: sumAns },
                options,
                answerIndex,
                hint: `이차방정식이 중근을 가지므로 판별식 D/4 = 0이고, 이 등식이 k에 대한 항등식이므로 k의 계수와 상수항이 모두 0이어야 합니다.`,
                steps: [
                  `이차방정식이 중근을 가지므로 판별식 D/4 = (k − a)² − (k² ${signedTerm(cVal, 'k')} + b) = 0 입니다.`,
                  `전개하여 k에 대해 내림차순으로 정리하면 (−2a − (${cVal}))k + (a² − b) = 0 입니다.`,
                  `실수 k의 값에 관계없이 항상 성립하므로 k의 계수와 상수항이 각각 0이어야 합니다.`,
                  `−2a − (${cVal}) = 0 에서 a = ${aVal} 이고, a² − b = 0 에서 b = ${aVal}² = ${bVal} 입니다.`,
                  `따라서 a + b = ${aVal} + ${bVal} = ${sumAns} 입니다.`
                ]
              };
            }

            const halfB = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5]);
            const b = 2 * halfB;
            const shift = rng.int(-3, 5);
            const bound = halfB * halfB - shift;
            const maxIntK = bound - 1;

            const bStr = signedTerm(b, 'x');
            const constStr = shift === 0 ? '+ k' : (shift > 0 ? `+ k + ${shift}` : `+ k − ${Math.abs(shift)}`);
            const kTerm = shift === 0 ? 'k' : (shift > 0 ? `(k + ${shift})` : `(k − ${Math.abs(shift)})`);
            const negShiftStr = shift === 0 ? '' : (shift > 0 ? ` − ${shift}` : ` + ${Math.abs(shift)}`);

            const correct = `${maxIntK} (조건: k < ${bound})`;
            const distractors = [
              `${bound} (조건: k ≤ ${bound})`,
              `${bound + 1} (조건: k > ${bound})`,
              `${4 * halfB * halfB - shift - 1} (조건: k < ${4 * halfB * halfB - shift})`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `x에 대한 이차방정식 x² ${bStr} ${constStr} = 0 이 서로 다른 두 실근을 갖도록 하는 실수 k의 값의 범위와, 이를 만족시키는 가장 큰 정수 k의 값은?`,
              variablesInfo: { 일차항계수: b, 상수항: kTerm, 경계값: bound },
              options,
              answerIndex,
              hint: `'서로 다른 두 실근'이므로 판별식 D > 0 (등호 제외!)이어야 합니다. 짝수 판별식 D/4 = (${halfB})² − ${kTerm} > 0을 풀어 보세요.`,
              steps: [
                `이차방정식이 서로 다른 두 실근을 가지려면 판별식 D > 0이어야 합니다.`,
                `짝수 판별식을 적용하면 D/4 = (${halfB})² − 1×${kTerm} > 0 입니다.`,
                `${halfB * halfB} − k${negShiftStr} > 0 에서 k < ${bound} 이므로, 가장 큰 정수 k의 값은 ${maxIntK}입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-03',
          dayIndex: 2,
          unit: '공통수학1 · 근과 계수의 관계',
          standardCode: '[10공수1-02-02]',
          standardName: '이차방정식의 근과 계수의 관계를 이해하고 대칭식의 값을 구할 수 있다.',
          sourceRef: '공통수학1 교과서 (근과 계수의 관계와 곱셈 공식의 변형)',
          difficulty: '★★☆ 표준',
          conceptSummary: '이차방정식 ax² + bx + c = 0의 두 근을 α, β라 하면 α + β = −b/a, αβ = c/a이며, α² + β² = (α + β)² − 2αβ로 구합니다.',
          formula: 'α + β = −b/a,  αβ = c/a  ⇒  α² + β² = (α + β)² − 2αβ',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = 1;
              const sum = rng.int(-5, 5);
              const prod = rng.int(-6, 6);
              const b = -sum;
              const c = prod;
              const correct = `두 근의 합: ${sum}, 두 근의 곱: ${prod}`;
              const distractors = [
                `두 근의 합: ${-sum}, 두 근의 곱: ${prod}`,
                `두 근의 합: ${sum}, 두 근의 곱: ${-prod}`,
                `두 근의 합: ${prod}, 두 근의 곱: ${sum}`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학1 교과서 (이차방정식 근과 계수의 관계 기본)',
                question: `이차방정식 x² ${signedTerm(b, 'x')} ${signedTerm(c, '')} = 0 의 두 근의 합과 곱을 바르게 짝지은 것은?`,
                variablesInfo: { 식: `x^2 ${signedTerm(b, 'x')} ${signedTerm(c, '')} = 0`, 합: sum, 곱: prod },
                options,
                answerIndex,
                hint: `이차방정식 ax² + bx + c = 0에서 두 근의 합은 −b/a, 두 근의 곱은 c/a 입니다.`,
                steps: [
                  `이차방정식 ax² + bx + c = 0에서 근과 계수의 관계에 의해`,
                  `두 근의 합은 −(${b})/1 = ${sum} 이고, 두 근의 곱은 ${c}/1 = ${prod} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 역수의 합 1/alpha + 1/beta = (alpha + beta) / (alpha * beta) (학평 4점 기출)
              const sum = rng.pick([2, 3, 4, 5]);
              const prod = rng.pick([2, 3, 4, 6].filter(p => p !== sum));
              const correct = formatFrac(sum, prod);
              const distractors = [formatFrac(prod, sum), formatFrac(-sum, prod), `${sum * prod}`];
              const prod = rng.pick([2, 3, 4, 6]);
              const g = gcd(sum, prod);
              const rNum = sum / g;
              const rDen = prod / g;
              const correct = formatFraction(sum, prod);
              const wrongInv = rNum !== rDen ? formatFraction(prod, sum) : formatFraction(rNum + 1, rDen + 1);
              const distractors = [wrongInv, formatFraction(-sum, prod), `${sum * prod}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 전국연합학력평가 / 쎈수학 C단계 (근과 계수의 관계를 이용한 분수식의 값)',
                question: `이차방정식 x² − ${sum}x + ${prod} = 0 의 두 근을 α, β라 할 때, 1/α + 1/β 의 값은?`,
                variablesInfo: { 두근합: sum, 두근곱: prod, 정답: correct },
                options,
                answerIndex,
                hint: `1/α + 1/β = (α + β) / (αβ) 로 통분한 뒤 근과 계수의 관계를 대입해 보세요.`,
                steps: [
                  `근과 계수의 관계에 의해 α + β = ${sum}, αβ = ${prod} 입니다.`,
                  `1/α + 1/β 를 통분하면 (α + β) / (αβ) 입니다.`,
                  `대입하면 ${sum}/${prod} 이며, 약분하여 정리하면 ${correct} 입니다.`
                  `대입하면 ${sum}/${prod} 이며, 기약분수로 나타내면 ${correct} 입니다.`
                ]
              };
            }

            const p = rng.pick([2, 3, 4, 5]);
            const validQ = [-4, -3, -2, -1, 1, 2, 3, 4].filter(cand => p * p - 4 * cand > 0);
            const q = rng.pick(validQ);
            const sum = p;
            const prod = q;
            const val = sum * sum - 2 * prod;

            const correct = `${val}`;
            const distractors = [
              `${sum * sum + 2 * prod}`,
              `${sum * sum - prod}`,
              `${val + 5}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `이차방정식 x² − ${sum}x ${signedTerm(prod, '')} = 0 의 두 실근을 α, β라 할 때, α² + β² 의 값은?`,
              variablesInfo: { 두근합: sum, 두근곱: prod },
              options,
              answerIndex,
              hint: `근과 계수의 관계: α + β = ${sum}, αβ = ${prod} 입니다. 곱셈 공식 변형 α² + β² = (α + β)² − 2αβ 를 이용하세요.`,
              steps: [
                `근과 계수의 관계에 의해 두 근의 합 α + β = ${sum}, 두 근의 곱 αβ = ${prod} 입니다.`,
                `곱셈 공식 변형에 의해 α² + β² = (α + β)² − 2αβ = (${sum})² − 2×(${prod}) 입니다.`,
                `계산하면 ${sum * sum} − (${2 * prod}) = ${val} 입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-04',
          dayIndex: 3,
          unit: '공통수학1 · 이차함수의 최대·최소',
          standardCode: '[10공수1-02-04]',
          standardName: '이차함수의 최대, 최소를 이해하고, 제한된 범위에서 최댓값과 최솟값을 구할 수 있다.',
          sourceRef: '공통수학1 교과서 및 고1 학력평가 3점 유형',
          difficulty: '★★★ 실력',
          conceptSummary: '제한된 구간 [m, n]에서 이차함수의 최대·최소는 꼭짓점이 구간 내에 있는지 확인한 후 꼭짓점과 양 끝점의 함숫값을 비교합니다.',
          formula: 'f(x) = (x − p)² + q (구간 [m, n]에서 대칭축 x = p와의 거리 비교)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const p = rng.int(-3, 3) || 1;
              const q = rng.int(-5, 5) || 2;
              const isMax = rng.next() > 0.5;
              const a = isMax ? -1 : 1;
              const pStr = p > 0 ? `− ${p}` : `+ ${Math.abs(p)}`;
              const qStr = q > 0 ? `+ ${q}` : `− ${Math.abs(q)}`;
              const correct = `${q}`;
              const distractors = [`${p}`, `${-q}`, `${q + 2}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학1 교과서 (이차함수의 최댓값과 최솟값)',
                question: `이차함수 y = ${a === -1 ? '−' : ''}(x ${pStr})² ${qStr} 의 ${isMax ? '최댓값' : '최솟값'}은?`,
                variablesInfo: { 꼭짓점: `(${p}, ${q})`, 구하는값: q },
                options,
                answerIndex,
                hint: `이차함수 y = a(x − p)² + q는 x = p일 때 꼭짓점의 y좌표 q에서 최댓값(a<0) 또는 최솟값(a>0)을 갖습니다.`,
                steps: [
                  `주어진 식은 꼭짓점이 (${p}, ${q})인 포물선입니다.`,
                  `최고차항 계수가 ${a}이므로 그래프는 ${isMax ? '위로' : '아래로'} 볼록합니다.`,
                  `따라서 x = ${p}일 때 ${isMax ? '최댓값' : '최솟값'} ${q}을 갖습니다.`
                ]
              };
            }

            if (diff === '상') {
              const kVal = rng.pick([5, 6, 7, 8, 9, 10]);
              const sumVal = 2 * kVal - 4;
              const correct = `k = ${kVal}`;
              const distractors = [`k = ${kVal - 1}`, `k = ${kVal + 2}`, `k = ${Math.floor(sumVal / 2)}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 전국연합학력평가 4점 기출 킬러 (제한된 범위에서의 최대·최소 역산)',
                question: `0 ≤ x ≤ 3 일 때, 이차함수 y = −(x − 1)² + k 의 최댓값과 최솟값의 합이 ${sumVal}이다. 상수 k의 값은?`,
                variablesInfo: { 구간: '0 ≤ x ≤ 3', 식: 'y = -(x - 1)^2 + k', 합: sumVal, k: kVal },
                options,
                answerIndex,
                hint: `꼭짓점의 x좌표 x = 1이 구간 [0, 3] 안에 포함되는지 확인하고, 꼭짓점과 양 끝값(x=0, x=3) 중 최대와 최소를 찾아보세요.`,
                steps: [
                  `위로 볼록한 포물선이며 꼭짓점의 x좌표 x = 1은 구간 0 ≤ x ≤ 3에 속하므로 최댓값은 x = 1일 때 M = k 입니다.`,
                  `꼭짓점 x = 1에서 가장 먼 끝점은 x = 3이므로 최솟값은 x = 3일 때 m = −(3 − 1)² + k = −4 + k 입니다.`,
                  `최댓값과 최솟값의 합이 ${sumVal}이므로 k + (−4 + k) = 2k − 4 = ${sumVal} 입니다.`,
                  `따라서 2k = ${sumVal + 4} 이므로 k = ${kVal} 입니다.`
                ]
              };
            }

            const p = rng.int(1, 4);
            const q = rng.int(-5, 4);
            const left = p - 1;
            const right = p + rng.int(2, 3);
            const b = -2 * p;
            const c = p * p + q;
            const minVal = q;
            const maxVal = Math.pow(right - p, 2) + q;

            const fStr = `f(x) = x² ${signedTerm(b, 'x')} ${signedTerm(c, '')}`;
            const correct = `최댓값 ${maxVal}, 최솟값 ${minVal} (합: ${maxVal + minVal})`;
            const fLeft = Math.pow(left - p, 2) + q;
            const distractors = [
              `최댓값 ${maxVal}, 최솟값 ${fLeft} (합: ${maxVal + fLeft})`,
              `최댓값 ${c}, 최솟값 ${minVal} (합: ${c + minVal})`,
              `최댓값 ${maxVal + 2}, 최솟값 ${minVal - 1} (합: ${maxVal + minVal + 1})`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `${left} ≤ x ≤ ${right} 에서 이차함수 ${fStr} 의 최댓값을 M, 최솟값을 m이라 할 때, M과 m의 값은?`,
              variablesInfo: { 구간: `[${left}, ${right}]`, 대칭축: `x = ${p}`, 최댓값M: maxVal, 최솟값m: minVal },
              options,
              answerIndex,
              hint: `완전제곱식 f(x) = (x − ${p})² ${signedTerm(q, '')} 으로 바꾸어 꼭짓점(${p})이 주어진 구간 안에 있는지 확인하세요.`,
              steps: [
                `이차함수를 표준형으로 변형하면 f(x) = (x − ${p})² ${signedTerm(q, '')} 이므로 꼭짓점은 (${p}, ${q})입니다.`,
                `x = ${p}가 주어진 범위 ${left} ≤ x ≤ ${right} 안에 포함되므로 최솟값 m = f(${p}) = ${minVal}입니다.`,
                `대칭축에서 가장 먼 x = ${right}에서 최댓값 M = f(${right}) = ${maxVal}을 갖습니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-05',
          dayIndex: 4,
          unit: '공통수학1 · 순열과 조합',
          standardCode: '[10공수1-03-02]',
          standardName: '순열과 조합의 의미를 이해하고, 순열의 수와 조합의 수를 구할 수 있다.',
          sourceRef: '공통수학1 교과서 (특정한 조건이 있는 조합 nCr 활용)',
          difficulty: '★★☆ 표준',
          conceptSummary: '서로 다른 n명 중에서 순서에 상관없이 r명을 뽑는 경우의 수는 조합 nCr = n! / (r!(n−r)!) 로 계산합니다.',
          formula: 'nCr = n × (n−1) × … × (n−r+1) / r!',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const n = rng.int(4, 6);
              const r = 2;
              const nPr = n * (n - 1);
              const correct = `${nPr}`;
              const distractors = [`${nPr / 2}`, `${n + r}`, `${nPr + n}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학1 교과서 3단원 (순열의 기본 계산)',
                question: `순열의 수 ₅P₂ 등과 같이 ${n}P₂ 의 값을 구하시오.`,
                variablesInfo: { n: n, r: 2, nPr: nPr },
                options,
                answerIndex,
                hint: `nPr = n부터 1씩 줄여가며 r개의 수를 곱합니다. (${n} × (${n} − 1))`,
                steps: [
                  `순열 공식 nPr = n × (n − 1) × ⋯ 에 대입합니다.`,
                  `${n}P₂ = ${n} × ${n - 1} = ${nPr} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 이웃하는 순열 킬러 (학평 기출)
              // n명 중 특정 2명이 서로 이웃하여 한 줄로 서는 경우의 수
              const n = rng.pick([5, 6]);
              // (n - 1)! * 2!
              function fact(k) { let r = 1; for (let i = 2; i <= k; i++) r *= i; return r; }
              const ans = fact(n - 1) * 2;
              const correct = `${ans}가지`;
              const distractors = [`${fact(n)}가지`, `${fact(n - 1)}가지`, `${ans / 2}가지`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 전국연합학력평가 / 쎈수학 C단계 (이웃하는 순열의 수 킬러)',
                question: `학생 ${n}명이 한 줄로 설 때, 특정한 두 학생 A, B가 서로 이웃하여 서는 경우의 수는?`,
                variablesInfo: { 전체학생수: n, 경우의수: ans },
                options,
                answerIndex,
                hint: `이웃하는 A, B를 묶어 1명으로 취급하여 총 (${n} − 1)명을 일렬로 나열한 뒤, A와 B가 서로 자리를 바꾸는 경우(2!)를 곱하세요.`,
                steps: [
                  `이웃하는 A와 B를 한 묶음으로 생각하면 총 (${n} − 1)명을 일렬로 세우는 경우의 수는 (${n - 1})! = ${fact(n - 1)}가지입니다.`,
                  `묶음 안에서 A와 B가 자리를 바꾸는 경우의 수는 2! = 2가지입니다.`,
                  `곱의 법칙에 의해 구하는 경우의 수는 ${fact(n - 1)} × 2 = ${ans}가지입니다.`
                ]
              };
            }

            const totalBoys = rng.int(4, 6);
            const totalGirls = rng.int(3, 5);
            const pickBoys = 2;
            const pickGirls = 2;

            function nCr(n, r) {
              let num = 1;
              let den = 1;
              for (let i = 0; i < r; i++) {
                num *= (n - i);
                den *= (i + 1);
              }
              return Math.round(num / den);
            }

            const cBoys = nCr(totalBoys, pickBoys);
            const cGirls = nCr(totalGirls, pickGirls);
            const totalWays = cBoys * cGirls;

            const correct = `${totalWays}가지`;
            const distractors = [
              { text: `${cBoys + cGirls}가지`, reason: '동시에 선출하는 사건에 곱의 법칙 대신 합의 법칙(덧셈)을 적용한 오답입니다.' },
              { text: `${nCr(totalBoys + totalGirls, pickBoys + pickGirls)}가지`, reason: '남학생과 여학생 인원 조건을 구분하지 않고 전체에서 한꺼번에 뽑은 오답입니다.' },
              { text: `${totalWays + cBoys}가지`, reason: '조합 계산 또는 곱의 법칙 적용 과정에서 수치 착오가 생긴 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `남학생 ${totalBoys}명과 여학생 ${totalGirls}명 중에서 대표로 남학생 ${pickBoys}명과 여학생 ${pickGirls}명을 동시에 선출하는 경우의 수는?`,
              variablesInfo: { 남학생수: totalBoys, 여학생수: totalGirls },
              options,
              answerIndex,
              optionReasons,
              hint: `남학생 ${pickBoys}명을 뽑는 조합 ₙC₂ 와 여학생 ${pickGirls}명을 뽑는 조합 ₘC₂ 를 각각 구한 뒤 곱의 법칙을 적용하세요.`,
              steps: [
                `남학생 ${totalBoys}명 중 ${pickBoys}명을 뽑는 경우의 수: ₅C₂ = (${totalBoys}×${totalBoys - 1})/2 = ${cBoys}가지`,
                `여학생 ${totalGirls}명 중 ${pickGirls}명을 뽑는 경우의 수: ₄C₂ = (${totalGirls}×${totalGirls - 1})/2 = ${cGirls}가지`,
                `남학생과 여학생을 동시에 선출하므로 곱의 법칙에 의해 ${cBoys} × ${cGirls} = ${totalWays}가지입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-06',
          dayIndex: 5,
          unit: '대수(수학Ⅰ) · 등차수열의 일반항',
          standardCode: '[12대수-03-01]',
          standardName: '등차수열의 뜻을 알고, 일반항, 첫째항부터 제n항까지의 합을 구할 수 있다.',
          sourceRef: '고2 전국연합학력평가 3점 대표 유형 (등차수열의 일반항)',
          difficulty: '★★☆ 표준',
          conceptSummary: '첫째항이 a, 공차가 d인 등차수열의 일반항은 a_n = a + (n − 1)d 이며, 두 항 a_p, a_q의 차는 (p − q)d 입니다.',
          formula: 'a_n = a₁ + (n − 1)d,   a_q − a_p = (q − p)d',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a1 = rng.int(2, 6);
              const d = rng.int(2, 5);
              const n = rng.int(5, 10);
              const an = a1 + (n - 1) * d;
              const correct = `${an}`;
              const distractors = [`${an + d}`, `${an - d}`, `${a1 * n}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '대수(수학Ⅰ) 교과서 3단원 (등차수열의 일반항)',
                question: `첫째항이 ${a1}이고 공차가 ${d}인 등차수열의 제${n}항 a_${n}의 값은?`,
                variablesInfo: { 첫째항: a1, 공차: d, n: n, an: an },
                options,
                answerIndex,
                hint: `등차수열 일반항 공식 a_n = a₁ + (n − 1)d 에 대입하세요.`,
                steps: [
                  `등차수열의 일반항 공식 a_n = a₁ + (n − 1)d 입니다.`,
                  `a_${n} = ${a1} + (${n} − 1) × ${d} = ${a1} + ${n - 1} × ${d} = ${an} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 등차수열의 합이 최대가 되는 n (수능/학평 4점 기출)
              // a1 = 40, d = -3 -> an = 40 - 3(n-1) = 43 - 3n > 0 => 3n < 43 => n <= 14
              const d = rng.pick([-3, -4, -5]);
              const nMax = rng.int(8, 12);
              const a1 = -d * nMax - 1; // nMax항까지 양수, nMax+1항부터 음수
              const anLast = a1 + (nMax - 1) * d;
              const anNext = a1 + nMax * d;
              const correct = `제${nMax}항`;
              const distractors = [`제${nMax - 1}항`, `${nMax + 1}항`, `${nMax * 2}항`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '수능/학력평가 4점 기출 (등차수열의 합이 최대가 되는 항의 번호)',
                question: `첫째항이 ${a1}이고 공차가 ${d}인 등차수열 {a_n}에서 첫째항부터 제n항까지의 합 S_n이 최대가 되도록 하는 자연수 n의 값은?`,
                variablesInfo: { 첫째항: a1, 공차: d, 최대항: nMax },
                options,
                answerIndex,
                hint: `공차가 음수이므로 일반항 a_n이 양수인 항까지만 더해야 합 S_n이 최대가 됩니다. a_n > 0 을 만족하는 가장 큰 n을 구하세요.`,
                steps: [
                  `등차수열의 합 S_n이 최대가 되려면 양수인 항까지만 더해야 합니다. (음수를 더하면 합이 감소함)`,
                  `일반항 a_n = ${a1} + (n − 1)×(${d}) = ${a1 - d} ${signedTerm(d, 'n')} > 0 을 풉니다.`,
                  `${Math.abs(d)}n < ${a1 - d} 이므로 n < ${(a1 - d) % Math.abs(d) === 0 ? (a1 - d) / Math.abs(d) : `${formatFraction(a1 - d, Math.abs(d))} (≈ ${cleanNum((a1 - d) / Math.abs(d), 2)})`} 입니다.`,
                  `따라서 양수가 되는 마지막 항은 제${nMax}항이므로 S_n은 n = ${nMax}일 때 최댓값을 갖습니다.`
                ]
              };
            }

            const p = rng.int(2, 4);
            const q = p + rng.int(3, 5);
            const d = rng.int(2, 5);
            const a1 = rng.int(1, 7);

            const ap = a1 + (p - 1) * d;
            const aq = a1 + (q - 1) * d;
            const targetN = q + rng.int(2, 4);
            const targetVal = a1 + (targetN - 1) * d;

            const correct = `${targetVal} (공차 d = ${d})`;
            const distractors = [
              `${targetVal + d} (공차 d = ${d + 1})`,
              `${targetVal - 2 * d} (공차 d = ${d})`,
              `${targetVal + 2 * d} (공차 d = ${d})`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `등차수열 {aₙ}에 대하여 a_${p} = ${ap}, a_${q} = ${aq} 일 때, a_${targetN}의 값은?`,
              variablesInfo: { p번째항: ap, q번째항: aq, 구하는항번호: targetN },
              options,
              answerIndex,
              hint: `두 항의 차를 이용하세요: a_${q} − a_${p} = (${q} − ${p})d 입니다. 공차 d를 구한 뒤 첫째항 a₁을 구하세요.`,
              steps: [
                `등차수열의 두 항의 차: a_${q} − a_${p} = (${q} − ${p})d = ${aq} − ${ap} = ${aq - ap} 입니다.`,
                `따라서 공차 d = ${aq - ap} ÷ ${q - p} = ${d} 입니다.`,
                `첫째항 a₁ = a_${p} − (${p} − 1)d = ${ap} − ${p - 1}×${d} = ${a1} 입니다.`,
                `구하는 a_${targetN} = ${a1} + (${targetN} − 1)×${d} = ${targetVal} 입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-07',
          dayIndex: 6,
          unit: '미적분Ⅰ(수학Ⅱ) · 미분계수와 접선의 기울기',
          standardCode: '[12미적1-02-02]',
          standardName: '미분계수의 기하적 의미를 이해하고, 다항함수의 도함수를 구할 수 있다.',
          sourceRef: '고2·고3 전국연합학력평가 3점 필수 유형 (다항함수의 미분계수)',
          difficulty: '★★★ 실력',
          conceptSummary: '곡선 y = f(x) 위의 점 (a, f(a))에서의 접선의 기울기는 x = a에서의 미분계수 f\'(a)와 같습니다.',
          formula: '(x^n)\' = n·x^(n−1),  접선의 기울기 = f\'(a)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([1, 2, 3]);
              const b = rng.int(-4, 4) || 2;
              const x0 = rng.pick([-2, -1, 1, 2]);
              const slope = 2 * a * x0 + b;
              const correct = `${slope}`;
              const distractors = [`${slope + 2}`, `${-slope}`, `${2 * a * x0}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '미적분Ⅰ 교과서 (미분계수의 기하학적 의미)',
                question: `곡선 y = ${a === 1 ? '' : a}x² ${signedTerm(b, 'x')} 위의 점 x = ${x0}에서의 접선의 기울기는?`,
                variablesInfo: { 함수: `y = ${a}x^2 + ${b}x`, x좌표: x0, 기울기: slope },
                options,
                answerIndex,
                hint: `도함수 y' = 2ax + b를 구한 뒤 x = ${x0}을 대입해 보세요.`,
                steps: [
                  `주어진 함수를 미분하면 y' = ${2 * a}x ${signedTerm(b, '')} 입니다.`,
                  `x = ${x0}을 대입하면 접선의 기울기 m = ${2 * a}×(${x0}) ${signedTerm(b, '')} = ${slope} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const k = rng.pick([1, 4, 9, 16]);
              const rootK = Math.round(Math.sqrt(k));
              const prodSlopes = -4 * k;
              const correct = `${prodSlopes}`;
              const distractors = [`${4 * k}`, `${-2 * k}`, `${-k}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '수능/평가원 모의고사 4점 기출 킬러 (곡선 밖의 점에서 그은 두 접선)',
                question: `점 (0, −${k})에서 포물선 y = x² 에 그은 두 접선의 기울기의 곱은?`,
                variablesInfo: { 외부점: `(0, -${k})`, 곡선: 'y = x^2', 두접선기울기곱: prodSlopes },
                options,
                answerIndex,
                hint: `접점의 좌표를 (t, t²)로 놓고 접선의 방정식을 세운 뒤 점 (0, −${k})를 대입하여 접점 t의 값을 구하세요.`,
                steps: [
                  `접점의 좌표를 (t, t²)라 하면 y' = 2x이므로 접선의 기울기는 2t입니다.`,
                  `접선의 방정식은 y − t² = 2t(x − t), 즉 y = 2tx − t² 입니다.`,
                  `이 접선이 점 (0, −${k})를 지나므로 −${k} = 2t(0) − t² 에서 t² = ${k} 입니다.`,
                  `따라서 t = ${rootK} 또는 t = −${rootK} 이며, 두 접선의 기울기는 각각 ${2 * rootK}, −${2 * rootK} 입니다.`,
                  `두 접선의 기울기의 곱은 (${2 * rootK}) × (−${2 * rootK}) = ${prodSlopes} 입니다.`
                ]
              };
            }

            const c3 = rng.pick([1, 2]);
            const c2 = rng.int(-4, 4) || 2;
            const c1 = rng.int(-6, 6);
            const c0 = rng.int(-5, 5);
            const x0 = rng.pick([-2, -1, 1, 2, 3]);

            const slope = 3 * c3 * x0 * x0 + 2 * c2 * x0 + c1;
            const fx0 = c3 * Math.pow(x0, 3) + c2 * x0 * x0 + c1 * x0 + c0;

            const fExpr = `${c3 === 1 ? '' : c3}x³ ${signedTerm(c2, 'x²')} ${signedTerm(c1, 'x')} ${signedTerm(c0, '')}`;
            const correct = `${slope}`;
            const distractors = [
              `${fx0 !== slope ? fx0 : slope + 3}`,
              `${3 * c3 * x0 * x0 + c2 * x0 + c1}`,
              `${slope - c1 || slope - 2}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다항함수 f(x) = ${fExpr} 에 대하여 곡선 y = f(x) 위의 점 (${x0}, f(${x0}))에서의 접선의 기울기 f'(${x0})의 값은?`,
              variablesInfo: { 함수: `f(x) = ${fExpr}`, 접점x좌표: x0, 미분계수: slope },
              options,
              answerIndex,
              hint: `먼저 f(x)를 미분하여 도함수 f'(x)를 구한 뒤 x = ${x0}을 대입하세요.`,
              steps: [
                `f(x)를 미분하면 f'(x) = ${3 * c3}x² ${signedTerm(2 * c2, 'x')} ${signedTerm(c1, '')} 입니다.`,
                `곡선 위의 점 (${x0}, f(${x0}))에서의 접선의 기울기는 f'(${x0})입니다.`,
                `x = ${x0}을 대입하면 f'(${x0}) = ${3 * c3}×(${x0})² + (${2 * c2})×(${x0}) + (${c1}) = ${slope}입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-08',
          dayIndex: 7,
          unit: '공통수학1 · 복소수의 사칙연산',
          standardCode: '[10공수1-02-01]',
          standardName: '복소수의 뜻과 성질을 알고 사칙연산을 할 수 있다.',
          sourceRef: '공통수학1 교과서 및 학력평가 2~3점 (분모의 실수화)',
          difficulty: '★★☆ 표준',
          conceptSummary: '분모에 허수 단위 i가 있을 때는 분모의 켤레복소수를 분자와 분모에 곱하여 실수화하며, i² = −1 임을 이용합니다.',
          formula: '(a + bi)(a − bi) = a² + b²',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a1 = rng.int(-4, 4);
              const b1 = rng.int(-4, 4) || 2;
              const a2 = rng.int(-4, 4);
              const b2 = rng.int(-4, 4) || 3;
              const rA = a1 + a2;
              const rB = b1 + b2;
              const z1Str = formatComplex(a1, b1);
              const z2Str = formatComplex(a2, b2);
              const correct = formatComplex(rA, rB);
              const distractors = [formatComplex(rA, -rB), formatComplex(a1 - a2, rB), formatComplex(rA + 1, rB)];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학1 교과서 2단원 (복소수의 덧셈)',
                question: `두 복소수의 합 (${z1Str}) + (${z2Str}) 을 계산한 결과는?`,
                variablesInfo: { z1: z1Str, z2: z2Str, 결과: correct },
                options,
                answerIndex,
                hint: `실수부는 실수부끼리, 허수부는 허수부끼리 더합니다.`,
                steps: [
                  `실수부: (${a1}) + (${a2}) = ${rA}`,
                  `허수부: (${b1})i + (${b2})i = ${rB === 0 ? '0' : signedTerm(rB, 'i', true)}`,
                  `따라서 합은 ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // z^2이 음의 실수가 될 조건 = z가 순허수 (내신/학평 킬러)
              // z = (a - 2) + (a + 3)i 에서 z^2 < 0 => a - 2 = 0 and a + 3 != 0 => a = 2
              const aVal = rng.pick([2, 3, 4, 5]);
              const other = rng.pick([-3, -1, 1]);
              const correct = `a = ${aVal}`;
              const distractors = [`a = ${-aVal}`, `a = ${-other}`, `a = 0`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 전국연합학력평가 / 내신 킬러 (복소수의 제곱이 음의 실수가 될 조건)',
                question: `복소수 z = (a − ${aVal}) + (a ${other >= 0 ? '+ ' + other : '− ' + Math.abs(other)})i 에 대하여 z²이 음의 실수가 되도록 하는 실수 a의 값은?`,
                variablesInfo: { 복소수: `z = (a - ${aVal}) + (a + ${other})i`, a: aVal },
                options,
                answerIndex,
                hint: `복소수 z = x + yi에서 z²이 음의 실수가 되려면 z는 '순허수'이어야 합니다. 즉 (실수부) = 0 이고 (허수부) ≠ 0 이어야 합니다.`,
                steps: [
                  `z = x + yi (x, y는 실수)일 때 z² = x² − y² + 2xyi 입니다.`,
                  `z²이 실수가 되려면 허수부 2xy = 0 이어야 하므로 x = 0 또는 y = 0 입니다.`,
                  `이때 z²이 음수이어야 하므로 x² − y² < 0 이어야 하고, 따라서 x = 0, y ≠ 0 (순허수)이어야 합니다.`,
                  `실수부 a − ${aVal} = 0 에서 a = ${aVal} 입니다.`,
                  `a = ${aVal}일 때 허수부 ${aVal} ${other >= 0 ? '+ ' + other : '− ' + Math.abs(other)} = ${aVal + other} ≠ 0 이므로 조건을 만족합니다.`
                ]
              };
            }

            const a = rng.pick([1, 2, 3]);
            const b = rng.pick([1, 2]);
            const den = a * a + b * b;
            const realStr = formatFrac(a, den);
            const imagStr = formatFrac(b, den);
            const correct = `${realStr} − ${imagStr}i`;
            const wrongDen = a + b === den ? den + 2 : a + b;
            const distractors = [
              `${realStr} + ${imagStr}i`,
              `${formatFrac(a, wrongDen)} − ${formatFrac(b, wrongDen)}i`,
              `${formatFrac(1, a)} − ${formatFrac(1, b)}i`,
              `${formatFrac(a, den * 2)} − ${formatFrac(b, den * 2)}i`
            const bTerm = b === 1 ? 'i' : `${b}i`;
            const correct = `${formatFraction(a, den)} − ${formatImagFrac(b, den)}`;
            const distractors = [
              { text: `${formatFraction(a, den)} + ${formatImagFrac(b, den)}`, reason: '분모의 켤레복소수를 곱할 때 허수부의 부호를 반대로 바꾸지 않은 오답입니다.' },
              { text: `${formatFraction(a, a + b)} − ${formatImagFrac(b, a + b)}`, reason: '분모 실수화 시 a² + b² 대신 a + b로 계산한 오답입니다.' },
              { text: `${formatFraction(b, den)} − ${formatImagFrac(a, den)}`, reason: '실수부와 허수부의 계수 자리를 서로 바꿔 쓴 오답입니다.' },
              { text: `${formatFraction(a, den + 1)} − ${formatImagFrac(b, den + 1)}`, reason: '분모의 켤레복소수 곱에서 제곱합 계산에 착오가 생긴 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `복소수 1 / (${a} + ${bTerm}) 의 분모를 실수화하여 a + bi 꼴로 나타낸 것은? (단, i = √−1)`,
              variablesInfo: { 복소수분모: `${a} + ${bTerm}`, 분모제곱합: den },
              options,
              answerIndex,
              optionReasons,
              hint: `분모의 켤레복소수인 (${a} − ${bTerm})를 분모와 분자에 각각 곱하세요. (a+bi)(a−bi) = a² + b² 입니다.`,
              steps: [
                `분모와 분자에 켤레복소수 (${a} − ${b}i)를 곱합니다.`,
                `분모는 (${a} + ${b}i)(${a} − ${b}i) = ${a}² − (${b}i)² = ${a * a} − (${b * b}×(−1)) = ${den} 입니다.`,
                `분자는 1 × (${a} − ${b}i) = ${a} − ${b}i 입니다.`,
                `따라서 ${a}/${den} − ${b}/${den}i${correct !== `${a}/${den} − ${b}/${den}i` ? ` = ${correct}` : ''} 입니다.`
                `분모와 분자에 켤레복소수 (${a} − ${bTerm})를 곱합니다.`,
                `분모는 (${a} + ${bTerm})(${a} − ${bTerm}) = ${a}² − (${bTerm})² = ${a * a} − (${b * b}×(−1)) = ${den} 입니다.`,
                `분자는 1 × (${a} − ${bTerm}) = ${a} − ${bTerm} 입니다.`,
                `따라서 ${correct} 입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-09',
          dayIndex: 8,
          unit: '공통수학2 · 선분의 내분점',
          standardCode: '[10공수2-01-02]',
          standardName: '좌표평면 위의 선분의 내분점과 외분점의 좌표를 구할 수 있다.',
          sourceRef: '공통수학2 교과서 (선분의 m:n 내분점 공식)',
          difficulty: '★★☆ 표준',
          conceptSummary: '선분 AB를 m:n으로 내분하는 점 P의 좌표는 ((m·x₂ + n·x₁)/(m+n), (m·y₂ + n·y₁)/(m+n)) 입니다.',
          formula: 'P = ((m x₂ + n x₁)/(m + n),  (m y₂ + n y₁)/(m + n))',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const x1 = rng.int(-4, 0);
              const x2 = rng.int(4, 10);
              const m = 1;
              const n = 1;
              const midX = (x1 + x2) / 2;
              const correct = `${midX}`;
              const distractors = [`${x2 - x1}`, `${midX + 1}`, `${-midX}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학2 교과서 1단원 (중점의 좌표)',
                question: `수직선 위의 두 점 A(${x1}), B(${x2})의 중점 M의 좌표는?`,
                variablesInfo: { 점A: x1, 점B: x2, 중점: midX },
                options,
                answerIndex,
                hint: `중점은 1:1 내분점이므로 두 좌표의 평균 (x1 + x2) / 2 로 구합니다.`,
                steps: [
                  `중점 M의 좌표 공식은 (x₁ + x₂) / 2 입니다.`,
                  `(${x1} + ${x2}) / 2 = ${x1 + x2} / 2 = ${midX} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 내분점이 제1사분면에 있을 조건 (내신/학평 킬러)
              // A(-2, 5), B(4, -1)을 t : (1 - t)로 내분하는 점이 제1사분면
              // x = 4t - 2(1-t) = 6t - 2 > 0 => t > 1/3
              // y = -t + 5(1-t) = 5 - 6t > 0 => t < 5/6
              const correct = `1/3 < t < 5/6`;
              const distractors = [`0 < t < 1/3`, `5/6 < t < 1`, `1/6 < t < 2/3`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 공통수학2 학력평가 기출 (선분의 내분점이 특정 사분면에 있을 조건)',
                question: `두 점 A(−2, 5), B(4, −1)을 잇는 선분 AB를 t : (1 − t) 로 내분하는 점 P가 제1사분면 위에 있을 때, 실수 t의 값의 범위는? (단, 0 < t < 1)`,
                variablesInfo: { 점A: '(-2, 5)', 점B: '(4, -1)', 범위: correct },
                options,
                answerIndex,
                hint: `내분점 P의 x좌표와 y좌표를 t로 나타낸 뒤, 제1사분면 조건 (x > 0, y > 0)을 연립부등식으로 푸세요.`,
                steps: [
                  `내분점 공식에 의해 점 P의 x좌표는 t×4 + (1−t)×(−2) = 6t − 2 입니다.`,
                  `점 P의 y좌표는 t×(−1) + (1−t)×5 = 5 − 6t 입니다.`,
                  `제1사분면 위의 점이므로 x > 0, y > 0 이어야 합니다.`,
                  `6t − 2 > 0 에서 t > 1/3 이고, 5 − 6t > 0 에서 t < 5/6 입니다.`,
                  `따라서 t의 범위는 1/3 < t < 5/6 입니다.`
                ]
              };
            }

            const x1 = rng.int(-3, 3);
            const y1 = rng.int(-2, 4);
            const [m, n] = rng.pick([[1, 2], [2, 1], [1, 3], [3, 1], [2, 3], [3, 2]]);
            const sumMN = m + n;
            const x2 = x1 + sumMN * rng.pick([1, 2]);
            const y2 = y1 + sumMN * rng.pick([1, 2]);

            const nx = (m * x2 + n * x1) / sumMN;
            const ny = (m * y2 + n * y1) / sumMN;
            const altNx = (m * x1 + n * x2) / sumMN;
            const pNum = (v) => (v < 0 ? `(${v})` : String(v));

            const correct = `(${nx}, ${ny})`;
            const distractors = [
              `(${ny}, ${nx})`,
              `(${nx + 1}, ${ny})`,
              `(${altNx}, ${ny})`,
              `(${nx}, ${ny + 1})`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `좌표평면 위의 두 점 A(${x1}, ${y1})와 B(${x2}, ${y2})를 ${m} : ${n}으로 내분하는 점 P의 좌표는?`,
              variablesInfo: { 점A: `(${x1}, ${y1})`, 점B: `(${x2}, ${y2})`, 내분비: `${m}:${n}` },
              options,
              answerIndex,
              hint: `내분점 공식: x = (m×x₂ + n×x₁) / (m + n), y = (m×y₂ + n×y₁) / (m + n) 에 대입하세요.`,
              steps: [
                `x좌표: (${m}×${pNum(x2)} + ${n}×${pNum(x1)}) / (${m} + ${n}) = ${m * x2 + n * x1} / ${sumMN} = ${nx} 입니다.`,
                `y좌표: (${m}×${pNum(y2)} + ${n}×${pNum(y1)}) / (${m} + ${n}) = ${m * y2 + n * y1} / ${sumMN} = ${ny} 입니다.`,
                `따라서 내분점 P의 좌표는 (${nx}, ${ny})입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-10',
          dayIndex: 9,
          unit: '공통수학2 · 원의 방정식',
          standardCode: '[10공수2-01-05]',
          standardName: '원의 방정식을 구할 수 있고, 원의 성질을 파악할 수 있다.',
          sourceRef: '공통수학2 교과서 및 학력평가 (원의 중심과 반지름)',
          difficulty: '★★☆ 표준',
          conceptSummary: '원 (x − a)² + (y − b)² = r²의 중심의 좌표는 (a, b)이고 반지름의 길이는 r입니다.',
          formula: '(x − a)² + (y − b)² = r²',
          generate(rng, diff = '중') {
            const sqTerm = (v, c) => (c === 0 ? `${v}²` : `(${v} ${c > 0 ? '− ' + c : '+ ' + Math.abs(c)})²`);
            const oppSqTerm = (v, c) => (c === 0 ? `${v}²` : `(${v} ${c > 0 ? '+ ' + c : '− ' + Math.abs(c)})²`);

            if (diff === '하') {
              const a = rng.int(-3, 3);
              const b = rng.int(-3, 3);
              const r = rng.pick([2, 3, 4, 5]);
              const xPart = sqTerm('x', a);
              const yPart = sqTerm('y', b);
              const correct = `${xPart} + ${yPart} = ${r * r}`;
              const flipped = a !== 0
                ? `${oppSqTerm('x', a)} + ${yPart} = ${r * r}`
                : (b !== 0 ? `${xPart} + ${oppSqTerm('y', b)} = ${r * r}` : `(x − 1)² + ${yPart} = ${r * r}`);
              const distractors = [
                `${xPart} + ${yPart} = ${r}`,
                flipped,
                `${xPart} + ${yPart} = ${r * 2}`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학2 교과서 1단원 (원의 방정식 표준형)',
                question: `중심이 (${a}, ${b})이고 반지름의 길이가 ${r}인 원의 방정식은?`,
                variablesInfo: { 중심: `(${a}, ${b})`, 반지름: r, 방정식: correct },
                options,
                answerIndex,
                hint: `중심이 (a, b)이고 반지름이 r인 원의 방정식은 (x − a)² + (y − b)² = r² 입니다.`,
                steps: [
                  `원의 방정식 표준형 공식 (x − a)² + (y − b)² = r² 에 대입합니다.`,
                  `${xPart} + ${yPart} = ${r}² = ${r * r} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 원과 직선이 접할 때 (d = r) 킬러 (학평 4점)
              // 원 x^2 + y^2 = r^2 과 직선 y = x + k 가 접할 때 양수 k의 값
              // 원점 (0, 0)에서 x - y + k = 0 까지의 거리 |k| / sqrt(2) = r => k = r * sqrt(2)
              const r = rng.pick([2, 3, 4]);
              const correct = `${r}√2`;
              const distractors = [`${r * 2}`, `${r}`, `${r * 2}√2`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 공통수학2 학력평가 4점 기출 (원과 직선의 위치 관계 - 접선)',
                question: `원 x² + y² = ${r * r} 과 직선 y = x + k 가 접할 때, 양수 k의 값은?`,
                variablesInfo: { 원: `x^2 + y^2 = ${r*r}`, 반지름: r, 양수k: correct },
                options,
                answerIndex,
                hint: `원의 중심(0, 0)에서 직선 x − y + k = 0 까지의 거리 d가 원의 반지름 r과 같아야 합니다. (d = r)`,
                steps: [
                  `원의 중심은 (0, 0)이고 반지름은 r = ${r}입니다.`,
                  `점 (0, 0)에서 직선 x − y + k = 0 까지의 거리 공식: d = |0 − 0 + k| / √(1² + (−1)²) = |k| / √2 입니다.`,
                  `원과 직선이 접하므로 d = r 이어야 합니다: |k| / √2 = ${r}`,
                  `따라서 |k| = ${r}√2 이고 k > 0 이므로 k = ${r}√2 입니다.`
                ]
              };
            }

            const a = rng.int(-4, 4);
            const b = rng.int(-4, 4);
            const r = rng.pick([2, 3, 5]);
            const xPart = sqTerm('x', a);
            const yPart = sqTerm('y', b);

            const correct = `중심 (${a}, ${b}), 반지름 ${r}`;
            const distractors = [
              `중심 (${-a}, ${-b}), 반지름 ${r}`,
              `중심 (${a}, ${b}), 반지름 ${r * r}`,
              `중심 (${-a}, ${b}), 반지름 ${r}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `원의 방정식 ${xPart} + ${yPart} = ${r * r} 의 중심의 좌표와 반지름의 길이를 바르게 짝지은 것은?`,
              variablesInfo: { 중심x: a, 중심y: b, 반지름: r },
              options,
              answerIndex,
              hint: `원의 표준형 (x − a)² + (y − b)² = r² 에서 중심은 (a, b)이고 반지름은 r = √우변 입니다.`,
              steps: [
                `원의 방정식 표준형 공식에 따라 중심의 x좌표는 ${a}, y좌표는 ${b}입니다.`,
                `우변의 값은 r² = ${r * r} 이므로 반지름 r = ${r}입니다.`,
                `따라서 중심은 (${a}, ${b})이고 반지름은 ${r}입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-11',
          dayIndex: 10,
          unit: '공통수학2 · 명제와 필요·충분조건',
          standardCode: '[10공수2-02-02]',
          standardName: '필요조건과 충분조건의 뜻을 이해하고 구별할 수 있다.',
          sourceRef: '공통수학2 교과서 (명제의 조건 판별)',
          difficulty: '★★☆ 표준',
          conceptSummary: 'p ⇒ q 가 참이면 p는 q이기 위한 충분조건이고, q는 p이기 위한 필요조건입니다.',
          formula: 'p ⇒ q (참) : p는 충분조건, q는 필요조건',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const correct = `x = 2 이면 x² = 4 이다. (참)`;
              const distractors = [
                `x² = 4 이면 x = 2 이다. (참)`,
                `x > 0 이면 x > 2 이다. (참)`,
                `x가 4의 배수이면 x는 8의 배수이다. (참)`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '공통수학2 교과서 2단원 (명제의 참과 거짓)',
                question: `다음 중 항상 '참'인 명제는?`,
                variablesInfo: { 참인명제: correct },
                options,
                answerIndex,
                hint: `가정 p를 만족하는 모든 원소가 결론 q를 만족할 때 명제 p ⇒ q는 참입니다. 반례가 하나라도 있으면 거짓입니다.`,
                steps: [
                  `x = 2이면 2² = 4이므로 항상 참입니다.`,
                  `x² = 4이면 x = −2라는 반례가 존재하므로 거짓입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 필요조건과 충분조건을 이용한 미지수 범위 킬러 (학평 기출)
              // p: x > a, q: x > 3. p가 q이기 위한 필요조건 => Q subset P => a <= 3
              const val = rng.pick([2, 3, 4, 5]);
              const correct = `a ≤ ${val}`;
              const distractors = [`a ≥ ${val}`, `a < ${val}`, `a > ${val}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '고1 공통수학2 전국연합학력평가 4점 기출 (필요조건과 진리집합의 포함관계)',
                question: `두 조건 p: x > a, q: x > ${val} 에 대하여 p가 q이기 위한 '필요조건'이 되도록 하는 실수 a의 값의 범위는?`,
                variablesInfo: { 조건p: 'x > a', 조건q: `x > ${val}`, 범위: correct },
                options,
                answerIndex,
                hint: `p가 q이기 위한 필요조건이면 q ⇒ p 가 참이므로 진리집합 사이에 Q ⊂ P 가 성립해야 합니다. 수직선 위에 그려보세요.`,
                steps: [
                  `p가 q이기 위한 필요조건이므로 q ⇒ p 가 참이어야 합니다.`,
                  `따라서 두 조건의 진리집합 P, Q에 대하여 Q ⊂ P 가 성립해야 합니다.`,
                  `Q = { x | x > ${val} } 이 P = { x | x > a } 에 완전히 포함되려면 a ≤ ${val} 이어야 합니다.`,
                  `따라서 구하는 실수 a의 범위는 a ≤ ${val} 입니다.`
                ]
              };
            }

            const p1 = 'x = 2';
            const q1 = 'x² = 4';

            const correct = `p는 q이기 위한 충분조건이지만 필요조건은 아니다`;
            const distractors = [
              `p는 q이기 위한 필요조건이지만 충분조건은 아니다`,
              `p는 q이기 위한 필요충분조건이다`,
              `p는 q이기 위한 아무 조건도 아니다`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `두 조건 p: ${p1}, q: ${q1} 에 대하여 p는 q이기 위한 어떤 조건인가요?`,
              variablesInfo: { 조건p: p1, 조건q: q1 },
              options,
              answerIndex,
              hint: `p ⇒ q (참이면 충분조건), q ⇒ p (참이면 필요조건)의 참·거짓을 각각 판별하세요. x² = 4의 해는 x = ±2 입니다.`,
              steps: [
                `p ⇒ q: x = 2이면 2² = 4이므로 참입니다. (충분조건 성립)`,
                `q ⇒ p: x² = 4이면 x = −2일 수도 있으므로 거짓입니다. (반례 x = −2)`,
                `따라서 p는 q이기 위한 충분조건이지만 필요조건은 아닙니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-12',
          dayIndex: 11,
          unit: '대수(수학Ⅰ) · 로그의 성질',
          standardCode: '[12대수-01-03]',
          standardName: '로그의 뜻과 성질을 알고, 이를 활용하여 계산할 수 있다.',
          sourceRef: '대수(수학Ⅰ) 교과서 및 학력평가 3점 (로그의 기본 계산)',
          difficulty: '★★☆ 표준',
          conceptSummary: '밑이 같은 로그의 덧셈은 진수의 곱셈이 되고, 뺄셈은 진수의 나눗셈이 됩니다.',
          formula: 'log_a x + log_a y = log_a(xy),  log_a x − log_a y = log_a(x/y)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const base = rng.pick([2, 3, 5]);
              const exp = rng.pick([2, 3, 4]);
              const arg = Math.pow(base, exp);
              const correct = `${exp}`;
              const distractors = [`${exp + 1}`, `${base}`, `${arg}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '대수(수학Ⅰ) 교과서 1단원 (로그의 뜻과 기본 계산)',
                question: `로그 log_${base}(${arg}) 의 값을 구하시오.`,
                variablesInfo: { 밑: base, 진수: arg, 정답: exp },
                options,
                answerIndex,
                hint: `log_a(a^k) = k 입니다. 진수 ${arg}를 밑 ${base}의 거듭제곱으로 나타내 보세요.`,
                steps: [
                  `${arg} = ${base}^${exp} 입니다.`,
                  `따라서 log_${base}(${base}^${exp}) = ${exp} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 밑변환 공식과 곱셈 킬러 (수능/학평 기출)
              // log_2(3) * log_3(4) * log_4(8) = log_2(8) = 3
              const correct = `3`;
              const distractors = [`1`, `2`, `4`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '수능/학력평가 기출 (밑변환 공식을 이용한 연속 로그의 곱)',
                question: `다음 로그의 곱을 계산한 값은? [ log₂(3) × log₃(4) × log₄(8) ]`,
                variablesInfo: { 식: 'log_2(3) * log_3(4) * log_4(8)', 정답: 3 },
                options,
                answerIndex,
                hint: `밑변환 공식 log_a(b) = log(b)/log(a)를 이용하여 모든 로그를 상용로그로 바꾸어 약분해 보세요.`,
                steps: [
                  `밑변환 공식에 의해 log₂(3) = log 3 / log 2, log₃(4) = log 4 / log 3, log₄(8) = log 8 / log 4 입니다.`,
                  `(log 3 / log 2) × (log 4 / log 3) × (log 8 / log 4) 에서 중간 항들이 모두 약분됩니다.`,
                  `남는 식은 log 8 / log 2 = log₂(8) = log₂(2³) = 3 입니다.`
                ]
              };
            }

            const base = rng.pick([2, 3]);
            const p = rng.pick([2, 3, 4]);
            const arg1 = Math.pow(base, p) * rng.pick([2, 5]);
            const arg2 = arg1 / Math.pow(base, p);

            const correct = `${p}`;
            const distractors = [
              `${p + 1}`,
              `${Math.max(1, p - 1)}`,
              `${p * 2}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `다음 로그식을 간단히 계산한 값은?
[ log_${base}(${arg1}) − log_${base}(${arg2}) ]`,
              variablesInfo: { 밑: base, 진수1: arg1, 진수2: arg2 },
              options,
              answerIndex,
              hint: `밑이 같은 로그의 뺄셈 성질: log_a(M) − log_a(N) = log_a(M / N) 입니다.`,
              steps: [
                `밑이 같으므로 로그의 뺄셈 성질에 의해 log_${base}(${arg1} ÷ ${arg2}) 로 합칩니다.`,
                `${arg1} ÷ ${arg2} = ${Math.pow(base, p)} = ${base}^${p} 입니다.`,
                `따라서 log_${base}(${base}^${p}) = ${p} 입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-13',
          dayIndex: 12,
          unit: '대수(수학Ⅰ) · 등비수열의 합',
          standardCode: '[12대수-03-02]',
          standardName: '등비수열의 뜻을 알고, 첫째항부터 제n항까지의 합을 구할 수 있다.',
          sourceRef: '대수(수학Ⅰ) 교과서 및 학력평가 3점 (등비수열의 합 공식)',
          difficulty: '★★☆ 표준',
          conceptSummary: '첫째항이 a, 공비가 r (r ≠ 1)인 등비수열의 제n항까지의 합은 S_n = a(r^n − 1) / (r − 1) 입니다.',
          formula: 'S_n = a(r^n − 1) / (r − 1)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = rng.pick([1, 2, 3]);
              const r = 2;
              const n = rng.pick([3, 4]);
              const sum = a * (Math.pow(r, n) - 1);
              const correct = `${sum}`;
              const distractors = [`${sum + 2}`, `${a * Math.pow(r, n)}`, `${sum - 1}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '대수(수학Ⅰ) 교과서 3단원 (등비수열의 합 기본)',
                question: `첫째항이 ${a}이고 공비가 2인 등비수열의 첫째항부터 제${n}항까지의 합 S_${n}은?`,
                variablesInfo: { 첫째항: a, 공비: 2, n: n, 합: sum },
                options,
                answerIndex,
                hint: `공비 r=2이므로 등비수열의 합 공식 S_n = a(r^n − 1) / (r − 1) 에 대입하세요.`,
                steps: [
                  `등비수열의 합 공식 S_n = a(r^n − 1) / (r − 1) 입니다.`,
                  `S_${n} = ${a} × (2^${n} − 1) / (2 − 1) = ${a} × (${Math.pow(2, n)} − 1) = ${sum} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // S_2n / S_n = 1 + r^n 킬러 (수능 기출)
              // r = 2, n = 3 -> 1 + 2^3 = 9
              const r = rng.pick([2, 3]);
              const n = rng.pick([2, 3]);
              const ratio = Math.pow(r, n) + 1;
              const correct = `r = ${r}`;
              const distractors = [`r = ${r + 1}`, `r = ${Math.max(1, r - 1)}`, `r = 4`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '수능/평가원 기출 킬러 (등비수열 부분합의 비율과 공비 역산)',
                question: `첫째항이 양수인 등비수열 {a_n}에서 첫째항부터 제${n}항까지의 합을 S_${n}, 제${2 * n}항까지의 합을 S_${2 * n}이라 하자. S_${2 * n} / S_${n} = ${ratio} 일 때, 양의 공비 r의 값은?`,
                variablesInfo: { n: n, 비율: ratio, 공비r: r },
                options,
                answerIndex,
                hint: `S_${2 * n} = S_${n} × (1 + r^${n}) 임을 인수분해를 통해 유도해 보세요. (r^${2 * n} − 1 = (r^${n} − 1)(r^${n} + 1))`,
                steps: [
                  `S_${2 * n} / S_${n} = [a(r^${2 * n} − 1)/(r − 1)] ÷ [a(r^${n} − 1)/(r − 1)] 입니다.`,
                  `r^${2 * n} − 1 = (r^${n} − 1)(r^${n} + 1) 이므로 약분하면 1 + r^${n} = ${ratio} 입니다.`,
                  `따라서 r^${n} = ${ratio - 1} = ${Math.pow(r, n)} 이므로 양의 공비 r = ${r} 입니다.`
                ]
              };
            }

            const a = rng.pick([2, 3, 5]);
            const r = 2;
            const n = rng.int(4, 6);
            const sum = a * (Math.pow(r, n) - 1);

            const correct = `${sum}`;
            const distractors = [
              `${a * Math.pow(r, n)}`,
              `${sum - a}`,
              `${sum + 2 * a}`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `첫째항이 ${a}이고 공비가 ${r}인 등비수열의 첫째항부터 제${n}항까지의 합 S_${n}을 구하면?`,
              variablesInfo: { 첫째항: a, 공비: r, 항수: n },
              options,
              answerIndex,
              hint: `등비수열의 합 공식: S_n = a(rⁿ − 1) / (r − 1) 에 대입하세요. r = 2이므로 분모는 1입니다.`,
              steps: [
                `등비수열의 합 공식 S_n = a(rⁿ − 1) / (r − 1) 에 a = ${a}, r = ${r}, n = ${n}을 대입합니다.`,
                `S_${n} = ${a} × (${r}^${n} − 1) / (${r} − 1) = ${a} × (${Math.pow(r, n)} − 1) / 1 = ${sum} 입니다.`
              ]
            };
          }
        },
        {
          id: 'HIG-14',
          dayIndex: 13,
          unit: '미적분Ⅰ(수학Ⅱ) · 삼차함수의 극대와 극소',
          standardCode: '[12미적1-02-04]',
          standardName: '함수의 증가와 감소, 극대와 극소를 판정하고 설명할 수 있다.',
          sourceRef: '미적분Ⅰ(수학Ⅱ) 교과서 및 수능 모의평가 3점',
          difficulty: '★★★ 실력',
          conceptSummary: 'f\'(x) = 0인 x에서 f\'(x)의 부호가 양에서 음으로 바뀌면 극대, 음에서 양으로 바뀌면 극소가 됩니다.',
          formula: 'f\'(x) = 0 의 실근에서 증감표로 극값 판정',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const a = 1;
              const x0 = rng.pick([1, 2, 3]);
              // f(x) = x^3 - 3*x0^2*x => f'(x) = 3x^2 - 3x0^2 = 0 => x = +-x0
              const coef = 3 * x0 * x0;
              const correct = `x = −${x0}, x = ${x0}`;
              const distractors = [`x = 0, x = ${x0}`, `x = ${x0 * 2}`, `x = ±${x0 * 3}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '미적분Ⅰ 교과서 2단원 (도함수가 0이 되는 값)',
                question: `삼차함수 f(x) = x³ − ${coef}x 에 대하여 도함수 f'(x) = 0을 만족하는 x의 값은?`,
                variablesInfo: { 함수: `f(x) = x³ - ${coef}x`, x값: correct },
                options,
                answerIndex,
                hint: `f(x)를 미분하여 f'(x) = 3x² − ${coef} = 0 의 해를 구하세요.`,
                steps: [
                  `f(x)를 미분하면 f'(x) = 3x² − ${coef} 입니다.`,
                  `3x² − ${coef} = 0 에서 x² = ${x0 * x0} 이므로 x = ±${x0} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 삼차함수가 극값을 가질 조건 D > 0 (수능/학평 4점 기출)
              // f(x) = x^3 + 3kx^2 + 12x  =>  f'(x) = 3x^2 + 6kx + 12 = 0
              // D/4 = (3k)^2 - 3*12 = 9k^2 - 36 > 0 => k^2 > 4 => k < -2 or k > 2
              const correct = `k < −2 또는 k > 2`;
              const distractors = [`−2 < k < 2`, `k > 2`, `k ≤ −2 또는 k ≥ 2`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '수능/학력평가 4점 기출 (삼차함수가 극값을 가질 판별식 조건)',
                question: `삼차함수 f(x) = x³ + 3kx² + 12x 가 극값을 갖도록 하는 실수 k의 값의 범위는?`,
                variablesInfo: { 함수: 'f(x) = x³ + 3kx² + 12x', 범위: correct },
                options,
                answerIndex,
                hint: `삼차함수가 극값을 가지려면 도함수 f'(x) = 0이 '서로 다른 두 실근'을 가져야 하므로 판별식 D > 0 이어야 합니다.`,
                steps: [
                  `f(x)를 미분하면 f'(x) = 3x² + 6kx + 12 입니다.`,
                  `삼차함수가 극값을 가지려면 이차방정식 f'(x) = 0이 서로 다른 두 실근을 가져야 합니다.`,
                  `짝수 판별식을 적용하면 D/4 = (3k)² − 3×12 = 9k² − 36 > 0 입니다.`,
                  `9(k² − 4) > 0 에서 k² > 4 이므로 k < −2 또는 k > 2 입니다.`
                ]
              };
            }

            const alpha = rng.pick([1, 2, 3]);
            const beta = alpha + rng.pick([2, 4]);

            const b = -(3 * (alpha + beta)) / 2;
            const c = 3 * alpha * beta;
            const maxVal = Math.pow(alpha, 3) + b * alpha * alpha + c * alpha;
            const minVal = Math.pow(beta, 3) + b * beta * beta + c * beta;

            const correct = `극댓값 ${maxVal} (x = ${alpha}), 극솟값 ${minVal} (x = ${beta})`;
            const distractors = [
              `극댓값 ${minVal} (x = ${alpha}), 극솟값 ${maxVal} (x = ${beta})`,
              `극댓값 ${maxVal + 2} (x = ${alpha}), 극솟값 ${minVal - 2} (x = ${beta})`,
              `극값 없음 (단조증가함수)`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `삼차함수 f(x) = x³ ${signedTerm(b, 'x²')} ${signedTerm(c, 'x')} 의 극댓값과 극솟값을 바르게 짝지은 것은?`,
              variablesInfo: { 극대위치: `x = ${alpha}`, 극소위치: `x = ${beta}` },
              options,
              answerIndex,
              hint: `f'(x) = 3x² + 2bx + c = 0 의 두 근에서 f'(x)의 부호가 양에서 음으로 바뀌면 극대, 음에서 양으로 바뀌면 극소입니다.`,
              steps: [
                `f(x)를 미분하면 f'(x) = 3x² ${signedTerm(2 * b, 'x')} ${signedTerm(c, '')} = 3(x − ${alpha})(x − ${beta}) = 0 이므로 x = ${alpha}와 x = ${beta}입니다.`,
                `x = ${alpha}에서 도함수의 부호가 +에서 −로 바뀌므로 극댓값 f(${alpha}) = ${maxVal}을 갖습니다.`,
                `x = ${beta}에서 도함수의 부호가 −에서 +로 바뀌므로 극솟값 f(${beta}) = ${minVal}을 갖습니다.`
              ]
            };
          }
        }
      ]
    },

    // =========================================================================
    // [4] 생활 속 수학 (실용수학·경제수학·성인 수리력 14개 대표 유형)
    // =========================================================================
    life: {
      id: 'life',
      level: '생활 속 수학',
      targetGrade: '실용수학 · 경제수학 · 성인 수리력',
      title: '쇼핑·금융·환율·데이터·생활 통계의 합리적 선택',
      desc: '중복 할인, 복리와 단리, 환율 우대 스프레드, 데이터 다운로드 시간, 부가세 역산, 배터리 충전 전력, BMI 건강 지수까지 일상생활에 매일 쓰이는 실용 수학을 완벽히 정복해 보자.',
      miniTitle: '숫자에 숨겨진 진실을 읽는 힘',
      miniDesc: '퍼센트(%)의 기준 금액 착시, 디지털 데이터의 비트(b)와 바이트(B) 차이, 부가세 10%의 정확한 역산 원리를 알면 일상 속에서 가장 똑똑하고 합리적인 결정을 내릴 수 있어.',
      formula: '실구매가 = 정가 × (1 − r₁) × (1 − r₂),  1 Byte = 8 bits',
      example: '예: 50,000원 상품을 20% 할인 후 10% 추가 할인하면 50,000 × 0.8 × 0.9 = 36,000원.',
      templates: [
        {
          id: 'LIF-01',
          dayIndex: 0,
          unit: '실용수학 · 중복 할인과 실구매가',
          standardCode: '[12실수-01-01]',
          standardName: '일상생활에서 비율과 백분율이 사용되는 다양한 사례를 이해하고 합리적으로 계산할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (연속 할인율과 최종 결제 금액)',
          difficulty: '★★☆ 표준',
          conceptSummary: '기본 할인 후 쿠폰으로 추가 할인을 받을 때는 1차 할인된 금액에 대해 2차 할인율을 적용합니다.',
          formula: '최종 결제 금액 = 정가 × (1 − 1차 할인율) × (1 − 2차 할인율)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const orig = rng.pick([20000, 30000, 40000, 50000, 80000]);
              const r = rng.pick([10, 20, 25, 30, 40]);
              const pay = orig * (1 - r / 100);
              const correct = `${comma(pay)}원`;
              const distractors = [`${comma(orig - r * 100)}원`, `${comma(pay + 3000)}원`, `${comma(orig * (r / 100))}원`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 (할인율과 실구매가)',
                question: `정가 ${comma(orig)}원인 상품을 ${r}% 할인하여 판매할 때, 실제 지불해야 하는 금액은?`,
                variablesInfo: { 정가: orig, 할인율: `${r}%`, 실구매가: pay },
                options,
                answerIndex,
                hint: `정가에서 할인 금액(정가 × 할인율)을 빼거나, 정가에 (1 − 할인율/100)을 곱해 보세요.`,
                steps: [
                  `할인 금액은 ${comma(orig)} × (${r}/100) = ${comma(orig * r / 100)}원입니다.`,
                  `따라서 실구매가는 ${comma(orig)} − ${comma(orig * r / 100)} = ${comma(pay)}원입니다.`
                ]
              };
            }

            if (diff === '상') {
              const price = rng.pick([50000, 80000, 100000, 120000]);
              const coupon = rng.pick([5000, 10000, 15000]);
              const rate = rng.pick([10, 20, 30]);
              const diffPay = coupon * (rate / 100);
              const correct = `[선택 2]가 ${comma(diffPay)}원 더 저렴하다`;
              const distractors = [
                `[선택 1]이 ${comma(diffPay)}원 더 저렴하다`,
                `두 선택의 지불 금액이 서로 같다`,
                `[선택 2]가 ${comma(coupon)}원 더 저렴하다`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 스마트 쇼핑 수리 킬러 (쿠폰과 정률 할인 적용 순서 비교)',
                question: `정가 ${comma(price)}원인 물건을 살 때 다음 두 가지 할인 혜택 중 소비자에게 더 유리한 선택과 가격 차이는?
• [선택 1] ${comma(coupon)}원 정액 쿠폰 먼저 적용 후 ${rate}% 추가 할인
• [선택 2] ${rate}% 먼저 할인 적용 후 ${comma(coupon)}원 쿠폰 사용`,
                variablesInfo: { 정가: price, 쿠폰: coupon, 할인율: `${rate}%`, 절약액: diffPay },
                options,
                answerIndex,
                hint: `각각의 최종 실구매가를 수식으로 전개해 보면 쿠폰 금액에 대한 할인율(${rate}%)만큼의 차이가 발생하는 원리를 알 수 있습니다.`,
                steps: [
                  `[선택 1] 실구매가: (${comma(price)} − ${comma(coupon)}) × (1 − 0.${rate}) = ${comma((price - coupon) * (1 - rate / 100))}원`,
                  `[선택 2] 실구매가: ${comma(price)} × (1 − 0.${rate}) − ${comma(coupon)} = ${comma(price * (1 - rate / 100) - coupon)}원`,
                  `두 방식의 차이는 (${comma(price)} − ${comma(coupon)})×(1−r) − [${comma(price)}×(1−r) − ${comma(coupon)}] = ${comma(coupon)} × 0.${rate} = ${comma(diffPay)}원 입니다.`,
                  `따라서 [선택 2]가 ${comma(diffPay)}원 더 저렴하여 소비자에게 유리합니다.`
                ]
              };
            }

            const basePrice = rng.pick([20000, 30000, 40000, 50000, 60000, 80000]);
            const d1 = rng.pick([10, 20, 30]);
            const d2 = rng.pick([10, 20]);
            const afterFirst = basePrice * (1 - d1 / 100);
            const finalPrice = Math.round(afterFirst * (1 - d2 / 100));
            const naivePrice = Math.round(basePrice * (1 - (d1 + d2) / 100));
            const realRate = 100 - Math.round(((100 - d1) * (100 - d2)) / 100);

            const correct = `${comma(finalPrice)}원 (실제 총 할인율 ${realRate}%)`;
            const distractors = [
              { text: `${comma(naivePrice)}원 (실제 총 할인율 ${d1 + d2}%)`, reason: `연속 할인을 순차 곱셈하지 않고 ${d1}% + ${d2}% = ${d1 + d2}%로 단순 합산한 오답입니다.` },
              { text: `${comma(afterFirst)}원 (실제 총 할인율 ${d1}%)`, reason: `1차 할인(${d1}%)만 적용하고 2차 추가 할인(${d2}%)을 누락한 오답입니다.` },
              { text: `${comma(finalPrice - 1000)}원 (실제 총 할인율 ${realRate + 2}%)`, reason: '2차 할인 기준 금액과 최종 할인율을 잘못 계산한 오답입니다.' },
              { text: `${comma(finalPrice + 1000)}원 (실제 총 할인율 ${Math.max(1, realRate - 2)}%)`, reason: '2차 할인율 계산 과정에서 최종 결제 금액을 실제보다 높게 계산한 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `정가가 ${comma(basePrice)}원인 운동화가 시즌 오프로 ${d1}% 할인 중입니다. 여기에 할인된 금액에서 ${d2}%를 추가로 할인해 주는 쿠폰을 적용할 때, 최종 결제 금액은 얼마인가요?`,
              variablesInfo: { 정가: `${comma(basePrice)}원`, '1차할인': `${d1}%`, '2차추가할인': `${d2}%` },
              options,
              answerIndex,
              optionReasons,
              hint: `${d1}% 할인과 ${d2}% 추가 할인은 단순 합산(${d1 + d2}%)이 아닙니다! 먼저 1차 할인을 적용한 뒤 다시 2차 할인을 곱하세요.`,
              steps: [
                `1차로 ${d1}% 할인된 가격은 ${comma(basePrice)} × (1 − ${d1 / 100}) = ${comma(afterFirst)}원입니다.`,
                `여기에 ${d2}% 추가 할인 쿠폰을 적용하면 ${comma(afterFirst)} × (1 − ${d2 / 100}) = ${comma(finalPrice)}원입니다.`,
                `정가 대비 실제 총 할인율은 ${d1 + d2}%가 아니라 ${realRate}%입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-02',
          dayIndex: 1,
          unit: '경제수학 · 단리와 복리 이자 계산',
          standardCode: '[12경수-02-01]',
          standardName: '단리와 복리의 뜻과 차이를 알고 원리합계를 계산할 수 있다.',
          sourceRef: '고등학교 경제수학 교과서 2단원 (단리법과 복리법의 원리합계 비교)',
          difficulty: '★★☆ 표준',
          conceptSummary: '단리는 원금에만 이자가 붙고, 복리는 (원금 + 이자)에 다시 이자가 붙습니다.',
          formula: '단리 원리합계 = P(1 + r·n),   복리 원리합계 = P(1 + r)^n',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const p = rng.pick([1000000, 2000000, 5000000]);
              const r = rng.pick([3, 4, 5, 6]);
              const interest = p * (r / 100);
              const correct = `${comma(interest)}원`;
              const distractors = [`${comma(interest * 2)}원`, `${comma(interest + 50000)}원`, `${comma(p + interest)}원`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '경제수학 교과서 (단리 이자 기본 계산)',
                question: `원금 ${comma(p)}원을 연이율 ${r}%의 단리 예금에 1년 동안 맡겼을 때 지급받는 세전 이자는?`,
                variablesInfo: { 원금: p, 연이율: `${r}%`, 기간: '1년', 이자: interest },
                options,
                answerIndex,
                hint: `단리 이자 공식은 (원금) × (연이율) × (기간) 입니다.`,
                steps: [
                  `단리 이자는 원금에 이율을 곱하여 계산합니다.`,
                  `${comma(p)}원 × (${r}/100) = ${comma(interest)}원 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const p = rng.pick([10000000, 20000000, 50000000]);
              const r = rng.pick([4, 5, 6, 10]);
              const simpleTotalInterest = p * (r / 100) * 3;
              const compoundAmount = p * Math.pow(1 + r / 100, 3);
              const compoundTotalInterest = Math.round(compoundAmount - p);
              const diffInterest = Math.round(compoundTotalInterest - simpleTotalInterest);

              const correct = `${comma(diffInterest)}원`;
              const distractors = [
                `${comma(Math.round(diffInterest * 0.8))}원`,
                `${comma(diffInterest + Math.round(p * 0.01))}원`,
                `${comma(simpleTotalInterest)}원`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              const rateDec = (r / 100).toFixed(2);

              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '경제수학 2단원 / 금융 수리 킬러 (3년 단리와 연복리의 총이자 격차)',
                question: `원금 ${comma(p)}원을 연이율 ${r}%로 3년 동안 은행에 예치할 때, 연복리로 계산한 총이자는 단리로 계산한 총이자보다 얼마 더 많은가요?`,
                variablesInfo: { 원금: p, 연이율: `${r}%`, 기간: '3년', 이자차이: diffInterest },
                options,
                answerIndex,
                hint: `단리 총이자는 원금 × 이율 × 3이고, 연복리 만기 원리합계는 원금 × (1 + 이율)³ 입니다.`,
                steps: [
                  `단리 총이자: ${comma(p)} × ${rateDec} × 3 = ${comma(simpleTotalInterest)}원`,
                  `연복리 총이자: ${comma(p)} × (1 + ${rateDec})³ − ${comma(p)} = ${comma(compoundTotalInterest)}원`,
                  `복리 이자와 단리 이자의 차이: ${comma(compoundTotalInterest)} − ${comma(simpleTotalInterest)} = ${comma(diffInterest)}원 입니다.`
                ]
              };
            }

            const principalMan = rng.pick([100, 200, 300, 500, 1000]);
            const rate = rng.pick([4, 5, 6, 8, 10]);
            const r = rate / 100;
            const P = principalMan * 10000;
            const simpleInterest = Math.round(P * r * 2);
            const compoundInterest = Math.round(P * (Math.pow(1 + r, 2) - 1));
            const diffVal = compoundInterest - simpleInterest;

            const correct = `복리 이자 총 ${comma(compoundInterest)}원 (단리보다 ${comma(diffVal)}원 더 많음)`;
            const distractors = [
              { text: `복리 이자 총 ${comma(simpleInterest)}원 (단리와 동일함)`, reason: '2년 차에 1년 차 이자에 붙는 복리 효과를 반영하지 않고 단리로 계산한 오답입니다.' },
              { text: `복리 이자 총 ${comma(Math.round(P * r))}원 (단리보다 ${comma(simpleInterest - Math.round(P * r))}원 적음)`, reason: '2년 예치 조건을 놓치고 1년 차 이자만 계산한 오답입니다.' },
              { text: `복리 이자 총 ${comma(compoundInterest + diffVal)}원 (단리보다 ${comma(diffVal * 2)}원 더 많음)`, reason: '복리와 단리의 이자 차이를 실제보다 2배 과대 계산한 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `${comma(principalMan)}만 원을 연이율 ${rate}%의 연 복리 정기예금에 2년 동안 예치했을 때 받는 총 이자(세전)는 얼마이며, 같은 조건의 단리 예금보다 얼마나 더 많은가요?`,
              variablesInfo: { 원금: `${principalMan}만 원`, 연이율: `${rate}%`, 기간: '2년 (연 복리)' },
              options,
              answerIndex,
              optionReasons,
              hint: `1년 차 이자는 원금의 ${rate}%이고, 2년 차에는 (원금 + 1년 차 이자)에 대해 ${rate}%의 이자가 붙습니다!`,
              steps: [
                `1년 차에 발생하는 이자는 ${comma(P)} × ${r} = ${comma(P * r)}원입니다.`,
                `2년 차에는 원금과 1년 차 이자를 합친 금액에 대해 이자가 붙으므로 2년 차 이자는 ${comma(P * r * (1 + r))}원입니다.`,
                `따라서 2년간 복리 총 이자는 ${comma(compoundInterest)}원이며, 단리 총 이자(${comma(simpleInterest)}원)보다 ${comma(diffVal)}원 더 많습니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-03',
          dayIndex: 2,
          unit: '실용수학 · 단위 가격(가성비) 비교',
          standardCode: '[12실수-01-02]',
          standardName: '단위당 가격이나 용량비를 비교하여 합리적인 소비 의사결정을 할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (단위 가격 비교와 합리적 소비)',
          difficulty: '★☆☆ 기초',
          conceptSummary: '용량과 가격이 서로 다른 상품을 비교할 때는 100g(또는 100mL)당 가격인 단위 가격으로 환산하여 비교합니다.',
          formula: '100g당 단위 가격 = (전체 가격 ÷ 전체 용량(g)) × 100',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const weight = rng.pick([200, 400, 500]);
              const price = rng.pick([4000, 6000, 8000, 10000]);
              const per100 = Math.round((price / weight) * 100);
              const correct = `${comma(per100)}원`;
              const distractors = [`${comma(per100 + 200)}원`, `${comma(Math.round(price / 10))}원`, `${comma(per100 - 150)}원`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 1단원 (단위 가격의 계산)',
                question: `무게가 ${weight}g인 과자가 ${comma(price)}원입니다. 이 과자의 100g당 단위 가격은 얼마인가요?`,
                variablesInfo: { 무게: `${weight}g`, 가격: `${price}원`, '100g당가격': per100 },
                options,
                answerIndex,
                hint: `(전체 가격 ÷ 전체 무게) × 100 으로 100g당 가격을 계산합니다.`,
                steps: [
                  `1g당 가격: ${price} ÷ ${weight} = ${price / weight}원`,
                  `100g당 가격: (${price} ÷ ${weight}) × 100 = ${per100}원입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 2+1 행사 vs 대용량팩 가성비 비교 (스마트 소비 킬러)
              // 상품 A: 300g 단품 4,500원 (2+1 행사 -> 9,000원에 900g -> 1,000원/100g)
              // 상품 B: 대용량 800g 8,800원 -> 1,100원/100g
              const pA = 4500;
              const wA = 300;
              // 2+1: 2개 가격으로 3개(900g)
              const cost2plus1 = pA * 2; // 9000
              const w2plus1 = wA * 3; // 900
              const perA = (cost2plus1 / w2plus1) * 100; // 1000원

              const wB = 800;
              const pB = 8800;
              const perB = (pB / wB) * 100; // 1100원
              const diffCost = perB - perA; // 100원

              const correct = `[상품 A (2+1 행사)]가 100g당 ${comma(diffCost)}원 더 저렴하다`;
              const distractors = [
                `[상품 B (대용량팩)]이 100g당 ${comma(diffCost)}원 더 저렴하다`,
                `두 상품의 100g당 가격이 서로 같다`,
                `[상품 A (2+1 행사)]가 100g당 ${comma(diffCost * 2)}원 더 저렴하다`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 마트 스마트 소비 수리 킬러 (묶음 행사 vs 대용량 가성비 비교)',
                question: `마트에서 다음 두 상품 중 100g당 가격이 더 저렴한 가성비 상품과 그 차액은?
• [상품 A] 300g 1봉 4,500원 (2+1 묶음 행사 중)
• [상품 B] 800g 대용량 기획팩 8,800원`,
                variablesInfo: { A단품: '300g 4500원(2+1)', B대용량: '800g 8800원', 차액: diffCost },
                options,
                answerIndex,
                hint: `상품 A는 2개 가격(9,000원)으로 3봉(900g)을 얻으므로 100g당 가격을 각각 계산하여 비교하세요.`,
                steps: [
                  `상품 A (2+1 행사): 2봉 가격인 9,000원에 총 3봉(900g)을 받으므로, 100g당 가격은 (9,000 ÷ 900) × 100 = 1,000원입니다.`,
                  `상품 B (대용량): 800g에 8,800원이므로 100g당 가격은 (8,800 ÷ 800) × 100 = 1,100원입니다.`,
                  `따라서 [상품 A (2+1 행사)]가 100g당 100원 더 저렴합니다.`
                ]
              };
            }

            const wA = rng.pick([300, 400, 500]);
            const pA = rng.pick([4500, 5200, 6000]);
            const wB = rng.pick([600, 750, 800]);
            const pB = Math.round((pA / wA) * wB * (rng.next() > 0.5 ? 0.9 : 1.15));

            const unitA = Math.round((pA / wA) * 100);
            const unitB = Math.round((pB / wB) * 100);
            const isABetter = unitA < unitB;
            const winner = isABetter ? 'A' : 'B';
            const diffPrice = Math.abs(unitA - unitB);

            const correct = `${winner} 상품이 100g당 ${diffPrice}원 더 저렴함`;
            const distractors = [
              `${isABetter ? 'B' : 'A'} 상품이 100g당 ${diffPrice}원 더 저렴함`,
              `두 상품의 100g당 가격이 같음`,
              `${winner} 상품이 100g당 ${Math.round(diffPrice * 1.5)}원 더 저렴함`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `마트에서 같은 종류의 시리얼을 비교 중입니다. A상품은 ${wA}g에 ${comma(pA)}원이고, B상품은 ${wB}g에 ${comma(pB)}원입니다. 100g당 단위 가격을 기준으로 더 경제적인 상품과 그 차액은?`,
              variablesInfo: { 'A상품': `${wA}g ${pA}원`, 'B상품': `${wB}g ${pB}원` },
              options,
              answerIndex,
              hint: `각 상품의 100g당 가격을 구하세요: (가격 ÷ 무게) × 100`,
              steps: [
                `A상품의 100g당 가격: (${pA} ÷ ${wA}) × 100 ≈ ${unitA}원`,
                `B상품의 100g당 가격: (${pB} ÷ ${wB}) × 100 ≈ ${unitB}원`,
                `따라서 ${winner} 상품이 100g당 |${unitA} − ${unitB}| = ${diffPrice}원 더 저렴합니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-04',
          dayIndex: 3,
          unit: '실용수학 · 농도와 희석 비율',
          standardCode: '[9수02-05]',
          standardName: '실생활의 비율과 농도 관계를 수식으로 나타내어 필요한 양을 구할 수 있다.',
          sourceRef: '중등 수학 및 실용수학 (소금물의 농도 / 생활 속 희석 비율)',
          difficulty: '★★☆ 표준',
          conceptSummary: '용액의 농도(%) = (용질의 양 ÷ 전체 용액의 양) × 100 이며, 물을 더 넣어도 녹아 있는 용질의 양은 변하지 않습니다.',
          formula: '용질의 양 = 전체 용액의 양 × (농도 / 100)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const salt = rng.pick([10, 20, 30]);
              const water = 100 - salt;
              const correct = `${salt}%`;
              const distractors = [`${Math.round(salt / 2)}%`, `${salt * 2}%`, `${salt + 5}%`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 1단원 (소금물의 농도 기본)',
                question: `물 ${water}g에 소금 ${salt}g을 넣어 만든 소금물 전체의 농도는 몇 %인가요?`,
                variablesInfo: { 물: water, 소금: salt, 농도: salt },
                options,
                answerIndex,
                hint: `농도(%) = (소금의 양 ÷ 소금물 전체의 양) × 100 입니다. 소금물 전체 = 물 + 소금 = 100g 입니다.`,
                steps: [
                  `소금물 전체의 양 = ${water} + ${salt} = 100g 입니다.`,
                  `농도 = (${salt} / 100) × 100 = ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 서로 다른 농도의 두 소금물 혼합 킬러 (내신/학평 기출)
              // 4% 소금물 200g과 10% 소금물 100g을 섞었을 때의 농도
              // 소금1 = 200 * 0.04 = 8g, 소금2 = 100 * 0.10 = 10g => 총 소금 18g, 총 소금물 300g => 6%
              const w1 = 200;
              const r1 = 4;
              const w2 = 100;
              const r2 = 10;
              const totalSalt = (w1 * r1) / 100 + (w2 * r2) / 100;
              const totalWater = w1 + w2;
              const finalRate = (totalSalt / totalWater) * 100;
              const correct = `${finalRate}%`;
              const distractors = [`${(r1 + r2) / 2}%`, `${finalRate + 1}%`, `${finalRate - 1}%`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '중2 / 실용수학 내신 킬러 (서로 다른 농도의 두 소금물 혼합)',
                question: `${r1}% 소금물 ${w1}g과 ${r2}% 소금물 ${w2}g을 섞었을 때, 혼합된 소금물의 농도는 몇 %인가요?`,
                variablesInfo: { 소금물1: `${w1}g ${r1}%`, 소금물2: `${w2}g ${r2}%`, 혼합농도: finalRate },
                options,
                answerIndex,
                hint: `두 소금물에 들어 있는 소금의 양을 각각 구하여 더한 뒤, 전체 소금물의 양(${w1 + w2}g)으로 나누어 농도를 계산하세요.`,
                steps: [
                  `첫 번째 소금물의 소금 양: ${w1} × (${r1}/100) = ${(w1 * r1) / 100}g`,
                  `두 번째 소금물의 소금 양: ${w2} × (${r2}/100) = ${(w2 * r2) / 100}g`,
                  `혼합된 소금물의 총 소금 양은 ${(w1 * r1) / 100} + ${(w2 * r2) / 100} = ${totalSalt}g 이고, 전체 소금물 양은 ${totalWater}g 입니다.`,
                  `따라서 혼합 농도는 (${totalSalt} / ${totalWater}) × 100 = ${correct} 입니다.`
                ]
              };
            }

            const initialG = rng.pick([200, 300, 400]);
            const c1 = rng.pick([10, 12, 15]);
            const addWater = rng.pick([50, 100, 200]);

            const saltG = (initialG * c1) / 100;
            const finalG = initialG + addWater;
            const c2 = Math.round((saltG / finalG) * 1000) / 10;

            const correct = `${c2}%`;
            const distractors = [
              { text: `${Math.round(c1 * (initialG / addWater))}%`, reason: '전체 소금물 무게가 아니라 추가한 물의 양으로만 나누어 농도를 잘못 계산한 오답입니다.' },
              { text: `${Math.round(c1 - 2)}%`, reason: '추가된 물의 비율을 식에 반영하지 않고 기존 농도에서 임의로 수치를 뺀 오답입니다.' },
              { text: `${Number((c2 - 1).toFixed(1))}%`, reason: '소금의 양을 전체 소금물 무게로 나누는 과정에서 계산 착오가 생긴 오답입니다.' },
              { text: `${Number((c2 + 1.5).toFixed(1))}%`, reason: '추가한 물의 무게를 전체 소금물 양에 온전히 더하지 않은 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `농도가 ${c1}%인 소금물 ${initialG}g에 맹물 ${addWater}g을 더 넣었습니다. 묽어진 소금물의 농도는 몇 %인가요?`,
              variablesInfo: { 원래소금물: `${initialG}g`, 원래농도: `${c1}%`, 추가한물: `${addWater}g` },
              options,
              answerIndex,
              optionReasons,
              hint: `물을 더 넣어도 '소금의 절대적인 무게'는 변하지 않습니다. (원래 소금물 속 소금 양 = 농도 × 소금물무게 ÷ 100)`,
              steps: [
                `원래 소금물 속에 녹아 있는 소금의 양: ${initialG} × (${c1}/100) = ${saltG}g 입니다.`,
                `물을 ${addWater}g 추가하면 전체 소금물의 양은 ${initialG} + ${addWater} = ${finalG}g이 됩니다.`,
                `따라서 새로운 농도는 (${saltG} ÷ ${finalG}) × 100 = ${c2}% 입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-05',
          dayIndex: 4,
          unit: '실용수학 · 자동차 연비와 유류비',
          standardCode: '[12실수-01-03]',
          standardName: '속력, 거리, 연비 등 실생활의 복합 단위를 이해하고 비용을 산출할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (자동차 연비와 여행 경비 계획)',
          difficulty: '★★☆ 표준',
          conceptSummary: '연비(km/L)는 연료 1L로 주행할 수 있는 거리입니다. (필요한 연료량) = (총 주행 거리) ÷ (연비)로 구합니다.',
          formula: '총 유류비 = (총 주행 거리 ÷ 연비) × 1L당 유가',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const eff = rng.pick([10, 12, 15, 20]);
              const neededLit = rng.pick([5, 10, 15, 20]);
              const km = eff * neededLit;
              const correct = `${neededLit} L`;
              const distractors = [`${neededLit + 5} L`, `${km * eff} L`, `${Math.round(neededLit / 2)} L`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 (연비와 소요 연료량)',
                question: `연비가 ${eff} km/L인 자동차로 ${km} km를 주행할 때 필요한 휘발유의 양은?`,
                variablesInfo: { 주행거리: `${km}km`, 연비: `${eff}km/L`, 소요연료: neededLit },
                options,
                answerIndex,
                hint: `소요 연료량(L) = (주행 거리) ÷ (연비) 입니다.`,
                steps: [
                  `소요 연료량 계산 공식: (주행 거리) ÷ (연비) 입니다.`,
                  `필요한 연료량은 ${km} ÷ ${eff} = ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 하이브리드 vs 가솔린 연간 유류비 절감액 킬러 (실생활 수리)
              const yearlyKm = 15000;
              const effGas = 10; // km/L -> 1500 L
              const effHyb = 20; // km/L -> 750 L
              const pricePerL = 1600;
              const costGas = (yearlyKm / effGas) * pricePerL; // 2,400,000
              const costHyb = (yearlyKm / effHyb) * pricePerL; // 1,200,000
              const save = costGas - costHyb; // 1,200,000
              const correct = `연간 ${comma(save)}원 절약`;
              const distractors = [`연간 ${comma(save / 2)}원 절약`, `연간 ${comma(save + 400000)}원 절약`, `연간 ${comma(costGas)}원 절약`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 차량 경제성 비교 수리 킬러 (연간 주행거리와 유류비 절감액)',
                question: `1년에 ${comma(yearlyKm)} km를 주행하는 운전자가 있습니다. 휘발유 가격이 L당 ${comma(pricePerL)}원일 때, 연비 ${effHyb} km/L인 하이브리드 차량은 연비 ${effGas} km/L인 가솔린 차량보다 1년에 유류비를 얼마 절약할 수 있나요?`,
                variablesInfo: { 연간주행거리: yearlyKm, 유가: pricePerL, 절감액: save },
                options,
                answerIndex,
                hint: `두 차량의 연간 소요 연료량(주행거리 ÷ 연비)을 각각 구한 뒤 유류비 차액을 계산하세요.`,
                steps: [
                  `가솔린차 연간 연료량: ${comma(yearlyKm)} ÷ ${effGas} = 1,500 L → 유류비: 1,500 × ${comma(pricePerL)} = ${comma(costGas)}원`,
                  `하이브리드차 연간 연료량: ${comma(yearlyKm)} ÷ ${effHyb} = 750 L → 유류비: 750 × ${comma(pricePerL)} = ${comma(costHyb)}원`,
                  `따라서 연간 절약 금액은 ${comma(costGas)} − ${comma(costHyb)} = ${comma(save)}원입니다.`
                ]
              };
            }

            const eff = rng.pick([12, 14, 15, 16]);
            const liters = rng.pick([15, 20, 25, 30]);
            const dist = eff * liters;
            const pricePerL = rng.pick([1600, 1650, 1700]);
            const totalCost = liters * pricePerL;

            const correct = `${comma(totalCost)}원`;
            const distractors = [
              { text: `${comma(Math.round(dist * pricePerL))}원`, reason: '주행 거리를 연비(km/L)로 나누지 않고 리터당 가격을 바로 곱한 오답입니다.' },
              { text: `${comma(totalCost + 5000)}원`, reason: '필요 연료량과 리터당 단가의 곱셈에서 수치 착오가 생긴 오답입니다.' },
              { text: `${comma(Math.round((dist / (eff + 2)) * pricePerL))}원`, reason: '주어진 공인 연비보다 높은 연비를 적용해 유류비가 적게 계산된 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `연비가 ${eff}km/L인 차량으로 왕복 ${dist}km 거리를 여행하려고 합니다. 휘발유 가격이 리터당 ${comma(pricePerL)}원일 때, 예상되는 총 유류비는 얼마인가요?`,
              variablesInfo: { 주행거리: `${dist}km`, 공인연비: `${eff}km/L`, 휘발유단가: `${comma(pricePerL)}원` },
              options,
              answerIndex,
              optionReasons,
              hint: `필요한 연료(L) = 주행거리 ÷ 연비 입니다. 연료량에 리터당 유가를 곱하세요.`,
              steps: [
                `소모되는 휘발유의 총량: ${dist}km ÷ ${eff}km/L = ${liters}L 입니다.`,
                `총 유류비는 ${liters}L × ${comma(pricePerL)}원 = ${comma(totalCost)}원입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-06',
          dayIndex: 5,
          unit: '경제수학 · 요금제 손익분기점',
          standardCode: '[12경수-01-02]',
          standardName: '일차부등식과 함수를 활용하여 요금제 및 경제적 선택의 손익분기점을 구할 수 있다.',
          sourceRef: '중등 일차부등식 활용 및 경제수학 (요금제 선택 의사결정)',
          difficulty: '★★☆ 표준',
          conceptSummary: '기본요금이 낮고 건당 요금이 있는 A안과 무제한 정액제 B안을 비교할 때는 (A안 총요금) > (B안 정액 요금)이 되는 횟수를 구합니다.',
          formula: '(기본료 + 1회당 요금 × n) > 무제한 정액 요금',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const base = 5000;
              const perMin = 100;
              const min = rng.pick([30, 40, 50]);
              const total = base + perMin * min;
              const correct = `${comma(total)}원`;
              const distractors = [`${comma(total - 1000)}원`, `${comma(perMin * min)}원`, `${comma(total + 2000)}원`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '경제수학 교과서 1단원 (기본료와 사용 요금의 합)',
                question: `기본요금 ${comma(base)}원에 분당 이용료가 ${perMin}원인 서비스에서 ${min}분을 이용했을 때 총 요금은?`,
                variablesInfo: { 기본료: base, 분당요금: perMin, 이용시간: min, 총요금: total },
                options,
                answerIndex,
                hint: `(총 요금) = (기본요금) + (분당 요금) × (이용 시간) 입니다.`,
                steps: [
                  `분당 요금 총합 = ${perMin} × ${min} = ${perMin * min}원 입니다.`,
                  `기본료를 더하면 ${base} + ${perMin * min} = ${total}원 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 연회비 멤버십 손익분기 이용 횟수 킬러 (경제수학)
              // 멤버십 A: 연회비 30,000원 결제 시 매회 2,000원 할인
              // 1년에 최소 몇 회 이상 이용해야 멤버십 가입이 이득인가?
              const fee = rng.pick([24000, 30000, 36000]);
              const discPerUse = rng.pick([2000, 3000]);
              const breakeven = fee / discPerUse;
              const minVisits = breakeven + 1;
              const correct = `${minVisits}회 이상`;
              const distractors = [`${breakeven}회 이상`, `${minVisits + 1}회 이상`, `${breakeven - 1}회 이상`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '경제수학 1단원 / 스마트 소비 수리 킬러 (유료 멤버십 연회비 손익분기점)',
                question: `어느 놀이공원에서 연회비 ${comma(fee)}원인 VIP 멤버십에 가입하면 입장할 때마다 ${comma(discPerUse)}원을 할인해 줍니다. 1년에 최소 몇 회 이상 방문해야 일반 입장보다 멤버십 가입이 유리한가요?`,
                variablesInfo: { 연회비: fee, 회당할인: discPerUse, 손익분기: minVisits },
                options,
                answerIndex,
                hint: `(방문 횟수 × 회당 할인액) > 연회비 부등식을 세워 최소 정수 횟수를 구하세요. (정확히 같으면 본전이므로 '초과'해야 이득!)`,
                steps: [
                  `방문 횟수를 x라 하면 총 할인받는 금액은 ${discPerUse}x 원입니다.`,
                  `멤버십이 더 유리하려면 ${discPerUse}x > ${fee} 이어야 합니다.`,
                  `x > ${fee} ÷ ${discPerUse} = ${breakeven} 이므로, 본전을 넘어 실제로 이득을 보려면 최소 ${minVisits}회 이상이어야 합니다.`
                ]
              };
            }

            const baseA = 0;
            const perMinB = rng.pick([80, 100]);
            const rateDiff = rng.pick([80, 100, 120]);
            const perMinA = perMinB + rateDiff;
            const breakEvenMin = rng.pick([100, 150, 200, 250]);
            const baseB = rateDiff * breakEvenMin;

            const correct = `${breakEvenMin}분 초과 이용 시`;
            const distractors = [
              `${breakEvenMin}분 미만 이용 시`,
              `${Math.round(breakEvenMin * 1.5)}분 초과 이용 시`,
              `항상 B요금제가 유리함`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `공유 킥보드 요금제 A는 기본료 없이 분당 ${perMinA}원이고, 월정액 요금제 B는 월 기본료 ${comma(baseB)}원에 분당 ${perMinB}원입니다. 한 달에 몇 분을 초과하여 타야 B요금제가 더 유리해지나요? (손익분기점)`,
              variablesInfo: { A요금제: `분당 ${perMinA}원`, B요금제: `기본 ${comma(baseB)}원 + 분당 ${perMinB}원` },
              options,
              answerIndex,
              hint: `A요금제 비용 = ${perMinA} × x, B요금제 비용 = ${baseB} + ${perMinB} × x 로 부등식을 세우세요: ${perMinA}x > ${baseB} + ${perMinB}x.`,
              steps: [
                `한 달 이용 시간을 x분이라 하면 A요금제 요금은 ${perMinA}x 원, B요금제 요금은 ${baseB} + ${perMinB}x 원입니다.`,
                `B요금제가 더 유리하려면 ${perMinA}x > ${baseB} + ${perMinB}x 이어야 합니다.`,
                `(${perMinA} − ${perMinB})x > ${baseB} → x > ${baseB} ÷ ${rateDiff} = ${breakEvenMin}분 입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-07',
          dayIndex: 6,
          unit: '실용수학 · 퍼센트(%)와 퍼센트포인트(%p)',
          standardCode: '[12실수-02-01]',
          standardName: '뉴스와 통계 자료에 나타난 백분율(%)과 퍼센트포인트(%p)의 차이를 정확히 구분하여 해석할 수 있다.',
          sourceRef: '고등학교 실용수학 및 경제 뉴스 통계 리터러시 필수 문항',
          difficulty: '★★★ 실력',
          conceptSummary: '두 백분율 수치 자체의 단순 차이는 퍼센트포인트(%p)로 나타내고, 기존 백분율 대비 상대적인 변화 비율은 퍼센트(%)로 나타냅니다.',
          formula: '변화폭(%p) = r₂ − r₁,   상대 증가율(%) = ((r₂ − r₁) / r₁) × 100',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const orig = 20;
              const delta = 5;
              const nextVal = orig + delta;
              const correct = `${delta}%p`;
              const distractors = [`${delta}%`, `${nextVal}%`, `${delta * 2}%p`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 2단원 (퍼센트포인트의 뜻)',
                question: `어느 은행의 예금 금리가 연 ${orig}%에서 연 ${nextVal}%로 올랐습니다. 금리는 몇 퍼센트포인트(%p) 상승한 것인가요?`,
                variablesInfo: { 이전금리: `${orig}%`, 이후금리: `${nextVal}%`, 상승폭: `${delta}%p` },
                options,
                answerIndex,
                hint: `퍼센트로 나타낸 수치 사이의 단순 뺄셈 차이는 단위로 퍼센트포인트(%p)를 사용합니다.`,
                steps: [
                  `퍼센트 수치 간의 단순 차이는 %p로 표현합니다.`,
                  `${nextVal}% − ${orig}% = ${delta}%p 상승입니다.`
                ]
              };
            }

            if (diff === '상') {
              // %p 증가와 상대적 % 증가율 동시 비교 킬러 (통계 해석)
              // 40% -> 50%: 차이는 10%p, 상대 증가율은 (10/40)*100 = 25%
              const p1 = 40;
              const p2 = 50;
              const diffP = p2 - p1; // 10%p
              const relRate = (diffP / p1) * 100; // 25%
              const correct = `차이는 ${diffP}%p 증가, 상대 증가율은 ${relRate}% 증가`;
              const distractors = [
                `차이는 ${diffP}% 증가, 상대 증가율은 ${relRate}%p 증가`,
                `차이와 증가율 모두 ${diffP}% 증가`,
                `차이는 ${diffP}%p 증가, 상대 증가율은 ${diffP}% 증가`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 수능 사회문화 도표 통계 킬러 (%와 %p 상대적 변화율 구분)',
                question: `어느 후보의 지지율이 지난주 ${p1}%에서 이번 주 ${p2}%로 상승했습니다. 지지율의 퍼센트포인트(%p) 상승폭과, 지난주 대비 상대적 지지율 증가율(%)을 바르게 짝지은 것은?`,
                variablesInfo: { 지난주: `${p1}%`, 이번주: `${p2}%`, 차이: `${diffP}%p`, 증가율: `${relRate}%` },
                options,
                answerIndex,
                hint: `퍼센트 수치의 단순 차는 %p이고, 기존 수치(${p1}) 대비 변화량(${diffP})의 비율은 (${diffP}/${p1}) × 100 % 입니다.`,
                steps: [
                  `수치 자체의 단순 차이: ${p2}% − ${p1}% = ${diffP}%p 상승입니다.`,
                  `기존 지지율(${p1}%) 대비 상대적 증가율: (${diffP} ÷ ${p1}) × 100 = ${relRate}% 증가입니다.`,
                  `따라서 ${correct} 입니다.`
                ]
              };
            }

            const pOld = rng.pick([3.0, 3.5, 4.0]);
            const diffPP = rng.pick([0.5, 0.75, 1.0]);
            const pNew = Math.round((pOld + diffPP) * 100) / 100;
            const relativeIncrease = Math.round((diffPP / pOld) * 1000) / 10;

            const correct = `${diffPP}%p 상승 (상대 증가율 약 ${relativeIncrease}%)`;
            const distractors = [
              { text: `${diffPP}% 상승 (상대 증가율 약 ${relativeIncrease}%)`, reason: '백분율 수치 간의 단순 차이를 퍼센트포인트(%p)가 아닌 퍼센트(%)로 잘못 표기한 오답입니다.' },
              { text: `${relativeIncrease}%p 상승 (상대 증가율 약 ${diffPP}%)`, reason: '수치 차이(%p)와 기존 금리 대비 상대 증가율(%)을 서로 뒤바꾼 오답입니다.' },
              { text: `${diffPP}%p 상승 (상대 증가율 ${diffPP}%)`, reason: '상대 증가율을 기존 금리로 나누지 않고 단순 수치 차이 그대로 적은 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `한국은행 기준금리가 기존 연 ${pOld}%에서 연 ${pNew}%로 인상되었습니다. 기사 제목으로 쓸 때 금리의 변화량 표현으로 올바른 것은?`,
              variablesInfo: { 이전금리: `${pOld}%`, 인상후금리: `${pNew}%`, 수치차이: `${diffPP}%p` },
              options,
              answerIndex,
              optionReasons,
              hint: `퍼센트(%)로 표시된 두 수치의 산술적 차이는 반드시 '퍼센트포인트(%p)'를 단위로 써야 합니다.`,
              steps: [
                `백분율(%) 수치 간의 단순 뺄셈 차이는 %가 아니라 퍼센트포인트(%p)를 단위로 씁니다.`,
                `따라서 ${pNew}% − ${pOld}% = ${diffPP}%p 인상입니다.`,
                `기존 금리 대비 상대적인 상승률은 (${diffPP} ÷ ${pOld}) × 100 ≈ ${relativeIncrease}% 입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-08',
          dayIndex: 7,
          unit: '경제수학 · 환율과 환전 수수료 우대율',
          standardCode: '[12경수-01-01]',
          standardName: '환율의 뜻을 알고, 환전 시 발생하는 수수료와 환전 금액을 계산할 수 있다.',
          sourceRef: '고등학교 경제수학 교과서 (매매기준율과 환전 우대율 계산)',
          difficulty: '★★☆ 표준',
          conceptSummary: '환율 우대율(스프레드 할인율)은 매매기준율 전체를 깎아주는 것이 아니라, 은행의 환전 수수료(스프레드)를 할인해 주는 비율입니다.',
          formula: '적용 환율 = 매매기준율 + 환전수수료 × (1 − 우대율/100)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const usd = rng.pick([100, 200, 500]);
              const rate = 1350;
              const won = usd * rate;
              const correct = `${comma(won)}원`;
              const distractors = [`${comma(won + 13500)}원`, `${comma(won - 10000)}원`, `${comma(usd * 1000)}원`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '경제수학 교과서 1단원 (매매기준율과 환전 기본)',
                question: `매매기준율이 1달러당 ${comma(rate)}원일 때, ${usd}달러를 환전하는 데 필요한 원화는? (수수료 제외)`,
                variablesInfo: { 달러: usd, 환율: rate, 원화: won },
                options,
                answerIndex,
                hint: `(환전 원화) = (달러 금액) × (환율) 입니다.`,
                steps: [
                  `환전할 원화 금액 공식: (달러 금액) × (환율) 입니다.`,
                  `필요한 원화 금액은 ${usd}달러 × ${comma(rate)}원 = ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              // 환율 변동과 환차익 수익률 계산 (경제수학 킬러)
              // 1,300원에 1,000달러 매수 -> 1,300,000원
              // 1,400원에 매도 -> 1,400,000원 (환차익 100,000원 -> 수익률 (10/130)*100 = 7.69%)
              const buyRate = 1300;
              const sellRate = 1430;
              const usd = 1000;
              const buyWon = buyRate * usd;
              const sellWon = sellRate * usd;
              const profit = sellWon - buyWon; // 130,000원
              const rateProfit = (profit / buyWon) * 100; // 10%
              const correct = `환차익 ${comma(profit)}원 (수익률 ${rateProfit}%)`;
              const distractors = [
                `환차익 ${comma(profit)}원 (수익률 13%)`,
                `환차익 ${comma(profit - 30000)}원 (수익률 8%)`,
                `환차손 ${comma(profit)}원 (수익률 -${rateProfit}%)`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '경제수학 1단원 / 금융 투자 수리 킬러 (환율 변동에 따른 환차익과 수익률)',
                question: `환율이 1달러당 ${comma(buyRate)}원일 때 ${usd}달러를 사두었다가, 환율이 ${comma(sellRate)}원으로 올랐을 때 전액 원화로 다시 환전했습니다. 얻게 된 환차익(원화)과 투자 수익률(%)은? (수수료 미고려)`,
                variablesInfo: { 매수가: buyWon, 매도가: sellWon, 환차익: profit, 수익률: rateProfit },
                options,
                answerIndex,
                hint: `매수 시 원화 금액(${buyWon}원)과 매도 시 원화 금액(${sellWon}원)의 차액을 구하고 수익률 (차액 ÷ 원금) × 100 을 계산하세요.`,
                steps: [
                  `매수 시 투자한 원화: ${usd}달러 × ${comma(buyRate)}원 = ${comma(buyWon)}원`,
                  `매도 시 회수한 원화: ${usd}달러 × ${comma(sellRate)}원 = ${comma(sellWon)}원`,
                  `환차익: ${comma(sellWon)} − ${comma(buyWon)} = ${comma(profit)}원`,
                  `수익률: (${profit} ÷ ${buyWon}) × 100 = ${rateProfit}% 입니다.`
                ]
              };
            }

            const baseRate = rng.pick([1320, 1350, 1380]);
            const rawSpread = rng.pick([20, 24]);
            const preferentialPct = rng.pick([80, 90]);
            const targetUSD = rng.pick([500, 1000]);

            const discountedSpread = cleanNum((rawSpread * (100 - preferentialPct)) / 100);
            const appliedRate = cleanNum(baseRate + discountedSpread);
            const totalWon = Math.round(appliedRate * targetUSD);
            const savedWon = Math.round(rawSpread * (preferentialPct / 100) * targetUSD);

            const correct = `${comma(totalWon)}원`;
            const distractors = [
              { text: `${comma(Math.round((baseRate + rawSpread) * targetUSD))}원`, reason: `환율 우대율(${preferentialPct}%)을 적용하지 않고 기본 스프레드 전액을 부담한 오답입니다.` },
              { text: `${comma(Math.round(baseRate * targetUSD))}원`, reason: `우대율을 100%로 착각해 잔여 수수료(${discountedSpread}원/달러)를 반영하지 않은 오답입니다.` },
              { text: `${comma(totalWon + 5000)}원`, reason: '적용 환율에 목표 달러 금액을 곱하는 과정에서 계산 착오가 생긴 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `미국 달러 매매기준율이 1달러 = ${comma(baseRate)}원이고, 은행 기본 현찰 살 때 환전 수수료(스프레드)가 달러당 ${rawSpread}원입니다. 주거래 은행 앱에서 ${preferentialPct}% 환율 우대 쿠폰을 적용하여 ${targetUSD}달러를 환전할 때, 지불할 원화 총액은?`,
              variablesInfo: { 매매기준율: `${comma(baseRate)}원`, 기본스프레드: `${rawSpread}원`, 우대율: `${preferentialPct}%` },
              options,
              answerIndex,
              optionReasons,
              hint: `우대율 ${preferentialPct}%는 수수료(${rawSpread}원) 중 ${preferentialPct}%를 깎아준다는 의미입니다. 실부담 수수료 = ${rawSpread} × (1 − ${preferentialPct}/100)원 입니다.`,
              steps: [
                `환전 우대율 ${preferentialPct}% 적용 후 실부담 스프레드는 ${rawSpread} × (1 − 0.${preferentialPct}) = ${discountedSpread}원입니다.`,
                `적용되는 환율은 ${baseRate} + ${discountedSpread} = ${appliedRate}원입니다.`,
                `따라서 ${targetUSD}달러 환전 시 총 ${comma(totalWon)}원이며, 정규 수수료 대비 ${comma(savedWon)}원을 아끼게 됩니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-09',
          dayIndex: 8,
          unit: '실용수학 · 데이터 전송 속도와 다운로드 시간',
          standardCode: '[12실수-03-01]',
          standardName: '정보화 사회의 디지털 데이터 단위와 전송 속도를 이해하고 계산할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (디지털 데이터 용량과 인터넷 속도)',
          difficulty: '★★☆ 표준',
          conceptSummary: '인터넷 통신 속도 단위인 Mbps(Mega bit per second)는 비트 단위이며, 1 Byte = 8 bits 이므로 실제 다운로드 속도(MB/s)는 8로 나누어야 합니다.',
          formula: '전송 속도(MB/s) = 전송 속도(Mbps) ÷ 8,  시간(초) = 전체 파일 용량(MB) ÷ 속도(MB/s)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const mbps = rng.pick([40, 80, 160, 240, 400]);
              const speedMBps = mbps / 8;
              const correct = `${speedMBps} MB/s`;
              const distractors = [`${mbps} MB/s`, `${speedMBps * 2} MB/s`, `${Math.round(mbps / 10)} MB/s`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 (데이터 전송 단위와 속도)',
                question: `통신사 인터넷의 다운로드 속도가 ${mbps} Mbps입니다. 초당 전송할 수 있는 실제 데이터 용량은 몇 MB/s인가요? (1 Byte = 8 bits)`,
                variablesInfo: { 통신속도: `${mbps} Mbps`, 실제속도: `${speedMBps} MB/s` },
                options,
                answerIndex,
                hint: `1 Byte = 8 bits 이므로, Mbps를 8로 나누어야 실제 초당 전송 용량(MB/s)이 나옵니다.`,
                steps: [
                  `1 바이트(Byte) = 8 비트(bit)이므로, Mbps 단위를 MB/s로 변환할 때는 8로 나눕니다.`,
                  `따라서 실제 다운로드 속도는 ${mbps} ÷ 8 = ${speedMBps} MB/s 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const fileSizeGB = rng.pick([20, 40, 60]);
              const fileSizeMB = fileSizeGB * 1000;
              const mbpsA = 100;
              const mbpsB = 500;
              const speedA = mbpsA / 8; // 12.5 MB/s
              const speedB = mbpsB / 8; // 62.5 MB/s
              const timeA = fileSizeMB / speedA;
              const timeB = fileSizeMB / speedB;
              const diffSec = timeA - timeB;
              const diffMin = Math.round(diffSec / 60);
              const correct = `500 Mbps 상품이 약 ${diffMin}분 더 빠름`;
              const distractors = [
                `100 Mbps 상품이 약 ${diffMin}분 더 빠름`,
                `500 Mbps 상품이 약 ${Math.round(diffMin / 5)}분 더 빠름`,
                `두 상품의 다운로드 시간 차이가 없음`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 디지털 정보 통신 수리 킬러 (회선 대역폭과 대용량 데이터 다운로드 소요 시간 비교)',
                question: `${fileSizeGB} GB 크기의 고용량 게임을 다운로드할 때, 500 Mbps 기가라이트 인터넷은 100 Mbps 광랜 인터넷보다 다운로드 완료 시간을 약 몇 분 단축할 수 있나요? (1 Byte = 8 bits, 1 GB = 1,000 MB)`,
                variablesInfo: { 파일용량: `${fileSizeGB} GB`, 속도A: '100 Mbps', 속도B: '500 Mbps', 단축시간: `약 ${diffMin}분` },
                options,
                answerIndex,
                hint: `각 인터넷 상품의 실제 초당 전송 속도(MB/s)를 8로 나누어 구한 뒤, 소요 시간 = 파일용량 ÷ 속도로 비교하세요.`,
                steps: [
                  `100 Mbps 속도는 100 ÷ 8 = 12.5 MB/s이며, ${fileSizeMB} MB 다운로드에 ${fileSizeMB} ÷ 12.5 = ${timeA}초(약 ${Math.round(timeA / 60)}분)가 걸립니다.`,
                  `500 Mbps 속도는 500 ÷ 8 = 62.5 MB/s이며, ${fileSizeMB} MB 다운로드에 ${fileSizeMB} ÷ 62.5 = ${timeB}초(약 ${Math.round(timeB / 60)}분)가 걸립니다.`,
                  `따라서 절약되는 시간은 ${timeA}초 − ${timeB}초 = ${diffSec}초로, 약 ${diffMin}분 단축됩니다.`
                ]
              };
            }

            const mbps = rng.pick([80, 160, 200, 400, 800]); // 8의 배수 및 1000 약수 속도
            const speedMBps = mbps / 8;
            const fileSizeGB = rng.pick([1, 2, 3, 4, 5]);
            const fileSizeMB = fileSizeGB * 1000; // 1GB = 1,000MB 기준
            const timeSec = cleanNum(fileSizeMB / speedMBps);
            const fmtSec = (s) => {
              const m = Math.floor(s / 60);
              const rem = cleanNum(s % 60);
              return m > 0 ? (rem > 0 ? `${m}분 ${rem}초` : `${m}분`) : `${rem}초`;
            };
            const timeStr = fmtSec(timeSec);

            const correct = `${timeStr} (실제 속도: ${speedMBps} MB/s)`;
            const naiveSec = cleanNum(fileSizeMB / mbps);
            const naiveTimeStr = fmtSec(naiveSec);
            const distractors = [
              { text: `${naiveTimeStr} (실제 속도: ${mbps} MB/s)`, reason: '1 Byte = 8 bits 환산을 하지 않고 Mbps 수치를 그대로 MB/s로 계산한 오답입니다.' },
              { text: `${timeSec * 2}초 (실제 속도: ${speedMBps / 2} MB/s)`, reason: '통신 속도를 8이 아닌 16으로 나누어 실제 속도를 절반으로 계산한 오답입니다.' },
              { text: `${timeStr} (실제 속도: ${mbps} MB/s)`, reason: '소요 시간은 맞지만 실제 다운로드 속도의 Mbps와 MB/s 단위를 혼동한 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `가정용 인터넷의 다운로드 속도가 ${mbps} Mbps일 때, 크기가 ${fileSizeGB} GB(1,000 MB)인 고화질 영화 파일을 다운로드하는 데 걸리는 실제 이론상 시간은 얼마인가요?`,
              variablesInfo: { 통신속도: `${mbps} Mbps`, 파일용량: `${fileSizeGB} GB (${fileSizeMB} MB)` },
              options,
              answerIndex,
              optionReasons,
              hint: `1 Byte = 8 bits 입니다! ${mbps} Mbps(메가비트)를 8로 나누어 초당 몇 MB(메가바이트)가 다운로드되는지 먼저 구하세요.`,
              steps: [
                `1 바이트(Byte) = 8 비트(bit)이므로 ${mbps} Mbps = ${mbps} ÷ 8 = ${speedMBps} MB/s 입니다.`,
                `${fileSizeGB} GB = ${fileSizeMB} MB이므로 걸리는 시간은 ${fileSizeMB} ÷ ${speedMBps} = ${timeSec}초입니다.`,
                `따라서 소요 시간은 ${timeStr} 입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-10',
          dayIndex: 9,
          unit: '경제수학 · 부가가치세(VAT 10%) 공급가액 분리 역산',
          standardCode: '[12경수-02-02]',
          standardName: '세금의 부과 원리를 이해하고, 부가가치세를 포함한 최종 결제액에서 공급가액을 역산할 수 있다.',
          sourceRef: '고등학교 경제수학 교과서 (세금과 공과금의 계산)',
          difficulty: '★★☆ 표준',
          conceptSummary: '부가가치세 10%가 포함된 총 결제 금액은 공급가액의 1.1배입니다. 따라서 공급가액 = (총 결제액) ÷ 1.1 입니다.',
          formula: '공급가액 = 총 결제 금액 ÷ 1.1,  부가가치세 = 총 결제 금액 − 공급가액',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const basePrice = rng.pick([10000, 20000, 30000, 50000]);
              const vat = basePrice * 0.1;
              const total = basePrice + vat;
              const correct = `부가가치세: ${comma(vat)}원, 총 결제액: ${comma(total)}원`;
              const distractors = [
                `부가가치세: ${comma(vat * 2)}원, 총 결제액: ${comma(basePrice + vat * 2)}원`,
                `부가가치세: 0원, 총 결제액: ${comma(basePrice)}원`,
                `부가가치세: ${comma(vat)}원, 총 결제액: ${comma(basePrice)}원`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '경제수학 교과서 (부가가치세 10%의 기본 계산)',
                question: `카페에서 공급가액(음식 가격)이 ${comma(basePrice)}원일 때, 부가가치세 10%와 소비자가 최종 결제할 금액은 각각 얼마인가요?`,
                variablesInfo: { 공급가액: `${comma(basePrice)}원`, 부가세: `${comma(vat)}원`, 총결제액: `${comma(total)}원` },
                options,
                answerIndex,
                hint: `부가가치세는 공급가액의 10%(× 0.1)이며, 최종 결제액은 공급가액과 부가가치세를 더한 금액입니다.`,
                steps: [
                  `부가가치세는 공급가액의 10%이므로 ${comma(basePrice)} × 0.1 = ${comma(vat)}원입니다.`,
                  `최종 결제 금액은 (공급가액) + (부가가치세) = ${comma(basePrice)} + ${comma(vat)} = ${comma(total)}원입니다.`
                ]
              };
            }

            if (diff === '상') {
              const dutyFree = rng.pick([20000, 30000, 50000]);
              const taxableBase = rng.pick([20000, 40000, 60000]);
              const taxableVat = taxableBase * 0.1;
              const grandTotal = dutyFree + taxableBase + taxableVat;
              const correct = `과세 공급가액: ${comma(taxableBase)}원, 부가가치세: ${comma(taxableVat)}원`;
              const distractors = [
                `과세 공급가액: ${comma(taxableBase + taxableVat)}원, 부가가치세: 0원`,
                `과세 공급가액: ${comma(Math.round(grandTotal / 1.1))}원, 부가가치세: ${comma(Math.round(grandTotal - grandTotal / 1.1))}원`,
                `과세 공급가액: ${comma(taxableBase - 2000)}원, 부가가치세: ${comma(taxableVat + 2000)}원`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '경제수학 2단원 / 세무 실무 수리 킬러 (면세 농산물과 과세 품목 복합 영수증의 공급가액 분리 역산)',
                question: `대형마트에서 면세 품목(과일·채소) ${comma(dutyFree)}원과 부가가치세(10%)가 포함된 과세 공산품을 함께 구매하여 총 ${comma(grandTotal)}원을 결제했습니다. 영수증에 표기될 과세 품목의 순수 공급가액과 부가가치세(VAT)는 각각 얼마인가요?`,
                variablesInfo: { 면세품: `${comma(dutyFree)}원`, 총결제액: `${comma(grandTotal)}원`, 과세공급가액: `${comma(taxableBase)}원`, 부가세: `${comma(taxableVat)}원` },
                options,
                answerIndex,
                hint: `총 결제액에서 면세 품목을 먼저 뺀 금액이 과세 품목의 총 결제액입니다. 이를 1.1로 나누어 과세 공급가액을 구하세요.`,
                steps: [
                  `총 결제액 ${comma(grandTotal)}원에서 면세 품목 ${comma(dutyFree)}원을 제외하면 과세 품목의 결제 총액은 ${comma(grandTotal - dutyFree)}원입니다.`,
                  `과세 품목 결제 총액은 (과세 공급가액) × 1.1 이므로, 공급가액 = ${comma(grandTotal - dutyFree)} ÷ 1.1 = ${comma(taxableBase)}원입니다.`,
                  `부가가치세(VAT)는 ${comma(grandTotal - dutyFree)} − ${comma(taxableBase)} = ${comma(taxableVat)}원입니다.`
                ]
              };
            }

            const basePrice = rng.pick([10000, 20000, 30000, 50000, 70000, 100000]);
            const vat = basePrice * 0.1;
            const total = basePrice + vat;

            const correct = `공급가액: ${comma(basePrice)}원, 부가가치세: ${comma(vat)}원`;
            const naiveVat = total * 0.1;
            const naiveBase = total - naiveVat;
            const altDelta = vat === 10000 ? 2000 : 1000;
            const distractors = [
              { text: `공급가액: ${comma(naiveBase)}원, 부가가치세: ${comma(naiveVat)}원`, reason: '부가세 포함 결제 총액을 1.1로 나누지 않고 총액의 10%를 부가가치세로 계산한 오답입니다.' },
              { text: `공급가액: ${comma(basePrice - altDelta)}원, 부가가치세: ${comma(vat + altDelta)}원`, reason: '공급가액의 10%가 부가가치세가 되는 비율 관계를 만족하지 않는 오답입니다.' },
              { text: `공급가액: ${comma(total)}원, 부가가치세: 0원`, reason: '결제 총액에 부가가치세 10%가 이미 포함되어 있다는 조건을 놓친 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `식당에서 부가가치세(10%)가 포함된 금액으로 총 ${comma(total)}원을 결제했습니다. 영수증에 표기될 순수 음식 가격(공급가액)과 부가가치세(VAT)는 각각 얼마인가요?`,
              variablesInfo: { 결제총액: `${comma(total)}원`, 부가세율: '10%' },
              options,
              answerIndex,
              optionReasons,
              hint: `총 결제액은 (공급가액) × 1.1 입니다. ${comma(total)}원의 10%를 빼는 것이 아니라 1.1로 나누어야 합니다!`,
              steps: [
                `(총 결제 금액) = (공급가액) + (공급가액의 10%) = (공급가액) × 1.1 입니다.`,
                `따라서 공급가액 = ${comma(total)} ÷ 1.1 = ${comma(basePrice)}원입니다.`,
                `부가가치세는 ${comma(total)} − ${comma(basePrice)} = ${comma(vat)}원입니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-11',
          dayIndex: 10,
          unit: '실용수학 · 스마트폰 고속 충전 전력(W)과 소비 전력',
          standardCode: '[12실수-01-04]',
          standardName: '전기 요금과 전력량의 단위를 이해하고 일상 가전제품의 소비 전력을 비교할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (가정의 전기 소비와 전력량 계산)',
          difficulty: '★☆☆ 기초',
          conceptSummary: '전력(W, 와트)은 전압(V, 볼트)과 전류(A, 암페어)의 곱입니다. 전력이 높을수록 단위 시간당 충전 속도가 빠릅니다.',
          formula: '전력(W) = 전압(V) × 전류(A)',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const v = rng.pick([5, 9, 12]);
              const a = rng.pick([2, 3]);
              const p = v * a;
              const correct = `${p}W`;
              const distractors = [`${v + a}W`, `${p * 2}W`, `${v * 1}W`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 (전력 공식 W = V × A)',
                question: `어느 스마트폰 충전기의 정격 출력 규격이 ${v}V-${a}A 일 때, 이 충전기의 최대 출력 전력은 몇 W(와트)인가요?`,
                variablesInfo: { 전압: `${v}V`, 전류: `${a}A`, 전력: `${p}W` },
                options,
                answerIndex,
                hint: `전력(W) = 전압(V) × 전류(A) 공식을 적용하세요.`,
                steps: [
                  `전력(W) = 전압(V) × 전류(A) 공식에 대입합니다.`,
                  `따라서 출력 전력은 ${v}V × ${a}A = ${correct} 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const capacityWh = rng.pick([48, 72]); // 48 or 72
              const chargerW = capacityWh === 48 ? 30 : 45;
              const efficiency = 0.8;
              const effectiveW = chargerW * efficiency; // 24 or 36
              const hours = capacityWh / effectiveW; // 2
              const min = Math.round(hours * 60); // 120
              const correct = `약 ${min}분`;
              const distractors = [
                { text: `약 ${Math.round((capacityWh / chargerW) * 60)}분`, reason: '충전 효율 80%(전력 손실 20%)를 반영하지 않고 충전기 정격 출력 그대로 나눈 오답입니다.' },
                { text: `약 ${min + 30}분`, reason: '유효 충전 전력 또는 시간-분 단위 환산에서 수치 착오가 생긴 오답입니다.' },
                { text: `약 ${Math.round(min / 2)}분`, reason: '완충 소요 시간을 실제의 절반으로 잘못 계산한 오답입니다.' }
              ];
              const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 전력과 에너지 수리 킬러 (배터리 Wh 용량과 충전 손실 효율을 고려한 완충 소요 시간)',
                question: `배터리 용량이 ${capacityWh} Wh인 노트북을 ${chargerW}W 충전기로 0%에서 100%까지 완충하려고 합니다. 충전 시 발열 및 전력 손실로 충전 효율이 80%라면, 완충까지 걸리는 이론상 시간은?`,
                variablesInfo: { 배터리용량: `${capacityWh} Wh`, 충전기규격: `${chargerW}W`, 충전효율: '80%', 소요시간: `${min}분` },
                options,
                answerIndex,
                optionReasons,
                hint: `충전기 전력 중 80%만 실제로 배터리에 충전됩니다. 유효 충전 전력(W)을 먼저 구한 뒤 용량(Wh)을 나누세요.`,
                steps: [
                  `충전기 전력 ${chargerW}W 중 80%만 배터리에 유효하게 충전되므로, 실제 유효 충전 전력은 ${chargerW} × 0.8 = ${effectiveW}W 입니다.`,
                  `완충에 필요한 시간은 (배터리 용량) ÷ (유효 전력) = ${capacityWh} Wh ÷ ${effectiveW}W = ${hours}시간입니다.`,
                  `분 단위로 환산하면 ${hours} × 60 = ${min}분입니다.`
                ]
              };
            }

            const v1 = 5, a1 = 2; // 10W 일반
            const v2 = rng.pick([9, 15, 20]);
            const a2 = rng.pick([2, 3]);
            const p1 = v1 * a1;
            const p2 = v2 * a2;
            const times = Number((p2 / p1).toFixed(1));

            const correct = `충전기 B (${p2}W)가 충전기 A (${p1}W)보다 ${times}배 더 빠름`;
            const distractors = [
              `충전기 B (${v2 + a2}W)가 충전기 A (${v1 + a1}W)보다 빠름`,
              `두 충전기의 전력이 ${p1}W로 동일함`,
              `충전기 A가 충전기 B보다 ${times}배 더 빠름`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `스마트폰 충전기 A는 ${v1}V-${a1}A 규격이고, 초고속 충전기 B는 ${v2}V-${a2}A 규격입니다. 두 충전기의 전력(W)과 충전 속도를 바르게 비교한 것은?`,
              variablesInfo: { 충전기A: `${v1}V-${a1}A (${p1}W)`, 충전기B: `${v2}V-${a2}A (${p2}W)`, 배수: `${times}배` },
              options,
              answerIndex,
              hint: `전력 공식은 전력(W) = 전압(V) × 전류(A) 입니다. 각각 곱해서 와트(W)를 구하세요.`,
              steps: [
                `충전기 A의 전력 = ${v1}V × ${a1}A = ${p1}W 입니다.`,
                `충전기 B의 전력 = ${v2}V × ${a2}A = ${p2}W 입니다.`,
                `${p2} ÷ ${p1} = ${times} 이므로 충전기 B가 충전기 A보다 약 ${times}배 더 높은 전력으로 빠르게 충전됩니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-12',
          dayIndex: 11,
          unit: '실용수학 · 체질량지수(BMI) 계산과 판정',
          standardCode: '[12실수-02-03]',
          standardName: '생활 속 건강 지수 공식을 이해하고 자신의 건강 지표를 계산 및 해석할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (건강과 통계 지수)',
          difficulty: '★★☆ 표준',
          conceptSummary: '체질량지수(BMI) = 체중(kg) ÷ (키(m))² 입니다. 키를 cm가 아닌 m 단위로 환산하여 제곱해야 합니다.',
          formula: 'BMI = 체중(kg) ÷ (신장(m))²',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const hCm = rng.pick([150, 160, 200]);
              const hm = hCm / 100;
              const weight = hCm === 150 ? 45 : (hCm === 160 ? 64 : 80);
              const bmi = Number((weight / (hm * hm)).toFixed(1));
              const status = bmi >= 25 ? '비만' : '정상 체중';
              const correct = `BMI ${bmi} (${status})`;
              const distractors = [`BMI ${bmi} (${bmi >= 25 ? '저체중' : '비만'})`, `BMI ${bmi + 4} (과체중)`, `BMI ${Math.round(weight / hm)}`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 (BMI 기본 공식)',
                question: `신장 ${hCm} cm, 체중 ${weight} kg인 사람의 체질량지수(BMI)와 건강 판정은? (BMI = 체중 ÷ (신장m)², 18.5~22.9 정상, 25 이상 비만)`,
                variablesInfo: { 키: `${hCm}cm (${hm}m)`, 체중: `${weight}kg`, BMI: bmi },
                options,
                answerIndex,
                hint: `신장을 m로 환산한 후 체중을 (신장)²으로 나눕니다.`,
                steps: [
                  `신장을 m 단위로 환산하면 ${hCm} cm = ${hm} m 입니다.`,
                  `BMI = ${weight} ÷ (${hm} × ${hm}) = ${bmi} 이므로 기준상 ${status}에 해당합니다.`
                ]
              };
            }

            if (diff === '상') {
              const targetWeight = 81;
              const loseWeight = 9;
              const correct = `목표 체중: ${targetWeight} kg (최소 ${loseWeight} kg 감량 필요)`;
              const distractors = [
                `목표 체중: ${targetWeight + 3} kg (최소 ${loseWeight - 3} kg 감량 필요)`,
                `목표 체중: ${targetWeight - 5} kg (최소 ${loseWeight + 5} kg 감량 필요)`,
                `목표 체중: ${targetWeight} kg (체중 유지 가능)`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 건강 보건 통계 수리 킬러 (적정 BMI 유지를 위한 목표 체중 역산)',
                question: `신장 180 cm, 현재 체중 90 kg인 성인이 있습니다. 대한비만학회 비만 기준(BMI 25 이상)을 벗어나 정상/과체중 범위(BMI 25.0 미만)로 진입하기 위한 최대 몸무게와 감량해야 할 최소 체중(kg)은?`,
                variablesInfo: { 키: '180cm (1.8m)', 현재체중: '90kg', 목표BMI: 25.0, 목표체중: '81kg' },
                options,
                answerIndex,
                hint: `BMI = 체중 ÷ (키m)² 이므로, (목표 체중) = (목표 BMI) × (키m)² 으로 역산하세요.`,
                steps: [
                  `신장을 m 단위로 환산하면 180 cm = 1.8 m 이며, 신장의 제곱은 1.8 × 1.8 = 3.24 입니다.`,
                  `BMI 25.0에 해당하는 체중은 25.0 × 3.24 = 81 kg 입니다.`,
                  `따라서 비만 기준을 벗어나기 위한 목표 체중은 81 kg 이하이며, 현재 체중 90 kg에서 최소 90 − 81 = 9 kg을 감량해야 합니다.`
                ]
              };
            }

            const hCm = rng.pick([160, 170, 175, 180]);
            const hm = hCm / 100;
            const hmSq = Number((hm * hm).toFixed(4));
            const targetBmi = rng.pick([20, 22, 24, 26]);
            const weight = Math.round(targetBmi * hmSq);
            const actualBmi = Number((weight / hmSq).toFixed(1));
            const status = actualBmi >= 25 ? '비만' : (actualBmi >= 23 ? '과체중' : '정상 체중');

            const correct = `BMI 약 ${actualBmi} (${status})`;
            const distractors = [
              { text: `BMI 약 ${actualBmi} (${actualBmi >= 25 ? '정상 체중' : '비만'})`, reason: 'BMI 수치는 맞았지만 대한비만학회 판정 기준(18.5~22.9 정상, 23~24.9 과체중, 25 이상 비만)을 잘못 적용한 오답입니다.' },
              { text: `BMI 약 ${(weight / hm).toFixed(1)} (비만)`, reason: 'BMI 공식에서 키(m)를 제곱하지 않고 그대로 나눈 오답입니다.' },
              { text: `BMI 약 ${(actualBmi + 3).toFixed(1)} (과체중)`, reason: '체중을 키의 제곱으로 나누는 과정에서 계산 착오가 생긴 오답입니다.' }
            ];
            const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `신장 ${hCm} cm, 체중 ${weight} kg인 사람의 체질량지수(BMI)와 건강 판정(대한비만학회 기준: 18.5~22.9 정상, 23~24.9 과체중, 25 이상 비만)으로 옳은 것은?`,
              variablesInfo: { 키: `${hCm}cm (${hm}m)`, 체중: `${weight}kg`, BMI: actualBmi },
              options,
              answerIndex,
              optionReasons,
              hint: `키 ${hCm} cm를 m 단위로 바꾸면 ${hm} m입니다. BMI = ${weight} ÷ (${hm} × ${hm})을 계산하세요.`,
              steps: [
                `신장을 m 단위로 환산하면 ${hCm} cm = ${hm} m 입니다.`,
                `키의 제곱은 ${hm} × ${hm} = ${hmSq} 입니다.`,
                `BMI = ${weight} ÷ ${hmSq} ≈ ${actualBmi} 입니다. 기준에 따라 ${status}에 해당합니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-13',
          dayIndex: 12,
          unit: '경제수학 · 실질 수익률과 물가상승률(인플레이션)',
          standardCode: '[12경수-03-01]',
          standardName: '인플레이션이 화폐의 실질 가치와 예금 수익에 미치는 영향을 이해할 수 있다.',
          sourceRef: '고등학교 경제수학 교과서 3단원 (피셔 방정식과 실질이자율)',
          difficulty: '★★★ 실력',
          conceptSummary: '피셔 방정식에 의해 (실질금리) ≈ (명목금리) − (물가상승률) 입니다. 명목금리가 높아도 물가상승률이 더 높으면 실질 구매력은 감소합니다.',
          formula: '실질 이자율 ≈ 명목 이자율 − 물가상승률',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const nominal = rng.pick([4, 5, 6]);
              const inflation = rng.pick([2, 3]);
              const real = nominal - inflation;
              const correct = `연 ${real}%`;
              const distractors = [`연 ${nominal + inflation}%`, `연 ${nominal}%`, `연 ${Math.max(1, real - 1)}%`];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '경제수학 교과서 (피셔 방정식의 기초)',
                question: `어느 은행의 정기예금 명목금리가 연 ${nominal}%이고, 1년간 소비자물가상승률이 연 ${inflation}%로 예상될 때, 피셔 방정식에 따른 '실질 금리'는?`,
                variablesInfo: { 명목금리: `${nominal}%`, 물가상승률: `${inflation}%`, 실질금리: `${real}%` },
                options,
                answerIndex,
                hint: `피셔 방정식: (실질 금리) ≈ (명목 금리) − (물가상승률) 입니다.`,
                steps: [
                  `피셔 방정식: (실질 금리) ≈ (명목 금리) − (물가상승률) 입니다.`,
                  `따라서 실질 금리는 ${nominal}% − ${inflation}% = ${real}% 입니다.`
                ]
              };
            }

            if (diff === '상') {
              const nominal = 5.0;
              const afterTaxNominal = 4.23;
              const inflation = 3.5;
              const realAfter = 0.73;
              const correct = `세후 명목 연 ${afterTaxNominal}%, 세후 실질 연 ${realAfter}%`;
              const distractors = [
                { text: `세후 명목 연 5.0%, 세후 실질 연 1.5%`, reason: '이자소득세 15.4% 원천징수를 반영하지 않고 세전 금리로 계산한 오답입니다.' },
                { text: `세후 명목 연 ${afterTaxNominal}%, 세후 실질 연 ${afterTaxNominal}%`, reason: '세후 명목 수익률에서 물가상승률(3.5%)을 차감하지 않은 오답입니다.' },
                { text: `세후 명목 연 ${afterTaxNominal}%, 세후 실질 연 -${realAfter}%`, reason: '세후 명목 수익률과 물가상승률의 뺄셈 순서를 반대로 계산한 오답입니다.' }
              ];
              const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '경제수학 3단원 / 금융 자산관리 수리 킬러 (이자소득세 15.4% 원천징수와 세후 실질 수익률)',
                question: `연이율 ${nominal}%인 1년 만기 정기예금에 가입했습니다. 만기 시 이자소득세 15.4%를 원천징수한 후 수령하고, 같은 기간 소비자물가상승률이 ${inflation}%였다면, '세후 명목 수익률'과 '세후 실질 수익률'은 각각 얼마인가요?`,
                variablesInfo: { 명목금리: `${nominal}%`, 이자과세: '15.4%', 세후명목: `${afterTaxNominal}%`, 세후실질: `${realAfter}%` },
                options,
                answerIndex,
                optionReasons,
                hint: `세후 명목 이자율 = ${nominal}% × (1 − 0.154)를 먼저 구한 뒤 물가상승률을 차감하세요.`,
                steps: [
                  `이자소득세 15.4%가 차감되므로 세후 명목 수익률은 ${nominal}% × (1 − 0.154) = ${afterTaxNominal}% 입니다.`,
                  `세후 실질 수익률은 (세후 명목 수익률) − (물가상승률) = ${afterTaxNominal}% − ${inflation}% = ${realAfter}% 입니다.`,
                  `따라서 ${correct} 입니다.`
                ]
              };
            }

            const nominal = rng.pick([3, 4, 5]);
            const inflation = rng.pick([4, 5, 6]);
            const real = nominal - inflation; // 음수 실질 금리 상황 연출
            const principal = 1000; // 1,000만 원
            const nominalAmount = Math.round(principal * (1 + nominal / 100));
            const realPurchasing = Math.round((nominalAmount / (1 + inflation / 100)));
            const loss = principal - realPurchasing;

            const correct = `실질 수익률: 약 ${real}% (구매력 기준 약 ${loss}만 원 실질 손실)`;
            const distractors = [
              `실질 수익률: ${nominal + inflation}% (구매력 증가)`,
              `실질 수익률: ${nominal}% (물가 무관 이득)`,
              `실질 수익률: 약 ${real}% (구매력 기준 ${loss * 2}만 원 실질 손실)`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `연이율 ${nominal}%인 1년 만기 정기예금에 1,000만 원을 가입했는데, 1년 동안 소비자물가상승률이 ${inflation}%를 기록했습니다. 이 예금의 '실질 수익률'과 실제 구매력 변화에 대한 설명으로 옳은 것은?`,
              variablesInfo: { 명목금리: `${nominal}%`, 물가상승률: `${inflation}%`, 실질수익률: `${real}%` },
              options,
              answerIndex,
              hint: `실질 수익률은 통장에 찍히는 명목 이율(${nominal}%)에서 물가상승률(${inflation}%)을 뺀 값입니다!`,
              steps: [
                `피셔 방정식에 의해 (실질 수익률) ≈ (명목 이자율) − (물가상승률) = ${nominal}% − ${inflation}% = ${real}% 입니다.`,
                `1년 후 통장 잔고는 ${nominalAmount}만 원으로 늘어나지만, 물가가 ${inflation}% 올랐기 때문에 실질 구매력 가치는 ${nominalAmount} ÷ (1 + ${inflation / 100}) ≈ ${realPurchasing}만 원에 불과합니다.`,
                `즉, 돈의 액수는 늘었으나 실질 구매력은 약 ${loss}만 원 감소했습니다.`
              ]
            };
          }
        },
        {
          id: 'LIF-14',
          dayIndex: 13,
          unit: '실용수학 · 무이자 할부 vs 일시불 즉시 할인 캐시백',
          standardCode: '[12실수-01-05]',
          standardName: '다양한 결제 수단의 혜택과 비용을 수리적으로 비교하여 합리적인 소비를 할 수 있다.',
          sourceRef: '고등학교 실용수학 교과서 (합리적 금융 소비와 결제 방식)',
          difficulty: '★★☆ 표준',
          conceptSummary: '일시불 할인 금액과 무이자 할부로 남은 돈을 예치했을 때의 이자 수익을 비교하여 더 이득인 결제 방식을 선택합니다.',
          formula: '순혜택 비교 = 일시불 할인 금액 vs 파킹통장 이자 수익',
          generate(rng, diff = '중') {
            if (diff === '하') {
              const price = rng.pick([500000, 1000000, 2000000]);
              const rate = rng.pick([5, 10]);
              const disc = (price * rate) / 100;
              const pay = price - disc;
              const correct = `할인액: ${comma(disc)}원, 최종 결제액: ${comma(pay)}원`;
              const distractors = [
                `할인액: ${comma(disc / 2)}원, 최종 결제액: ${comma(price - disc / 2)}원`,
                `할인액: ${comma(disc)}원, 최종 결제액: ${comma(price)}원`,
                `할인액: 0원, 최종 결제액: ${comma(price)}원`
              ];
              const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★☆☆ 기초 (하)',
                sourceRef: '실용수학 교과서 (일시불 할인율과 결제 금액)',
                question: `정가 ${comma(price)}원인 가전제품을 신용카드 일시불 결제 시 ${rate}% 즉시 할인을 제공합니다. 할인받는 금액과 최종 결제 금액은 각각 얼마인가요?`,
                variablesInfo: { 상품가격: `${comma(price)}원`, 할인율: `${rate}%`, 할인액: `${comma(disc)}원` },
                options,
                answerIndex,
                hint: `(할인 금액) = (상품 가격) × (할인율/100) 입니다.`,
                steps: [
                  `할인 금액 = ${comma(price)} × ${rate}% = ${comma(disc)}원입니다.`,
                  `최종 결제 금액 = ${comma(price)} − ${comma(disc)} = ${comma(pay)}원입니다.`
                ]
              };
            }

            if (diff === '상') {
              const price = 3000000;
              const discRate = 4;
              const discAmount = (price * discRate) / 100;
              const months = 10;
              const annualRate = 4.0;
              const avgBal = (price * (months + 1)) / (2 * months);
              const interest = Math.round((avgBal * (annualRate / 100) * months) / 12);
              const diffAmount = discAmount - interest;
              const correct = `일시불 할인 (${comma(discAmount)}원 절약으로 할부 예치이자 ${comma(interest)}원보다 ${comma(diffAmount)}원 더 유리)`;
              const distractors = [
                { text: `무이자 할부 (예치이자 ${comma(interest)}원이 일시불 할인보다 유리)`, reason: `할부 예치이자(${comma(interest)}원)가 일시불 할인액(${comma(discAmount)}원)보다 크다고 잘못 비교한 오답입니다.` },
                { text: `무이자 할부 (이자 수익이 일시불 할인보다 ${comma(diffAmount)}원 더 유리)`, reason: `일시불 할인액(${comma(discAmount)}원)과 할부 예치이자(${comma(interest)}원)의 유불리를 반대로 판단한 오답입니다.` },
                { text: `두 결제 방식의 경제적 실익이 동일함`, reason: `일시불 할인액(${comma(discAmount)}원)과 예치이자(${comma(interest)}원)의 차액 ${comma(diffAmount)}원을 놓친 오답입니다.` }
              ];
              const { options, answerIndex, optionReasons } = buildChoiceSet(rng, correct, distractors);
              return {
                difficulty: '★★★ 심화·기출 (상)',
                sourceRef: '실용수학 / 금융 소비 재테크 킬러 (장기 무이자 할부와 파킹통장 기회비용 정밀 비교)',
                question: `${comma(price)}원짜리 고가 가전을 구매할 때, [선택 A] 일시불 즉시 ${discRate}% 할인 결제와 [선택 B] ${months}개월 무이자 할부 결제(매월 균등 상환하며 남은 잔액을 연 ${annualRate}% 파킹통장에 예치하여 약 ${comma(interest)}원의 이자 수령) 중 수리적으로 더 유리한 선택은?`,
                variablesInfo: { 상품가격: `${comma(price)}원`, 일시불할인: `${comma(discAmount)}원`, 할부통장이자: `${comma(interest)}원` },
                options,
                answerIndex,
                optionReasons,
                hint: `일시불 즉시 할인 금액과 할부 기간 동안 파킹통장에서 얻는 총 이자를 직접 비교하세요.`,
                steps: [
                  `일시불 결제 시 즉시 아낄 수 있는 금액은 ${comma(price)} × ${discRate}% = ${comma(discAmount)}원입니다.`,
                  `${months}개월 무이자 할부 시 남은 잔고를 파킹통장에 넣어 얻는 총 이자는 약 ${comma(interest)}원입니다.`,
                  `두 혜택을 비교하면 일시불 할인이 ${comma(discAmount)} − ${comma(interest)} = ${comma(diffAmount)}원 더 유리합니다.`
                ]
              };
            }

            const price = rng.pick([600000, 1200000, 2400000]);
            const discountRate = rng.pick([3, 5]); // 일시불 즉시할인 %
            const discountAmount = (price * discountRate) / 100;
            // 6개월 무이자 할부 시 평균 잔액 예치 이자 (연 3.6% 파킹통장 기준)
            const annualInterest = 3.6;
            // 6개월 평균 잔액 = 약 price * 3.5 / 6
            const avgBalance = (price * (6 + 1)) / (2 * 6);
            const interestEarned = Math.round((avgBalance * (annualInterest / 100) * 6) / 12);
            const isDiscountBetter = discountAmount > interestEarned;
            const diffVal = Math.abs(discountAmount - interestEarned);

            const bestOption = isDiscountBetter
              ? `일시불 할인 (${comma(discountAmount)}원 절약으로 할부 이자 ${comma(interestEarned)}원보다 ${comma(diffVal)}원 더 유리)`
              : `무이자 할부 (예치 이자 ${comma(interestEarned)}원으로 일시불 할인보다 ${comma(diffVal)}원 더 유리)`;

            const correct = bestOption;
            const otherOption = !isDiscountBetter
              ? `일시불 할인 (${comma(discountAmount)}원 절약이 더 유리)`
              : `무이자 할부 (예치 이자 ${comma(interestEarned)}원이 더 유리)`;

            const distractors = [
              otherOption,
              `두 결제 방식의 혜택이 정확히 동일함`,
              `어떤 방식이든 결제 금액 차이가 없음`
            ];
            const { options, answerIndex } = buildChoiceSet(rng, correct, distractors);

            return {
              difficulty: '★★☆ 표준 (중)',
              question: `${comma(price)}원짜리 가전을 구매할 때, [선택 A] 일시불 즉시 ${discountRate}% 할인 결제와 [선택 B] 6개월 무이자 할부(남은 잔액을 연 ${annualInterest}% 파킹통장에 예치하여 약 ${comma(interestEarned)}원 이자 수령) 중 수리적으로 더 이득인 선택은?`,
              variablesInfo: { 상품가격: `${comma(price)}원`, 일시불할인: `${comma(discountAmount)}원`, 할부예치이자: `${comma(interestEarned)}원` },
              options,
              answerIndex,
              hint: `일시불로 즉시 할인받는 금액(${comma(discountAmount)}원)과 할부로 매달 갚으며 통장에 남은 돈으로 얻는 총 이자(${comma(interestEarned)}원)의 크기를 직접 비교하세요.`,
              steps: [
                `일시불 결제 시 즉시 아낄 수 있는 금액은 ${comma(price)} × ${discountRate}% = ${comma(discountAmount)}원입니다.`,
                `6개월 무이자 할부 후 잔액을 파킹통장에 넣어 얻는 총 이자 수익은 약 ${comma(interestEarned)}원입니다.`,
                `두 혜택을 비교하면 ${discountAmount > interestEarned ? '일시불 할인' : '무이자 할부'}이 ${comma(diffVal)}원 더 유리합니다.`
              ]
            };
          }
        }
      ]
    }
  };

  // ---------------------------------------------------------------------------
  // 3. 문제 생성 및 조회 API
  // ---------------------------------------------------------------------------
  /**
   * 특정 수준(level), 요일/템플릿 인덱스(dayIdx), 날짜 키(dateKey), 변형 번호(variant), 주차 오프셋 등을 받아
   * 동적으로 생성된 문제를 반환합니다.
   */
  function generateProblem({ level = 'middle', dayIdx = 0, dateKey = '2026-10-30', variant = 0, templateId = null, difficulty = '중' }) {
    const pack = CURRICULUM_PACKS[level] || CURRICULUM_PACKS.middle;
    let template = null;

    if (templateId) {
      for (const lv of Object.keys(CURRICULUM_PACKS)) {
        const found = CURRICULUM_PACKS[lv].templates.find(t => t.id === templateId);
        if (found) {
          template = found;
          break;
        }
      }
    }
    const normalizedDayIdx = ((Number(dayIdx) || 0) % 7 + 7) % 7;
    if (!template) {
      // 14개 이상의 템플릿 지원: 월요일 기준 UTC 주차로 일요일 주차 튐 및 DST 오차 방지
      let weekOffset = 0;
      if (pack.templates.length > 7 && dateKey) {
        const parts = String(dateKey).split('-').map(Number);
        if (parts.length === 3 && parts.every(Number.isFinite)) {
          const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
          const epochMondayUtc = Date.UTC(1970, 0, 5); // 1970-01-05 (월요일)
          const daysSinceEpochMonday = Math.floor((targetUtc - epochMondayUtc) / 86400000);
          const weekNum = Math.floor(daysSinceEpochMonday / 7);
          const cycleWeeks = Math.ceil(pack.templates.length / 7);
          weekOffset = (((weekNum % cycleWeeks) + cycleWeeks) % cycleWeeks) * 7;
        }
      }
      const rawIdx = (weekOffset + normalizedDayIdx) % pack.templates.length;
      template = pack.templates[rawIdx] || pack.templates[normalizedDayIdx % pack.templates.length];
    }

    let diffKey = '중';
    if (difficulty === '하' || difficulty === 'easy' || difficulty === 'low') diffKey = '하';
    else if (difficulty === '상' || difficulty === 'hard' || difficulty === 'high') diffKey = '상';

    const diffBadgeMap = {
      '하': '★☆☆ 기초 (하)',
      '중': '★★☆ 표준 (중)',
      '상': '★★★ 심화·기출 (상)'
    };

    const seedString = `${template.id}::${dateKey}::${diffKey}::v${variant}`;
    const rng = new SeededRNG(seedString);
    const generated = template.generate(rng, diffKey);

    return {
      templateId: template.id,
      level,
      levelName: pack.level,
      targetGrade: pack.targetGrade,
      dayIndex: template.dayIndex,
      unit: template.unit,
      standardCode: template.standardCode,
      standardName: template.standardName,
      sourceRef: generated.sourceRef || template.sourceRef,
      difficulty: generated.difficulty || diffBadgeMap[diffKey] || template.difficulty,
      difficultyLevel: diffKey,
      conceptSummary: template.conceptSummary,
      formula: generated.formula || template.formula,
      seedString,
      variant,
      dateKey,
      question: typeof generated.question === 'string' ? generated.question.replace(/ {2,}/g, ' ').trim() : generated.question,
      variablesInfo: generated.variablesInfo || {},
      options: generated.options,
      optionReasons: Array.isArray(generated.optionReasons)
        ? generated.optionReasons
        : new Array((generated.options || []).length).fill(''),
      answerIndex: generated.answerIndex,
      hint: typeof generated.hint === 'string' ? generated.hint.replace(/ {2,}/g, ' ').trim() : generated.hint,
      steps: Array.isArray(generated.steps)
        ? generated.steps.map(s => (typeof s === 'string' ? s.replace(/ {2,}/g, ' ').trim() : s))
        : generated.steps
    };
  }

  function getAllTemplates(level) {
    if (level && CURRICULUM_PACKS[level]) {
      return CURRICULUM_PACKS[level].templates;
    }
    const all = [];
    for (const lv of Object.keys(CURRICULUM_PACKS)) {
      CURRICULUM_PACKS[lv].templates.forEach(t => {
        all.push({ ...t, level: lv, levelName: CURRICULUM_PACKS[lv].level });
      });
    }
    return all;
  }

  global.HaruProblemBank = {
    CURRICULUM_PACKS,
    SeededRNG,
    generateProblem,
    getAllTemplates
  };
})(typeof window !== 'undefined' ? window : globalThis);
