/* A02 產生器核心：欄位定義、驗證、積分計算、版面（瀏覽器與 Node 共用）
   積分依據：桃連區高級中等學校免試入學比序項目積分對照表（116 學年度適用） */
(function (root) {
  'use strict';

  // ---------- 欄位定義（對應「學生資料匯入格式 v5.3」）----------
  // req: 必有欄位；opt: 可無欄位
  const COLS = [
    ['考區代碼', 'req'], ['集報單位代碼', 'req'], ['序號', 'opt'], ['學號', 'req'], ['班級', 'req'], ['座號', 'req'],
    ['學生姓名', 'req'], ['身分證統一編號', 'req'], ['非中華民國身分證號', 'opt'], ['性別', 'req'],
    ['出生年(民國年)', 'req'], ['出生月', 'req'], ['出生日', 'req'], ['畢業學校代碼', 'req'], ['畢業年(民國年)', 'req'],
    ['畢業狀態', 'req'], ['學生身分', 'req'], ['學生報名身分', 'req'], ['身心障礙', 'req'], ['就學區', 'opt'],
    ['低收入戶', 'req'], ['中低收入戶', 'req'], ['失業勞工子女', 'req'], ['資料授權', 'req'], ['家長姓名', 'req'],
    ['市內電話', 'req'], ['市內電話分機', 'opt'], ['行動電話', 'req'], ['郵遞區號', 'req'], ['聯絡地址', 'req'], ['EMail', 'opt'],
    ['畢業資格', 'req'], ['就近入學', 'req'], ['健康與體育', 'req'], ['藝術', 'req'], ['綜合活動', 'req'], ['科技', 'req'],
    ['大過支數', 'req'], ['小過支數', 'req'], ['警告支數', 'req'], ['大功支數', 'req'], ['小功支數', 'req'], ['嘉獎支數', 'req'],
    ['擔任過班級或學生幹部得分', 'req'], ['志願服務學習時數', 'req'], ['才藝表現', 'req'], ['體適能', 'req'],
    ['家長意見_普高', 'req'], ['家長意見_技高', 'req'], ['家長意見_綜高', 'req'],
    ['導師意見_普高', 'req'], ['導師意見_技高', 'req'], ['導師意見_綜高', 'req'],
    ['輔導教師意見_普高', 'req'], ['輔導教師意見_技高', 'req'], ['輔導教師意見_綜高', 'req'], ['本土語言認證', 'req'],
    // 選填：正式報名時若有會考成績可加這幾欄
    ['會考國文', 'opt'], ['會考數學', 'opt'], ['會考英語', 'opt'], ['會考社會', 'opt'], ['會考自然', 'opt'], ['寫作測驗', 'opt']
  ];
  const ALIAS = { '低收入戶學生': '低收入戶', '中低收入戶學生': '中低收入戶', '畢、肄或修業': '畢業狀態', '畢肄或修業': '畢業狀態', 'Email': 'EMail', 'E-mail': 'EMail', 'email': 'EMail' };

  const REG_ID = { '0': '一般生', '1': '身障生', '2': '原住民(有母語認證)', '3': '原住民(無母語認證)', '4': '蒙藏生',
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
  function mapHeader(hdr) {
    const idx = {}, unknown = [];
    hdr.forEach((h, i) => {
      let k = s(h).replace(/\s+/g, ''); k = ALIAS[k] || k;
      if (COLS.some(c => c[0] === k)) { if (!(k in idx)) idx[k] = i; } else if (k) unknown.push(s(h));
    });
    const missing = COLS.filter(c => c[1] === 'req' && !(c[0] in idx)).map(c => c[0]);
    return { idx, missing, unknown };
  }

  // ---------- 單筆整理 + 驗證 ----------
  function normalize(row, idx, rowNo) {
    const g = k => (k in idx) ? row[idx[k]] : '';
    const err = [], warn = [];
    const E = (f, m) => err.push({ f, m }), W = (f, m) => warn.push({ f, m });
    const r = { rowNo };

    const pad = (k, len, label) => {
      let v = s(g(k));
      if (v !== '' && /^\d+$/.test(v) && v.length < len) { W(k, `${label || k}「${v}」不足 ${len} 碼，已自動補 0`); v = v.padStart(len, '0'); }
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

    r.foreign = s(g('非中華民國身分證號')).toUpperCase();
    r.pid = s(g('身分證統一編號')).toUpperCase();
    if (r.foreign && r.foreign !== 'V') E('非中華民國身分證號', '此欄只能填 V 或留空白');
    if (!r.pid) E('身分證統一編號', '身分證統一編號空白');
    else if (r.foreign !== 'V') {
      if (!/^[A-Z][1289]\d{8}$/.test(r.pid)) E('身分證統一編號', `身分證號格式錯誤：${r.pid}`);
      else if (!checkTwId(r.pid)) E('身分證統一編號', `身分證號檢查碼錯誤：${r.pid}`);
    }

    const sex = s(g('性別'));
    r.sex = ({ '1': '男', '2': '女', '男': '男', '女': '女' })[sex] || '';
    if (!r.sex) E('性別', `性別應為 1/男 或 2/女（目前：「${sex}」）`);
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

    const code = (k, map) => { const v = s(g(k)).toUpperCase(); if (!(v in map)) E(k, `${k}代碼「${v}」不在清單內`); return v; };
    r.stuId = code('學生身分', STU_ID); r.regId = code('學生報名身分', REG_ID); r.disab = code('身心障礙', DISAB);
    if (r.regId === '1' && r.disab === '0') W('學生報名身分', '報名身分為身障生，但身心障礙欄為 0');
    if (r.regId === '2' || r.regId === '3') { if (r.stuId !== '1') W('學生報名身分', '報名身分為原住民，但學生身分不是 1/原住民'); }

    const yn = k => { const v = s(g(k)); if (v !== '0' && v !== '1') { E(k, `${k}只能填 0 或 1（目前：「${v}」）`); return 0; } return +v; };
    r.low = yn('低收入戶'); r.midLow = yn('中低收入戶'); r.unemp = yn('失業勞工子女'); r.auth = yn('資料授權');
    if (r.low && r.midLow) E('低收入戶', '低收入戶與中低收入戶不可同時為 1');
    if (s(g('資料授權')) === '0') W('資料授權', '資料授權為 0（不同意）');

    r.parent = s(g('家長姓名')); if (!r.parent) W('家長姓名', '家長姓名空白');
    const phone = (k, isMobile) => {
      let v = s(g(k));
      if (/[-()\s]/.test(v)) { W(k, `${k}含 - ( ) 或空白，已移除`); v = v.replace(/[-()\s]/g, ''); }
      if (v && !/^\d+$/.test(v)) E(k, `${k}只能是數字`);
      if (v && v[0] !== '0' && /^\d+$/.test(v)) { W(k, `${k}開頭缺 0（Excel 數字格式常見），已補 0`); v = '0' + v; }
      if (v.length > 14) E(k, `${k}超過 14 碼`);
      if (isMobile && v && !/^09\d{8}$/.test(v)) W(k, `行動電話不是 09 開頭 10 碼：${v}`);
      return v;
    };
    r.tel = phone('市內電話'); r.ext = s(g('市內電話分機')); r.mobile = phone('行動電話', true);
    if (!r.tel && !r.mobile) E('行動電話', '市內電話與行動電話至少填一個');
    r.zip = s(g('郵遞區號')); if (!/^\d{3}$/.test(r.zip)) E('郵遞區號', '郵遞區號須為 3 碼');
    r.addr = s(g('聯絡地址')); if (!r.addr) E('聯絡地址', '聯絡地址空白');
    r.email = s(g('EMail')); if (r.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) W('EMail', 'EMail 格式看起來不正確');

    // 積分欄
    const pick = (k, allowed) => { const v = s(g(k)); if (!allowed.includes(v)) { E(k, `${k}只能填 ${allowed.join('/')}（目前：「${v}」）`); return 0; } return +v; };
    const cnt = k => { const v = s(g(k)); if (v === '') return 0; if (!isInt(v)) { E(k, `${k}須為 0 以上整數（目前：「${v}」）`); return 0; } return +v; };
    r.gq = pick('畢業資格', ['0', '2', '6']);
    if (r.gstat === '1' && r.gq !== 6) W('畢業資格', '畢業狀態為「畢業」但畢業資格不是 6 分');
    if (r.gstat === '2' && r.gq !== 2) W('畢業資格', '畢業狀態為「修業」但畢業資格不是 2 分');
    r.near = pick('就近入學', ['0', '5']);
    r.dom = ['健康與體育', '藝術', '綜合活動', '科技'].map(k => pick(k, ['0', '1']));
    r.bigD = cnt('大過支數'); r.smD = cnt('小過支數'); r.warn = cnt('警告支數');
    r.bigM = cnt('大功支數'); r.smM = cnt('小功支數'); r.praise = cnt('嘉獎支數');
    r.cadre = pick('擔任過班級或學生幹部得分', ['0', '2', '4']);
    const h = num(g('志願服務學習時數'));
    if (s(g('志願服務學習時數')) === '') r.hours = 0;
    else if (!(h >= 0)) { E('志願服務學習時數', '志願服務學習時數須為 0 以上數字'); r.hours = 0; }
    else { r.hours = h; if (h > 300) W('志願服務學習時數', `時數 ${h} 偏高，請確認填的是「時數」不是「分數」`); }
    const art = num(g('才藝表現'));
    if (!(art >= 0 && art <= 5 && Number.isInteger(art * 2))) { E('才藝表現', `才藝表現須為 0–5 分、以 0.5 為單位（目前：「${s(g('才藝表現'))}」）`); r.art = 0; } else r.art = art;
    r.fit = pick('體適能', ['0', '6']);
    r.career = ['家長意見', '導師意見', '輔導教師意見'].map(p => ({ 普高: pick(p + '_普高', ['0', '1']), 技高: pick(p + '_技高', ['0', '1']), 綜高: pick(p + '_綜高', ['0', '1']) }));
    r.lang = pick('本土語言認證', ['0', '2']);
    // 會考（選填）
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
    o.multi = Math.min(35, r1(o.bal + o.moral + o.serv + o.art + o.fit + o.lang));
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
    quad('家庭收入：', r.low ? '低收入戶' : r.midLow ? '中低收入戶' : '一般', '失業勞工子女：', r.unemp ? '是' : '否');
    quad('身分證統一編號：', r.pid, '出生年月日：', r.birth);
    quad('畢業學校代碼：', `${r.gschool} ${opt.gschoolName || ''}`.trim(), '畢業狀態：', [`畢業民國年: ${r.gyear}`, `畢業資格: ${GRAD[r.gstat] || ''}`], U * 2);
    quad('家長姓名：', r.parent, '聯絡電話：', [`住家: ${r.tel}${r.ext ? ' #' + r.ext : ''}`, `手機: ${r.mobile}`], U * 2);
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
    quad('家庭收入：', r.low ? '低收入戶' : r.midLow ? '中低收入戶' : '一般', '失業勞工子女：', r.unemp ? '是' : '否');
    quad('身分證統一編號：', r.pid, '出生年月日：', r.birth);
    quad('畢業學校代碼：', `${r.gschool} ${opt.gschoolName || ''}`.trim(), '畢業狀態：', [`畢業民國年: ${r.gyear}`, `畢業資格: ${GRAD[r.gstat] || ''}`], U * 2);
    quad('家長姓名：', r.parent, '聯絡電話：', [`住家: ${r.tel}${r.ext ? ' #' + r.ext : ''}`, `手機: ${r.mobile}`], U * 2);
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
  function docxFiles(list, opt) {
    const body = list.map((x, i) => docxPage(x.r, x.o, opt, i === 0)).join('');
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

  const api = { docxFiles, COLS, REG_ID, DISAB, STU_ID, GRAD, mapHeader, normalize, score, crossCheck, layout, checkTwId, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.A02 = api;
})(this);
