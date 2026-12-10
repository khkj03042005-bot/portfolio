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

// 논문 본문에 적힌 나라별 관찰. 사후 탐색이거나 한 지점의 기록이라 문장에 범위를 밝힌다.
const PAPER_NOTES = {
  FI: '논문의 경로 추적(사후 탐색, 일부 지점)에서 핀란드발 패킷이 런던을 거쳐 서울에 온 사례가 있었습니다.',
  KZ: '논문의 경로 추적(사후 탐색, 일부 지점)에서 카자흐스탄발 패킷이 홍콩을 거쳐 서울에 온 사례가 있었습니다.',
  DE: '논문의 경로 추적에서는 프랑크푸르트 다음 중간 경로가 가려져, 어느 길로 서울에 오는지 확인하지 못했습니다.',
  NL: '논문의 경로 추적에서는 프랑크푸르트 다음 중간 경로가 가려져, 어느 길로 서울에 오는지 확인하지 못했습니다.',
  KR: '국내는 거리가 아주 짧아 장비 처리 시간 몇 ms만으로도 하한 대비 배수가 크게 나옵니다.',
  CL: '1,013곳 중 빛의 하한에 가장 가까웠던 지점(1.28배)이 칠레에 있습니다.',
};
const RATIO_Q25 = 1.973, RATIO_Q75 = 3.451; // 논문의 팽창 비율 사분위

// 고른 나라의 실측값에 따라 달라지는 '알아둘 것'
function countryNotes(code, rows) {
  const s = summarize(rows), f = v => v.toFixed(1), notes = [];
  if (s.n < SMALL_N) notes.push(`측정 지점이 ${s.n}곳뿐이라 이 나라를 대표한다고 보기 어렵습니다.`);
  else if ((s.q75 - s.q25) / s.ms > 0.25) notes.push(`지점에 따른 차이가 큽니다. 가운데 절반만 봐도 ${f(s.q25)} ~ ${f(s.q75)} ms입니다.`);
  else notes.push(`지점끼리 비슷한 편입니다. 가운데 절반이 ${f(s.q25)} ~ ${f(s.q75)} ms 안에 있습니다.`);
  const ratio = s.ratio.toFixed(2);
  if (s.ratio > RATIO_Q75) notes.push(`거리에 비해 지연이 긴 편입니다(하한의 ${ratio}배, 전체 상위 4분의 1 수준).`);
  else if (s.ratio < RATIO_Q25) notes.push(`거리에 비해 지연이 짧은 편입니다(하한의 ${ratio}배, 전체 하위 4분의 1 수준).`);
  else notes.push(`거리에 비한 지연은 전체의 가운데 수준입니다(하한의 ${ratio}배).`);
  if (PAPER_NOTES[code]) notes.push(PAPER_NOTES[code]);
  return notes;
}

if (typeof module !== 'undefined') module.exports = { quantile, summarize, parsePing, judge, countryNotes };
