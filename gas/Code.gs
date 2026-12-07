// A02 學生基本資料暨比序項目積分確認單產生器（桃連區）
// 學生資料只在使用者的瀏覽器中處理；伺服器端只負責提供網頁與字型。
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('A02／A14 確認單產生器')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// 字型存放在雲端硬碟（兩個檔案），每檔切 3 段回傳
const FONT_IDS = ["1hCJNTZPAci0znGzPLOnKhEjM71Ff4xhj", "1KIKHCP-mUmzr0c2gC_3NlBrMQpu9yxrw"];
function fontChunk(i) {
  const bytes = DriveApp.getFileById(FONT_IDS[Math.floor(i / 3)]).getBlob().getBytes();
  const size = Math.ceil(bytes.length / 3), k = i % 3;
  return Utilities.base64Encode(bytes.slice(k * size, (k + 1) * size));
}

// 第一次部署前在編輯器執行一次，完成授權
function authorize() {
  FONT_IDS.forEach(id => Logger.log(DriveApp.getFileById(id).getName()));
}
