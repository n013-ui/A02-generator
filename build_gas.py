"""把 A02 產生器打包成 Google Apps Script 網頁應用程式（輸出到 gas/ 資料夾，再用 clasp push）"""
import base64, json, pathlib, sys

HERE = pathlib.Path(__file__).parent
OUT = HERE / 'gas'
OUT.mkdir(exist_ok=True)
for f in OUT.glob('font_*.html'):
    f.unlink()

core = (HERE / 'a02-core.js').read_text(encoding='utf8')
page = (HERE / 'index.html').read_text(encoding='utf8')
assert '</script' not in core

# 字型放在雲端硬碟（兩個檔案），每個檔案再切 3 段傳給瀏覽器，共 6 段
FONT_IDS = ['1hCJNTZPAci0znGzPLOnKhEjM71Ff4xhj', '1KIKHCP-mUmzr0c2gC_3NlBrMQpu9yxrw']
N = len(FONT_IDS) * 3
loader = """<script>
window.__gasFont = () => {
  const call = (fn, ...a) => new Promise((ok, no) => google.script.run.withSuccessHandler(ok).withFailureHandler(no)[fn](...a));
  return Promise.all(Array.from({ length: %d }, (_, i) => call('fontChunk', i))).then(parts => {
    const bins = parts.map(p => { const s = atob(p), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; });
    const out = new Uint8Array(bins.reduce((a, b) => a + b.length, 0)); let o = 0;
    bins.forEach(b => { out.set(b, o); o += b.length; });
    return out.buffer;
  });
};
</script>""" % N

old = '<script src="a02-core.js"></script>'
assert page.count(old) == 1
# 官方空白範本（含填寫說明，學生資料列已清空），內嵌成 base64
tpl = base64.b64encode((HERE / 'template_v5.4.xlsx').read_bytes()).decode()
page = page.replace(old, loader + '\n<script>window.__gasTpl = "' + tpl + '";</script>\n<script>\n' + core + '\n</script>')
(OUT / 'index.html').write_text(page, encoding='utf8')

(OUT / 'Code.gs').write_text(("""// A02 學生基本資料暨比序項目積分確認單產生器（桃連區）
// 學生資料只在使用者的瀏覽器中處理；伺服器端只負責提供網頁與字型。
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('A02／A14 確認單產生器')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// 字型存放在雲端硬碟（兩個檔案），每檔切 3 段回傳
const FONT_IDS = %s;
function fontChunk(i) {
  const bytes = DriveApp.getFileById(FONT_IDS[Math.floor(i / 3)]).getBlob().getBytes();
  const size = Math.ceil(bytes.length / 3), k = i %% 3;
  return Utilities.base64Encode(bytes.slice(k * size, (k + 1) * size));
}

// 第一次部署前在編輯器執行一次，完成授權
function authorize() {
  FONT_IDS.forEach(id => Logger.log(DriveApp.getFileById(id).getName()));
}
""" % json.dumps(FONT_IDS)), encoding='utf8')

(OUT / 'appsscript.json').write_text(json.dumps({
    "timeZone": "Asia/Taipei",
    "exceptionLogging": "STACKDRIVER",
    "runtimeVersion": "V8",
    "oauthScopes": ["https://www.googleapis.com/auth/drive.readonly"],
    "webapp": {"executeAs": "USER_DEPLOYING", "access": "ANYONE"}
}, indent=2), encoding='utf8')

print(f'OK：index.html {len(page)//1024} KB，字型 {N} 段（雲端硬碟）')
