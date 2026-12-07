/* A02 產生器核心：欄位定義、驗證、積分計算、版面（瀏覽器與 Node 共用）
   積分依據：桃連區高級中等學校免試入學比序項目積分對照表（116 學年度適用） */
(function (root) {
  'use strict';

  // ---------- 欄位定義（116 學年度系統「學生資料匯入格式 v5.4」，表頭須完全一致）----------
  const COLS = [
    ['考區代碼', 'req'], ['集報單位代碼', 'req'], ['序號', 'opt'], ['學號', 'req'], ['班級', 'req'], ['座號', 'req'],
    ['學生姓名', 'req'], ['身分證統一編號', 'req'], ['非中華民國身分證號', 'opt'], ['性別', 'req'],
    ['出生年(民國年)', 'req'], ['出生月', 'req'], ['出生日', 'req'], ['畢業學校代碼', 'req'], ['畢業年(民國年)', 'req'],
    ['畢業狀態', 'req'], ['學生身分', 'req'], ['學生報名身分', 'req'], ['身心障礙', 'req'], ['就學區', 'opt'],
    ['低收入戶學生', 'req'], ['中低收入戶學生', 'req'], ['失業勞工子女', 'req'], ['資料授權', 'req'], ['家長姓名', 'req'],
    ['市內電話', 'req'], ['市內電話分機', 'opt'], ['行動電話', 'req'], ['郵遞區號', 'req'], ['聯絡地址', 'req'], ['EMail', 'opt'],
    ['畢業資格', 'req'], ['就近入學', 'req'], ['健康與體育', 'req'], ['藝術', 'req'], ['綜合活動', 'req'], ['科技', 'req'],
    ['大過支數', 'req'], ['小過支數', 'req'], ['警告支數', 'req'], ['大功支數', 'req'], ['小功支數', 'req'], ['嘉獎支數', 'req'],
    ['擔任過班級或學生幹部得分', 'req'], ['志願服務學習時數', 'req'], ['才藝表現', 'req'], ['體適能', 'req'],
    ['家長意見_普高', 'req'], ['家長意見_技高', 'req'], ['家長意見_綜高', 'req'],
    ['導師意見_普高', 'req'], ['導師意見_技高', 'req'], ['導師意見_綜高', 'req'],
    ['輔導教師意見_普高', 'req'], ['輔導教師意見_技高', 'req'], ['輔導教師意見_綜高', 'req'], ['本土語言認證', 'req']
  ];
  const FORMAT = '學生資料匯入格式 v5.4';

  const REG_ID = { '0': '一般生', '1': '身心障礙', '2': '原住民(有母語認證)', '3': '原住民(無母語認證)', '4': '蒙藏生',
    '5': '外派子女25%', '6': '外派子女15%', '7': '外派子女10%', '8': '退伍軍人25%', '9': '退伍軍人20%', 'A': '退伍軍人15%',
    'B': '退伍軍人10%', 'C': '退伍軍人5%', 'D': '退伍軍人3%', 'E': '優秀子女25%', 'F': '優秀子女15%', 'G': '優秀子女10%', 'H': '僑生' };
  const DISAB = { '0': '非身心障礙生', '1': '智能障礙', '2': '視覺障礙', '3': '聽覺障礙', '4': '語言障礙', '5': '肢體障礙',
    '6': '腦性麻痺', '7': '身體病弱', '8': '情緒行為障礙', '9': '學習障礙', 'A': '多重障礙', 'B': '自閉症', 'C': '發展遲緩', 'D': '其他障礙' };
  const STU_ID = { '0': '一般生', '1': '原住民', '2': '派外人員子女', '3': '蒙藏生', '4': '回國僑生', '5': '港澳生', '6': '退伍軍人', '7': '境外優秀科學技術人才子女' };
  const GRAD = { '0': '未畢業', '1': '畢業', '2': '修業' };
  const EXAM = { 'A++': 7, 'A+': 6, 'A': 5, 'B++': 4, 'B+': 3, 'B': 2, 'C': 1 };

  // ---------- 工具 ----------
  const s = v => (v === null || v === undefined) ? '' : String(v).trim();
  const isInt = v => /^\d+$/.test(s(v));
  const num = v => { const t = s(v); return t === '' ? NaN : Number(t); };
  const r1 = x => Math.round(x * 10) / 10;
  const fmt = x => { const v = r1(x); return Number.isInteger(v) ? String(v) : v.toFixed(1); };
  const fmt1 = x => r1(x).toFixed(1);

  function checkTwId(id) {
    if (!/^[A-Z][1289]\d{8}$/.test(id)) return false;
    const L = 'ABCDEFGHJKLMNPQRSTUVXYWZIO', n = L.indexOf(id[0]) + 10;
    let sum = Math.floor(n / 10) + (n % 10) * 9;
    const d = id.slice(1).split('').map(Number);
    for (let i = 0; i < 8; i++) sum += d[i] * (8 - i);
    return (sum + d[8]) % 10 === 0;
  }

  // ---------- 對應表頭 ----------
  // 表頭必須與 v5.4 完全相同（欄名、順序、欄數），否則不受理
  const colName = i => { let t = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) t = String.fromCharCode(65 + (i - 1) % 26) + t; return t; };
  function mapHeader(hdr) {
    const h = (hdr || []).map(v => (v === null || v === undefined) ? '' : String(v));
    while (h.length && h[h.length - 1].trim() === '') h.pop();
    const idx = {}, bad = [];
    COLS.forEach(([k], i) => {
      if (h[i] === k) idx[k] = i;
      else bad.push(`${colName(i)} 欄應為「${k}」，目前是${h[i] === undefined || h[i] === '' ? '空白' : `「${h[i]}」`}`);
    });
    h.slice(COLS.length).forEach((v, j) => bad.push(`${colName(COLS.length + j)} 欄「${v}」是多出來的欄位，請刪除`));
    return { idx, bad, ok: bad.length === 0, missing: [], unknown: [] };
  }

  // ---------- 單筆整理 + 驗證 ----------
  function normalize(row, idx, rowNo) {
    const g = k => (k in idx) ? row[idx[k]] : '';
    const err = [], warn = [];
    const E = (f, m) => err.push({ f, m }), W = (f, m) => warn.push({ f, m });
    const r = { rowNo };

    const pad = (k, len, label) => {
      let v = s(g(k));
      if (v !== '' && /^\d+$/.test(v) && v.length < len) { E(k, `${label || k}「${v}」須為 ${len} 碼，請把儲存格設成文字並填「${v.padStart(len, '0')}」`); v = v.padStart(len, '0'); }
      return v;
    };
    // 代碼欄
    r.area = pad('考區代碼', 2);
    if (!/^(0[1-9]|1[0-9])$/.test(r.area)) E('考區代碼', `考區代碼應為 01–19（目前：「${r.area}」）`);
    r.unit = pad('集報單位代碼', 6);
    if (!/^\d{6}$/.test(r.unit)) E('集報單位代碼', '集報單位代碼須為 6 碼');
    r.sid = s(g('學號'));
    if (!r.sid) E('學號', '學號空白'); else if (r.sid.length > 8) E('學號', '學號超過 8 碼');
    r.cls = pad('班級', 2); r.seat = pad('座號', 2);
    if (!/^\d{2}$/.test(r.cls)) E('班級', '班級須為 2 碼數字'); if (!/^\d{2}$/.test(r.seat)) E('座號', '座號須為 2 碼數字');
    r.name = s(g('學生姓名')); if (!r.name) E('學生姓名', '學生姓名空白');

    r.foreign = s(g('非中華民國身分證號'));
    r.pid = s(g('身分證統一編號'));
    if (r.foreign && r.foreign !== 'V') E('非中華民國身分證號', `此欄只能填大寫 V 或留空白（目前：「${r.foreign}」）`);
    if (!r.pid) E('身分證統一編號', '身分證統一編號空白');
    else if (r.foreign !== 'V') {
      if (!/^[A-Z][1289]\d{8}$/.test(r.pid)) E('身分證統一編號', `身分證號格式錯誤：${r.pid}`);
      else if (!checkTwId(r.pid)) E('身分證統一編號', `身分證號檢查碼錯誤：${r.pid}`);
    }

    const sex = s(g('性別'));
    r.sex = ({ '1': '男', '2': '女' })[sex] || '';
    if (!r.sex) E('性別', `性別只能填 1（男）或 2（女）（目前：「${sex}」）`);
    else if (r.pid && r.foreign !== 'V' && /^[A-Z][12]/.test(r.pid) && (r.pid[1] === '1') !== (r.sex === '男')) W('性別', '性別與身分證號第 2 碼不一致');

    const by = num(g('出生年(民國年)')), bm = num(g('出生月')), bd = num(g('出生日'));
    const dt = new Date(by + 1911, bm - 1, bd);
    if (!(by > 0 && dt.getFullYear() === by + 1911 && dt.getMonth() === bm - 1 && dt.getDate() === bd)) E('出生年(民國年)', `出生日期不存在：${s(g('出生年(民國年)'))}/${s(g('出生月'))}/${s(g('出生日'))}`);
    else if (by < 90 || by > 110) W('出生年(民國年)', `出生年 ${by} 偏離一般國三學生`);
    r.birth = `民國${by}年${bm}月${bd}日`;

    r.gschool = pad('畢業學校代碼', 6);
    if (!/^\d{6}$/.test(r.gschool)) E('畢業學校代碼', '畢業學校代碼須為 6 碼');
    r.gyear = s(g('畢業年(民國年)')); if (!isInt(r.gyear)) E('畢業年(民國年)', '畢業年須為數字（民國年）');
    r.gstat = s(g('畢業狀態')); if (!(r.gstat in GRAD)) E('畢業狀態', '畢業狀態應為 0/1/2');

    const code = (k, map) => { const v = s(g(k)); if (!(v in map)) E(k, `${k}代碼「${v}」不在清單內（英文代碼須大寫）`); return v; };
    r.stuId = code('學生身分', STU_ID); r.regId = code('學生報名身分', REG_ID); r.disab = code('身心障礙', DISAB);
    if (r.regId === '1' && r.disab === '0') W('學生報名身分', '報名身分為身障生，但身心障礙欄為 0');
    if (r.regId === '2' || r.regId === '3') { if (r.stuId !== '1') W('學生報名身分', '報名身分為原住民，但學生身分不是 1/原住民'); }

    const yn = k => { const v = s(g(k)); if (v !== '0' && v !== '1') { E(k, `${k}只能填 0 或 1（目前：「${v}」）`); return 0; } return +v; };
    r.low = yn('低收入戶學生'); r.midLow = yn('中低收入戶學生'); r.unemp = yn('失業勞工子女'); r.auth = yn('資料授權');
    if (r.low && r.midLow) E('低收入戶學生', '低收入戶學生與中低收入戶學生不可同時為 1');
    if (s(g('資料授權')) === '0') W('資料授權', '資料授權為 0（不同意）');

    if (s(g('就學區')) !== '') E('就學區', '就學區不需填寫，請保留空白');
    r.parent = s(g('家長姓名')); if (!r.parent) E('家長姓名', '家長姓名空白');
    const phone = (k, isMobile) => {
      let v = s(g(k));
      if (/[-()\s]/.test(v)) { E(k, `${k}不可含 - ( ) 或空白`); v = v.replace(/[-()\s]/g, ''); }
      if (v && !/^\d+$/.test(v)) E(k, `${k}只能是數字`);
      const raw = g(k), shown = row.txt && (k in idx) ? s(row.txt[idx[k]]) : '';
      let flagged = false;
      if (typeof raw === 'number' && /^0\d+$/.test(shown)) { flagged = true; W(k, `${k}在 Excel 顯示「${shown}」，但儲存格實際存的是數字 ${raw}（開頭的 0 是儲存格格式補上的），匯入系統會變成 ${raw}。請確認號碼，把儲存格設成文字後填入含區碼的完整號碼`); }
      else if (v && v[0] !== '0' && /^\d+$/.test(v)) { flagged = true; W(k, isMobile ? `行動電話開頭不是 0：${v}，請確認號碼（可能 0 被 Excel 吃掉了，儲存格要設成文字）` : `市內電話開頭不是 0，可能沒有填區碼：${v}，請確認後填入含區碼的完整號碼（儲存格要設成文字）`); }
      if (v.length > 14) E(k, `${k}超過 14 碼`);
      if (!flagged && isMobile && v && !/^09\d{8}$/.test(v)) W(k, `行動電話不是 09 開頭 10 碼：${v}`);
      if (!flagged && !isMobile && /^0\d+$/.test(v) && (v.startsWith('02') ? v.length !== 10 : v.length < 9)) W(k, `市內電話含區碼應為 ${v.startsWith('02') ? '10' : '9'} 碼，目前只有 ${v.length} 碼，可能少了區碼或號碼：${v}`);
      return v;
    };
    r.tel = phone('市內電話'); r.ext = s(g('市內電話分機')); r.mobile = phone('行動電話', true);
    if (!r.tel && !r.mobile) E('行動電話', '市內電話與行動電話至少填一個');
    r.zip = s(g('郵遞區號')); if (!/^\d{3}$/.test(r.zip)) E('郵遞區號', '郵遞區號須為 3 碼');
    r.addr = s(g('聯絡地址')); if (!r.addr) E('聯絡地址', '聯絡地址空白');
    r.email = s(g('EMail')); if (r.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) W('EMail', 'EMail 格式看起來不正確');

    // 積分欄
    const pick = (k, allowed) => { const v = s(g(k)); if (!allowed.includes(v)) { E(k, `${k}只能填 ${allowed.join('/')}（目前：「${v}」）`); return 0; } return +v; };
    const cnt = k => { const v = s(g(k)); if (v === '') { E(k, `${k}空白，沒有請填 0`); return 0; } if (!isInt(v)) { E(k, `${k}須為 0 以上整數（目前：「${v}」）`); return 0; } return +v; };
    r.gq = pick('畢業資格', ['0', '2', '6']);
    { const need = { '1': 6, '2': 2, '0': 0 }[r.gstat], gqRaw = s(g('畢業資格'));
      if (need !== undefined && ['0', '2', '6'].includes(gqRaw) && r.gq !== need)
        E('畢業資格', `畢業狀態為「${GRAD[r.gstat]}」，畢業資格應為 ${need} 分（目前：${r.gq} 分）`); }
    r.near = pick('就近入學', ['0', '5']);
    r.dom = ['健康與體育', '藝術', '綜合活動', '科技'].map(k => pick(k, ['0', '1']));
    r.bigD = cnt('大過支數'); r.smD = cnt('小過支數'); r.warn = cnt('警告支數');
    r.bigM = cnt('大功支數'); r.smM = cnt('小功支數'); r.praise = cnt('嘉獎支數');
    r.cadre = pick('擔任過班級或學生幹部得分', ['0', '2', '4']);
    const h = num(g('志願服務學習時數'));
    if (s(g('志願服務學習時數')) === '') { E('志願服務學習時數', '志願服務學習時數空白，沒有請填 0'); r.hours = 0; }
    else if (!(h >= 0)) { E('志願服務學習時數', '志願服務學習時數須為 0 以上數字'); r.hours = 0; }
    else { r.hours = h; if (h > 300) W('志願服務學習時數', `時數 ${h} 偏高，請確認填的是「時數」不是「分數」`); }
    const art = num(g('才藝表現'));
    if (!(art >= 0 && art <= 5 && Number.isInteger(art * 2))) { E('才藝表現', `才藝表現須為 0–5 分、以 0.5 為單位（目前：「${s(g('才藝表現'))}」）`); r.art = 0; } else r.art = art;
    r.fit = pick('體適能', ['0', '6']);
    r.career = ['家長意見', '導師意見', '輔導教師意見'].map(p => ({ 普高: pick(p + '_普高', ['0', '1']), 技高: pick(p + '_技高', ['0', '1']), 綜高: pick(p + '_綜高', ['0', '1']) }));
    r.lang = pick('本土語言認證', ['0', '2']);
    // 會考（匯入格式無此欄，A02 顯示「無成績」）
    r.exam = ['會考國文', '會考數學', '會考英語', '會考社會', '會考自然'].map(k => {
      const v = s(g(k)).toUpperCase().replace(/＋/g, '+'); if (!v) return '';
      if (!(v in EXAM)) { E(k, `${k}只能填 A++、A+、A、B++、B+、B、C 或留白`); return ''; } return v;
    });
    const wr = s(g('寫作測驗')); r.writing = wr === '' ? null : num(wr);
    if (wr !== '' && !(Number.isInteger(r.writing) && r.writing >= 0 && r.writing <= 6)) { E('寫作測驗', '寫作測驗須為 0–6 級分'); r.writing = null; }

    r.err = err; r.warnings = warn;
    return r;
  }

  // ---------- 積分計算（116 學年度對照表）----------
  function score(r) {
    const o = {};
    o.bal = Math.min(9, r.dom.reduce((a, b) => a + b * 3, 0));
    // 品德：銷過後無記過且警告 ≤ 2 → 6 分；功過相抵後之獎勵（大功 4.5、記功 1.5、嘉獎 0.5）
    o.moralBase = (r.bigD === 0 && r.smD === 0 && r.warn <= 2) ? 6 : 0;
    const net = (r.bigM * 9 + r.smM * 3 + r.praise) - (r.bigD * 9 + r.smD * 3 + r.warn); // 以嘉獎/警告為單位
    o.moralReward = Math.min(6, Math.max(0, net) * 0.5);
    o.moral = Math.min(10, o.moralBase + o.moralReward);
    // 服務：幹部上限 4；時數每 1 小時 0.3 分（未滿 1 小時不計）
    o.cadre = Math.min(4, r.cadre);
    o.hourPts = Math.floor(r.hours) * 3 / 10;
    o.serv = Math.min(10, r1(o.cadre + o.hourPts));
    o.art = Math.min(5, r.art);
    o.fit = Math.min(6, r.fit);
    o.lang = Math.min(2, r.lang);
    o.multiRaw = r1(o.bal + o.moral + o.serv + o.art + o.fit + o.lang); // 多元學習表現總積分（未設上限）
    o.multi = Math.min(35, o.multiRaw); // 採計分數（上限 35）
    o.adapt = r.gq + r.near; // 不含志願序與生涯規劃（隨選填志願而定）
    // 會考
    o.examPts = r.exam.map(v => v ? ({ 7: 6, 6: 6, 5: 6, 4: 4, 3: 4, 2: 4, 1: 2 })[EXAM[v]] : 0);
    o.writingPts = r.writing == null ? 0 : (r.writing >= 4 ? 3 : r.writing >= 2 ? 2 : r.writing === 1 ? 1 : 0);
    o.exam = Math.min(33, o.examPts.reduce((a, b) => a + b, 0) + o.writingPts);
    o.examPoints = r.exam.reduce((a, v) => a + (v ? EXAM[v] : 0), 0);
    o.total = r1(o.adapt + o.multi + o.exam);
    return o;
  }

  // 檔案層級檢查（重複）
  function crossCheck(rows) {
    const dup = (key, f, label) => {
      const m = new Map();
      rows.forEach(r => { const k = key(r); if (!k) return; (m.get(k) || m.set(k, []).get(k)).push(r); });
      m.forEach(list => { if (list.length > 1) list.forEach(r => r.err.push({ f, m: `${label}重複（Excel 第 ${list.map(x => x.rowNo).join('、')} 列）` })); });
    };
    dup(r => r.sid, '學號', '學號');
    dup(r => r.pid, '身分證統一編號', '身分證號');
    dup(r => r.cls && r.seat ? r.cls + '-' + r.seat : '', '座號', '班級座號');
  }

  // ---------- A02 版面：產生繪圖指令（pt，左上為原點，A4 595×842）----------
  function layout(r, o, opt) {
    const ops = [];
    const L = 18, R = 577, C1 = 168, C2 = 316, C3 = 437, U = 17.3, T = 56;
    const line = (x1, y1, x2, y2, w) => ops.push({ t: 'line', x1, y1, x2, y2, w: w || 0.7 });
    const text = (x, y, str, sz, al) => ops.push({ t: 'text', x, y, s: String(str), sz: sz || 10, al: al || 'l' });
    const rect = (x, y, w, h) => { line(x, y, x + w, y); line(x, y + h, x + w, y + h); line(x, y, x, y + h); line(x + w, y, x + w, y + h); };
    const box = (x, y, on) => ops.push({ t: 'box', x, y, z: 7.5, on });
    let y = T;
    
    const row = (h, cells) => { // cells: [[x0,x1,content,align,size]]
      rect(L, y, R - L, h);
      cells.forEach(([x0, x1, c, al, sz], i) => {
        if (i > 0) line(x0, y, x0, y + h);
        const lines = Array.isArray(c) ? c : [c];
        const step = (sz || 10) + 4.2, top = y + h / 2 - (lines.length - 1) * step / 2 + 3.6;
        lines.forEach((t, j) => text(al === 'c' ? (x0 + x1) / 2 : x0 + 6, top + j * step, t, sz, al));
      });
      y += h;
    };
    const sect = t => row(U, [[L, R, t, 'l']]);
    const full = (a, b, h) => row(h || U, [[L, C1, a, 'c'], [C1, R, b]]);
    const quad = (a, b, c, d, h) => row(h || U, [[L, C1, a, 'c'], [C1, C2, b], [C2, C3, c, 'c'], [C3, R, d]]);

    text((L + R) / 2, 34, `${opt.year}學年度桃連區高級中等學校免試入學 學生基本資料暨比序項目積分確認單(A02)${opt.suffix ? ' ' + opt.suffix : ''}`, 12.5, 'c');

    sect('【學生基本資料】');
    full('學校：', opt.school || '');
    quad('學生姓名：', r.name, '學號：', r.sid);
    quad('班級座號：', `班級:${r.cls} 座號:${r.seat}`, '性別：', r.sex);
    quad('報名身分：', REG_ID[r.regId] || '', '身心障礙別：', DISAB[r.disab] || '');
    quad('家庭收入：', r.low ? '低收入戶學生' : r.midLow ? '中低收入戶學生' : '一般', '失業勞工子女：', r.unemp ? '是' : '否');
    quad('身分證統一編號：', r.pid, '出生年月日：', r.birth);
    quad('畢業學校代碼：', `${r.gschool} ${opt.gschoolName || ''}`.trim(), '畢業狀態：', [`畢業民國年: ${r.gyear}`, `畢業資格: ${GRAD[r.gstat] || ''}`], U * 2);
    quad('家長姓名：', r.parent, '聯絡電話：', [`住家: ${r.tel}`, `手機: ${r.mobile}`], U * 2);
    full('郵遞區號：', r.zip);
    full('聯絡地址：', r.addr);

    sect('【生涯發展規劃建議】');
    ['家長意見', '導師意見', '輔導教師意見'].forEach((lab, i) => {
      const yy = y; full(lab, '');
      let x = C1 + 6;
      ['普高', '綜高', '技高'].forEach(k => { box(x, yy + U / 2 - 3.75, !!r.career[i][k]); text(x + 9.5, yy + U / 2 + 3.6, k, 10); x += 42; });
    });

    sect('【適性輔導】');
    full('畢業資格:', r.gq === 6 ? '畢業(6分)' : r.gq === 2 ? '修業(2分)' : '不符(0分)');
    full('就近入學:', r.near === 5 ? '就近入學生(5分)' : '非就近入學(0分)');

    sect(`【多元學習表現】得分: ${fmt(o.multi)}`);
    const d = r.dom.map(v => v ? '達標準(3分)' : '未達標準(0分)');
    { // 均衡學習：兩欄
      const h = U * 3, yy = y; rect(L, y, R - L, h); line(C1, y, C1, y + h);
      text(L + 6, yy + h / 2 + 3.6, `均衡學習 得分: ${fmt(o.bal)}`, 10);
      text(C1 + 6, yy + h / 2 - 4.5, `健康與體育:${d[0]}`, 10); text(C1 + 190, yy + h / 2 - 4.5, `藝術:${d[1]}`, 10);
      text(C1 + 6, yy + h / 2 + 11.5, `綜合活動:${d[2]}`, 10); text(C1 + 190, yy + h / 2 + 11.5, `科技:${d[3]}`, 10);
      y += h;
    }
    const twoLine = (label, l1, l2, l2box) => {
      const h = U * 2, yy = y; rect(L, y, R - L, h); line(C1, y, C1, y + h); line(C1, y + U, R, y + U);
      text(L + 6, yy + h / 2 + 3.6, label, 10);
      text(C1 + 6, yy + U / 2 + 3.2, l1, 8.6);
      if (l2box) { box(C1 + 6, yy + U * 1.5 - 3.75, l2box[0]); text(C1 + 15.5, yy + U * 1.5 + 3.2, l2box[1], 8.6);
        const bx = C1 + 15.5 + l2box[2]; box(bx, yy + U * 1.5 - 3.75, !l2box[0]); text(bx + 9.5, yy + U * 1.5 + 3.2, l2box[3], 8.6); }
      else text(C1 + 6, yy + U * 1.5 + 3.2, l2, 8.6);
      y += h;
    };
    twoLine(`品德表現 得分: ${fmt(o.moral)}`,
      `大過:${r.bigD}支 / 小過:${r.smD}支 / 警告:${r.warn}支　　大功:${r.bigM}支 / 小功:${r.smM}支 / 嘉獎:${r.praise}支 / (${fmt1(o.moralReward)}分)`,
      null, [o.moralBase === 6, '銷過後，無記過或二次(含)警告以下', 152, `其他 (${o.moralBase}分)`]);
    twoLine(`服務表現 得分: ${fmt(o.serv)}`, `擔任過班級或學生幹部 得分:${fmt(o.cadre)}分`, `志願服務學習時數 得分:${fmt(o.hourPts)}分`);
    row(U, [[L, C1, '才藝表現：', 'l'], [C1, R, `${fmt(o.art)}分`]]);
    row(U, [[L, C1, '體適能:', 'l'], [C1, R, o.fit ? '已達門檻(6分)' : '未達門檻(0分)']]);
    row(U, [[L, C1, '本土語言認證:', 'l'], [C1, R, `${fmt(o.lang)}分`]]);

    sect(`【國中教育會考表現】得分: ${fmt(o.exam)}`);
    ['國文：', '數學：', '英文：', '社會：', '自然：'].forEach((k, i) => full(k, r.exam[i] || '無成績'));
    full('寫作測驗：', r.writing == null ? '0 級分' : `${r.writing} 級分`);

    // 簽名欄
    y += 14; const sh = 36, sy = y;
    rect(L, sy, R - L, sh * 2); line(L, sy + sh, R, sy + sh);
    [C1 + 10, C2 + 50, C3 + 10].forEach(x => line(x, sy, x, sy + sh * 2));
    const sc = (x0, x1, yy, a, b) => { text((x0 + x1) / 2, yy + sh / 2 - 2, a, 10, 'c'); if (b) text((x0 + x1) / 2, yy + sh / 2 + 11, b, 10, 'c'); };
    sc(L, C1 + 10, sy + 4, '學生簽名'); sc(C2 + 50, C3 + 10, sy, '國中承辦人簽章', '（集體報名）');
    sc(L, C1 + 10, sy + sh, '家長（或法定代理人）', '簽名'); sc(C2 + 50, C3 + 10, sy + sh, '國中教務處簽章', '（集體報名）');
    text(L, sy + sh * 2 + 14, '＊以上資料經本校確認無誤，謹此證明。', 10);
    return ops;
  }

  // ---------- A14 多元學習表現項目積分確認表（依校內樣張）----------
  function layoutA14(r, o, opt) {
    const ops = [];
    const line = (x1, y1, x2, y2) => ops.push({ t: 'line', x1, y1, x2, y2, w: 0.7 });
    const text = (x, y, s, sz, al, c) => ops.push({ t: 'text', x, y, s: String(s), sz: sz || 10, al: al || 'l', c });
    const box = (x, y, on) => ops.push({ t: 'box', x, y: y - 7.2, z: 7.5, on: !!on });
    const hl = (y, a, b) => line(a, y, b, y), vl = (x, a, b) => line(x, a, x, b);
    // 置中多行文字
    const mid = (x0, x1, y0, y1, lines, sz, al) => {
      lines = Array.isArray(lines) ? lines : [lines]; sz = sz || 10;
      const step = sz + 3.4, top = (y0 + y1) / 2 - (lines.length - 1) * step / 2 + sz * 0.36;
      lines.forEach((t, j) => text(al === 'l' ? x0 + 4 : (x0 + x1) / 2, top + j * step, t, sz, al === 'l' ? 'l' : 'c'));
    };
    // 勾選項：[[on, 文字], ...] 由 x 開始排，回傳結束 x
    const checks = (x, y, items, gap, sz) => { items.forEach(([on, t]) => { box(x, y, on); text(x + 9, y, t, sz || 10); x += 9 + t.length * (sz || 10) * 0.98 + (gap || 10); }); };

    const X0 = 30, XA = 52, XB = 122, XC = 421, XD = 451, XE = 480, XF = 523, XG = 567;
    const f2 = v => r1(v).toFixed(2);
    text((X0 + XG) / 2, 42, `${opt.school || ''} ${opt.year}學年度桃連區高級中等學校免試入學 多元學習表現項目積分確認表(A14)`.trim(), 11.5, 'c');

    // 基本資料
    const Y = [67.7, 83.5, 100, 134.6, 149];
    hl(Y[0], X0, XG); hl(Y[1], X0, XG); hl(Y[2], X0, XG); hl(Y[3], X0, XG); hl(Y[4], X0, XG);
    vl(X0, Y[0], 820.8); vl(XG, Y[0], 820.8);
    [XB, 251, 323, XC, XD, XE, XF].forEach(x => vl(x, Y[0], Y[1]));
    [XB, 251, 323].forEach(x => vl(x, Y[1], Y[2]));
    [XB, XC, XD, XE, XF].forEach(x => vl(x, Y[2], Y[3]));
    mid(X0, XB, Y[0], Y[1], '學生姓名'); mid(XB, 251, Y[0], Y[1], r.name); mid(251, 323, Y[0], Y[1], '性別'); mid(323, XC, Y[0], Y[1], r.sex);
    mid(XC, XD, Y[0], Y[1], '班級'); mid(XD, XE, Y[0], Y[1], r.cls); mid(XE, XF, Y[0], Y[1], '座號'); mid(XF, XG, Y[0], Y[1], r.seat);
    mid(X0, XB, Y[1], Y[2], '出生年月日'); mid(XB, 251, Y[1], Y[2], r.birth); mid(251, 323, Y[1], Y[2], '身份證字號'); mid(323, XG, Y[1], Y[2], r.pid, 10, 'l');
    mid(X0, XB, Y[2], Y[3], '聯絡方式');
    mid(XB, XC, Y[2], Y[3], `家中電話或行動電話：${[r.tel, r.mobile].filter(Boolean).join(' / ')}`, 10, 'l');
    mid(XC, XD, Y[2], Y[3], ['試算', '積分'], 9.5); mid(XD, XE, Y[2], Y[3], ['採計', '積分'], 9.5);
    mid(XE, XF, Y[2], Y[3], ['導師確認', '簽　　章'], 8.5); mid(XF, XG, Y[2], Y[3], ['家長確認', '簽　　名'], 8.5);
    vl(XA, Y[3], Y[4]); vl(XB, Y[3], Y[4]);
    mid(X0, XA, Y[3], Y[4], '項次', 9); mid(XA, XB, Y[3], Y[4], '審查項目'); mid(XB, XG, Y[3], Y[4], '【適性輔導】(17 分)+【多元學習】(上限 35 分)');

    // 九個項目
    const R = [149, 165, 180.7, 229.7, 294.5, 373, 438.5, 597, 628.6, 660];
    R.slice(1).forEach(y => hl(y, X0, XE)); hl(660, X0, XG);
    [XA, XB, XC, XD, XE, XF].forEach(x => vl(x, R[0], 660));
    const item = (i, label) => { mid(X0, XA, R[i], R[i + 1], String(i + 1)); mid(XA, XB, R[i], R[i + 1], label); };
    const cell = (i, a, b) => { if (a != null) mid(XC, XD, R[i], R[i + 1], a); if (b != null) mid(XD, XE, R[i], R[i + 1], b); };
    const base = (y0, y1) => (y0 + y1) / 2 + 3.6;

    // 1 畢業資格
    item(0, '畢業資格'); checks(XB + 4, base(R[0], R[1]), [[r.gq === 6, '畢業(6 分)'], [r.gq === 2, '修業(2 分)'], [r.gq === 0, '未畢業(0 分)']], 8); cell(0, r.gq, r.gq);
    // 2 就近入學
    item(1, '就近入學'); checks(XB + 4, base(R[1], R[2]), [[r.near === 5, '屬桃連區(5 分)'], [r.near !== 5, '他區(0 分)']], 40); cell(1, '不填', r.near);
    // 3 生涯規劃
    item(2, ['生涯規劃', '(6 分)', '(可複選)']); { const h = (R[3] - R[2]) / 3;
      vl(216, R[2], R[3]); ['(1)家長意見', '(2)導師意見', '(3)輔導老師意見'].forEach((lab, k) => {
        const y0 = R[2] + h * k; if (k) hl(y0, XB, XC); mid(XB, 216, y0, y0 + h, lab, 10, 'l');
        checks(220, base(y0, y0 + h), ['普高', '綜高', '技高'].map(t => [r.career[k][t], t]), 8); });
      mid(XC, XD, R[2], R[3], ['不填', '但須', '確認'], 9.5); }
    // 4 均衡學習
    item(3, ['均衡學習', '(最高9 分)']); { const h = (R[4] - R[3]) / 4;
      vl(216, R[3], R[4]); ['健康與體育', '藝術', '綜合活動', '科技'].forEach((lab, k) => {
        const y0 = R[3] + h * k; if (k) hl(y0, XB, XD); mid(XB, 216, y0, y0 + h, lab, 10, 'l');
        checks(220, base(y0, y0 + h), [[r.dom[k], '及格(3 分)'], [!r.dom[k], '不及格(0 分)']], 2); mid(XC, XD, y0, y0 + h, r.dom[k] * 3); });
      mid(XD, XE, R[3], R[4], fmt(o.bal)); }
    // 5 品德表現
    item(4, ['品德表現', '(10 分)']); { const ym = 342, h = (ym - R[4]) / 3;
      hl(ym, XB, XD); vl(378, R[4], R[5]);
      [[r.bigM, '大功', '(每支 4.5 分)', r.bigD, '大過'], [r.smM, '記功', '(每支 1.5 分)', r.smD, '小過'], [r.praise, '嘉獎', '(每支 0.5 分)', r.warn, '警告']].forEach(([m, a, note, d, b], k) => {
        const yy = base(R[4] + h * k, R[4] + h * (k + 1));
        box(XB + 4, yy, m > 0); text(XB + 13, yy, `${a}(`, 9.5); text(XB + 46, yy, String(m), 8.5, 'c'); text(XB + 56, yy, `)支${note}`, 9.5);
        box(XB + 168, yy, d > 0); text(XB + 177, yy, `${b}(`, 9.5); text(XB + 210, yy, String(d), 8.5, 'c'); text(XB + 220, yy, ')支', 9.5);
      });
      mid(378, XC, R[4], ym, ['獎勵最', '高6 分'], 9.5); mid(XC, XD, R[4], ym, f2(o.moralReward));
      const h2 = (R[5] - ym) / 2;
      box(XB + 4, base(ym, ym + h2), o.moralBase === 6); text(XB + 13, base(ym, ym + h2), '銷過後無記過或二次(含)警告以下紀錄(得6 分)', 9.5);
      box(XB + 4, base(ym + h2, R[5]), o.moralBase !== 6); text(XB + 13, base(ym + h2, R[5]), '其他(0 分)', 9.5);
      mid(378, XC, ym, R[5], ['左列二', '選一'], 9.5); mid(XC, XD, ym, R[5], o.moralBase);
      mid(XD, XE, R[4], R[5], f2(o.moral)); }
    // 6 服務表現（Excel 只有幹部得分，學期數留白）
    item(5, ['服務表現', '(10 分)']); { const ym = 422, h = (ym - R[5]) / 3;
      hl(ym, XB, XD); vl(306, R[5], ym);
      ['擔任班級內幹部(', '自治市幹部(', '社團幹部('].forEach((t, k) => { const yy = base(R[5] + h * k, R[5] + h * (k + 1)); box(XB + 4, yy, false); text(XB + 13, yy, t, 9.5); text(XB + 13 + t.length * 9.4 + 22, yy, ')學期', 9.5); });
      mid(306, XC, R[5], ym, ['任滿1 學期得2 分，', '最高4 分。'], 9.5, 'l'); mid(XC, XD, R[5], ym, fmt(o.cadre));
      const yy = base(ym, R[6]); text(XB + 4, yy, '志願服務學習(', 9.5); text(XB + 83, yy, r.hours.toFixed(2), 7.5, 'c'); text(XB + 97, yy, ')小時', 9.5);
      text(XB + 124, yy, '(取整數小時計，每小時0.3 分)', 8.5, 'l', 'red'); mid(XC, XD, ym, R[6], fmt(o.hourPts));
      mid(XD, XE, R[5], R[6], f2(o.serv)); }
    // 7 才藝表現
    item(6, ['才藝表現', '(5 分)']); { vl(378, R[6], R[7]);
      box(XB + 4, R[6] + 10.5, false); text(XB + 13, R[6] + 10.5, '個人賽', 9.5);
      const cx = [140.4, 198, 231.8, 266.4, 290.9, 312.5, 335.5, 358.6], ry = [453.5, 468, 517, 532.5, 548, 563.5, 579];
      hl(ry[0], cx[1], cx[7]); ry.slice(1).forEach(y => hl(y, cx[0], cx[7])); hl(ry[0], cx[0], cx[1]);
      vl(cx[0], ry[0], ry[6]); vl(cx[7], ry[0], ry[6]); vl(cx[1], ry[0], ry[6]); cx.slice(2, 7).forEach(x => vl(x, ry[1], ry[6]));
      mid(cx[1], cx[7], ry[0], ry[1], '積分數', 9.5); mid(cx[0], cx[1], ry[0], ry[2], ['名次', '∕', '等第'], 9.5);
      [['一', '∕', '特優'], ['二', '∕', '優等'], ['三', '∕', '甲'], ['四', '∕', '乙'], ['五'], ['六']].forEach((t, k) => mid(cx[k + 1], cx[k + 2], ry[1], ry[2], t, 9.5));
      [['全縣賽', 6, 5, 4, 3, 0, 0], ['區域賽', 7, 6, 5, 4, 3, 0], ['全國賽', 8, 7, 6, 5, 4, 3], ['國際賽', 10, 9, 8, 7, 6, 5]].forEach(([n, ...v], k) => {
        const y0 = ry[k + 2], y1 = ry[k + 3]; box(cx[0] + 4, base(y0, y1), false); text(cx[0] + 13, base(y0, y1), n, 9.5);
        v.forEach((p, j) => mid(cx[j + 1], cx[j + 2], y0, y1, p, 9.5)); });
      box(XB + 4, base(ry[6], R[7]), false); text(XB + 13, base(ry[6], R[7]), '團體賽(比照個人賽積分折半計算)', 9.5);
      mid(378, XC, R[6], R[7], ['如細項', '審查表', '結果'], 9.5); cell(6, o.art.toFixed(3), o.art.toFixed(3)); }
    // 8 體適能、9 本土語言
    item(7, ['體適能', '(6 分)']); checks(XB + 4, base(R[7], R[8]), [[o.fit === 6, '已達門檻(得 6 分)'], [o.fit !== 6, '未達門檻(得 0 分)']], 60); cell(7, o.fit, o.fit);
    item(8, ['本土語言', '認證(2 分)']); checks(XB + 4, base(R[8], R[9]), [[o.lang === 2, '已認證(得 2 分)'], [o.lang !== 2, '未認證(得 0 分)']], 80); cell(8, o.lang, o.lang);

    // 備註與附件說明
    text(X0 + 3, base(660, 676), '備註：佐證資料表件，請依序排列於積分確認表後，分項說明如下。', 9.5);
    const T = [676, 692.6, 741.6, 757.4, 820.8], C = [30, 75.6, 182, 270, 363.6, 460.8, 567];
    T.forEach(y => hl(y, X0, XG)); C.slice(1, 6).forEach(x => vl(x, T[0], T[4]));
    const tbl = (y0, y1, cells) => cells.forEach((c, k) => mid(C[k], C[k + 1], y0, y1, c, 8.8, k ? 'l' : 'c'));
    tbl(T[0], T[1], ['項目', '畢業資格', '就近入學', '生涯規劃', '均衡學習', '']);
    tbl(T[1], T[2], [['附件', '說明'], ['註冊組計算7上、7', '下、8上、8下成績', '來計算及格領域數'], ['依學籍所在地，', '一律滿分計算'], ['輔導室確認學生', '家長意見'], ['註冊組查核 7', '上、7下、8上、', '8下四學期成績單'], '']);
    tbl(T[2], T[3], ['項目', '品德表現', '服務表現', '才藝表現', '體適能', '本土語言認證']);
    tbl(T[3], T[4], [['附件', '說明'], ['生教組查核個人品', '德表現獎懲明細，', '依據學生銷過後計', '算'], ['訓育組查核各項', '幹部證明及服務', '學習手冊'], ['訓育組查核獎狀', '或證明書影本'], ['體育組查核體適能', '成績'], ['註冊組查核「本土', '語言認證證書」或', '「證書影本附處室', '核章者視同正本']]);
    return ops;
  }

  // ---------- Word (docx) 版面：WordprocessingML，字型用電腦本機的標楷體 ----------
  const GRID = [3000, 2960, 2420, 2800]; // twips，對應 PDF 的四欄
  const X = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function wPara(text, o) {
    o = o || {};
    const sz = o.sz || 20;
    const runs = String(text).split('\t').map((t, i) => (i ? '<w:r><w:tab/></w:r>' : '') + (t ? `<w:r><w:rPr><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>` : '')).join('');
    return `<w:p><w:pPr>${o.pb ? '<w:pageBreakBefore/>' : ''}${o.tab ? `<w:tabs><w:tab w:val="left" w:pos="${o.tab}"/></w:tabs>` : ''}<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${o.al === 'c' ? 'center' : o.al === 'r' ? 'right' : 'left'}"/></w:pPr>${runs}</w:p>`;
  }
  function wRow(h, cells) { // cells: [span, lines(string|array), align, sz, tab]
    return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${Math.round(h * 20)}" w:hRule="atLeast"/></w:trPr>` + cells.map(([span, c, al, sz, tab], i) => {
      const w = GRID.slice(cells.slice(0, i).reduce((a, x) => a + x[0], 0)).slice(0, span).reduce((a, b) => a + b, 0);
      const lines = Array.isArray(c) ? c : [c];
      return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${lines.map(t => wPara(t, { al, sz, tab })).join('')}</w:tc>`;
    }).join('') + '</w:tr>';
  }
  const wTable = (rows, grid) => `<w:tbl><w:tblPr><w:tblW w:w="${grid.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map(g => `<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;

  function docxPage(r, o, opt, first) {
    const U = 17.3, B = v => v ? '■' : '□', rows = [];
    const sect = t => rows.push(wRow(U, [[4, t]]));
    const full = (a, b, h) => rows.push(wRow(h || U, [[1, a, 'c'], [3, b]]));
    const quad = (a, b, c, d, h) => rows.push(wRow(h || U, [[1, a, 'c'], [1, b], [1, c, 'c'], [1, d]]));
    sect('【學生基本資料】');
    full('學校：', opt.school || '');
    quad('學生姓名：', r.name, '學號：', r.sid);
    quad('班級座號：', `班級:${r.cls} 座號:${r.seat}`, '性別：', r.sex);
    quad('報名身分：', REG_ID[r.regId] || '', '身心障礙別：', DISAB[r.disab] || '');
    quad('家庭收入：', r.low ? '低收入戶學生' : r.midLow ? '中低收入戶學生' : '一般', '失業勞工子女：', r.unemp ? '是' : '否');
    quad('身分證統一編號：', r.pid, '出生年月日：', r.birth);
    quad('畢業學校代碼：', `${r.gschool} ${opt.gschoolName || ''}`.trim(), '畢業狀態：', [`畢業民國年: ${r.gyear}`, `畢業資格: ${GRAD[r.gstat] || ''}`], U * 2);
    quad('家長姓名：', r.parent, '聯絡電話：', [`住家: ${r.tel}`, `手機: ${r.mobile}`], U * 2);
    full('郵遞區號：', r.zip);
    full('聯絡地址：', r.addr);
    sect('【生涯發展規劃建議】');
    ['家長意見', '導師意見', '輔導教師意見'].forEach((lab, i) => full(lab, ['普高', '綜高', '技高'].map(k => B(r.career[i][k]) + k).join('　')));
    sect('【適性輔導】');
    full('畢業資格:', r.gq === 6 ? '畢業(6分)' : r.gq === 2 ? '修業(2分)' : '不符(0分)');
    full('就近入學:', r.near === 5 ? '就近入學生(5分)' : '非就近入學(0分)');
    sect(`【多元學習表現】得分: ${fmt(o.multi)}`);
    const d = r.dom.map(v => v ? '達標準(3分)' : '未達標準(0分)');
    rows.push(wRow(U * 3, [[1, `均衡學習 得分: ${fmt(o.bal)}`], [3, [`健康與體育:${d[0]}\t藝術:${d[1]}`, `綜合活動:${d[2]}\t科技:${d[3]}`], 'l', 20, 3800]]));
    rows.push(wRow(U * 2, [[1, `品德表現 得分: ${fmt(o.moral)}`], [3, [`大過:${r.bigD}支 / 小過:${r.smD}支 / 警告:${r.warn}支　　大功:${r.bigM}支 / 小功:${r.smM}支 / 嘉獎:${r.praise}支 / (${fmt1(o.moralReward)}分)`,
      `${B(o.moralBase === 6)}銷過後，無記過或二次(含)警告以下　${B(o.moralBase !== 6)}其他 (${o.moralBase}分)`], 'l', 17]]));
    rows.push(wRow(U * 2, [[1, `服務表現 得分: ${fmt(o.serv)}`], [3, [`擔任過班級或學生幹部 得分:${fmt(o.cadre)}分`, `志願服務學習時數 得分:${fmt(o.hourPts)}分`], 'l', 17]]));
    rows.push(wRow(U, [[1, '才藝表現：'], [3, `${fmt(o.art)}分`]]));
    rows.push(wRow(U, [[1, '體適能:'], [3, o.fit ? '已達門檻(6分)' : '未達門檻(0分)']]));
    rows.push(wRow(U, [[1, '本土語言認證:'], [3, `${fmt(o.lang)}分`]]));
    sect(`【國中教育會考表現】得分: ${fmt(o.exam)}`);
    ['國文：', '數學：', '英文：', '社會：', '自然：'].forEach((k, i) => full(k, r.exam[i] || '無成績'));
    full('寫作測驗：', r.writing == null ? '0 級分' : `${r.writing} 級分`);

    const gap = tw => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${tw}" w:lineRule="exact"/></w:pPr></w:p>`;
    const SG = [3200, 2960, 2420, 2600];
    const sig = [wRow(36, [[1, '學生簽名', 'c'], [1, ''], [1, ['國中承辦人簽章', '（集體報名）'], 'c'], [1, '']]),
      wRow(36, [[1, ['家長（或法定代理人）', '簽名'], 'c'], [1, ''], [1, ['國中教務處簽章', '（集體報名）'], 'c'], [1, '']])];
    const title = `${opt.year}學年度桃連區高級中等學校免試入學 學生基本資料暨比序項目積分確認單(A02)${opt.suffix ? ' ' + opt.suffix : ''}`;
    return wPara(title, { al: 'c', sz: 24, pb: !first }) + gap(140) + wTable(rows, GRID) + gap(220)
      + wTable(sig, SG) + wPara('＊以上資料經本校確認無誤，謹此證明。', {});
  }
  // ---- A14 的 Word 版：以 x 座標（pt）定義欄界，自動換算合併欄 ----
  function docxTable(bounds, rows) {
    const grid = bounds.slice(1).map((b, i) => Math.round((b - bounds[i]) * 20));
    const ix = x => { const i = bounds.indexOf(x); if (i < 0) throw new Error('欄界不存在 ' + x); return i; };
    const run = (t, sz, color) => `<w:r><w:rPr>${color ? `<w:color w:val="${color}"/>` : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>`;
    const para = (p, al, sz) => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${al === 'c' ? 'center' : 'left'}"/></w:pPr>${(Array.isArray(p) ? p : [[p]]).map(([t, c, s2]) => run(t, s2 || sz, c)).join('')}</w:p>`;
    const body = rows.map(({ h, cells }) => `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${Math.round(h * 20)}" w:hRule="atLeast"/></w:trPr>` + cells.map(c => {
      const a = ix(c.x0), b = ix(c.x1), w = grid.slice(a, b).reduce((s, v) => s + v, 0), sz = c.sz || 20;
      const ps = c.raw != null ? c.raw : (c.vm === 'continue' ? '<w:p/>' : (Array.isArray(c.c) ? c.c : [c.c ?? '']).map(p => para(p, c.al, sz)).join(''));
      return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${b - a > 1 ? `<w:gridSpan w:val="${b - a}"/>` : ''}${c.vm ? `<w:vMerge${c.vm === 'restart' ? ' w:val="restart"' : ''}/>` : ''}<w:vAlign w:val="${c.va || 'center'}"/></w:tcPr>${ps}</w:tc>`;
    }).join('') + '</w:tr>').join('');
    return wTable([body], grid).replace('<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>', '<w:tblCellMar><w:left w:w="50" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar>');
  }
  function docxPageA14(r, o, opt, first) {
    const B = v => v ? '■' : '□', f2 = v => r1(v).toFixed(2);
    const X0 = 30, XA = 52, XB = 122, XC = 421, XD = 451, XE = 480, XF = 523, XG = 567;
    const bounds = [X0, XA, XB, 216, 251, 306, 323, 378, XC, XD, XE, XF, XG];
    const c = (x0, x1, content, o2) => Object.assign({ x0, x1, c: content }, o2 || {});
    const C = { al: 'c' }, S = { sz: 19 }, SC = { al: 'c', sz: 19 };
    const rows = [];
    rows.push({ h: 15.8, cells: [c(X0, XB, '學生姓名', C), c(XB, 251, r.name, C), c(251, 323, '性別', C), c(323, XC, r.sex, C), c(XC, XD, '班級', C), c(XD, XE, r.cls, C), c(XE, XF, '座號', C), c(XF, XG, r.seat, C)] });
    rows.push({ h: 16.5, cells: [c(X0, XB, '出生年月日', C), c(XB, 251, r.birth, C), c(251, 323, '身份證字號', C), c(323, XG, r.pid)] });
    rows.push({ h: 34.6, cells: [c(X0, XB, '聯絡方式', C), c(XB, XC, `家中電話或行動電話：${[r.tel, r.mobile].filter(Boolean).join(' / ')}`), c(XC, XD, ['試算', '積分'], SC), c(XD, XE, ['採計', '積分'], SC), c(XE, XF, ['導師確認', '簽　　章'], { al: 'c', sz: 17 }), c(XF, XG, ['家長確認', '簽　　名'], { al: 'c', sz: 17 })] });
    rows.push({ h: 14.4, cells: [c(X0, XA, '項次', { al: 'c', sz: 15 }), c(XA, XB, '審查項目', C), c(XB, XG, '【適性輔導】(17 分)+【多元學習】(上限 35 分)', C)] });
    let firstItem = true;
    const sign = () => { const vm = firstItem ? 'restart' : 'continue'; firstItem = false; return [c(XE, XF, '', { vm }), c(XF, XG, '', { vm })]; };
    // 一列一項；sub 為子列（項次、審查項目以 vMerge 合併）
    const item = (n, label, subs) => subs.forEach((s, k) => rows.push({ h: s.h, cells: [
      c(X0, XA, k ? '' : String(n), Object.assign({ al: 'c' }, subs.length > 1 ? { vm: k ? 'continue' : 'restart' } : {})),
      c(XA, XB, k ? '' : label, Object.assign({ al: 'c' }, subs.length > 1 ? { vm: k ? 'continue' : 'restart' } : {})),
      ...s.cells, ...sign()] }));
    const chk = items => items.map(([on, t]) => B(on) + t).join('　　');

    item(1, '畢業資格', [{ h: 16, cells: [c(XB, XC, chk([[r.gq === 6, '畢業(6 分)'], [r.gq === 2, '修業(2 分)'], [r.gq === 0, '未畢業(0 分)']])), c(XC, XD, r.gq, C), c(XD, XE, r.gq, C)] }]);
    item(2, '就近入學', [{ h: 15.7, cells: [c(XB, XC, chk([[r.near === 5, '屬桃連區(5 分)'], [r.near !== 5, '他區(0 分)']])), c(XC, XD, '不填', C), c(XD, XE, r.near, C)] }]);
    item(3, ['生涯規劃', '(6 分)', '(可複選)'], ['(1)家長意見', '(2)導師意見', '(3)輔導老師意見'].map((lab, k) => ({ h: 16.3, cells: [
      c(XB, 216, lab), c(216, XC, ['普高', '綜高', '技高'].map(t => B(r.career[k][t]) + t).join('　')),
      c(XC, XD, k ? '' : ['不填', '但須', '確認'], { al: 'c', sz: 19, vm: k ? 'continue' : 'restart' }), c(XD, XE, '', { vm: k ? 'continue' : 'restart' })] })));
    item(4, ['均衡學習', '(最高9 分)'], ['健康與體育', '藝術', '綜合活動', '科技'].map((lab, k) => ({ h: 16.2, cells: [
      c(XB, 216, lab), c(216, XC, chk([[r.dom[k], '及格(3 分)'], [!r.dom[k], '不及格(0 分)']])), c(XC, XD, r.dom[k] * 3, C),
      c(XD, XE, k ? '' : fmt(o.bal), { al: 'c', vm: k ? 'continue' : 'restart' })] })));
    item(5, ['品德表現', '(10 分)'], [
      { h: 47.5, cells: [c(XB, 378, [`${B(r.bigM > 0)}大功( ${r.bigM} )支(每支 4.5 分)　${B(r.bigD > 0)}大過( ${r.bigD} )支`, `${B(r.smM > 0)}記功( ${r.smM} )支(每支 1.5 分)　${B(r.smD > 0)}小過( ${r.smD} )支`, `${B(r.praise > 0)}嘉獎( ${r.praise} )支(每支 0.5 分)　${B(r.warn > 0)}警告( ${r.warn} )支`], S),
        c(378, XC, ['獎勵最', '高6 分'], SC), c(XC, XD, f2(o.moralReward), { al: 'c', sz: 17 }), c(XD, XE, f2(o.moral), { al: 'c', sz: 17, vm: 'restart' })] },
      { h: 31, cells: [c(XB, 378, [`${B(o.moralBase === 6)}銷過後無記過或二次(含)警告以下紀錄(得6 分)`, `${B(o.moralBase !== 6)}其他(0 分)`], S),
        c(378, XC, ['左列二', '選一'], SC), c(XC, XD, o.moralBase, C), c(XD, XE, '', { vm: 'continue' })] }]);
    item(6, ['服務表現', '(10 分)'], [
      { h: 49, cells: [c(XB, 306, ['□擔任班級內幹部(　　)學期', '□自治市幹部(　　)學期', '□社團幹部(　　)學期'], S), c(306, XC, ['任滿1 學期得2 分，', '最高4 分。'], S), c(XC, XD, fmt(o.cadre), C), c(XD, XE, f2(o.serv), { al: 'c', sz: 17, vm: 'restart' })] },
      { h: 16.5, cells: [c(XB, XC, [[[`志願服務學習( ${r.hours.toFixed(2)} )小時 `], ['(取整數小時計，每小時0.3 分)', 'DD0000', 17]]], S), c(XC, XD, fmt(o.hourPts), C), c(XD, XE, '', { vm: 'continue' })] }]);
    // 才藝：儲存格內放一個巢狀表格
    const tb = [140.4, 198, 231.8, 266.4, 290.9, 312.5, 335.5, 358.6];
    const nested = docxTable(tb, [
      { h: 14, cells: [c(tb[0], tb[1], ['名次', '∕', '等第'], { al: 'c', sz: 19, vm: 'restart' }), c(tb[1], tb[7], '積分數', SC)] },
      { h: 49, cells: [c(tb[0], tb[1], '', { vm: 'continue' }), ...[['一', '∕', '特優'], ['二', '∕', '優等'], ['三', '∕', '甲'], ['四', '∕', '乙'], ['五'], ['六']].map((t, k) => c(tb[k + 1], tb[k + 2], t, SC))] },
      ...[['全縣賽', 6, 5, 4, 3, 0, 0], ['區域賽', 7, 6, 5, 4, 3, 0], ['全國賽', 8, 7, 6, 5, 4, 3], ['國際賽', 10, 9, 8, 7, 6, 5]].map(([n, ...v]) => ({ h: 15.4, cells: [c(tb[0], tb[1], '□' + n, S), ...v.map((p, j) => c(tb[j + 1], tb[j + 2], p, SC))] }))]);
    const pS = t => `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:rPr><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r></w:p>`;
    item(7, ['才藝表現', '(5 分)'], [{ h: 158.5, cells: [c(XB, 378, null, { raw: pS('□個人賽') + nested.replace('<w:tblW w:w="', '<w:tblInd w:w="300" w:type="dxa"/><w:tblW w:w="') + pS('□團體賽(比照個人賽積分折半計算)'), va: 'top' }),
      c(378, XC, ['如細項', '審查表', '結果'], SC), c(XC, XD, o.art.toFixed(3), { al: 'c', sz: 16 }), c(XD, XE, o.art.toFixed(3), { al: 'c', sz: 16 })] }]);
    item(8, ['體適能', '(6 分)'], [{ h: 31.6, cells: [c(XB, XC, chk([[o.fit === 6, '已達門檻(得 6 分)'], [o.fit !== 6, '未達門檻(得 0 分)']])), c(XC, XD, o.fit, C), c(XD, XE, o.fit, C)] }]);
    item(9, ['本土語言', '認證(2 分)'], [{ h: 31.4, cells: [c(XB, XC, chk([[o.lang === 2, '已認證(得 2 分)'], [o.lang !== 2, '未認證(得 0 分)']])), c(XC, XD, o.lang, C), c(XD, XE, o.lang, C)] }]);

    const T = [30, 75.6, 182, 270, 363.6, 460.8, 567], N = { sz: 17 }, NC = { al: 'c', sz: 17 };
    const note = docxTable(T, [
      { h: 16, cells: [c(T[0], T[6], '備註：佐證資料表件，請依序排列於積分確認表後，分項說明如下。', S)] },
      { h: 16.6, cells: [c(T[0], T[1], '項目', NC), ...['畢業資格', '就近入學', '生涯規劃', '均衡學習', ''].map((t, k) => c(T[k + 1], T[k + 2], t, N))] },
      { h: 49, cells: [c(T[0], T[1], ['附件', '說明'], NC), ...[['註冊組計算7上、7', '下、8上、8下成績', '來計算及格領域數'], ['依學籍所在地，', '一律滿分計算'], ['輔導室確認學生', '家長意見'], ['註冊組查核 7', '上、7下、8上、', '8下四學期成績單'], ''].map((t, k) => c(T[k + 1], T[k + 2], t, N))] },
      { h: 15.8, cells: [c(T[0], T[1], '項目', NC), ...['品德表現', '服務表現', '才藝表現', '體適能', '本土語言認證'].map((t, k) => c(T[k + 1], T[k + 2], t, N))] },
      { h: 63.4, cells: [c(T[0], T[1], ['附件', '說明'], NC), ...[['生教組查核個人品', '德表現獎懲明細，', '依據學生銷過後計', '算'], ['訓育組查核各項', '幹部證明及服務', '學習手冊'], ['訓育組查核獎狀', '或證明書影本'], ['體育組查核體適能', '成績'], ['註冊組查核「本土', '語言認證證書」或', '「證書影本附處室', '核章者視同正本']].map((t, k) => c(T[k + 1], T[k + 2], t, N))] }]);
    const title = `${opt.school || ''} ${opt.year}學年度桃連區高級中等學校免試入學 多元學習表現項目積分確認表(A14)`.trim();
    return wPara(title, { al: 'c', sz: 23, pb: !first }) + '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="200" w:lineRule="exact"/></w:pPr></w:p>' + docxTable(bounds, rows) + '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>' + note + '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
  }

  function docxFiles(list, opt, formName) {
    const pageFn = formName === 'A14' ? docxPageA14 : docxPage;
    const body = list.map((x, i) => pageFn(x.r, x.o, opt, i === 0)).join('');
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const KAI = '<w:rFonts w:ascii="標楷體" w:eastAsia="標楷體" w:hAnsi="標楷體" w:cs="標楷體" w:hint="eastAsia"/>';
    return {
      '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      'word/_rels/document.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'word/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>${KAI}<w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="zh-TW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
      'word/document.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="420" w:right="360" w:bottom="280" w:left="360" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`
    };
  }

  // ---------- A16_1 多元學習表現項目統計表（Excel，版面同系統匯出檔）----------
  function a16Files(list, opt) {
    const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const col = i => String.fromCharCode(65 + i);
    const str = (ref, v, st) => `<c r="${ref}" t="inlineStr" s="${st}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    const numc = (ref, v) => `<c r="${ref}" s="1"><v>${r1(v)}</v></c>`;
    const title = `${opt.year}學年度桃連區高級中等學校免試入學 多元學習表現項目統計表(Excel)${opt.suffix ? ' ' + opt.suffix : ''}`;
    const head = ['學校名稱', '班級', '座號', '姓名', '均衡學習', '品德表現', '服務表現', '才藝表現', '體適能', '本土語言認證', '多元學習表現總積分', '多元學習表現採計分數'];
    const rows = [`<row r="1">${str('A1', title, 2)}${head.slice(1).map((_, i) => `<c r="${col(i + 1)}1" s="2"/>`).join('')}</row>`,
      `<row r="2">${head.map((h, i) => str(col(i) + '2', h, 3)).join('')}</row>`];
    list.forEach(({ r, o }, k) => {
      const n = k + 3;
      rows.push(`<row r="${n}">${str('A' + n, opt.school || '', 1)}${str('B' + n, r.cls, 1)}${str('C' + n, r.seat, 1)}${str('D' + n, r.name, 1)}`
        + [o.bal, o.moral, o.serv, o.art, o.fit, o.lang, o.multiRaw, o.multi].map((v, i) => numc(col(i + 4) + n, v)).join('') + '</row>');
    });
    const W = [15.66, 9.11, 9.11, 20, 10.89, 9.11, 9.11, 9.11, 9.11, 15.66, 22.66, 25.11];
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    return {
      '[Content_Types].xml': `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
      'xl/workbook.xml': `${X}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="工作表1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/styles.xml': `${X}<styleSheet xmlns="${MAIN}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>`
        + `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFB7DEE8"/><bgColor indexed="64"/></patternFill></fill></fills>`
        + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>`
        + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`
        + `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>`
        + `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>`
        + `<xf numFmtId="0" fontId="0" fillId="2" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml': `${X}<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${W.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="1"><mergeCell ref="A1:L1"/></mergeCells><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`
    };
  }

  const api = { FORMAT, a16Files, docxFiles, layoutA14, COLS, REG_ID, DISAB, STU_ID, GRAD, mapHeader, normalize, score, crossCheck, layout, checkTwId, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.A02 = api;
})(this);
