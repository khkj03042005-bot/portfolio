const $ = id => document.getElementById(id);
const names = new Intl.DisplayNames(['ko'], { type: 'region' });
const nameOf = code => { try { return names.of(code) || code; } catch { return code; } };
const fmt = (v, d = 0) => v.toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d });
const codes = Object.keys(DATA).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ko'));

function fill(select, initial) {
  for (const c of codes) select.add(new Option(`${nameOf(c)} (${c}, ${DATA[c].length}곳)`, c));
  select.value = initial;
}

function facts(list) {
  return '<dl>' + list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('') + '</dl>';
}

function showCountry() {
  const code = $('c1').value, s = summarize(DATA[code]);
  $('r1').innerHTML = facts([
    ['서울까지 거리(중앙값)', `${fmt(s.km)} km`],
    ['빛의 하한', `${fmt(s.floor, 1)} ms`],
    ['실측 최소 지연(중앙값)', `<strong>${fmt(s.ms, 1)} ms</strong>`],
    ['하한 대비', `${fmt(s.ratio, 2)}배`],
  ]) + `<p class="note">측정 지점 ${s.n}곳, 범위 ${fmt(s.min, 1)} ~ ${fmt(s.max, 1)} ms${s.n < SMALL_N ? ' · 지점이 적어 참고만 하세요.' : ''}</p>`;
}

const VERDICT = {
  impossible: ['warn', '이 거리에서는 나올 수 없는 값입니다'],
  small: ['info', '측정 지점이 적어 판정하지 않습니다'],
  fast: ['good', '빠른 편입니다'],
  normal: ['good', '보통 수준입니다'],
  slow: ['warn', '느린 편입니다'],
  beyond: ['bad', '측정된 어느 지점보다 느립니다'],
};

function advice(r) {
  const s = r.stats;
  switch (r.kind) {
    case 'impossible':
      return `이 나라의 가장 가까운 측정 지점도 빛의 하한이 ${fmt(s.nearestFloor, 1)} ms입니다. 접속한 서버가 서울이 아니라 가까운 곳(CDN 등)일 수 있습니다. ping 대상과 입력값을 확인하세요.`;
    case 'small':
      return `이 나라는 측정 지점이 ${s.n}곳뿐입니다. 입력값은 실측 범위(${fmt(s.min, 1)} ~ ${fmt(s.max, 1)} ms)${r.ping < s.min ? '보다 빠릅니다' : r.ping > s.max ? '보다 느립니다' : ' 안에 있습니다'}. 지점이 적으니 참고만 하세요.`;
    case 'fast':
      return `이 나라 측정 지점의 4분의 3이 이보다 느렸습니다(25% 지점 ${fmt(s.q25, 1)} ms).`;
    case 'normal':
      return `이 나라 측정 지점의 가운데 절반(${fmt(s.q25, 1)} ~ ${fmt(s.q75, 1)} ms) 안입니다. 거리에 비해 길어 보여도 이 지역에서는 흔한 값입니다.`;
    default:
      return `이 나라 측정 지점의 4분의 3은 ${fmt(s.q75, 1)} ms 이하였습니다. 거리 탓이라고 단정하지 말고 <code>tracert 서버주소</code>로 경로를 확인하세요. 논문의 사후 탐색에서는 런던·홍콩 같은 허브를 돌아가는 경로가 보였습니다.`;
  }
}

// 이 나라 실측 범위 위에 내 값을 찍는다. 진한 구간은 가운데 절반.
function gauge(r) {
  const s = r.stats;
  const lo = Math.min(s.min, r.ping), hi = Math.max(s.max, r.ping), span = hi - lo || 1;
  const at = v => (v - lo) / span * 100;
  const x = at(r.ping), side = x < 15 ? ' l' : x > 85 ? ' r' : '';
  const mid = s.n < SMALL_N ? '' : `<i class="mid" style="left:${at(s.q25)}%;width:${at(s.q75) - at(s.q25)}%"></i>`;
  return `<div class="gauge" aria-hidden="true"><div class="track">${mid}<i class="me${side}" style="left:${x}%"><span>내 값 ${fmt(r.ping, 1)}</span></i></div>
    <div class="ends"><span>← 빠름</span><span>느림 →</span></div>
    <p class="note">이 나라 실측 범위 ${fmt(s.min, 1)} ~ ${fmt(s.max, 1)} ms${mid ? ' · 진한 구간은 가운데 절반' : ''}</p></div>`;
}

function showJudge(event) {
  event.preventDefault();
  const parsed = parsePing($('ping').value), out = $('r2');
  $('ping').setAttribute('aria-invalid', String(!!parsed.error));
  if (parsed.error) { out.innerHTML = `<p class="verdict bad">${parsed.error}</p>`; return; }
  const r = judge(DATA[$('c2').value], parsed.value);
  const [tone, title] = VERDICT[r.kind];
  out.innerHTML = `<p class="verdict ${tone}">${title}</p>
    ${r.kind === 'impossible' ? '' : gauge(r)}
    <p>입력값 ${fmt(r.ping, 1)} ms는 빛의 하한의 ${fmt(r.ratio, 2)}배입니다. 전 세계 중앙값은 3.08배입니다.</p>
    <p>${advice(r)}</p>`;
}

function showCompare() {
  const a = $('c3').value, b = $('c4').value, out = $('r3');
  if (a === b) { out.innerHTML = '<p class="verdict info">서로 다른 두 나라를 골라 주세요.</p>'; return; }
  const sa = summarize(DATA[a]), sb = summarize(DATA[b]);
  const [nearC, near, farC, far] = sa.km <= sb.km ? [a, sa, b, sb] : [b, sb, a, sa];
  const reversed = far.ms < near.ms;
  const max = Math.max(sa.ms, sb.ms);
  const bar = (c, s) => `<div class="bar"><span>${nameOf(c)} · ${fmt(s.km)} km</span><div class="rail"><i style="width:${s.ms / max * 100}%"></i></div><b>${fmt(s.ms, 1)} ms</b></div>`;
  out.innerHTML = bar(nearC, near) + bar(farC, far) +
    `<p class="verdict ${reversed ? 'warn' : 'info'}">${reversed
      ? `${nameOf(farC)}이(가) 더 먼데도 더 빠릅니다`
      : '이 두 나라는 가까운 쪽이 더 빠르거나 같습니다'}</p>
    <p class="note">${reversed ? '' : '두 나라만의 결과입니다. '}전체 1,013곳에서는 거리 순서와 지연 순서가 거의 관계없었습니다(ρ = 0.076).${Math.min(sa.n, sb.n) < SMALL_N ? ' 측정 지점이 5곳 미만인 나라가 있어 참고만 하세요.' : ''}</p>`;
}

fill($('c1'), 'DE'); fill($('c2'), 'DE'); fill($('c3'), 'DE'); fill($('c4'), 'US');
$('c1').addEventListener('change', showCountry);
$('judge').addEventListener('submit', showJudge);
$('c3').addEventListener('change', showCompare);
$('c4').addEventListener('change', showCompare);
showCountry(); showCompare();
