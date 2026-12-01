(() => {
'use strict';

/* ---------- Bộ quét FAP (chạy trên trang fap.fpt.edu.vn qua dấu trang "Lấy TKB") ----------
   Lưu ý khi sửa hàm này: nó được chuyển thành chuỗi để làm bookmarklet, nên
   không dùng biến bên ngoài, không dùng ký tự phần trăm, và kết thúc mỗi lệnh bằng dấu chấm phẩy. */
const SCRAPER = async function (APP) {
  if (location.hostname !== 'fap.fpt.edu.vn') { alert('Hãy mở FAP (fap.fpt.edu.vn), đăng nhập, rồi bấm lại "Lấy TKB".'); location.href = 'https://fap.fpt.edu.vn/WeeklyTimetable'; return; }
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;left:0;right:0;margin:0 auto;width:fit-content;top:16px;background:#111;color:#fff;font:600 14px/1.4 monospace;padding:10px 16px;border-radius:4px;box-shadow:0 0 0 4px #eee;max-width:90vw';
  document.body.appendChild(box);
  const say = s => { box.textContent = '[TKB] ' + s; };
  const tx = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
  const day = t => new Date(t).toISOString().slice(0, 10);
  const now = Date.now() + 7 * 36e5;
  const back = [6, 0, 1, 2, 3, 4, 5][new Date(now).getUTCDay()];
  const mon0 = Date.parse(day(now) + 'T00:00:00Z') - back * 864e5;
  const items = [];
  let empty = 0; let weeks = 0; let auth = true;
  for (let k = -2; k <= 20; k++) {
    const mon = day(mon0 + k * 7 * 864e5);
    say('Đang quét tuần ' + mon.slice(8) + '/' + mon.slice(5, 7) + ' …');
    let doc;
    try { const res = await fetch('/WeeklyTimetable/WeekPartial?referenceDate=' + mon, { credentials: 'include' }); doc = new DOMParser().parseFromString(await res.text(), 'text/html'); } catch (e) { auth = false; break; }
    const t = doc.querySelector('table');
    if (!t) { if (!/chưa có lịch/i.test(tx(doc.body))) { auth = false; break; } if (k > 0 && ++empty >= 4) { break; } continue; }
    empty = 0; weeks++;
    [...t.querySelectorAll('tr')].slice(1).forEach(tr => {
      const c = [...tr.children]; const slot = parseInt(tx(c[0])) || 0;
      c.slice(1).forEach((td, i) => {
        const d = day(Date.parse(mon + 'T00:00:00Z') + i * 864e5);
        let boxes = [...td.querySelectorAll(':scope > div')].filter(b => b.querySelector('[title="Lớp học"]'));
        if (!boxes.length && td.querySelector('[title="Lớp học"]')) { boxes = [td]; }
        boxes.forEach(b => {
          const q = s => tx(b.querySelector('[title="' + s + '"]'));
          const tm = q('Giờ bắt đầu - Giờ kết thúc').match(/(\d{1,2})h(\d{2})\s*-\s*(\d{1,2})h(\d{2})/);
          if (!tm) { return; }
          const cg = q('Lớp học').split(' - '); const v = s => s === '-' ? '' : s;
          items.push({ d: d, s: slot, x: /thi/i.test(q('Loại lịch')) ? 1 : 0, c: cg[0], g: cg.slice(1).join(' - '), a: tm[1].padStart(2, '0') + ':' + tm[2], b: tm[3].padStart(2, '0') + ':' + tm[4], m: /online/i.test(q('Học online')) ? 'Online' : 'Offline', r: v(q('Phòng')), l: v(q('Giảng viên')), at: q('Điểm danh') });
        });
      });
    });
  }
  if (!auth) { say('Chưa đăng nhập FAP hoặc phiên đã hết hạn. Đăng nhập rồi bấm lại "Lấy TKB".'); setTimeout(() => box.remove(), 7000); return; }
  if (!items.length) { say('Không thấy lịch nào trong các tuần gần đây.'); setTimeout(() => box.remove(), 7000); return; }
  const user = {};
  const idEl = [...document.querySelectorAll('body *')].find(e => !e.children.length && /^[A-Z]{2}\d{6}$/.test(e.textContent.trim()));
  if (idEl) { user.id = idEl.textContent.trim(); if (idEl.previousElementSibling) { user.name = tx(idEl.previousElementSibling); } }
  const data = { v: 1, at: Date.now(), weeks: weeks, user: user, items: items };
  const enc = btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  say('Đã lấy ' + items.length + ' buổi trong ' + weeks + ' tuần. Đang mở app…');
  location.href = APP + '#import=' + enc;
};

/* ---------- Dữ liệu ---------- */
const STORE = 'tkb.fap.v1';
const NAME = { HCM202: 'Tư tưởng Hồ Chí Minh', VNR202: 'Lịch sử Đảng Cộng sản Việt Nam', EXE201: 'Experiential Entrepreneurship 2', EXE101: 'Experiential Entrepreneurship 1', MLN122: 'Kinh tế chính trị Mác–Lênin', MLN111: 'Triết học Mác–Lênin', MLN131: 'Chủ nghĩa xã hội khoa học', REL301m: 'Reinforcement Learning' };
const APP = location.origin + location.pathname.replace(/index\.html$/, '');
const $ = id => document.getElementById(id);

const load = () => { try { const j = JSON.parse(localStorage.getItem(STORE)); if (valid(j)) return j; } catch (e) {} return null; };
const save = d => { try { localStorage.setItem(STORE, JSON.stringify(d)); return true; } catch (e) { return false; } };
const valid = d => !!d && d.v === 1 && Array.isArray(d.items) && d.items.every(i => i && /^\d{4}-\d{2}-\d{2}$/.test(i.d) && /^\d{2}:\d{2}$/.test(i.a) && /^\d{2}:\d{2}$/.test(i.b) && typeof i.c === 'string');
const decode = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return JSON.parse(decodeURIComponent(escape(atob(s)))); };

let DATA = load();
let R = [], WEEKS = [];

const T = (d, h) => new Date(d + 'T' + h + ':00+07:00').getTime();
const DN = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const SN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const U = s => new Date(s + 'T00:00:00Z');
const iso = t => new Date(t).toISOString().slice(0, 10);
const plus = (s, n) => iso(U(s).getTime() + n * 864e5);
const dm = s => s.slice(8) + '/' + s.slice(5, 7);
const today = () => iso(Date.now() + 7 * 36e5);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const monOf = s => plus(s, -((U(s).getUTCDay() + 6) % 7));
const curWeek = () => monOf(today());
const p2 = v => String(v).padStart(2, '0');
const fmtAt = t => { const d = new Date(t + 7 * 36e5); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ' ' + p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); };

let sel, selDay = null, selItem = null, nextItem = null;

function build() {
  const items = DATA ? DATA.items : [];
  R = items.map(i => ({ d: i.d, s: +i.s || 0, x: i.x ? 1 : 0, c: String(i.c), g: String(i.g || ''), a: i.a, b: i.b, m: i.m === 'Online' ? 'Online' : 'Offline', r: String(i.r || ''), l: String(i.l || ''), at: String(i.at || '') }));
  R.forEach(r => { r.t0 = T(r.d, r.a); r.t1 = T(r.d, r.b); });
  R.sort((p, q) => p.t0 - q.t0 || p.x - q.x);
  R.forEach((r, i) => r.i = i);
  WEEKS = [...new Set(R.map(r => monOf(r.d)))].sort();
  if (!WEEKS.length) WEEKS = [curWeek()];
  const m = curWeek();
  sel = WEEKS.includes(m) ? m : (m < WEEKS[0] ? WEEKS[0] : (m > WEEKS[WEEKS.length - 1] ? WEEKS[WEEKS.length - 1] : WEEKS.find(w => w > m)));
  selDay = null; selItem = null; $('det').hidden = true;
}

const rel = d => { const t = today(); if (d === t) return 'Hôm nay'; if (d === plus(t, 1)) return 'Ngày mai'; return DN[U(d).getUTCDay()] + ' ' + dm(d); };
const room = r => r.r ? r.r : 'Chưa xếp';
const rm = r => !r.r ? 'Chưa xếp phòng' : /^P\./.test(r.r) ? r.r : 'P.' + r.r;
const kind = r => r.x ? 'Lịch thi' : r.m === 'Online' ? 'Học online' : 'Học offline';
const cls = r => r.x ? 'ex' : r.m === 'Online' ? 'on' : '';
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1e3)); return p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s % 3600 / 60)) + ':' + p2(s % 60); };
const cdown = ms => ms >= 48 * 36e5 ? Math.floor(ms / 864e5) + ' NGÀY ' + p2(Math.floor(ms % 864e5 / 36e5)) + ' GIỜ' : hms(ms);

/* ---------- Trang trí ---------- */
(() => {
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  document.querySelectorAll('.pix').forEach(p => { p.innerHTML = Array.from({ length: 28 }, () => { const v = rnd(); return '<i style="background:' + (v < .25 ? 'transparent' : 'color-mix(in srgb,var(--bd) ' + Math.round(30 + v * 55) + '%,transparent)') + '"></i>'; }).join(''); });
  document.querySelectorAll('.tgt').forEach(t => { t.innerHTML = Array.from({ length: 7 }, (_, k) => '<svg width="40" height="40" viewBox="0 0 40 40"><g fill="none" stroke="var(--bd)" stroke-width="1.3"><circle cx="20" cy="20" r="15"/>' + (k % 3 === 1 ? '<path d="M9 31L31 9"/>' : '') + (k % 3 === 2 ? '<path d="M2 20h36M20 2v36"/>' : '') + '</g><circle cx="20" cy="20" r="' + (k === 3 ? 9 : 7) + '" fill="var(--deco)"/></svg>').join(''); });
  const tk = []; for (let a = 0; a < 360; a += 6) { const r = a % 30 ? 272 : 262, x = Math.cos(a * Math.PI / 180), y = Math.sin(a * Math.PI / 180); tk.push('<line x1="' + (550 + x * r) + '" y1="' + (550 + y * r) + '" x2="' + (550 + x * 282) + '" y2="' + (550 + y * 282) + '"/>'); } $('ticks').innerHTML = tk.join('');
  const rt = []; for (let a = 0; a < 360; a += 15) { if (a % 90 === 0) continue; const x = Math.cos(a * Math.PI / 180), y = Math.sin(a * Math.PI / 180); rt.push('<line x1="' + (130 + x * 108) + '" y1="' + (130 + y * 108) + '" x2="' + (130 + x * 116) + '" y2="' + (130 + y * 116) + '"/>'); } $('rticks').innerHTML = rt.join('');
})();

/* ---------- Header ---------- */
function renderHeader() {
  const u = (DATA && DATA.user) || {};
  const nm = (u.name || '').trim().split(/\s+/).pop();
  $('meName').textContent = nm ? nm.toUpperCase() : 'SINH VIÊN';
  $('meId').textContent = u.id || '— — —';
  $('syncLine').textContent = DATA ? 'SYNC ' + fmtAt(DATA.at) + ' · UTC+7' : 'SYNC — chưa có dữ liệu';
  const term = R.map(r => (r.g.match(/_(SP|SU|FA)(\d{2})/) || [])[0]).find(Boolean);
  $('termTag').textContent = term ? term.slice(1) : 'FAP';
  const stale = !DATA || Date.now() - DATA.at > 3 * 864e5;
  $('updBtn').classList.toggle('stale', stale);
  const last = R.length ? R[R.length - 1].d : null;
  $('footNote').textContent = DATA ? 'Lấy từ FAP lúc ' + fmtAt(DATA.at) + (last ? '. Lịch trên FAP có đến ' + dm(last) + '.' : '.') + (SETS && SETS.code ? ' Đồng bộ mã hóa giữa các thiết bị của bạn.' : ' Dữ liệu chỉ lưu trong trình duyệt này.') : 'Chưa có dữ liệu. Bấm "Cập nhật" để lấy lịch từ FAP.';
}

/* ---------- Buổi tiếp theo ---------- */
function renderNext() {
  const n = Date.now(); const up = R.filter(r => r.t1 > n);
  if (!up.length) {
    nextItem = null;
    setSleep(true); setBar(0);
    $('nFacts').innerHTML = ''; $('nThen').innerHTML = '';
    if (!DATA) {
      $('nTab').innerHTML = 'CHƯA CÓ DỮ LIỆU <span>///</span>'; $('nCode').textContent = 'NO DATA'; $('nName').textContent = 'Thiết bị này chưa có thời khóa biểu.';
      $('nThen').innerHTML = '<div class="nempty"><p>Bấm cập nhật, đăng nhập FAP, rồi bấm "Lấy TKB". App sẽ tự quét các tuần có lịch.</p><div class="bmrow"><button class="hbtn pri" data-upd="fap">⟳ Cập nhật từ FAP</button><button class="hbtn" data-upd="move">⇄ Nhận từ máy khác</button></div></div>';
    } else {
      $('nTab').innerHTML = 'HẾT LỊCH ĐÃ LƯU <span>///</span>'; $('nCode').textContent = 'STANDBY'; $('nName').textContent = 'Không còn buổi nào sau ' + dm(R[R.length - 1].d) + '. Cập nhật để xem lịch mới.';
    }
    return;
  }
  setSleep(false);
  const r = nextItem = up[0]; const live = r.t0 <= n;
  $('nTab').innerHTML = (live ? 'ĐANG DIỄN RA' : r.x ? 'LỊCH THI TIẾP THEO' : 'BUỔI HỌC TIẾP THEO') + ' <span>///</span>';
  $('nCode').textContent = r.c;
  $('nName').textContent = r.x ? 'Thi ' + (NAME[r.c] || r.c) : (NAME[r.c] || r.g);
  $('nFacts').innerHTML = '<div><small>' + esc(rel(r.d)) + '</small><b>' + r.a + ' – ' + r.b + '</b></div><div><small>Phòng</small><b>' + esc(room(r)) + '</b></div><div><small>' + (r.x ? 'Hình thức' : 'Giảng viên') + '</small><b>' + esc(r.x ? r.m : (r.l || '—')) + '</b></div><div class="cnt"><small id="cLab"></small><b id="cVal"></b></div>';
  const then = up.slice(1, 3);
  const sn = seenAt(r);
  $('nThen').innerHTML = (sn ? '<span class="gpsline"><i></i>Đã tới trường lúc ' + hm(sn) + '</span>' : '') + (then.length ? '<span class="px">SAU ĐÓ</span>' + then.map(q => '<span>' + esc(rel(q.d)) + ' · ' + q.a + ' <b>' + esc(q.c) + '</b>' + (q.x ? ' (thi)' : '') + '</span>').join('') : '');
  tick();
}
/* Chỉ ghi vào DOM khi giá trị thật sự đổi, tránh vẽ lại không cần thiết */
const setText = (el, v) => { if (el.textContent !== v) el.textContent = v; };
let barVal = -1;
const setBar = v => { v = Math.round(v * 100) / 100; if (v !== barVal) { barVal = v; $('nBar').style.transform = 'scaleX(' + v + ')'; } };
function tick() {
  if (!nextItem) return; const n = Date.now(), r = nextItem;
  if (n >= r.t1) { renderAll(); return; }
  const live = r.t0 <= n; const lab = $('cLab'), val = $('cVal'); if (!lab) return;
  setText(lab, live ? 'Còn lại' : 'Bắt đầu sau'); setText(val, cdown(live ? r.t1 - n : r.t0 - n));
  const p = live ? (n - r.t0) / (r.t1 - r.t0) : 1 - Math.min(1, (r.t0 - n) / (12 * 36e5));
  setBar(Math.max(.04, p));
}

/* ---------- Chọn tuần ---------- */
function renderWeekbar() {
  const k = WEEKS.indexOf(sel), cw = curWeek();
  const st = Math.max(0, Math.min(k - 1, WEEKS.length - 4)); const win = WEEKS.slice(st, st + 4);
  $('ctrl').innerHTML = '<button class="arr" data-s="-1" aria-label="Tuần trước"' + (k <= 0 ? ' disabled' : '') + '>‹</button>' + win.map(w => '<button data-w="' + w + '" aria-pressed="' + (w === sel) + '"' + (w === cw ? ' class="cur" title="Tuần hiện tại"' : '') + '>' + dm(w) + '</button>').join('') + '<button class="arr" data-s="1" aria-label="Tuần sau"' + (k >= WEEKS.length - 1 ? ' disabled' : '') + '>›</button>';
  $('wdots').innerHTML = win.map(w => '<button data-w="' + w + '" aria-pressed="' + (w === sel) + '" aria-label="Tuần ' + dm(w) + '" title="Tuần ' + dm(w) + '"></button>').join('');
  $('wTitle').textContent = 'TUẦN ' + dm(sel) + ' – ' + dm(plus(sel, 6));
}
const go = w => { if (!WEEKS.includes(w)) return; sel = w; selDay = null; renderAll(); };

/* ---------- Lịch tuần (desktop / tablet) ---------- */
const H0 = 6.5, H1 = 20, SP = H1 - H0;
const hr = t => { const d = new Date(t + 7 * 36e5); return d.getUTCHours() + d.getUTCMinutes() / 60; };
function renderCal() {
  const n = Date.now(), td = today();
  let h = '<div class="corner mono">GMT+7</div>';
  for (let i = 0; i < 7; i++) { const d = plus(sel, i); h += '<div class="dh' + (d === td ? ' today' : '') + '">' + SN[U(d).getUTCDay()] + '<b>' + d.slice(8) + '</b></div>'; }
  $('cHead').innerHTML = h;
  let b = '<div class="axis">' + [7, 9, 11, 13, 15, 17, 19].map(x => '<i style="top:' + ((x - H0) / SP * 100) + '%">' + p2(x) + 'h</i>').join('') + '</div>';
  for (let i = 0; i < 7; i++) {
    const d = plus(sel, i); const its = R.filter(r => r.d === d);
    its.forEach((r, k) => { r.lane = 0; its.slice(0, k).forEach(p => { if (p.t1 > r.t0 && p.lane === r.lane) r.lane++; }); });
    const ln = Math.max(1, ...its.map(r => r.lane + 1));
    let c = its.map(r => {
      const top = Math.max(0, (hr(r.t0) - H0) / SP * 100), ht = (r.t1 - r.t0) / 36e5 / SP * 100, w = 100 / ln;
      return '<button class="cell ' + cls(r) + (r.t1 < n ? ' past' : '') + (selItem === r ? ' sel' : '') + (seenAt(r) ? ' seen' : '') + '" data-i="' + r.i + '" title="' + esc(r.c + ' · ' + kind(r) + ' · ' + r.a + '–' + r.b + ' · Phòng ' + room(r) + (seenAt(r) ? ' · Đã tới trường ' + hm(seenAt(r)) : '')) + '" style="top:calc(' + top + '% + 2px);height:calc(' + ht + '% - 4px);left:calc(' + (r.lane * w) + '% + 5px);width:calc(' + w + '% - 10px)"><b>' + (r.x ? '▲ ' : '') + esc(r.c) + '</b><small>' + r.a + '–' + r.b + '</small><small>' + esc(rm(r)) + '</small></button>';
    }).join('');
    if (d === td) { const x = hr(n); if (x > H0 && x < H1) c += '<div class="nowl" style="top:' + ((x - H0) / SP * 100) + '%"></div>'; }
    b += '<div class="col' + (d === td ? ' today' : '') + '">' + c + '</div>';
  }
  $('cBody').innerHTML = b;
}

/* ---------- Lịch theo ngày (điện thoại) ---------- */
function renderMob() {
  const n = Date.now(), td = today(), end = plus(sel, 6);
  if (!selDay || selDay < sel || selDay > end) { const its = R.filter(r => r.d >= sel && r.d <= end); selDay = (td >= sel && td <= end) ? td : (its[0] ? its[0].d : sel); }
  let h = '';
  for (let i = 0; i < 7; i++) {
    const d = plus(sel, i); const c = R.filter(r => r.d === d);
    h += '<button data-d="' + d + '" aria-pressed="' + (d === selDay) + '" class="' + (d === td ? 'today' : '') + '" aria-label="' + esc(DN[U(d).getUTCDay()] + ' ' + dm(d) + ', ' + c.length + ' mục') + '">' + SN[U(d).getUTCDay()] + '<b>' + d.slice(8) + '</b><em>' + c.map(r => r.x ? '■' : '•').join('') + '</em></button>';
  }
  $('dStrip').innerHTML = h;
  const ds = R.filter(r => r.d === selDay);
  $('dLab').innerHTML = '<span>' + esc((selDay === td ? 'HÔM NAY · ' : '') + DN[U(selDay).getUTCDay()].toUpperCase() + ' ' + dm(selDay)) + '</span><span>' + ds.length + ' MỤC</span>';
  $('dList').innerHTML = ds.length ? ds.map(r => {
    const st = r.t1 < n ? ' past' : ''; const live = r.t0 <= n && r.t1 > n;
    return '<div class="lrow"><div class="tm"><b>' + r.a + '</b><small>' + r.b + '</small></div><button class="lmod ' + cls(r) + st + '" data-i="' + r.i + '"><b>' + esc(r.c) + '</b><span class="g">' + esc(r.g) + '</span>' + (NAME[r.c] ? '<span class="n">' + esc(NAME[r.c]) + '</span>' : '') + '<span class="m">' + esc(['Phòng ' + room(r), r.l, 'Slot ' + r.s].filter(Boolean).join(' · ')) + '</span>' +
      (r.x ? '<span class="chip">LỊCH THI</span>' : '') + (r.m === 'Online' ? '<span class="chip">ONLINE</span>' : '') + (r.at ? '<span class="chip">' + esc(r.at.toUpperCase()) + '</span>' : '') + (seenAt(r) ? '<span class="chip gps">◉ TỚI TRƯỜNG ' + hm(seenAt(r)) + '</span>' : '') + (live ? '<span class="chip">ĐANG DIỄN RA</span>' : '') + '</button></div>';
  }).join('') : '<div class="empty"><span class="px">NO SESSION</span><br>' + (DATA ? 'Không có lịch trong ngày này.' : 'Chưa có dữ liệu. Bấm "Cập nhật" ở trên.') + '</div>';
}

/* ---------- Status bar ---------- */
function renderStatus() {
  const end = plus(sel, 6); const its = R.filter(r => r.d >= sel && r.d <= end);
  const cl = its.filter(r => !r.x), ex = its.length - cl.length, on = cl.filter(r => r.m === 'Online').length;
  const hrs = cl.reduce((s, r) => s + (r.t1 - r.t0) / 36e5, 0);
  const att = cl.filter(r => r.at).length;
  const seen = its.filter(r => seenAt(r)).length;
  $('sBar').innerHTML = '<span><b>' + p2(cl.length) + '</b>buổi học</span><span><b>' + p2(ex) + '</b>lịch thi</span><span><b>' + (Math.round(hrs * 10) / 10).toString().replace('.', ',') + '</b>giờ</span>' + (on ? '<span><b>' + p2(on) + '</b>online</span>' : '') + (att ? '<span><b>' + p2(att) + '</b>có mặt</span>' : '') + (seen ? '<span><b>' + p2(seen) + '</b>tới trường</span>' : '');
}

/* ---------- Chi tiết ---------- */
function openDet(r) {
  selItem = r;
  $('detB').innerHTML = '<div class="dc">' + esc(r.c) + '</div><div class="dn">' + esc(r.x ? 'Thi ' + (NAME[r.c] || r.c) : (NAME[r.c] || '')) + '</div><dl>' +
    [['Loại', kind(r)], ['Ngày', DN[U(r.d).getUTCDay()] + ' ' + dm(r.d)], ['Giờ', r.a + ' – ' + r.b], ['Slot', String(r.s)], ['Phòng', room(r)], ['Giảng viên', r.l || '—'], ['Lớp', r.g || '—'], ['Điểm danh FAP', r.at || '—'], ['Ở trường (GPS)', r.m === 'Online' ? 'Học online' : seenAt(r) ? 'Có, lúc ' + hm(seenAt(r)) : 'Chưa ghi nhận']].map(x => '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl>';
  $('det').hidden = false; if (!phoneMQ.matches) renderCal();
}
$('detX').onclick = () => { $('det').hidden = true; selItem = null; if (!phoneMQ.matches) renderCal(); };

/* ---------- Cập nhật từ FAP ---------- */
const scraperSrc = '(' + SCRAPER.toString() + ')(' + JSON.stringify(APP) + ');';
const bmHref = 'javascript:' + encodeURIComponent(scraperSrc);
const bmCopy = 'javascript:' + scraperSrc.replace(/\n\s*/g, ' ');
$('bmLink').href = bmHref;
$('bmLink').addEventListener('click', e => { e.preventDefault(); toast('Kéo nút này lên thanh dấu trang, rồi bấm nó khi đang ở trang FAP.'); });
$('bmText').value = bmCopy;
$('bmText').addEventListener('focus', e => e.target.select());
const dlg = $('upd');

async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch (e) {}
  try {
    const t = document.createElement('textarea'); t.value = txt; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.opacity = '0';
    (dlg.open ? dlg : document.body).appendChild(t); t.select(); t.setSelectionRange(0, txt.length);
    const ok = document.execCommand('copy'); t.remove(); return ok;
  } catch (e) { return false; }
}
$('bmCopy').onclick = async () => {
  if (await copyText(bmCopy)) { $('copyOk').hidden = false; toast('Đã sao chép mã. Giờ tạo dấu trang LayTKB trong Chrome và dán vào ô URL.'); }
  else { $('bmText').closest('details').open = true; $('bmText').focus(); toast('Không sao chép tự động được. Giữ vào ô mã bên dưới để chọn tất cả rồi sao chép.'); }
};

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const showTab = t => {
  $('tabFap').setAttribute('aria-selected', String(t === 'fap')); $('tabMove').setAttribute('aria-selected', String(t === 'move'));
  $('paneFap').hidden = t !== 'fap'; $('paneMove').hidden = t !== 'move';
  if (t === 'move') renderMove();
};
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
const openUpd = (tab) => { $('pwaNote').hidden = !standalone(); $('copyOk').hidden = true; showTab(tab === 'move' ? 'move' : 'fap'); if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', ''); };
$('updBtn').onclick = () => { openUpd(); if (!navigator.onLine) toast('Đang offline. Xem lịch vẫn được, nhưng cần mạng để lấy lịch mới từ FAP.'); };
$('updX').onclick = () => dlg.close ? dlg.close() : dlg.removeAttribute('open');

/* ---------- Chuyển dữ liệu giữa các máy (link / QR, nén) ---------- */
const b64u = bytes => { let bin = ''; bytes.forEach(x => { bin += String.fromCharCode(x); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), ch => ch.charCodeAt(0)); };
const canZip = typeof CompressionStream === 'function';
async function pack(d, fromDate) {
  const items = d.items.filter(i => !fromDate || i.d >= fromDate);
  const c = [2, d.at, (d.user && d.user.id) || '', (d.user && d.user.name) || '', d.weeks || 0, items.map(i => [i.d, i.s, i.x ? 1 : 0, i.c, i.g || '', i.a, i.b, i.m === 'Online' ? 1 : 0, i.r || '', i.l || '', i.at || ''])];
  const raw = new TextEncoder().encode(JSON.stringify(c));
  const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  return 'z.' + b64u(z);
}
async function unpack(s) {
  const txt = await new Response(new Blob([unb64u(s.slice(2))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  const c = JSON.parse(txt);
  if (!Array.isArray(c) || c[0] !== 2 || !Array.isArray(c[5])) throw new Error('format');
  return { v: 1, at: c[1], user: { id: c[2], name: c[3] }, weeks: c[4], items: c[5].map(a => ({ d: a[0], s: a[1], x: a[2], c: a[3], g: a[4], a: a[5], b: a[6], m: a[7] ? 'Online' : 'Offline', r: a[8], l: a[9], at: a[10] })) };
}
const decodeAny = s => s.startsWith('z.') ? unpack(s) : Promise.resolve().then(() => decode(s));

let qrLoad = null;
const loadQR = () => qrLoad || (qrLoad = new Promise((res, rej) => { if (window.qrcode) return res(window.qrcode); const sc = document.createElement('script'); sc.src = 'vendor/qrcode.js'; sc.onload = () => res(window.qrcode); sc.onerror = rej; document.head.appendChild(sc); }));
const QR_MAX = 2300;
let moveLink = '';
async function renderMove() {
  const box = $('moveBox');
  if (!DATA) { box.innerHTML = '<div class="empty"><span class="px">NO DATA</span><br>Máy này chưa có lịch. Hãy lấy từ FAP trước, hoặc mở link/QR được chuyển từ máy khác.</div>'; return; }
  if (!canZip) { box.innerHTML = '<div class="empty">Trình duyệt này không hỗ trợ nén dữ liệu. Hãy cập nhật Chrome.</div>'; return; }
  box.innerHTML = '<div class="empty">Đang tạo mã…</div>';
  try {
    moveLink = APP + '#import=' + await pack(DATA);
    let qrLink = moveLink, partial = false;
    if (qrLink.length > QR_MAX) { qrLink = APP + '#import=' + await pack(DATA, plus(curWeek(), -7)); partial = true; }
    let qrHtml = '';
    if (qrLink.length <= QR_MAX) {
      const qrcode = await loadQR(); const q = qrcode(0, 'L'); q.addData(qrLink, 'Byte'); q.make();
      qrHtml = '<div class="qr brk">' + q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Mã QR chứa lịch học' }) + '</div>';
    }
    const n = DATA.items.length;
    box.innerHTML = (qrHtml || '<div class="empty">Lịch quá dài để làm mã QR. Dùng nút gửi link bên cạnh.</div>') +
      '<div class="mv"><b>Quét bằng camera điện thoại</b><p>Mở link hiện ra bằng <b>Chrome</b>. App sẽ tự nhập ' + (partial ? 'lịch từ tuần trước trở đi' : n + ' buổi') + ', lấy lúc ' + esc(fmtAt(DATA.at)) + '.</p>' +
      '<p>Không quét được? Gửi link qua Zalo/Messenger cho chính bạn rồi mở trên điện thoại.</p>' +
      '<div class="bmrow"><button class="hbtn pri" id="mvCopy">Sao chép link</button>' + (navigator.share ? '<button class="hbtn" id="mvShare">Chia sẻ…</button>' : '') + '</div>' +
      '<p class="warn">Link và mã QR này chứa lịch học của bạn. Đừng đăng công khai.</p></div>';
    $('mvCopy').onclick = async () => toast(await copyText(moveLink) ? 'Đã sao chép link chuyển lịch.' : 'Không sao chép được link.');
    if ($('mvShare')) $('mvShare').onclick = async () => { try { await navigator.share({ title: 'Thời khóa biểu FAP', url: moveLink }); } catch (e) {} };
  } catch (e) { box.innerHTML = '<div class="empty">Không tạo được mã chuyển lịch.</div>'; }
}

async function importStr(raw) {
  const s = (raw.includes('#import=') ? raw.split('#import=')[1] : raw).trim();
  if (!s) return false;
  let d; try { d = await decodeAny(s); } catch (e) { toast('Dữ liệu không đọc được. Hãy lấy lại từ FAP hoặc tạo lại link.'); return false; }
  if (!valid(d)) { toast('Dữ liệu không hợp lệ.'); return false; }
  if (DATA && DATA.at > d.at && !confirmOlder(d)) return false;
  const prev = DATA ? DATA.items.length : 0;
  DATA = d; save(d); build(); renderAll(); syncSoon();
  toast('Đã cập nhật ' + d.items.length + ' buổi' + (d.weeks ? ' trong ' + d.weeks + ' tuần' : '') + (prev ? ' (trước đó ' + prev + ')' : '') + '. Lấy lúc ' + fmtAt(d.at) + '.');
  return true;
}
function confirmOlder(d) { return window.confirm('Lịch trong link (' + fmtAt(d.at) + ') cũ hơn lịch đang có (' + fmtAt(DATA.at) + '). Vẫn thay bằng lịch cũ hơn?'); }
$('pasteBtn').onclick = async () => { if (await importStr($('pasteBox').value)) { $('pasteBox').value = ''; dlg.close && dlg.close(); } };

let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4200); }

/* ---------- Sự kiện ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-w],[data-s],[data-i],[data-d],[data-upd]'); if (!b) return;
  if (b.dataset.upd) openUpd(b.dataset.upd);
  else if (b.dataset.w) go(b.dataset.w);
  else if (b.dataset.s) go(WEEKS[WEEKS.indexOf(sel) + Number(b.dataset.s)]);
  else if (b.dataset.i) openDet(R[Number(b.dataset.i)]);
  else if (b.dataset.d) { selDay = b.dataset.d; renderMob(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('det').hidden) $('detX').click(); });
window.addEventListener('storage', e => { if (e.key === STORE) { DATA = load(); build(); renderAll(); } });

let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('installBtn').hidden = false; });
$('installBtn').onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; $('installBtn').hidden = true; };
window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; });

/* ---------- Linh vật mèo-ma ---------- */
const petEl = $('ret'), petBody = $('petBody'), eyesEl = $('eyes'), bubble = $('bubble');
let sleeping = false, mood = '', petIdx = 0, clicks = [], bubbleTimer, moodTimer, blinkTimer;
function setSleep(on) { sleeping = on; $('pet').classList.toggle('sleep', on); if (!mood) eyesEl.classList.toggle('sleep', on); }
function setMood(m, ms) {
  clearTimeout(moodTimer); mood = m;
  eyesEl.classList.remove('happy', 'dizzy', 'sleep', 'blink'); if (m) eyesEl.classList.add(m);
  moodTimer = setTimeout(() => { mood = ''; eyesEl.classList.remove('happy', 'dizzy'); if (sleeping) eyesEl.classList.add('sleep'); }, ms);
}
/* Hoạt ảnh khi bấm dùng Web Animations API: chạy chắc chắn, không phụ thuộc CSS đã lưu cache */
const PET_ANIM = {
  boing: [[{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(0) scale(1.16,.8)', offset: .14 }, { transform: 'translateY(-22px) scale(.88,1.14)', offset: .36 }, { transform: 'translateY(0) scale(1.12,.86)', offset: .58 }, { transform: 'translateY(0) scale(.96,1.05)', offset: .76 }, { transform: 'translateY(0) scale(1,1)' }], 760, 'ease-out'],
  spin: [[{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(200deg) scale(.82)', offset: .5 }, { transform: 'rotate(360deg) scale(1)' }], 1000, 'ease-in-out'],
  shake: [[{ transform: 'rotate(0deg)' }, { transform: 'rotate(-10deg)', offset: .2 }, { transform: 'rotate(9deg)', offset: .4 }, { transform: 'rotate(-6deg)', offset: .6 }, { transform: 'rotate(3deg)', offset: .8 }, { transform: 'rotate(0deg)' }], 520, 'ease-in-out']
};
let petAnim = null;
function play(name) {
  const a = PET_ANIM[name]; if (!a || !petBody.animate) return;
  petBody.style.transformBox = 'fill-box'; petBody.style.transformOrigin = '50% 100%';
  if (petAnim) petAnim.cancel();
  petAnim = petBody.animate(a[0], { duration: a[1], easing: a[2] });
}
function say(text, tag) {
  bubble.innerHTML = '<small>' + esc(tag || 'MEO //') + '</small>' + esc(text); bubble.hidden = false;
  if (bubble.animate) bubble.animate([{ transform: 'scale(.6) translateX(20px)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
  clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 3200);
}
function petLines() {
  const n = Date.now();
  if (!DATA) return ['Chưa có lịch gì hết… bấm Cập nhật cho mình đi!', 'Mình đói dữ liệu quá.', 'Zzz… gọi mình khi có lịch nha.'];
  const L = [];
  const nx = nextItem;
  if (nx) {
    if (nx.t0 <= n) L.push('Đang ' + (nx.x ? 'thi ' : 'học ') + nx.c + ' đó, tập trung nha!');
    else {
      const mins = Math.round((nx.t0 - n) / 6e4);
      if (mins <= 90) L.push('Còn ' + mins + ' phút nữa là ' + (nx.x ? 'thi ' : 'vào ') + nx.c + (nx.r ? ', phòng ' + nx.r : '') + '. Đi thôi!');
      else L.push('Buổi tới: ' + nx.c + ' lúc ' + nx.a + ', ' + rel(nx.d).toLowerCase() + '.');
    }
  } else L.push('Hết lịch đã lưu rồi. Cập nhật để xem lịch mới nha.');
  const td = today(); const left = R.filter(r => r.d === td && r.t1 > n).length;
  L.push(left ? 'Hôm nay còn ' + left + ' buổi nữa.' : 'Hôm nay hết lịch rồi, nghỉ ngơi thôi!');
  const ex = R.find(r => r.x && r.t0 > n);
  if (ex) { const dd = Math.ceil((ex.t0 - n) / 864e5); L.push(dd <= 1 ? 'Sắp thi ' + ex.c + ' rồi đó, ôn bài chưa?' : 'Còn ' + dd + ' ngày nữa thi ' + ex.c + '.'); }
  const tdOff = R.filter(r => r.d === td && r.m !== 'Online');
  const ping = (CHKD.days[td] || [])[0];
  if (ping) L.push('Hôm nay bạn tới trường lúc ' + hm(ping) + ', mình ghi lại rồi nhé.');
  else if (tdOff.length && SETS.gpsOn) L.push('Tới trường thì mở app, mình tự check-in cho.');
  else if (tdOff.length) L.push('Bật check-in GPS trong Thiết lập để mình đánh dấu ngày bạn tới trường.');
  if (SETS.code && SETS.syncSt === 'ok') L.push('Lịch đang đồng bộ giữa các máy của bạn.');
  if (n - DATA.at > 3 * 864e5) L.push('Lịch lấy từ ' + fmtAt(DATA.at).slice(6) + ' rồi, cập nhật lại nha.');
  L.push('Meo~', 'Boo! Có giật mình không?', 'Chạm nhẹ thôi mà.');
  return L;
}
function petTap() {
  const n = Date.now(); clicks = clicks.filter(t => n - t < 2000); clicks.push(n);
  if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
  if (clicks.length >= 5) { clicks = []; play('spin'); setMood('dizzy', 1600); say('Chóng mặt quá… đừng xoay mình nữa!', 'ERROR //'); return; }
  if (sleeping) { play('shake'); setMood('happy', 1400); }
  else { play('boing'); setMood('happy', 1200); }
  const L = petLines(); say(L[petIdx++ % L.length]);
}
petEl.addEventListener('click', petTap);
petEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); petTap(); } });
(function blinkLoop() {
  blinkTimer = setTimeout(() => {
    if (!mood && !sleeping && !document.hidden) { eyesEl.classList.add('blink'); setTimeout(() => eyesEl.classList.remove('blink'), 140); if (Math.random() < .25) setTimeout(() => { eyesEl.classList.add('blink'); setTimeout(() => eyesEl.classList.remove('blink'), 120); }, 260); }
    blinkLoop();
  }, 2500 + Math.random() * 3500);
})();
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || sleeping) return;
  const r = petEl.getBoundingClientRect(); if (!r.width) return;
  const cx = r.left + r.width / 2, cy = r.top + r.height * .45;
  const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (r.width * 1.6))), dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (r.height * 1.6)));
  eyesEl.style.transform = 'translate(' + (dx * 4).toFixed(2) + 'px,' + (dy * 3).toFixed(2) + 'px)';
}, { passive: true });
document.addEventListener('pointerleave', () => { eyesEl.style.transform = ''; });

/* Chỉ dựng phần đang hiển thị: lịch tuần trên laptop/tablet, lịch theo ngày trên điện thoại */
const phoneMQ = matchMedia('(max-width: 759px)');
const renderView = () => { if (phoneMQ.matches) renderMob(); else renderCal(); };
phoneMQ.addEventListener ? phoneMQ.addEventListener('change', renderView) : phoneMQ.addListener(renderView);
function renderAll() { renderHeader(); renderNext(); renderWeekbar(); renderView(); renderStatus(); }

/* ---------- Check-in GPS + đồng bộ thiết bị: dữ liệu ---------- */
const CHK = 'tkb.checkin.v1', SET = 'tkb.settings.v1';
const CAMPUS = { id: 'fpt-hcm', n: 'ĐH FPT TP.HCM', lat: 10.8411276, lng: 106.809883, r: 350 };
const ls = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : f; } catch (e) { return f; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
/* chk: { days: { 'YYYY-MM-DD': [thời điểm ms…] }, places: [{id,n,lat,lng,r}] } — đồng bộ giữa thiết bị */
let CHKD = ls(CHK, { days: {}, places: [] });
if (!CHKD.days) CHKD.days = {}; if (!Array.isArray(CHKD.places)) CHKD.places = [];
/* settings riêng từng máy: bật GPS, mã đồng bộ, trạng thái */
let SETS = ls(SET, {});
const saveChk = () => lsSet(CHK, CHKD);
const saveSets = () => lsSet(SET, SETS);
const places = () => [CAMPUS].concat(CHKD.places);
const hm = t => { const d = new Date(t + 7 * 36e5); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
const dayOf = t => iso(t + 7 * 36e5);

/* Buổi offline được tính "đã tới trường" nếu trong ngày đó có lần GPS ở trường trước khi buổi kết thúc */
function seenAt(r) {
  if (r.m === 'Online') return 0;
  const ps = CHKD.days[r.d]; if (!ps || !ps.length) return 0;
  const ok = ps.filter(t => t <= r.t1); return ok.length ? Math.min(...ok) : 0;
}
function addPing(t) {
  const d = dayOf(t); const arr = CHKD.days[d] || [];
  if (arr.some(x => Math.abs(x - t) < 10 * 6e4)) return false;
  arr.push(t); arr.sort((a, b) => a - b); CHKD.days[d] = arr.slice(0, 12);
  const keep = Object.keys(CHKD.days).sort().slice(-200); const nd = {}; keep.forEach(k => { nd[k] = CHKD.days[k]; }); CHKD.days = nd;
  saveChk(); return true;
}

/* ---------- Check-in GPS ---------- */
const dist = (a, b, c, d) => { const R6 = 6371e3, rad = Math.PI / 180; const x = Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2; return 2 * R6 * Math.asin(Math.sqrt(x)); };
const fmtDist = m => m < 1000 ? Math.round(m) + ' m' : (Math.round(m / 100) / 10).toString().replace('.', ',') + ' km';
let gpsBusy = false;
function getPos() {
  return new Promise((res, rej) => {
    if (!('geolocation' in navigator)) return rej({ code: 9 });
    navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 90000 });
  });
}
async function gpsPermission() { try { return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) { return 'prompt'; } }
/* Có buổi học offline hôm nay chưa được ghi nhận và đang trong khung giờ hợp lý không */
function needCheck() {
  const n = Date.now(), td = today();
  const off = R.filter(r => r.d === td && r.m !== 'Online');
  if (!off.length) return false;
  if (n < off[0].t0 - 90 * 6e4 || n > off[off.length - 1].t1) return false;
  return off.some(r => r.t1 >= n && !seenAt(r));
}
async function checkIn(manual) {
  if (gpsBusy) return;
  gpsBusy = true; SETS.lastTry = Date.now(); saveSets(); renderSet();
  try {
    const p = await getPos();
    const { latitude: la, longitude: lo, accuracy: acc } = p.coords;
    let best = null;
    places().forEach(pl => { const dd = dist(la, lo, pl.lat, pl.lng); if (!best || dd - pl.r < best.d - best.pl.r) best = { pl, d: dd }; });
    const inside = best && best.d <= best.pl.r + Math.min(acc || 0, 150);
    SETS.gpsOn = true;
    SETS.last = { t: Date.now(), in: !!inside, d: Math.round(best ? best.d : 0), acc: Math.round(acc || 0), n: best ? best.pl.n : '' };
    saveSets();
    if (inside) {
      const added = addPing(Date.now());
      renderAll();
      if (added) { say('Đã ghi nhận bạn tới ' + best.pl.n + ' lúc ' + hm(Date.now()) + '.', 'CHECK-IN //'); syncSoon(); }
      else if (manual) toast('Đã check-in trước đó rồi.');
    } else if (manual) toast('Bạn đang cách ' + best.pl.n + ' khoảng ' + fmtDist(best.d) + ', chưa tính là ở trường.');
  } catch (e) {
    SETS.last = { t: Date.now(), err: e && e.code || 0 }; saveSets();
    if (e && e.code === 1) { SETS.gpsOn = false; saveSets(); toast('Bạn đã chặn quyền vị trí. Mở cài đặt trang trong Chrome (biểu tượng bên trái thanh địa chỉ) để cho phép lại.'); }
    else if (manual) toast(e && e.code === 3 ? 'Lấy vị trí quá lâu. Thử lại ở chỗ thoáng hơn.' : 'Không lấy được vị trí.');
  } finally { gpsBusy = false; renderSet(); }
}
/* Tự kiểm tra khi mở app: chỉ khi đã bật, đã cấp quyền, đang quanh giờ học offline, và cách lần trước ≥ 10 phút */
async function autoCheck() {
  if (!SETS.gpsOn || document.hidden || gpsBusy || !needCheck()) return;
  if (SETS.lastTry && Date.now() - SETS.lastTry < 10 * 6e4) return;
  if (await gpsPermission() !== 'granted') return;
  checkIn(false);
}
async function addHerePlace() {
  try {
    const p = await getPos();
    const name = (window.prompt('Tên địa điểm (ví dụ: NVH Sinh viên):', 'Điểm học ' + (CHKD.places.length + 1)) || '').trim().slice(0, 40);
    if (!name) return;
    CHKD.places.push({ id: 'p' + Date.now().toString(36), n: name, lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), r: 250 });
    saveChk(); renderSet(); syncSoon(); toast('Đã thêm "' + name + '" (bán kính 250 m).');
  } catch (e) { toast('Không lấy được vị trí hiện tại.'); }
}

/* ---------- Đồng bộ (mã hóa đầu-cuối) ---------- */
const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const te = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[O0]/g, 'Q').replace(/[I1L]/g, 'J');
const fmtCode = c => c.match(/.{1,5}/g).join('-');
function newCode() { const a = crypto.getRandomValues(new Uint8Array(20)); return Array.from(a, x => ALPH[x % ALPH.length]).join(''); }
let keyCache = null;
async function keys(code) {
  if (keyCache && keyCache.code === code) return keyCache;
  const id = hex(await crypto.subtle.digest('SHA-256', te.encode('tkb-sync-id|' + code)));
  const base = await crypto.subtle.importKey('raw', te.encode(code), 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('tkb-sync-v1'), info: te.encode('enc') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return (keyCache = { code, id, key });
}
const streamBytes = (bytes, t) => new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer();
async function seal(obj, key) {
  let raw = te.encode(JSON.stringify(obj)), flag = '0';
  if (canZip) { raw = new Uint8Array(await streamBytes(raw, new CompressionStream('deflate-raw'))); flag = '1'; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, raw));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return flag + '.' + b64u(out);
}
async function open_(blob, key) {
  const flag = blob[0], buf = unb64u(blob.slice(2));
  let pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)));
  if (flag === '1') pt = new Uint8Array(await streamBytes(pt, new DecompressionStream('deflate-raw')));
  return JSON.parse(new TextDecoder().decode(pt));
}
const localPayload = () => ({ v: 1, data: DATA, days: CHKD.days, places: CHKD.places });
/* Gộp: lịch lấy bản mới hơn; check-in và địa điểm lấy hợp của các máy */
function merge(a, b) {
  const da = a.data && valid(a.data) ? a.data : null, db = b.data && valid(b.data) ? b.data : null;
  const data = !da ? db : !db ? da : (db.at > da.at ? db : da);
  const days = {};
  [a.days || {}, b.days || {}].forEach(src => Object.keys(src).forEach(k => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !Array.isArray(src[k])) return;
    const s = (days[k] || []).concat(src[k].filter(Number.isFinite));
    const u = []; s.sort((x, y) => x - y).forEach(t => { if (!u.some(v => Math.abs(v - t) < 10 * 6e4)) u.push(t); }); days[k] = u.slice(0, 12);
  }));
  const pl = []; (a.places || []).concat(b.places || []).forEach(p => { if (p && p.id && Number.isFinite(p.lat) && Number.isFinite(p.lng) && !pl.some(q => q.id === p.id)) pl.push({ id: String(p.id), n: String(p.n || '').slice(0, 40), lat: p.lat, lng: p.lng, r: Math.min(1000, Math.max(100, +p.r || 250)) }); });
  return { v: 1, data, days, places: pl };
}
const sig = p => JSON.stringify([p.data ? p.data.at : 0, p.data ? p.data.items.length : 0, Object.keys(p.days).sort().map(k => k + ':' + p.days[k].join(',')), p.places.map(x => x.id).sort()]);
let syncing = null, syncTimer = null;
function setSync(st, msg) { SETS.syncSt = st; SETS.syncMsg = msg || ''; if (st === 'ok') SETS.syncAt = Date.now(); saveSets(); renderSyncDot(); renderSet(); }
function applyMerged(m) {
  const before = sig(localPayload());
  const dataChanged = (m.data ? m.data.at : 0) !== (DATA ? DATA.at : 0);
  CHKD.days = m.days; CHKD.places = m.places; saveChk();
  if (dataChanged && m.data) { DATA = m.data; save(DATA); build(); }
  if (before !== sig(localPayload())) { renderAll(); return true; }
  return false;
}
async function syncNow(manual) {
  if (!SETS.code) return;
  if (!navigator.onLine) { if (manual) toast('Đang offline, sẽ đồng bộ khi có mạng.'); return; }
  if (syncing) return syncing;
  syncing = (async () => {
    setSync('busy');
    try {
      const { id, key } = await keys(SETS.code);
      for (let attempt = 0; attempt < 4; attempt++) {
        const g = await fetch('api/sync?id=' + id, { cache: 'no-store' });
        if (g.status === 503) throw new Error('not_configured');
        if (g.status !== 200 && g.status !== 404) throw new Error('http_' + g.status);
        const gj = await g.json();
        const remote = g.status === 200 ? await open_(gj.blob, key).catch(() => { throw new Error('bad_key'); }) : { v: 1, data: null, days: {}, places: [] };
        const merged = merge(localPayload(), remote);
        const changedHere = applyMerged(merged);
        const rs = remote.days ? sig(merge(remote, { days: {}, places: [] })) : '';
        if (g.status === 200 && rs === sig(merged)) { setSync('ok'); if (manual) toast(changedHere ? 'Đã nhận dữ liệu mới từ thiết bị khác.' : 'Đã đồng bộ, không có gì mới.'); return; }
        const p = await fetch('api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, rev: gj.rev || 0, blob: await seal(merged, key) }) });
        if (p.status === 409) continue;
        if (p.status === 503) throw new Error('not_configured');
        if (!p.ok) throw new Error('http_' + p.status);
        setSync('ok'); if (manual) toast(changedHere ? 'Đã gộp và đồng bộ dữ liệu.' : 'Đã gửi dữ liệu lên để các thiết bị khác nhận.'); return;
      }
      throw new Error('conflict');
    } catch (e) {
      const m = e.message === 'not_configured' ? 'Máy chủ đồng bộ chưa được bật trên Vercel.' : e.message === 'bad_key' ? 'Không giải mã được: mã đồng bộ không khớp.' : !navigator.onLine ? 'Mất mạng giữa chừng.' : 'Lỗi kết nối (' + e.message + ').';
      setSync('err', m); if (manual) toast(m);
    } finally { syncing = null; }
  })();
  return syncing;
}
function syncSoon() { if (!SETS.code) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(false), 1200); }
async function joinCode(raw) {
  const c = normCode(raw);
  if (c.length !== 20) { toast('Mã đồng bộ gồm 20 ký tự, ví dụ ABCDE-FGHJK-MNPQR-STUVW.'); return false; }
  SETS.code = c; keyCache = null; saveSets(); renderSet();
  await syncNow(true); return true;
}
function stopSync() { delete SETS.code; delete SETS.syncSt; delete SETS.syncAt; delete SETS.syncMsg; keyCache = null; saveSets(); renderSyncDot(); renderSet(); toast('Đã tắt đồng bộ trên thiết bị này. Dữ liệu trên máy vẫn giữ nguyên.'); }

/* ---------- Giao diện Thiết lập ---------- */
const setDlg = $('setDlg');
function renderSyncDot() {
  const b = $('setBtn'); if (!b) return;
  b.dataset.st = SETS.code ? (SETS.syncSt || 'idle') : 'off';
  b.title = SETS.code ? (SETS.syncSt === 'err' ? SETS.syncMsg : 'Đồng bộ' + (SETS.syncAt ? ' lúc ' + fmtAt(SETS.syncAt) : '')) : 'Thiết lập đồng bộ và check-in GPS';
}
let qrShown = false;
async function renderSet() {
  if (!setDlg || !setDlg.open) return;
  const s = $('syncBox'), g = $('gpsBox');
  if (!SETS.code) {
    s.innerHTML = '<p class="lead">Dùng chung một <b>mã đồng bộ</b> trên laptop, điện thoại và tablet. Lịch và check-in sẽ tự khớp giữa các máy.</p>' +
      '<div class="bmrow"><button class="hbtn pri" id="syncNew">Tạo mã đồng bộ</button></div>' +
      '<p class="or">Đã có mã trên máy khác?</p><div class="joinrow"><input id="syncIn" class="codein" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="29"><button class="hbtn" id="syncJoin">Kết nối</button></div>';
    $('syncNew').onclick = async () => { SETS.code = newCode(); keyCache = null; saveSets(); renderSet(); await syncNow(true); };
    $('syncJoin').onclick = () => joinCode($('syncIn').value);
    $('syncIn').onkeydown = e => { if (e.key === 'Enter') joinCode($('syncIn').value); };
  } else {
    const st = SETS.syncSt === 'busy' ? 'Đang đồng bộ…' : SETS.syncSt === 'err' ? SETS.syncMsg : SETS.syncAt ? 'Đồng bộ lần cuối ' + fmtAt(SETS.syncAt) : 'Chưa đồng bộ lần nào';
    s.innerHTML = '<div class="codebig mono" id="codeTxt">' + esc(fmtCode(SETS.code)) + '</div>' +
      '<p class="sst ' + (SETS.syncSt === 'err' ? 'bad' : '') + '"><i></i>' + esc(st) + '</p>' +
      '<div class="bmrow"><button class="hbtn pri" id="syncGo">⟳ Đồng bộ ngay</button><button class="hbtn" id="codeCopy">Sao chép mã</button><button class="hbtn" id="codeQr">' + (qrShown ? 'Ẩn QR' : 'Hiện QR') + '</button></div>' +
      '<div id="codeQrBox"></div>' +
      '<p class="hint">Trên máy kia: mở app → ⚙ Thiết lập → nhập mã này, hoặc quét QR bằng camera. Ai có mã sẽ xem được lịch của bạn, đừng chia sẻ.</p>' +
      (SETS.syncSt === 'err' && /Vercel/.test(SETS.syncMsg) ? '<p class="hint bad">Cần bật Upstash Redis trong Vercel (Storage → Upstash for Redis → Connect project) rồi Redeploy.</p>' : '') +
      '<div class="bmrow"><button class="hbtn ghost" id="syncOff">Tắt đồng bộ trên máy này</button></div>';
    $('syncGo').onclick = () => syncNow(true);
    $('codeCopy').onclick = async () => toast(await copyText(fmtCode(SETS.code)) ? 'Đã sao chép mã đồng bộ.' : 'Không sao chép được, hãy chép tay.');
    $('codeQr').onclick = () => { qrShown = !qrShown; renderSet(); };
    $('syncOff').onclick = stopSync;
    if (qrShown) {
      try { const qrcode = await loadQR(); const q = qrcode(0, 'M'); q.addData(APP + '#sync=' + fmtCode(SETS.code), 'Byte'); q.make(); $('codeQrBox').innerHTML = '<div class="qr qrs">' + q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'QR mã đồng bộ' }) + '</div>'; } catch (e) {}
    }
  }
  const L = SETS.last;
  const lastTxt = !L ? 'Chưa kiểm tra lần nào.' : L.err ? 'Lần gần nhất ' + hm(L.t) + ': không lấy được vị trí.' : 'Lần gần nhất ' + hm(L.t) + ': ' + (L.in ? 'đang ở ' + L.n + ' ✓' : 'cách ' + L.n + ' ' + fmtDist(L.d)) + (L.acc ? ' (sai số ~' + fmtDist(L.acc) + ')' : '');
  const td = CHKD.days[today()] || [];
  g.innerHTML = (!SETS.gpsOn
    ? '<p class="lead">Khi bạn mở app quanh giờ học offline, app hỏi vị trí một lần. Nếu đang ở trường, các buổi trong ngày được đánh dấu <b>◉ Đã tới trường</b>. Nhãn này tách riêng với điểm danh của FAP.</p><div class="bmrow"><button class="hbtn pri" id="gpsOn">Bật check-in GPS</button></div>'
    : '<p class="sst ' + (L && (L.err || !L.in) ? '' : 'ok') + '"><i></i>' + esc(lastTxt) + '</p>' +
      (td.length ? '<p class="hint">Hôm nay đã ghi nhận lúc ' + td.map(hm).join(', ') + '.</p>' : '') +
      '<div class="bmrow"><button class="hbtn pri" id="gpsNow"' + (gpsBusy ? ' disabled' : '') + '>' + (gpsBusy ? 'Đang lấy vị trí…' : '◎ Check-in ngay') + '</button><button class="hbtn" id="gpsAdd">+ Thêm vị trí hiện tại</button></div>' +
      '<ul class="plist">' + places().map(p => '<li><span><b>' + esc(p.n) + '</b> · bán kính ' + p.r + ' m</span>' + (p.id === CAMPUS.id ? '' : '<button class="xbtn" data-delp="' + esc(p.id) + '" aria-label="Xóa ' + esc(p.n) + '">✕</button>') + '</li>').join('') + '</ul>' +
      '<p class="hint">Chỉ tự kiểm tra khi mở app trong khoảng 90 phút trước buổi học offline đầu tiên đến hết buổi cuối. App không lưu tọa độ, chỉ lưu thời điểm có mặt ở trường.</p>' +
      '<div class="bmrow"><button class="hbtn ghost" id="gpsOff">Tắt check-in GPS</button></div>');
  if ($('gpsOn')) $('gpsOn').onclick = () => checkIn(true);
  if ($('gpsNow')) $('gpsNow').onclick = () => checkIn(true);
  if ($('gpsAdd')) $('gpsAdd').onclick = addHerePlace;
  if ($('gpsOff')) $('gpsOff').onclick = () => { SETS.gpsOn = false; saveSets(); renderSet(); };
  g.querySelectorAll('[data-delp]').forEach(b => b.onclick = () => { CHKD.places = CHKD.places.filter(p => p.id !== b.dataset.delp); saveChk(); renderSet(); syncSoon(); });
}
$('setBtn').onclick = () => { if (setDlg.showModal) setDlg.showModal(); else setDlg.setAttribute('open', ''); renderSet(); };
$('setX').onclick = () => setDlg.close ? setDlg.close() : setDlg.removeAttribute('open');
window.addEventListener('storage', e => { if (e.key === CHK) { CHKD = ls(CHK, CHKD); renderAll(); } else if (e.key === SET) { SETS = ls(SET, SETS); renderSyncDot(); } });

/* ---------- Trạng thái mạng ---------- */
const netState = () => { $('offBadge').hidden = navigator.onLine; if (navigator.onLine) syncSoon(); };
window.addEventListener('online', netState); window.addEventListener('offline', netState);
netState();

/* ---------- Khởi động ---------- */
build();
renderAll();
renderSyncDot();
if (location.hash.startsWith('#import=')) {
  const h = location.hash; history.replaceState(null, '', location.pathname + location.search);
  importStr(h);
} else if (location.hash.startsWith('#sync=')) {
  const c = decodeURIComponent(location.hash.slice(6)); history.replaceState(null, '', location.pathname + location.search);
  if (SETS.code && SETS.code !== normCode(c) && !window.confirm('Máy này đang dùng một mã đồng bộ khác. Chuyển sang mã mới?')) {} else joinCode(c).then(ok => { if (ok) toast('Đã kết nối đồng bộ. Lịch và check-in sẽ tự khớp giữa các thiết bị.'); });
}
setTimeout(() => { syncNow(false); autoCheck(); }, 900);
/* Đồng hồ chạy theo nhịp giây; tạm dừng khi app bị ẩn để đỡ tốn pin */
let secTimer = null, fullTimer = null, bgTimer = null;
function startTimers() {
  stopTimers();
  const align = 1000 - (Date.now() % 1000);
  secTimer = setTimeout(function step() { tick(); secTimer = setTimeout(step, 1000 - (Date.now() % 1000)); }, align);
  fullTimer = setInterval(() => { renderNext(); renderView(); }, 30000);
  bgTimer = setInterval(() => { syncNow(false); autoCheck(); }, 5 * 60000);
}
function stopTimers() { clearTimeout(secTimer); clearInterval(fullTimer); clearInterval(bgTimer); }
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('hid', document.hidden);
  if (document.hidden) stopTimers(); else { renderAll(); startTimers(); syncSoon(); autoCheck(); }
});
startTimers();
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller; let reloaded = false;
  /* Khi có bản mới, tự tải lại một lần để dùng ngay giao diện mới */
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').then(r => r.update && r.update()).catch(() => {}); });
}
})();
