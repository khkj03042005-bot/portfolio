const $ = id => document.getElementById(id);
const names = new Intl.DisplayNames(['ko'], { type: 'region' });
const nameOf = code => { try { return names.of(code) || code; } catch { return code; } };
const fmt = (v, d = 0) => v.toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d });
const codes = Object.keys(DATA).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ko'));

function fill(select, initial) {
  for (const c of codes) select.add(new Option(`${nameOf(c)} (${c}, ${DATA[c].length}곳)`, c));
  select.value = initial;
}

// 측정 지점 하나를 점 하나로 그린다. 위아래 위치는 겹침을 줄이려는 것일 뿐 값이 아니다.
function strip(code, lo, hi, me) {
  const s = summarize(DATA[code]), span = hi - lo || 1;
  const x = v => 8 + (v - lo) / span * 304;
  const dots = DATA[code].map((r, i) => `<circle class="dot" cx="${x(r[1]).toFixed(1)}" cy="${34 + ((i * 7) % 11 - 5) * 2.4}" r="3"/>`).join('');
  const half = s.n < SMALL_N ? '' : `<rect class="half" x="${x(s.q25)}" y="18" width="${x(s.q75) - x(s.q25)}" height="32" rx="4"/>`;
  let mine = '';
  if (me !== undefined) {
    const mx = x(me), anchor = mx < 50 ? 'start' : mx > 270 ? 'end' : 'middle';
    mine = `<circle class="me" cx="${mx}" cy="34" r="7"/><text class="metext" x="${mx}" y="12" text-anchor="${anchor}">내 값 ${fmt(me, 1)}</text>`;
  }
  return `<svg class="strip" viewBox="0 0 320 68" role="img" aria-label="${nameOf(code)} 측정 지점 ${s.n}곳의 지연 분포">${half}${dots}${mine}
    <text x="0" y="65">${fmt(lo)} ms</text><text x="320" y="65" text-anchor="end">${fmt(hi)} ms</text></svg>`;
}

function showCountry() {
  const code = $('c1').value, s = summarize(DATA[code]);
  const rows = [
    ['빛의 하한', `${fmt(s.floor, 1)} ms`],
    ['하한 대비', `${fmt(s.ratio, 2)}배`],
    ['서울까지 거리(중앙값)', `${fmt(s.km)} km`],
  ];
  $('r1').innerHTML = `<p class="big">${fmt(s.ms, 1)} ms</p><p class="note">실측 최소 지연(중앙값) · 점 하나가 측정 지점 하나</p>
    ${strip(code, s.min, s.max)}
    <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
    <p class="note">측정 지점 ${s.n}곳, 범위 ${fmt(s.min, 1)} ~ ${fmt(s.max, 1)} ms${s.n < SMALL_N ? ' · 지점이 적어 참고만 하세요.' : ''}</p>`;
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

function showJudge(event) {
  event.preventDefault();
  const parsed = parsePing($('ping').value), out = $('r2');
  $('ping').setAttribute('aria-invalid', String(!!parsed.error));
  if (parsed.error) { out.innerHTML = `<div class="result bad"><p class="verdict">${parsed.error}</p></div>`; return; }
  const code = $('c2').value, r = judge(DATA[code], parsed.value), s = r.stats;
  const [tone, title] = VERDICT[r.kind];
  const graph = r.kind === 'impossible' ? '' : strip(code, Math.min(s.min, r.ping), Math.max(s.max, r.ping), r.ping)
    + `<p class="note">점 하나가 측정 지점 하나${s.n < SMALL_N ? '' : ' · 옅은 칸은 가운데 절반'} · 왼쪽일수록 빠름</p>`;
  out.innerHTML = `<div class="result ${tone}"><p class="verdict">${title}</p><p>${advice(r)}</p></div>
    ${graph}
    <p class="note">입력값은 빛의 하한의 ${fmt(r.ratio, 2)}배입니다(전 세계 중앙값 3.08배).</p>`;
}

function showCompare() {
  const a = $('c3').value, b = $('c4').value, out = $('r3');
  if (a === b) { out.innerHTML = '<p class="verdict info">서로 다른 두 나라를 골라 주세요.</p>'; return; }
  const sa = summarize(DATA[a]), sb = summarize(DATA[b]);
  const [nearC, near, farC, far] = sa.km <= sb.km ? [a, sa, b, sb] : [b, sb, a, sa];
  const reversed = far.ms < near.ms;
  const lo = Math.min(sa.min, sb.min), hi = Math.max(sa.max, sb.max);
  const row = (c, s) => `<div class="who"><span><b>${nameOf(c)}</b> · ${fmt(s.km)} km</span><b>${fmt(s.ms, 1)} ms</b></div>${strip(c, lo, hi)}`;
  out.innerHTML = row(nearC, near) + row(farC, far) +
    `<p class="verdict ${reversed ? 'warn' : 'info'}">${reversed
      ? `${nameOf(farC)}이(가) 더 먼데도 더 빠릅니다`
      : '이 두 나라는 가까운 쪽이 더 빠르거나 같습니다'}</p>
    <p class="note">${reversed ? '' : '두 나라만의 결과입니다. '}전체 1,013곳에서는 거리 순서와 지연 순서가 거의 관계없었습니다(ρ = 0.076).${Math.min(sa.n, sb.n) < SMALL_N ? ' 측정 지점이 5곳 미만인 나라가 있어 참고만 하세요.' : ''}</p>`;
}

// 각 탭의 '알아둘 것' 아래쪽을 고른 나라에 맞게 채운다.
function showNotes(listId, codes) {
  $(listId).innerHTML = [...new Set(codes)].map(c =>
    `<p><b>${nameOf(c)}</b></p><ul>${countryNotes(c, DATA[c]).map(n => `<li>${n}</li>`).join('')}</ul>`).join('');
}
const refreshNotes = () => {
  showNotes('n1', [$('c1').value]);
  showNotes('n2', [$('c2').value]);
  showNotes('n3', [$('c3').value, $('c4').value]);
};

const tabs = [...document.querySelectorAll('[role=tab]')];
for (const tab of tabs) tab.addEventListener('click', () => {
  for (const t of tabs) {
    t.setAttribute('aria-selected', String(t === tab));
    $(t.getAttribute('aria-controls')).hidden = t !== tab;
  }
});

fill($('c1'), 'DE'); fill($('c2'), 'DE'); fill($('c3'), 'DE'); fill($('c4'), 'US');
$('c1').addEventListener('change', showCountry);
$('judge').addEventListener('submit', showJudge);
$('c3').addEventListener('change', showCompare);
$('c4').addEventListener('change', showCompare);
for (const id of ['c1', 'c2', 'c3', 'c4']) $(id).addEventListener('change', refreshNotes);
// 판정할 나라를 바꾸면 이전 나라의 결과는 지운다.
$('c2').addEventListener('change', () => { $('r2').innerHTML = ''; });
showCountry(); showCompare(); refreshNotes();
