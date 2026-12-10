// 논문의 규칙을 그대로 옮긴 계산 부분. 화면과 분리해 node 로도 검사할 수 있다.
const KM_PER_MS = 100;        // 물리 하한: 거리(km) ÷ 100 = 왕복 최소 ms
const SMALL_N = 5;            // 이보다 측정 지점이 적으면 범위만 보여 준다

// 선형 보간 분위수 (p: 0~1)
function quantile(values, p) {
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

function summarize(rows) {
  const km = rows.map(r => r[0]), ms = rows.map(r => r[1]);
  const med = v => quantile(v, 0.5);
  return {
    n: rows.length, km: med(km), ms: med(ms),
    floor: med(km) / KM_PER_MS,
    nearestFloor: Math.min(...km) / KM_PER_MS,
    ratio: med(rows.map(r => r[1] / (r[0] / KM_PER_MS))),
    q25: quantile(ms, 0.25), q75: quantile(ms, 0.75),
    min: Math.min(...ms), max: Math.max(...ms),
  };
}

// 입력 문자열 → { value } 또는 { error }. "250", "250ms", "250.5", "250,5" 를 받는다.
function parsePing(text) {
  const t = String(text ?? '').normalize('NFKC').trim().replace(/\s*ms$/i, '').replace(',', '.');
  if (!t) return { error: 'ping 값을 입력해 주세요. 예: 250' };
  if (!/^\d+(\.\d+)?$/.test(t)) return { error: '0보다 큰 숫자만 입력해 주세요. 예: 250 또는 250.5' };
  const value = Number(t);
  if (value <= 0) return { error: '0보다 큰 숫자를 입력해 주세요.' };
  if (value > 60000) return { error: '60,000ms(1분)를 넘는 값은 ping 결과로 보기 어렵습니다. 단위가 ms인지 확인해 주세요.' };
  return { value };
}

function judge(rows, ping) {
  const s = summarize(rows);
  let kind;
  if (ping < s.nearestFloor) kind = 'impossible';
  else if (s.n < SMALL_N) kind = 'small';
  else if (ping < s.q25) kind = 'fast';
  else if (ping <= s.q75) kind = 'normal';
  else if (ping <= s.max) kind = 'slow';
  else kind = 'beyond';
  return { kind, ping, ratio: ping / s.floor, stats: s };
}

if (typeof module !== 'undefined') module.exports = { quantile, summarize, parsePing, judge };
