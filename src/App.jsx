import { useEffect, useMemo, useState } from 'react';
// ===== Firebase 設定 =====
import { db, rtdb } from './firebase';
// ===== Firestore（紀錄作答）=====
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where
} from 'firebase/firestore';
// ===== Realtime DB（在線人數）=====
import { ref, set, onValue, onDisconnect, remove } from 'firebase/database';
import './App.css';

// ===== 前導照片本機持久化（IndexedDB）=====
// 先讓同一裝置、同一 session 在重新整理後仍可保留照片。
// 正式跨裝置同步將在後續接 Firebase Storage。
const PRELUDE_PHOTO_DB_NAME = "trafficPuzzleMedia";
const PRELUDE_PHOTO_STORE = "preludePhotos";

const openPreludePhotoDb = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("此瀏覽器不支援 IndexedDB"));
      return;
    }

    const request = indexedDB.open(PRELUDE_PHOTO_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PRELUDE_PHOTO_STORE)) {
        const store = database.createObjectStore(PRELUDE_PHOTO_STORE, { keyPath: "id" });
        store.createIndex("session_id", "session_id", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB 開啟失敗"));
  });

const savePreludePhotoToDevice = async ({ sessionId, blockId, dataUrl, fileName }) => {
  if (!sessionId || !blockId || !dataUrl) return;
  const database = await openPreludePhotoDb();

  await new Promise((resolve, reject) => {
    const transaction = database.transaction(PRELUDE_PHOTO_STORE, "readwrite");
    transaction.objectStore(PRELUDE_PHOTO_STORE).put({
      id: `${sessionId}:${blockId}`,
      session_id: sessionId,
      block_id: blockId,
      data_url: dataUrl,
      file_name: fileName || "",
      updated_at: Date.now()
    });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("照片保存失敗"));
  });

  database.close();
};

const loadPreludePhotosFromDevice = async (sessionId) => {
  if (!sessionId) return [];
  const database = await openPreludePhotoDb();

  const result = await new Promise((resolve, reject) => {
    const transaction = database.transaction(PRELUDE_PHOTO_STORE, "readonly");
    const store = transaction.objectStore(PRELUDE_PHOTO_STORE);
    const index = store.index("session_id");
    const request = index.getAll(sessionId);

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("照片讀取失敗"));
  });

  database.close();
  return result;
};

const deletePreludePhotoFromDevice = async (sessionId, blockId) => {
  if (!sessionId || !blockId) return;
  const database = await openPreludePhotoDb();

  await new Promise((resolve, reject) => {
    const transaction = database.transaction(PRELUDE_PHOTO_STORE, "readwrite");
    transaction.objectStore(PRELUDE_PHOTO_STORE).delete(`${sessionId}:${blockId}`);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("照片刪除失敗"));
  });

  database.close();
};
const ALLOWED_ACCESS_CODES = {
  KWA1116: {
    userName: "KWA1116 玩家",
    userCode: "KWA1116"
  },
  WSN1208: {
    userName: "WSN1208 玩家",
    userCode: "WSN1208"
  },
  TEST0706: {
    userName: "TEST0706 測試玩家",
    userCode: "TEST0706"
  },
  DEMOJUDGE: {
    userName: "評審 Demo 玩家",
    userCode: "DEMOJUDGE"
  },
  TRAFFIC09161: {
    userName: "TRAFFIC09161 測試玩家",
    userCode: "TRAFFIC09161"
  },
  TRAFFIC09162: {
    userName: "TRAFFIC09162 測試玩家",
    userCode: "TRAFFIC09162"
  },
  TRAFFIC0919: {
    userName: "TRAFFIC0919 測試玩家",
    userCode: "TRAFFIC0919"
  },
  X7K4M2Q9: {
    userName: "測試玩家 01",
    userCode: "X7K4M2Q9"
  },
  P3N8V5R1: {
    userName: "測試玩家 02",
    userCode: "P3N8V5R1"
  },
  T6B2Y9L4: {
    userName: "測試玩家 03",
    userCode: "T6B2Y9L4"
  },
  H9Q5C7W2: {
    userName: "測試玩家 04",
    userCode: "H9Q5C7W2"
  },
  M4Z8K1P6: {
    userName: "測試玩家 05",
    userCode: "M4Z8K1P6"
  },
  R2F7N9X3: {
    userName: "測試玩家 06",
    userCode: "R2F7N9X3"
  },
  V8D3L6Q1: {
    userName: "測試玩家 07",
    userCode: "V8D3L6Q1"
  },
  C5T9M2H7: {
    userName: "測試玩家 08",
    userCode: "C5T9M2H7"
  },
  Y1P6R4K8: {
    userName: "測試玩家 09",
    userCode: "Y1P6R4K8"
  },
  B7W2N5Z9: {
    userName: "測試玩家 10",
    userCode: "B7W2N5Z9"
  },
  Q4H8V1C6: {
    userName: "測試玩家 11",
    userCode: "Q4H8V1C6"
  },
  L9M3X7T2: {
    userName: "測試玩家 12",
    userCode: "L9M3X7T2"
  },
  K2R6P8D4: {
    userName: "測試玩家 13",
    userCode: "K2R6P8D4"
  },
  N5C1Y9W7: {
    userName: "測試玩家 14",
    userCode: "N5C1Y9W7"
  },
  F8Q4L2V6: {
    userName: "測試玩家 15",
    userCode: "F8Q4L2V6"
  },
  Z3T7H5M1: {
    userName: "測試玩家 16",
    userCode: "Z3T7H5M1"
  },
  W6P2K9R4: {
    userName: "測試玩家 17",
    userCode: "W6P2K9R4"
  },
  D1V8N3Q7: {
    userName: "測試玩家 18",
    userCode: "D1V8N3Q7"
  },
  J7M4C9X2: {
    userName: "測試玩家 19",
    userCode: "J7M4C9X2"
  },
  G2Y6T8P5: {
    userName: "測試玩家 20",
    userCode: "G2Y6T8P5"
  }
};

const TEST_ACCESS_CODES = new Set([
  "X7K4M2Q9", "P3N8V5R1", "T6B2Y9L4", "H9Q5C7W2", "M4Z8K1P6",
  "R2F7N9X3", "V8D3L6Q1", "C5T9M2H7", "Y1P6R4K8", "B7W2N5Z9",
  "Q4H8V1C6", "L9M3X7T2", "K2R6P8D4", "N5C1Y9W7", "F8Q4L2V6",
  "Z3T7H5M1", "W6P2K9R4", "D1V8N3Q7", "J7M4C9X2", "G2Y6T8P5"
]);

const LETTER_CONTENT = `親愛的小郵差調查員：

郵差老張在送信途中遇到了危險，卻還不清楚問題究竟藏在哪一段街道。

現在，請你接下這份調查任務，依序打開三份任務檔案：先觀察身邊的步行環境，再破解安全過馬路的密碼，最後找出能讓道路更安全的設計。

仔細觀察、蒐集線索、解開謎題，幫大家找出更安全的通行方式。準備好開始調查了嗎？`;

const DEMO_MODE = true;
const DEMO_END_LEVEL = 3;
const TIMING_RULE_VERSION = "v2-prelude-three-level-flow";

// ===== 前導任務正式內容 =====
const PRELUDE_TITLE = "找到那個讓郵差受傷的街道";
const PRELUDE_DESCRIPTION =
  "先觀察下方的街道元素，再找找周遭是否有相似的情況。觀察時請留在人行道等安全位置，留意周圍交通與是否有車輛接近；不要走進車道，也不要為了拍照靠近車輛。";
const PRELUDE_COMPLETE_MESSAGE =
  "謝謝你紀錄了街道上的這些照片，可以打開第一關的謎題包正式開始解謎了！";

const PRELUDE_BLOCKS = [
  {
    id: "prelude-01",
    label: "OBSERVATION 01",
    title: "放在路邊的三角錐",
    description: "看看三角錐有沒有擋住行人走路的空間。"
  },
  {
    id: "prelude-02",
    label: "OBSERVATION 02",
    title: "停在車格外的汽機車們",
    description: "觀察停在車格外的車輛，是否讓行人不好通過。"
  },
  {
    id: "prelude-03",
    label: "OBSERVATION 03",
    title: "插在柏油路上的燈桿、電線桿、號誌桿或變電箱",
    description: "留意這些設施會不會占用人行空間，讓行人需要繞路。"
  }
];

// 成果頁使用的精簡知識摘要；Notebook 則使用下方較完整、適合國小學童閱讀的教學紀錄。
const DEMO_KNOWLEDGE_POINTS = {
  1: "安全的人行道應連續、平坦、暢通，並保留足夠通行空間；障礙物可能迫使行人繞行，甚至靠近車道。",
  2: "過馬路前依序做到停、看、聽、想，確認號誌與車輛狀況；開始通過後，也要持續觀察周圍交通。",
  3: "道路設計能透過清楚的人行空間與安全穿越設施減少用路風險；縮短穿越距離，也能減少行人在車道中的暴露時間。"
};

const NOTEBOOK_LEARNING_RECORDS = {
  1: [
    {
      title: "安全的人行道要連續、暢通",
      text: "人行道要讓行人可以一路安全通行，不應被違停車輛、三角錐或設施阻斷。通行空間足夠，行人才不用被迫走進車道。"
    },
    {
      title: "遇到障礙物先確認來車",
      text: "如果前方被擋住，不要直接繞進車道。先停在安全位置，觀察前後來車，確認真的安全後再通過。"
    },
    {
      title: "好的步行環境要人人都能走",
      text: "平坦、連續且有足夠寬度的人行空間，才能讓小朋友、長者、輪椅使用者和推嬰兒車的人都安心通行。"
    }
  ],
  2: [
    {
      title: "停｜先停在安全位置",
      text: "到路口先停下來，不要急著跨出路緣，也避免站在會被車輛或障礙物遮住的位置。"
    },
    {
      title: "看｜確認左右與轉彎來車",
      text: "除了左右直行車，也要注意轉彎車和視線死角。即使是綠燈或斑馬線，也要確認車輛真的有停讓。"
    },
    {
      title: "聽｜用聲音補充觀察",
      text: "引擎聲、喇叭聲能提醒我們有車靠近，但沒有聽到聲音不代表安全，仍要用眼睛確認。"
    },
    {
      title: "想｜判斷現在能不能過",
      text: "把號誌、車流和自己的行走路線一起想一遍。確認車輛停讓、路線清楚，再開始通過，過程中也要繼續注意周圍。"
    }
  ],
  3: [
    {
      title: "道路設計也能降低危險",
      text: "安全設施可以提醒駕駛注意行人、降低車速，或提供更清楚的等候與穿越空間。每種設計都在解決不同的道路風險。"
    },
    {
      title: "人行道能把人和車分開",
      text: "連續、平坦又暢通的人行道，可以減少行人直接暴露在車流中的時間，也讓路口的行走路線更清楚。"
    },
    {
      title: "縮短穿越距離更安全",
      text: "斑馬線越長，行人在車道中停留的時間通常越久。適當的道路設計能縮短穿越距離，降低行人與車輛發生衝突的機會。"
    }
  ]
};

// 三個正式關卡各自獨立成一張 Mission File。
const CASE_FILES = [
  {
    id: "CASE-01",
    code: "FILE 01",
    title: "安全的步行空間藏著一段密語",
    subtitle: "認識安全、連續又暢通的步行空間與繞越障礙物的方法。",
    icon: "walk",
    theme: "green",
    levels: [1]
  },
  {
    id: "CASE-02",
    code: "FILE 02",
    title: "過馬路前四步驟藏了什麼密碼",
    subtitle: "從停、看、聽、想四個步驟學會安全過馬路。",
    icon: "crosswalk",
    theme: "red",
    levels: [2]
  },
  {
    id: "CASE-03",
    code: "FILE 03",
    title: "6個神奇的設計讓馬路變安全",
    subtitle: "認識能讓道路更安全的設施，以及縮短行人穿越距離的方法。",
    icon: "car",
    theme: "yellow",
    levels: [3]
  }
];

const CHAPTERS = {
  1: {
    title: "第一關｜安全的步行空間藏著一段密語",
    chapterLabel: "第一關",
    displayTitle: ["安全的步行空間", "藏著一段密語"],
    content: ``,
    taskTitle: "任務問題",
    taskContent: `請先閱讀信件，找出「繞越障礙物的方法」。

接著，把這個方法用在謎題卡的第一個步驟，再依照卡片上的其他步驟解題。

完成所有步驟後，你就能找出這段密語！`,
    answer: "紅停綠行",
    acceptedAnswers: ["紅停綠行", "號誌"],
    wrongHint: "錯了喔，再確認一次繞越障礙物會看到的文字有沒有對，拼圖拼湊的方式和組字上是不是有跟著謎題卡的步驟和提示呢？",
    hints: [
      "在信件上有塗上綠色螢光痕跡的字，就是解題關鍵喔！",
      "繞越障礙物要往後看來車，車上寫了什麼字呢？",
      "郵差老張似乎想要把安全的步行空間蓋出來，要蓋出好的步行空間，就應該『去除障礙物』的不合格的人行空間，只留下合格的。",
      "合格的人行道留下來，疊在謎題卡上，似乎能組成一段文字呢？"
    ],
    concept: DEMO_KNOWLEDGE_POINTS[1],
    nextMsg: `恭喜答對了！可以打開下一關謎題包了！這關的答案就是「紅停綠行」，而紅停綠行能聯想到的就是路口最常見的「號誌」！

在這關中，我們也學到了馬路上應該要有安全、連續又暢通的人行道，並且如果遇到了障礙物需要走到車道上，一定要先探頭確認後方來往車輛再繞越喔！`
  },
  2: {
    title: "第二關｜過馬路前四步驟藏了什麼密碼",
    chapterLabel: "第二關",
    displayTitle: ["過馬路前四步驟", "藏了什麼密碼"],
    content: ``,
    taskTitle: "任務問題",
    taskContent: `先閱讀信件，找出郵差老張提到的四個步驟。

拿出四張步驟小卡，一起討論每個步驟的意思，再翻到背面解開謎題，找出各自的數字（門牌號）。

最後，依照順序把數字串起來，組成 8 位數答案！`,
    answer: "20190925",
    acceptedAnswers: ["20190925", "二零一九零九二五"],
    wrongHint: "STEP2中的每個數字空格，只能放一個個位數字喔！",
    hints: [
      "停的提示：卡片教了，有遮蔽的地方會讓你被擋住，導致車子可能疏忽你，比較危險喔！",
      "看的提示：仔細觀察紅綠燈讓哪些車子可以走，哪些會是停的，並且從卡片教的去推想郵差前進的方向需要注意的哪些車輛行進路線！",
      "想的提示：請從小綠人的『動作』去推測卡片的順序，不是從數字喔！"
    ],
    concept: DEMO_KNOWLEDGE_POINTS[2],
    nextMsg: `恭喜答對了！答案就是「20190925」，可以打開下一關了！

這關很不容易呢，我們從郵差信件裡險象環生的經驗中得到了「停」和「看」的線索，再根據卡片教的，就順利得到2和19，學到了過馬路前，停等的位置很重要，也要注意看左右可能來車的方向；再從「想」的關卡中觀察小綠人號誌照「動作」順序排好，得到了25，學到了過馬路要把前面的「動作」再想過一遍，最後串出了數字串「20190925」，就是答案！`
  },
  3: {
    title: "第三關｜6個神奇的設計讓馬路變安全",
    chapterLabel: "第三關",
    displayTitle: ["6個神奇的設計", "讓馬路變安全"],
    content: ``,
    taskTitle: "任務問題",
    taskContent: `斑馬線好長一條，馬路可以怎麼變安全？

閱讀信件並找出線索，再拿出謎題卡，認識能讓道路更安全的設施。

依照卡片提示完成連線與操作，最後找出一組英文單字作為答案！`,
    answer: "crosswalk",
    acceptedAnswers: ["crosswalk"],
    wrongHint: "再確認一次有沒有拼錯喔，而且整個單字中間沒有空格喔！",
    hints: [
      "連連看連出來的東西有『順序』喔！順序就是謎題卡上每個道路設施的數字順序，排好順序後再試著唸唸看吧！",
      "連連看得出的『訊息』好像要我們把整張謎題紙做些改變呢，到底怎麼能讓謎題紙上的斑馬線看起來變短呢？",
      "斑馬線變短了，單字好像也跟斑馬線有關呢！"
    ],
    concept: DEMO_KNOWLEDGE_POINTS[3],
    nextMsg: `恭喜答對了！答案就是 CROSSWALK！也就是行人穿越道、斑馬線的英文單字！把人行道生出來，人們就不用走在危險的車道上，也能讓斑馬線變短，讓行人在斑馬線上走的時間變短，減少被車撞到的風險！

而透過了解謎題卡上這些能讓街道更加安全的設施，連出相對應的名稱，得到了注音字串給的要把謎題卡折兩邊的指示，變出了人行道，最後成功解開了單字謎底！`
  }
};

const LEVEL_FILES = [
  {
    id: 1,
    requiredLevel: null,
    code: "FILE 01",
    label: "第一關",
    icon: "walk",
    title: "安全的步行空間藏著一段密語",
    theme: "安全步行空間",
    desc: "找出安全步行空間的線索，解開第一段密語。"
  },
  {
    id: 2,
    requiredLevel: 1,
    code: "FILE 02",
    label: "第二關",
    icon: "signal",
    title: "過馬路前四步驟藏了什麼密碼",
    theme: "停・看・聽・想",
    desc: "從四個過馬路步驟中解出 8 位數密碼。"
  },
  {
    id: 3,
    requiredLevel: 2,
    code: "FILE 03",
    label: "第三關",
    icon: "street",
    title: "6個神奇的設計讓馬路變安全",
    theme: "安全道路設計",
    desc: "認識六種道路安全設計，解出最後的英文單字。"
  }
];

const NOTEBOOK_PAGES = [
  {
    type: "cover",
    title: "FIELD RECORDS",
    subtitle: "城市交通筆記",
    content:
      "完成正式關卡後，這本筆記會留下每一關的遊玩時間、作答狀態、完成時間與學習紀錄。"
  },
  {
    type: "toc",
    title: "目錄",
    chapters: [
      { id: "case-01", code: "01", title: "安全的步行空間藏著一段密語", bookPage: 2 },
      { id: "case-02", code: "02", title: "過馬路前四步驟藏了什麼密碼", bookPage: 4 },
      { id: "case-03", code: "03", title: "6個神奇的設計讓馬路變安全", bookPage: 6 }
    ]
  },
  { type: "chapter", id: "case-01", code: "01", title: "安全的步行空間藏著一段密語", levels: [1] },
  { type: "learning", id: "case-01-learning", code: "01", level: 1, title: "安全的步行空間藏著一段密語" },
  { type: "chapter", id: "case-02", code: "02", title: "過馬路前四步驟藏了什麼密碼", levels: [2] },
  { type: "learning", id: "case-02-learning", code: "02", level: 2, title: "過馬路前四步驟藏了什麼密碼" },
  { type: "chapter", id: "case-03", code: "03", title: "6個神奇的設計讓馬路變安全", levels: [3] },
  { type: "learning", id: "case-03-learning", code: "03", level: 3, title: "6個神奇的設計讓馬路變安全" }
];

const MOBILE_NOTEBOOK_PAGES = NOTEBOOK_PAGES;

const NOTEBOOK_TITLE_LINES = {
  "安全的步行空間藏著一段密語": ["安全的步行空間", "藏著一段密語"],
  "過馬路前四步驟藏了什麼密碼": ["過馬路前四步驟", "藏了什麼密碼"],
  "6個神奇的設計讓馬路變安全": ["6個神奇的設計", "讓馬路變安全"]
};

const NOTEBOOK_LEVEL_NOTES = {
  1: {
    chapterLabel: "第一關",
    titleLines: NOTEBOOK_TITLE_LINES["安全的步行空間藏著一段密語"],
    content: NOTEBOOK_LEARNING_RECORDS[1]
  },
  2: {
    chapterLabel: "第二關",
    titleLines: NOTEBOOK_TITLE_LINES["過馬路前四步驟藏了什麼密碼"],
    content: NOTEBOOK_LEARNING_RECORDS[2]
  },
  3: {
    chapterLabel: "第三關",
    titleLines: NOTEBOOK_TITLE_LINES["6個神奇的設計讓馬路變安全"],
    content: NOTEBOOK_LEARNING_RECORDS[3]
  }
};

function UiIcon({ name, size = 20, strokeWidth = 1.8 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: false
  };

  const paths = {
    notebook: <><path d="M6 4.5h11.5A2.5 2.5 0 0 1 20 7v13H8a3 3 0 0 1-3-3V6.5A2 2 0 0 1 7 4.5Z"/><path d="M8 4.5v15.5M10.5 9h6M10.5 12.5h6"/><path d="M5 8H3.8M5 12H3.8M5 16H3.8"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.3 2"/><path d="M9 2.8h6"/></>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3.8 19a5.2 5.2 0 0 1 10.4 0"/><path d="M16 5.5a3 3 0 0 1 0 5.8M17 14a4.5 4.5 0 0 1 3.2 4.3"/></>,
    lock: <><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2"/></>,
    id: <><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16a3 3 0 0 1 5 0M14 10h4M14 14h4"/></>,
    alert: <><path d="M12 3.5 21 19H3L12 3.5Z"/><path d="M12 9v4.5M12 17h.01"/></>,
    check: <><path d="m5 12.5 4.2 4.2L19 7"/></>,
    checkCircle: <><circle cx="12" cy="12" r="9"/><path d="m7.5 12.2 3 3L17 8.8"/></>,
    arrowRight: <><path d="M4 12h15M13 6l6 6-6 6"/></>,
    arrowLeft: <><path d="M20 12H5M11 6l-6 6 6 6"/></>,
    walk: <><circle cx="13.5" cy="5" r="2"/><path d="m12.5 8-2.2 4.2 3.2 2.1 1.2 5.2M10.3 12.2l-4 2.8M13.5 14.3l4.2-1.1 2 2.3M14.7 19.5l-3.1 2"/><path d="M3 21h18" opacity=".45"/></>,
    signal: <><rect x="8" y="2.8" width="8" height="18.4" rx="3"/><circle cx="12" cy="7" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="17" r="1.5"/><path d="M12 21v2"/></>,
    street: <><path d="M3 21 8 3M21 21 16 3M12 4v3M12 10v3M12 16v3"/><path d="M5.5 12h13" opacity=".45"/></>
  };

  return <svg {...common}>{paths[name] || paths.check}</svg>;
}

function CaseFileIcon({ type }) {
  const name = type === "walk" ? "walk" : type === "crosswalk" ? "signal" : "street";
  return (
    <span className="case-file-icon-art" aria-hidden="true">
      <UiIcon name={name} size={38} strokeWidth={1.55} />
    </span>
  );
}

function App() {
  const [hasStartedGame, setHasStartedGame] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [showPrelude, setShowPrelude] = useState(false);
  const [showPreludeComplete, setShowPreludeComplete] = useState(false);
  const [showFinalCompletion, setShowFinalCompletion] = useState(false);
  const [preludePhotos, setPreludePhotos] = useState({});
  const [preludePhotoNames, setPreludePhotoNames] = useState({});
  const [preludeChecks, setPreludeChecks] = useState({});
  const [currentChapter, setCurrentChapter] = useState(1);

  const [displayedText, setDisplayedText] = useState("");
  const [showUI, setShowUI] = useState(false);
  const [storyPhase, setStoryPhase] = useState("story");

  const [userInput, setUserInput] = useState("");

  const [gameStartTime, setGameStartTime] = useState(null);
  const [questionStartTime, setQuestionStartTime] = useState(null);
  const [questionElapsedTime, setQuestionElapsedTime] = useState(0);
  const [totalElapsedTime, setTotalElapsedTime] = useState(0);

  const [isWrong, setIsWrong] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [wrongChapters, setWrongChapters] = useState({});
  const [attemptCounts, setAttemptCounts] = useState({});

  const [showChapterTransition, setShowChapterTransition] = useState(false);
  const [transitionMessage, setTransitionMessage] = useState("");
  const [isGameFinished, setIsGameFinished] = useState(false);
  const [finalRank, setFinalRank] = useState(null);
  const [finalRankTotal, setFinalRankTotal] = useState(0);
  const [reportImageUrl, setReportImageUrl] = useState("");
  const [observationImageUrl, setObservationImageUrl] = useState("");

  const [onlineCount, setOnlineCount] = useState(0);
  const [visibleLevelCount, setVisibleLevelCount] = useState(0);
  const [isMobileLayout, setIsMobileLayout] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 768px)").matches
      : false
  );
  const notebookPagesForLayout = isMobileLayout
    ? MOBILE_NOTEBOOK_PAGES
    : NOTEBOOK_PAGES;

  const [showDiaryDrawer, setShowDiaryDrawer] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [isEnvelopeOpening, setIsEnvelopeOpening] = useState(false);

  const [userName, setUserName] = useState(() => localStorage.getItem("trafficPuzzleUserName") || "");
  const [userCode, setUserCode] = useState(() => localStorage.getItem("trafficPuzzleUserCode") || "");
  const [loginCodeInput, setLoginCodeInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [gameSessionId, setGameSessionId] = useState("");
  const [isCompletedViewer, setIsCompletedViewer] = useState(false);

  const [records, setRecords] = useState([]);
  const [showNotebook, setShowNotebook] = useState(false);
  const [notebookPage, setNotebookPage] = useState(1);
  const [notebookView, setNotebookView] = useState("index");
  const [currentBookPage, setCurrentBookPage] = useState(0);
  const [notebookTurnDirection, setNotebookTurnDirection] = useState("forward");
  const [selectedNotebookCase, setSelectedNotebookCase] = useState(null);
  const [expandedCaseId, setExpandedCaseId] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const mediaQuery = window.matchMedia("(max-width: 768px)");
    const syncLayout = (event) => setIsMobileLayout(event.matches);

    setIsMobileLayout(mediaQuery.matches);
    mediaQuery.addEventListener?.("change", syncLayout);

    return () => mediaQuery.removeEventListener?.("change", syncLayout);
  }, []);


  useEffect(() => {
    let cancelled = false;

    const restorePreludePhotos = async () => {
      if (!gameSessionId) {
        setPreludePhotos({});
        setPreludePhotoNames({});
        return;
      }

      try {
        const savedPhotos = await loadPreludePhotosFromDevice(gameSessionId);
        if (cancelled) return;

        const nextPhotos = {};
        const nextNames = {};

        savedPhotos.forEach((item) => {
          if (!item?.block_id || !item?.data_url) return;
          nextPhotos[item.block_id] = item.data_url;
          nextNames[item.block_id] = item.file_name || "";
        });

        setPreludePhotos(nextPhotos);
        setPreludePhotoNames(nextNames);
      } catch (error) {
        console.error("讀取前導觀察照片失敗：", error);
      }
    };

    restorePreludePhotos();

    return () => {
      cancelled = true;
    };
  }, [gameSessionId]);

  const STORAGE_KEY = "trafficPuzzleUnlockedLevel";
  const [unlockedLevel, setUnlockedLevel] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? Number(saved) : 1;
  });


  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, unlockedLevel);
  }, [unlockedLevel]);


  const saveUserSession = (name, code) => {
    localStorage.setItem("trafficPuzzleUserName", name);
    localStorage.setItem("trafficPuzzleUserCode", code);
    setUserName(name);
    setUserCode(code);
  };

  const createGameSessionId = () => {
    return typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `run_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  };

  const getUserGameData = async (code) => {
    const q = query(
      collection(db, "learning_results"),
      where("userCode", "==", code)
    );

    const snapshot = await getDocs(q);
    const allRecords = snapshot.docs
      .map((item) => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) => {
        const aTime = a.timestamp?.seconds || 0;
        const bTime = b.timestamp?.seconds || 0;
        return bTime - aTime;
      });

    // 只認明確的整場完成標記。
    const completedRecord = allRecords.find(
      (item) => item.game_completed === true
    );

    const completedSessionId = completedRecord?.session_id || "";
    const completedSessionRecords = completedSessionId
      ? allRecords.filter((item) => item.session_id === completedSessionId)
      : allRecords;

    return {
      completed: Boolean(completedRecord),
      completedSessionId,
      records: completedSessionRecords,
      allRecords
    };
  };

  const resetRunForNewLogin = (newSessionId) => {
    sessionStorage.setItem("trafficPuzzleGameSessionId", newSessionId);
    localStorage.setItem(STORAGE_KEY, "1");

    setGameSessionId(newSessionId);
    setIsCompletedViewer(false);
    setFinalRank(null);
    setFinalRankTotal(0);
    setRecords([]);
    setUnlockedLevel(1);
    setCurrentChapter(1);
    setWrongChapters({});
    setAttemptCounts({});

    setGameStartTime(null);
    setQuestionStartTime(null);
    setQuestionElapsedTime(0);
    setTotalElapsedTime(0);

    setHasStartedGame(false);
    setShowPrelude(false);
    setShowFinalCompletion(false);
    setPreludePhotos({});
    setPreludePhotoNames({});
    setIsGameFinished(false);
    setShowChapterTransition(false);
    setShowExitConfirm(false);
    setIsWrong(false);
    setShowHint(false);
    setUserInput("");
    setStoryPhase("task");
  };

  const handleLoginUser = async () => {
    const trimmedCode = loginCodeInput.trim().toUpperCase();

    if (!trimmedCode) {
      setAuthError("請輸入活動碼");
      return;
    }

    const matchedUser = ALLOWED_ACCESS_CODES[trimmedCode];

    if (!matchedUser) {
      setAuthError("活動碼錯誤，請重新確認");
      return;
    }

    saveUserSession(matchedUser.userName, matchedUser.userCode);
    setAuthError("");

    try {
      // 所有活動碼（包含測試碼）都要先查 Firestore。
      // 否則已完成的測試碼會被當成新玩家，再次建立 session。
      const gameData = await Promise.race([
        getUserGameData(matchedUser.userCode),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("完成狀態查詢逾時")), 5000)
        )
      ]);

      if (gameData.completed) {
        // 已完成者：只載入「真正完成那一次 session」的紀錄，
        // 避免多次測試的歷史資料互相混用。
        sessionStorage.removeItem("trafficPuzzleGameSessionId");
        setGameSessionId(gameData.completedSessionId);
        setIsCompletedViewer(true);
        setRecords(gameData.records);
        setUnlockedLevel(1);
        localStorage.setItem(STORAGE_KEY, "1");
        setHasStartedGame(false);
        setCurrentChapter(1);
        setGameStartTime(null);
        setQuestionStartTime(null);
        setQuestionElapsedTime(0);
        setTotalElapsedTime(0);
        setShowPrelude(false);
        setShowFinalCompletion(false);
        setShowLevelSelect(true);
      } else {
        const newSessionId = createGameSessionId();
        resetRunForNewLogin(newSessionId);
        saveUserSession(matchedUser.userName, matchedUser.userCode);
        setShowPrelude(true);
        setShowLevelSelect(false);
      }
    } catch (error) {
      console.error("檢查活動碼完成狀態失敗，但仍允許登入：", error);

      const newSessionId = createGameSessionId();
      resetRunForNewLogin(newSessionId);
      saveUserSession(matchedUser.userName, matchedUser.userCode);
      setShowPrelude(true);
      setShowLevelSelect(false);
    }

    setAuthError("");
    setShowLoginModal(false);
    setIsEnvelopeOpening(false);
  };

  const onlineUserId = useMemo(() => {
    const stored = sessionStorage.getItem("trafficPuzzleUserId");
    if (stored) return stored;
    const newId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `user_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem("trafficPuzzleUserId", newId);
    return newId;
  }, []);

  useEffect(() => {
    if (showLevelSelect && !hasStartedGame) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [showLevelSelect, hasStartedGame]);

  useEffect(() => {
    const fetchRecords = async () => {
      if (!userCode) {
        setRecords([]);
        return;
      }

      if (!isCompletedViewer && !gameSessionId) {
        setRecords([]);
        return;
      }

      try {
        const gameData = await getUserGameData(userCode);
        const allData = gameData.records;

        if (isCompletedViewer) {
          // 已完成者永遠顯示此活動碼的完整歷史紀錄。
          setRecords(allData);
        } else {
          // 尚未完成的新 run，只顯示本次 session，避免接回上一次未完成進度。
          setRecords(
            allData.filter((item) => item.session_id === gameSessionId)
          );
        }
      } catch (error) {
        console.error("讀取個人紀錄失敗：", error);
        // 已完成者若登入時已成功載入 records，後續暫時讀取失敗時不要把畫面清空。
      }
    };

    fetchRecords();
  }, [userCode, gameSessionId, isCompletedViewer]);

  // 首頁信件 / 關卡文字
  useEffect(() => {
    setDisplayedText("");
    setShowUI(false);
    setIsWrong(false);
    setShowHint(false);
    setUserInput("");

    let interval;

    if (!hasStartedGame && !showLevelSelect && !showPrelude) {
      let i = 0;
      interval = setInterval(() => {
        if (i < LETTER_CONTENT.length) {
          setDisplayedText(LETTER_CONTENT.slice(0, i + 1));
          i++;
        } else {
          clearInterval(interval);
          setShowUI(true);
        }
      }, 50);

      return () => clearInterval(interval);
    }

    if (!hasStartedGame && (showLevelSelect || showPrelude)) {
      setDisplayedText("");
      setShowUI(false);
      return;
    }

    if (hasStartedGame) {
      const chapterData = CHAPTERS[currentChapter];
      const targetText =
        storyPhase === "story"
          ? chapterData.content
          : chapterData.taskContent;

      setDisplayedText(targetText);
      setShowUI(true);
      return;
    }

    return () => clearInterval(interval);
  }, [
    userCode,
    hasStartedGame,
    showLevelSelect,
    showPrelude,
    currentChapter,
    storyPhase
  ]);

  useEffect(() => {
    if (!showLevelSelect || hasStartedGame) return;

    setVisibleLevelCount(0);
    const timers = [0, 1, 2].map((i) =>
      setTimeout(() => {
        setVisibleLevelCount(i + 1);
      }, 180 + i * 180)
    );

    return () => timers.forEach(clearTimeout);
  }, [showLevelSelect, hasStartedGame]);

  useEffect(() => {
    let interval;

    if (hasStartedGame && gameStartTime && questionStartTime && !isGameFinished) {
      interval = setInterval(() => {
        const now = Date.now();
        setQuestionElapsedTime(Math.floor((now - questionStartTime) / 1000));
        setTotalElapsedTime(Math.floor((now - gameStartTime) / 1000));
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [hasStartedGame, gameStartTime, questionStartTime, isGameFinished]);

  useEffect(() => {
  if (!userCode) {
    setOnlineCount(0);
    return;
  }

  const connectedRef = ref(rtdb, ".info/connected");
  const userSessionRef = ref(
    rtdb,
    `online_users/${userCode}/sessions/${onlineUserId}`
  );
  const onlineUsersRef = ref(rtdb, "online_users");

  const unsubscribeConnected = onValue(connectedRef, async (snapshot) => {
    if (snapshot.val() !== true) return;

    try {
      await onDisconnect(userSessionRef).remove();

      await set(userSessionRef, {
        online: true,
        userCode,
        userName,
        sessionId: onlineUserId,
        lastSeen: Date.now()
      });
    } catch (error) {
      console.error("設定即時在線狀態失敗：", error);
    }
  });

  const unsubscribeOnlineUsers = onValue(
    onlineUsersRef,
    (snapshot) => {
      const data = snapshot.val() || {};

      // online_users 以 userCode 分組：同一位玩家開多個分頁／裝置仍只算 1 人。
      // 只計算至少有一個有效 session 的登入帳號。
      const activeAccountCount = Object.values(data).filter((user) => {
        const sessions = user?.sessions || {};
        return Object.values(sessions).some((session) => session?.online === true);
      }).length;

      setOnlineCount(activeAccountCount);
    },
    (error) => {
      console.error("監聽在線人數失敗：", error);
    }
  );

  return () => {
    unsubscribeConnected();
    unsubscribeOnlineUsers();

    remove(userSessionRef).catch((error) => {
      console.error("清除在線狀態失敗：", error);
    });
  };
}, [userCode, userName, onlineUserId]);

  useEffect(() => {
    const calculateFinalRank = async () => {
      if (!isGameFinished || !userCode) return;

      setFinalRank(null);
      setFinalRankTotal(0);

      try {
        const snapshot = await getDocs(collection(db, "learning_results"));
        const completedByUser = new Map();

        snapshot.docs.forEach((docItem) => {
          const data = docItem.data();
          if (data?.game_completed !== true) return;

          const totalSeconds = Number(data.total_seconds);
          if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return;

          const code = String(data.userCode || "").trim();
          if (!code) return;

          const completedAt = data.completed_at
            ? new Date(data.completed_at).getTime()
            : Number(data.timestamp?.seconds || 0) * 1000;
          const current = completedByUser.get(code);
          if (
            !current ||
            totalSeconds < current.total_seconds ||
            (totalSeconds === current.total_seconds && completedAt < current.completed_at)
          ) {
            completedByUser.set(code, {
              userCode: code,
              total_seconds: totalSeconds,
              completed_at: completedAt
            });
          }
        });

        const ranking = Array.from(completedByUser.values()).sort(
          (a, b) => a.total_seconds - b.total_seconds || a.completed_at - b.completed_at
        );
        const currentPlayer = ranking.find((item) => item.userCode === userCode);
        setFinalRankTotal(ranking.length);
        // 同秒完成者並列名次，不因排序先後而被排到不同名次。
        setFinalRank(
          currentPlayer
            ? ranking.filter((item) => item.total_seconds < currentPlayer.total_seconds).length + 1
            : null
        );
      } catch (error) {
        console.error("計算完賽名次失敗：", error);
        setFinalRank(null);
        setFinalRankTotal(0);
      }
    };

    calculateFinalRank();
  }, [isGameFinished, userCode]);

  const handlePreludePhotoSelect = (blockId, file) => {
    if (!file || !file.type?.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl) return;

      setPreludePhotos((prev) => ({
        ...prev,
        [blockId]: dataUrl
      }));
      setPreludePhotoNames((prev) => ({
        ...prev,
        [blockId]: file.name
      }));

      try {
        await savePreludePhotoToDevice({
          sessionId: gameSessionId,
          blockId,
          dataUrl,
          fileName: file.name
        });
      } catch (error) {
        console.error("保存前導觀察照片失敗：", error);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePreludePhoto = async (blockId) => {
    setPreludePhotos((prev) => {
      const next = { ...prev };
      delete next[blockId];
      return next;
    });
    setPreludePhotoNames((prev) => {
      const next = { ...prev };
      delete next[blockId];
      return next;
    });

    try {
      await deletePreludePhotoFromDevice(gameSessionId, blockId);
    } catch (error) {
      console.error("刪除前導觀察照片失敗：", error);
    }
  };

  const handleFinishPrelude = () => {
    // 前導關不計時、不算正式關卡，也不影響答題正確率。
    // 按一次即直接進入任務檔案，不再經過第二個確認步驟。
    setShowPreludeComplete(false);
    setShowPrelude(false);
    setShowLevelSelect(true);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const handleEnterMissionsAfterPrelude = () => {
    setShowPreludeComplete(false);
    setShowPrelude(false);
    setShowLevelSelect(true);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const handleOpenResultSummary = () => {
    setShowFinalCompletion(false);
    setIsGameFinished(true);
  };

  const formatTime = (seconds) => {
    const mm = Math.floor(seconds / 60).toString().padStart(2, "0");
    const ss = (seconds % 60).toString().padStart(2, "0");
    return `${mm}:${ss}`;
  };

  const handleOpenLevelSelect = () => 
  {
  setIsEnvelopeOpening(true);

  setAuthError("");
  setLoginCodeInput("");

  setShowDiaryDrawer(false);
  };

  const handleStartGame = (level = 1) => {
    const now = Date.now();

    setHasStartedGame(true);
    setShowLevelSelect(false);
    setShowDiaryDrawer(false);
    setShowExitConfirm(false);
    setCurrentChapter(level);
    setStoryPhase("task");

    if (isCompletedViewer) {
      // 已完成玩家可以進入關卡「查看內容」，但不啟動任何作答計時。
      setGameStartTime(null);
      setQuestionStartTime(null);
      setQuestionElapsedTime(0);
      setTotalElapsedTime(0);
      return;
    }

    const shouldStartTotalTimer = !gameStartTime;

    // 計時規則 v1：
    // 1. 每次有效活動碼「重新登入」都建立全新 session，舊未完成 session 不續接。
    // 2. 總時間從該 session 第一次真正進入關卡時開始。
    // 3. 同一 session 內回任務頁再進入，總時間持續累計、不歸零。
    // 4. 各關時間每次進入該關時重新開始，直到答對為止。
    setGameStartTime(shouldStartTotalTimer ? now : gameStartTime);
    setQuestionStartTime(now);
    setQuestionElapsedTime(0);

    if (shouldStartTotalTimer) {
      setTotalElapsedTime(0);
    }
  };

  const handleStoryContinue = () => {
    setStoryPhase("task");
    setShowUI(false);
    setUserInput("");
    setIsWrong(false);
    setShowHint(false);
  };

  const getRecordLevel = (record) => {
    const explicitLevel = Number(record?.level_number);
    if (Number.isFinite(explicitLevel) && explicitLevel > 0) {
      return explicitLevel;
    }

    const match = String(record?.puzzle_id || "").match(/(\d+)$/);
    return match ? Number(match[1]) : 0;
  };

  const getUniqueRecords = (sourceRecords = records) => {
    const map = new Map();

    sourceRecords.forEach((record) => {
      const level = getRecordLevel(record);
      if (!level || map.has(level)) return;
      map.set(level, record);
    });

    return Array.from(map.entries())
      .sort(([aLevel], [bLevel]) => aLevel - bLevel)
      .map(([, record]) => record);
  };

  const getCompletedRecords = () =>
    getUniqueRecords(records).filter((record) => CHAPTERS[getRecordLevel(record)]);

  const getCompletedLevelSet = () => {
    return new Set(
      getCompletedRecords()
        .map((record) => getRecordLevel(record))
        .filter(Boolean)
    );
  };

  const isCaseUnlockedByRecords = (fileIndex, completedLevelSet) => {
    if (fileIndex === 0) return true;
    const previousFile = CASE_FILES[fileIndex - 1];
    return previousFile.levels.every((level) => completedLevelSet.has(level));
  };

  const normalizePuzzleAnswer = (value) =>
    String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[\s、，,。．.\/\-]/g, "");

  const isPuzzleAnswerCorrect = (chapterData, value) => {
    const accepted = Array.isArray(chapterData.acceptedAnswers)
      ? chapterData.acceptedAnswers
      : [chapterData.answer];
    const normalizedInput = normalizePuzzleAnswer(value);
    return accepted.some(
      (answer) => normalizePuzzleAnswer(answer) === normalizedInput
    );
  };

  const handleLevelComplete = async () => {
    if (isCompletedViewer) {
      return;
    }

    const chapterData = CHAPTERS[currentChapter];
    const trimmedAnswer = userInput.trim();
    const currentAttemptCount = Number(attemptCounts[currentChapter] || 0) + 1;

    setAttemptCounts((prev) => ({
      ...prev,
      [currentChapter]: currentAttemptCount
    }));

    if (isPuzzleAnswerCorrect(chapterData, trimmedAnswer)) {
      const now = Date.now();
      const finalQuestionSeconds = questionStartTime
        ? Math.max(0, Math.floor((now - questionStartTime) / 1000))
        : questionElapsedTime;

      setQuestionElapsedTime(finalQuestionSeconds);
      setQuestionStartTime(null);

      const puzzleId = `puzzle_0${currentChapter}`;
      const isFinalLevel = DEMO_MODE
        ? currentChapter >= DEMO_END_LEVEL
        : !CHAPTERS[currentChapter + 1];
      const alreadyPassed = records.some((record) => getRecordLevel(record) === currentChapter);
      const wasWrongBeforeCorrect = Boolean(wrongChapters[currentChapter]);
      let nextRecords = records;

      if (!alreadyPassed) {
        const nextTotalSeconds = gameStartTime
          ? Math.max(0, Math.floor((now - gameStartTime) / 1000))
          : finalQuestionSeconds;

        const runStartedAtMs = gameStartTime || now;
        const levelStartedAtMs = questionStartTime || Math.max(0, now - finalQuestionSeconds * 1000);

        const localRecord = {
          id: `local-${Date.now()}`,
          userCode,
          userName,
          session_id: gameSessionId,
          game_completed: isFinalLevel,
          completed: isFinalLevel,
          online_count_at_completion: isFinalLevel ? onlineCount : null,
          online_count_captured_at: isFinalLevel ? new Date(now).toISOString() : null,

          timing_rule_version: TIMING_RULE_VERSION,
          run_started_at: new Date(runStartedAtMs).toISOString(),
          level_started_at: new Date(levelStartedAtMs).toISOString(),
          level_completed_at: new Date(now).toISOString(),

          puzzle_id: puzzleId,
          level_number: currentChapter,
          level_title: chapterData.title,
          case_id:
            CASE_FILES.find((file) => file.levels.includes(currentChapter))?.id || "",

          time_seconds: finalQuestionSeconds,
          total_seconds: nextTotalSeconds,

          wrong: wasWrongBeforeCorrect,
          wrong_attempts: Math.max(0, currentAttemptCount - 1),
          attempt_count: currentAttemptCount,
          first_try_correct: currentAttemptCount === 1,
          answer_status: currentAttemptCount === 1 ? "first_try" : "correct_after_wrong",

          completed_at: new Date(now).toISOString(),
          completed_date: new Date(now).toLocaleDateString("zh-TW"),
          completed_time: new Date(now).toLocaleTimeString("zh-TW"),

          timestamp: { seconds: Math.floor(now / 1000) }
        };

        nextRecords = [localRecord, ...records];
        setRecords(nextRecords);
        setTotalElapsedTime(nextTotalSeconds);

        try {
          await addDoc(collection(db, "learning_results"), {
          userCode,
          userName,
          session_id: gameSessionId,
          game_completed: isFinalLevel,
          completed: isFinalLevel,
          online_count_at_completion: isFinalLevel ? onlineCount : null,
          online_count_captured_at: isFinalLevel ? new Date(now).toISOString() : null,

          timing_rule_version: TIMING_RULE_VERSION,
          run_started_at: new Date(runStartedAtMs).toISOString(),
          level_started_at: new Date(levelStartedAtMs).toISOString(),
          level_completed_at: new Date(now).toISOString(),

          puzzle_id: puzzleId,
          level_number: currentChapter,
          level_title: chapterData.title,
          case_id:
            CASE_FILES.find((file) => file.levels.includes(currentChapter))?.id || "",

          time_seconds: finalQuestionSeconds,
          total_seconds: nextTotalSeconds,

          wrong: wasWrongBeforeCorrect,
          wrong_attempts: Math.max(0, currentAttemptCount - 1),
          attempt_count: currentAttemptCount,
          first_try_correct: currentAttemptCount === 1,
          answer_status: currentAttemptCount === 1 ? "first_try" : "correct_after_wrong",

          completed_at: new Date(now).toISOString(),
          completed_date: new Date(now).toLocaleDateString("zh-TW"),
          completed_time: new Date(now).toLocaleTimeString("zh-TW"),

          timestamp: serverTimestamp()
        });

          if (isFinalLevel) {
            // 最終關完成後立即從 Firestore 回讀同一個完成 session，
            // 讓 Notebook / 成果頁使用伺服器上的正式紀錄，而不是只靠 local state。
            try {
              const synced = await getUserGameData(userCode);
              if (synced.completedSessionId === gameSessionId && synced.records.length) {
                setRecords(synced.records);
              }
            } catch (syncError) {
              console.error("完成後同步闖關紀錄失敗，先保留本機紀錄：", syncError);
            }
            setIsCompletedViewer(true);
          }

          console.log("Firebase 上傳成功", {
            userCode,
            session_id: gameSessionId,
            level: currentChapter,
            time_seconds: finalQuestionSeconds,
            total_seconds: nextTotalSeconds,
            timing_rule_version: TIMING_RULE_VERSION
          });
        } catch (e) {
          console.error("Firebase 上傳失敗：", e);
        }
      }

      setTransitionMessage(chapterData.nextMsg);
      setShowChapterTransition(true);
      return;
    }

    setWrongChapters((prev) => ({
      ...prev,
      [currentChapter]: true
    }));
    setIsWrong(true);
  };

  const handleNextChapter = () => {
    if (DEMO_MODE && currentChapter >= DEMO_END_LEVEL) {
      setUnlockedLevel((prev) => Math.max(prev, DEMO_END_LEVEL + 1));
      setShowChapterTransition(false);
      setShowFinalCompletion(true);
      return;
    }

    if (CHAPTERS[currentChapter + 1]) {
      const nextChapter = currentChapter + 1;

      setUnlockedLevel((prev) => Math.max(prev, nextChapter));

      setShowChapterTransition(false);
      setCurrentChapter(nextChapter);
      setQuestionStartTime(Date.now());
      setQuestionElapsedTime(0);
      setStoryPhase("task");
    } else {
      setShowChapterTransition(false);
      setIsGameFinished(true);
    }
  };

  const handleExitToLevelSelect = () => {
    setHasStartedGame(false);
    setShowLevelSelect(true);
    setShowExitConfirm(false);
    setIsWrong(false);
    setShowHint(false);
    setUserInput("");
    setDisplayedText("");
    setShowUI(false);
    setQuestionElapsedTime(0);
    setQuestionStartTime(null);
    setStoryPhase("task");
  };

  const getResultStats = () => {
    const completedRecords = getCompletedRecords();
    const completedCount = completedRecords.length;
    const completionRate = Math.round((completedCount / DEMO_END_LEVEL) * 100);
    const longestRecord = completedRecords.length
      ? completedRecords.reduce((max, record) =>
          Number(record.time_seconds || 0) > Number(max.time_seconds || 0) ? record : max
        )
      : null;
    const wrongRecords = completedRecords.filter((record) => record.wrong);

    return {
      completedRecords,
      completedCount,
      completionRate,
      longestRecord,
      wrongRecords
    };
  };

  const downloadCanvasImage = (canvas, fileName, previewSetter) => {
    const dataUrl = canvas.toDataURL("image/png");
    previewSetter(dataUrl);
    const link = document.createElement("a");
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const drawRoundedRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  };

  const drawWrappedText = (ctx, value, x, y, maxWidth, lineHeight, maxLines = 4) => {
    const chars = String(value || "").split("");
    let line = "";
    let currentY = y;
    let writtenLines = 0;
    for (const char of chars) {
      const testLine = line + char;
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, currentY);
        line = char;
        currentY += lineHeight;
        writtenLines += 1;
        if (writtenLines >= maxLines - 1) break;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, x, currentY);
    return currentY + lineHeight;
  };

  const loadCanvasImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

  const handleDownloadObservation = async () => {
    const width = 1080;
    const height = 1600;
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, "#0f332e");
    bg.addColorStop(1, "#061917");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#f4ead0";
    drawRoundedRect(ctx, 62, 58, 956, 1484, 42);
    ctx.fillStyle = "#fffaf0";
    drawRoundedRect(ctx, 96, 92, 888, 1416, 30);

    ctx.fillStyle = "#a36f2f";
    ctx.font = "700 24px 'Noto Sans TC', sans-serif";
    ctx.fillText("STREET OBSERVATION", 138, 160);
    ctx.fillStyle = "#173f36";
    ctx.font = "900 58px 'Noto Sans TC', sans-serif";
    ctx.fillText("今天的街道觀察", 138, 232);
    ctx.fillStyle = "#52655d";
    ctx.font = "25px 'Noto Sans TC', sans-serif";
    ctx.fillText(`${userName || userCode || "玩家"}｜${new Date().toLocaleDateString("zh-TW")}`, 138, 278);
    ctx.font = "23px 'Noto Sans TC', sans-serif";
    drawWrappedText(
      ctx,
      "回顧任務開始前觀察到的街道元素。觀察道路時，記得站在安全位置並留意周圍來車。",
      138,
      326,
      800,
      34,
      2
    );

    const items = PRELUDE_BLOCKS.map((block, index) => ({
      ...block,
      index,
      checked: Boolean(preludeChecks[block.id]),
      photo: preludePhotos[block.id] || ""
    }));

    const loaded = await Promise.all(items.map(async (item) => {
      if (!item.photo) return { ...item, img: null };
      try { return { ...item, img: await loadCanvasImage(item.photo) }; }
      catch { return { ...item, img: null }; }
    }));

    let y = 410;
    for (const item of loaded) {
      ctx.fillStyle = "#f6f0e2";
      drawRoundedRect(ctx, 132, y, 816, 322, 24);

      ctx.fillStyle = item.checked ? "#173f36" : "#9aa39f";
      ctx.beginPath();
      ctx.arc(166, y + 48, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f7e7bd";
      ctx.font = "900 22px 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(item.checked ? "✓" : String(item.index + 1), 166, y + 56);
      ctx.textAlign = "left";

      ctx.fillStyle = "#173f36";
      ctx.font = "900 28px 'Noto Sans TC', sans-serif";
      drawWrappedText(ctx, item.title, 202, y + 56, 700, 36, 2);

      const px = 166;
      const py = y + 98;
      const boxW = 748;
      const boxH = 184;
      ctx.fillStyle = "#e9e2d2";
      drawRoundedRect(ctx, px, py, boxW, boxH, 18);
      if (item.img) {
        const ratio = Math.max(boxW / item.img.width, boxH / item.img.height);
        const dw = item.img.width * ratio;
        const dh = item.img.height * ratio;
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, boxW, boxH);
        ctx.clip();
        ctx.drawImage(item.img, px + (boxW - dw) / 2, py + (boxH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = "#7a817c";
        ctx.font = "23px 'Noto Sans TC', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("本項目未加入照片", px + boxW / 2, py + 102);
        ctx.textAlign = "left";
      }

      y += 346;
    }

    ctx.fillStyle = "#d7a246";
    drawRoundedRect(ctx, 138, 1460, 804, 34, 17);
    ctx.fillStyle = "#173f36";
    ctx.font = "800 18px 'Noto Sans TC', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ROAD SAFETY CHALLENGE · STREET OBSERVATION", width / 2, 1484);
    ctx.textAlign = "left";

    downloadCanvasImage(
      canvas,
      `${userCode || "player"}_street_observation.png`,
      setObservationImageUrl
    );
  };

  const handleDownloadResult = async () => {
    const demoLevels = [1, 2, 3];
    const completedRecords = getUniqueRecords(records).filter((record) =>
      demoLevels.includes(getRecordLevel(record))
    );
    const finalRecord = completedRecords.find(
      (record) => getRecordLevel(record) === DEMO_END_LEVEL
    );

    const totalSeconds = Number(finalRecord?.total_seconds || totalElapsedTime || 0);
    const onlineCountAtCompletion = Number(
      finalRecord?.online_count_at_completion ?? onlineCount
    );
    const levelRows = demoLevels.map((level) => {
      const record = completedRecords.find((item) => getRecordLevel(item) === level);
      return {
        level,
        title: CHAPTERS[level]?.title || `第 ${level} 關`,
        time: Number(record?.time_seconds || 0),
        wrong: Boolean(record?.wrong),
        attempts: Number(record?.attempt_count || (record?.wrong ? 2 : record ? 1 : 0)),
        completed: Boolean(record),
        concept: DEMO_KNOWLEDGE_POINTS[level] || ""
      };
    });

    const completedCount = levelRows.filter((item) => item.completed).length;
    const totalAttempts = levelRows.reduce((sum, item) => sum + Number(item.attempts || 0), 0);
    const answerAccuracy = totalAttempts > 0
      ? Math.round((completedCount / totalAttempts) * 100)
      : 0;

    const width = 1080;
    const height = 1540;
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, "#0f332e");
    bg.addColorStop(1, "#061917");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#f4ead0";
    drawRoundedRect(ctx, 62, 58, 956, 1424, 42);
    ctx.fillStyle = "#fffaf0";
    drawRoundedRect(ctx, 96, 92, 888, 1356, 30);

    ctx.fillStyle = "#173f36";
    ctx.font = "700 25px 'Noto Sans TC', sans-serif";
    ctx.fillText("ROAD SAFETY CHALLENGE", 138, 160);
    ctx.font = "900 56px 'Noto Sans TC', sans-serif";
    ctx.fillText("闖關學習紀錄", 138, 230);
    ctx.fillStyle = "#52655d";
    ctx.font = "24px 'Noto Sans TC', sans-serif";
    ctx.fillText(`${userName || userCode || "玩家"} 的交通安全學習成果`, 138, 276);

    const stats = [
      ["完賽名次", finalRank ? `第 ${finalRank} 名` : "--"],
      ["總遊玩時間", formatTime(totalSeconds)],
      ["答題正確率", `${answerAccuracy}%`]
    ];
    let statX = 138;
    stats.forEach(([label, value], index) => {
      ctx.fillStyle = index === 1 ? "#d7a246" : "#173f36";
      drawRoundedRect(ctx, statX, 314, 248, 116, 22);
      ctx.fillStyle = index === 1 ? "#173f36" : "#f7e7bd";
      ctx.font = "700 20px 'Noto Sans TC', sans-serif";
      ctx.fillText(label, statX + 24, 354);
      ctx.font = "900 35px 'Noto Sans TC', sans-serif";
      ctx.fillText(value, statX + 24, 404);
      statX += 272;
    });

    ctx.fillStyle = "#52655d";
    ctx.font = "21px 'Noto Sans TC', sans-serif";
    ctx.fillText(`完成當下在線：${onlineCountAtCompletion} 人｜完賽玩家：${finalRankTotal} 人`, 138, 470);

    ctx.fillStyle = "#173f36";
    ctx.font = "900 32px 'Noto Sans TC', sans-serif";
    ctx.fillText("三關闖關紀錄", 138, 528);

    let y = 556;
    levelRows.forEach((item) => {
      ctx.fillStyle = "#f6f0e2";
      drawRoundedRect(ctx, 138, y, 804, 112, 18);
      ctx.fillStyle = "#173f36";
      ctx.font = "900 24px 'Noto Sans TC', sans-serif";
      const shortTitle = item.title.replace(/^第[一二三]關[｜|]\s*/, "");
      drawWrappedText(ctx, `第${item.level}關｜${shortTitle}`, 166, y + 40, 510, 31, 2);
      ctx.fillStyle = "#52655d";
      ctx.font = "22px 'Noto Sans TC', sans-serif";
      ctx.fillText(item.completed ? formatTime(item.time) : "--", 730, y + 42);
      ctx.fillText(
        item.completed ? (item.wrong ? `修正後答對 · ${item.attempts}次` : `首次答對 · ${item.attempts}次`) : "未完成",
        166,
        y + 88
      );
      y += 126;
    });

    ctx.fillStyle = "#173f36";
    ctx.font = "900 32px 'Noto Sans TC', sans-serif";
    ctx.fillText("交通安全重點", 138, 980);

    y = 1020;
    levelRows.forEach((item) => {
      ctx.fillStyle = "#173f36";
      ctx.beginPath();
      ctx.arc(158, y - 7, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#36564d";
      ctx.font = "24px 'Noto Sans TC', sans-serif";
      y = drawWrappedText(ctx, item.concept, 184, y, 730, 34, 3) + 24;
    });

    ctx.fillStyle = "#d7a246";
    drawRoundedRect(ctx, 138, 1396, 804, 34, 17);
    ctx.fillStyle = "#173f36";
    ctx.font = "800 18px 'Noto Sans TC', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ROAD SAFETY CHALLENGE · LEARNING RECORD", width / 2, 1420);
    ctx.textAlign = "left";

    downloadCanvasImage(
      canvas,
      `${userCode || "player"}_learning_record.png`,
      setReportImageUrl
    );
  };

  const handleFinishChallenge = () => {
    setIsGameFinished(false);
    setHasStartedGame(false);
    setShowLevelSelect(false);
    setShowPrelude(false);
    setShowFinalCompletion(false);
    setShowChapterTransition(false);
    setShowDiaryDrawer(false);
    setShowExitConfirm(false);
    setIsWrong(false);
    setShowHint(false);
    setUserInput("");
    setDisplayedText("");
    setShowUI(false);
    setQuestionElapsedTime(0);
    setQuestionStartTime(null);
    setStoryPhase("task");
    setIsEnvelopeOpening(false);
    setShowNotebook(false);
    setNotebookPage(1);
    setReportImageUrl("");
    setObservationImageUrl("");
  };

  const levelClasses = (level, unlocked) => {
    const visible = visibleLevelCount >= level ? "visible" : "";
    const stateClass = unlocked ? "unlocked" : "locked";
    return `level-node-full ${stateClass} ${visible}`;
  };


  const notebookCompletedRecords = getCompletedRecords();
  const notebookCompletedCount = notebookCompletedRecords.length;
  const notebookCurrentFile = LEVEL_FILES.find((file) => file.id === notebookPage) || LEVEL_FILES[0];
  const notebookCurrentRecord = notebookCompletedRecords.find(
    (record) => getRecordLevel(record) === notebookPage
  );const openNotebook = () => {
    setNotebookView("index");
    setSelectedNotebookCase(null);
    setNotebookPage(1);
    setCurrentBookPage(0);
    setShowNotebook(true);
  };
  const goNotebookPrev = () => {
    setNotebookPage((prev) => Math.max(1, prev - 1));
  };

  const goNotebookNext = () => {
    setNotebookPage((prev) => Math.min(3, prev + 1));
  };

  const nextBookPage = () => {
    const step = isMobileLayout ? 1 : 2;
    const maxPage = isMobileLayout
      ? notebookPagesForLayout.length - 1
      : notebookPagesForLayout.length - 2;

    setNotebookTurnDirection("forward");
    setCurrentBookPage((prev) => Math.min(prev + step, maxPage));
  };

  const prevBookPage = () => {
    const step = isMobileLayout ? 1 : 2;
    setNotebookTurnDirection("backward");
    setCurrentBookPage((prev) => Math.max(prev - step, 0));
  };

  const isNotebookLevelCompleted = (level) =>
    notebookCompletedRecords.some(
      (record) => getRecordLevel(record) === level
    );

  const jumpToNotebookPage = (targetPage) => {
    setNotebookTurnDirection(targetPage >= currentBookPage ? "forward" : "backward");
    if (!isMobileLayout) {
      setCurrentBookPage(targetPage);
      return;
    }

    const target = NOTEBOOK_PAGES[targetPage];
    const mobileIndex = MOBILE_NOTEBOOK_PAGES.findIndex((page) => page === target);
    setCurrentBookPage(mobileIndex >= 0 ? mobileIndex : 0);
  };

  const renderNotebookPage = (page, side = "left") => {
    const pageRadius = side === "left" ? "22px 6px 6px 22px" : "6px 22px 22px 6px";
    const pageShadow =
      side === "left"
        ? "inset -18px 0 30px rgba(32, 24, 10, 0.14)"
        : "inset 18px 0 30px rgba(32, 24, 10, 0.12)";

    const basePageStyle = {
      minHeight: "520px",
      // 預留底部導覽按鈕空間，避免手機版內容過長時與 PREV / NEXT 重疊
      padding: side === "left" ? "34px 34px 124px 54px" : "34px 34px 124px 34px",
      borderRadius: pageRadius,
      background:
        "linear-gradient(135deg, rgba(239, 222, 180, 0.96), rgba(207, 183, 134, 0.92))",
      boxShadow: pageShadow,
      color: "#173d35",
      position: "relative",
      overflow: "hidden"
    };

    const paperTexture = (
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.16,
          background:
            "repeating-linear-gradient(45deg, rgba(92,68,35,0.18) 0px, rgba(92,68,35,0.18) 1px, transparent 1px, transparent 9px)",
          pointerEvents: "none"
        }}
      />
    );

    const spiralBinding = side === "left" ? (
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "6px",
          top: "16px",
          bottom: "16px",
          width: "28px",
          zIndex: 2,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none"
        }}
      >
        {Array.from({ length: 13 }).map((_, index) => (
          <div
            key={index}
            style={{
              position: "relative",
              width: "24px",
              height: "14px"
            }}
          >
            <span
              style={{
                position: "absolute",
                left: "0px",
                top: "0px",
                width: "10px",
                height: "12px",
                border: "2px solid #1e1e1e",
                borderRight: "none",
                borderRadius: "10px 0 0 10px",
                background: "transparent"
              }}
            />
            <span
              style={{
                position: "absolute",
                left: "8px",
                top: "0px",
                width: "10px",
                height: "12px",
                border: "2px solid #1e1e1e",
                borderLeft: "none",
                borderRadius: "0 10px 10px 0",
                background: "transparent"
              }}
            />
          </div>
        ))}
      </div>
    ) : null;

    if (!page) {
      return (
        <div className="field-book-page page-fade-slide" style={basePageStyle}>
          {paperTexture}
          {spiralBinding}
        </div>
      );
    }

    if (page.type === "learning") {
      const note = NOTEBOOK_LEVEL_NOTES[page.level] || {
        chapterLabel: `第 ${page.level} 關`,
        titleLines: NOTEBOOK_TITLE_LINES[page.title] || [page.title],
        content: []
      };
      const learningSections = Array.isArray(note.content)
        ? note.content
        : [{ title: "本關學習重點", text: String(note.content || "") }];
      const isLearningUnlocked = getCompletedLevelSet().has(page.level);

      return (
        <div
          className="field-book-page field-book-learning-page page-fade-slide"
          style={basePageStyle}
        >
          {paperTexture}
          {spiralBinding}
          <div className="field-book-learning-page-content">
            <div className="field-book-learning-page-kicker">LEARNING NOTES · CHAPTER {page.code}</div>
            <h2>本關交通知識</h2>
            {isLearningUnlocked ? (
              <>
                <p className="field-book-learning-page-intro">
                  完成謎題後，再把這些重點記住，下一次走在街道上就能更快發現危險。
                </p>
                <div className="field-book-learning-page-sections">
                  {learningSections.map((section, sectionIndex) => (
                    <section className="field-book-learning-section" key={`${page.level}-page-learning-${sectionIndex}`}>
                      <h4>{section.title}</h4>
                      <p>{section.text}</p>
                    </section>
                  ))}
                </div>
              </>
            ) : (
              <div className="field-book-learning-locked">
                <span className="field-book-learning-lock-icon"><UiIcon name="lock" size={26} /></span>
                <strong>完成本關後解鎖</strong>
                <p>先完成這一關的謎題，交通知識才會記錄到筆記本中。</p>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (page.type === "cover") {
      return (
        <div
          className="field-book-page page-fade-slide"
          style={{
            ...basePageStyle,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}
        >
          {paperTexture}
          {spiralBinding}
          <div style={{ position: "relative", zIndex: 3 }}>
            <div style={{ fontSize: "13px", letterSpacing: "0.22em", fontWeight: 800, opacity: 0.72 }}>
              FIELD NOTEBOOK
            </div>
            <h1 style={{ margin: "24px 0 14px", fontSize: "46px", lineHeight: 1.03, color: "#12352f" }}>
              {page.title}
            </h1>
            <h3 style={{ margin: "30px 0 12px", fontSize: "24px", color: "#24483f" }}>
              {page.subtitle}
            </h3>
            <p style={{ fontSize: "17px", lineHeight: 1.85, color: "#3b5b52" }}>
              {page.content}
            </p>
          </div>

          
        </div>
      );
    }

    if (page.type === "toc") {
      return (
        <div className="field-book-page page-fade-slide" style={basePageStyle}>
          {paperTexture}
          {spiralBinding}
          <div style={{ position: "relative", zIndex: 3 }}>
            <h2 style={{ margin: "0 0 30px", textAlign: "center", fontSize: "36px", color: "#12352f" }}>
              {page.title}
            </h2>

            <div style={{ display: "grid", gap: "18px" }}>
              {page.chapters.map((chapter) => (
                <button
                  key={chapter.id}
                  onClick={() => jumpToNotebookPage(chapter.bookPage)}
                  style={{
                    width: "100%",
                    border: "1px solid rgba(18, 53, 47, 0.22)",
                    borderRadius: "999px",
                    padding: "16px 22px",
                    background: "rgba(255, 249, 231, 0.34)",
                    color: "#12352f",
                    boxShadow: "0 10px 20px rgba(35, 26, 10, 0.10)",
                    display: "flex",
                    alignItems: "center",
                    gap: "18px",
                    fontSize: "18px",
                    fontWeight: 800,
                    cursor: "pointer"
                  }}
                >
                  <span style={{ fontSize: "24px", letterSpacing: "0.08em" }}>{chapter.code}</span>
                  <span className="field-book-toc-title">{chapter.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (page.type === "chapter") {
      return (
        <div className="field-book-page field-book-record-page page-fade-slide" style={basePageStyle}>
          {paperTexture}
          {spiralBinding}
          <div style={{ position: "relative", zIndex: 3 }}>
            <div style={{ marginBottom: "20px" }}>
              <div style={{ fontSize: "13px", letterSpacing: "0.18em", fontWeight: 900, color: "#84612c" }}>
                CHAPTER {page.code}
              </div>
              <h2 className="field-book-chapter-title">
                {(NOTEBOOK_TITLE_LINES[page.title] || [page.title]).map((line, index) => (
                  <span key={`${page.id}-heading-${index}`}>{line}</span>
                ))}
              </h2>
            </div>

            <div style={{ display: "grid", gap: "13px" }}>
              {page.levels.filter((level) => isNotebookLevelCompleted(level)).length > 0 ? (
                page.levels
                  .filter((level) => isNotebookLevelCompleted(level))
                  .map((level) => {
                    const note = NOTEBOOK_LEVEL_NOTES[level] || {
                      chapterLabel: `第 ${level} 關`,
                      titleLines: [CHAPTERS[level]?.title || `第 ${level} 關`],
                      content: CHAPTERS[level]?.concept || ""
                    };
                    const record = notebookCompletedRecords.find(
                      (item) => getRecordLevel(item) === level
                    );
                    const attempts = Number(record?.attempt_count || (record?.wrong ? 2 : 1));
                    const answerLabel = record?.first_try_correct
                      ? "首次答對"
                      : record?.wrong
                      ? "修正後答對"
                      : "已完成";

                    return (
                      <article
                        key={level}
                        className="field-book-record-card"
                        style={{
                          borderRadius: "17px",
                          padding: "16px 18px",
                          background: "rgba(255, 249, 231, 0.50)",
                          border: "1px solid rgba(18,53,47,0.18)",
                          boxShadow: "0 8px 18px rgba(44, 31, 13, 0.10)"
                        }}
                      >
                        <div className="field-book-record-heading">
                          <div className="field-book-record-heading-main">
                            <div className="field-book-record-kicker">PLAY RECORD</div>
                            <div className="field-book-record-level">{note.chapterLabel}</div>
                            <h3 className="field-book-record-title">
                              {note.titleLines.map((line, index) => (
                                <span key={`${level}-record-title-${index}`}>{line}</span>
                              ))}
                            </h3>
                          </div>
                          <span className="field-book-record-status">已記錄</span>
                        </div>

                        <div
                          className="field-book-record-metrics"
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                            gap: "8px 12px",
                            margin: "12px 0 12px",
                            padding: "11px 12px",
                            borderRadius: "12px",
                            background: "rgba(18,53,47,0.07)",
                            color: "#36564d",
                            fontSize: "13px",
                            lineHeight: 1.55
                          }}
                        >
                          <span><strong>本關耗時：</strong>{formatTime(Number(record?.time_seconds || 0))}</span>
                          <span><strong>累計時間：</strong>{formatTime(Number(record?.total_seconds || 0))}</span>
                          <span><strong>作答狀態：</strong>{answerLabel}</span>
                          <span><strong>作答次數：</strong>{attempts} 次</span>
                          <span style={{ gridColumn: "1 / -1" }}>
                            <strong>完成時間：</strong>{record?.completed_date || "--"} {record?.completed_time || ""}
                          </span>
                          {level === 3 && (
                            <span style={{ gridColumn: "1 / -1" }}>
                              <strong>完成當下在線人數：</strong>{Number.isFinite(Number(record?.online_count_at_completion)) ? `${record.online_count_at_completion} 人` : "舊紀錄未保存"}
                            </span>
                          )}
                        </div>

                      </article>
                    );
                  })
              ) : (
                <div
                  style={{
                    borderRadius: "17px",
                    padding: "18px",
                    background: "rgba(255, 249, 231, 0.22)",
                    border: "1px dashed rgba(18,53,47,0.22)",
                    color: "#6b6b57",
                    fontSize: "15px",
                    lineHeight: 1.7
                  }}
                >
                  這一章尚無遊玩紀錄。完成對應關卡後，這裡會顯示詳細闖關資料。
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };



  return (
    <div className={`main-container unified-city-mode ${!hasStartedGame && !showLevelSelect && !showPrelude ? "home-mode" : ""} ${!hasStartedGame && showLevelSelect ? "level-select-mode" : ""} ${showPrelude ? "prelude-mode" : ""}`}>
      {!hasStartedGame && !showLevelSelect && !showPrelude ? (
        <>
          <div className={`home-hero ${isEnvelopeOpening ? "home-hero-opening" : ""}`}>
            <button
              className="diary-icon-btn hero-diary-btn"
              onClick={() => setShowDiaryDrawer(true)}
              aria-label="開啟日記側邊欄"
              title="日記"
            >
              <UiIcon name="notebook" size={23} strokeWidth={1.7} />
            </button>

            <section className="hero-copy">
              <div className="hero-kicker">ROAD SAFETY CHALLENGE</div>
              <h1 className="hero-title">郵差老張需要你的幫忙！</h1>
              <div className="typewriter-text hero-letter-text">{displayedText}</div>
              {showUI && !isEnvelopeOpening && (
              <button className="glow-btn hero-start-btn" onClick={handleOpenLevelSelect}>
              開始街道調查
              </button>
              )}
            </section>

            {isEnvelopeOpening && (
              <section className="hero-visual" aria-hidden="false">
                <div className={`envelope-stage ${isEnvelopeOpening ? "is-open" : ""}`}>
                  <div className="envelope-glow"></div>

                  <div className="floating-letter">
                    <div className="invite-card-content">
                      <div className="invite-card-badge">ACCESS CODE</div>

                      <h2 className="invite-card-title">玩家登入</h2>

                      <p className="invite-card-desc">
                        請輸入活動碼，開啟這次城市調查任務。
                      </p>

                      <input
                        type="text"
                        value={loginCodeInput}
                        onChange={(e) => setLoginCodeInput(e.target.value)}
                        placeholder="輸入活動碼"
                        className="invite-card-input"
                      />

                      <button
                        className="invite-card-btn"
                        onClick={handleLoginUser}
                      >
                        開啟任務
                      </button>

                      {authError && (
                        <div className="invite-card-error">
                          {authError}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="envelope-body">
                    <div className="envelope-back"></div>
                    <div className="envelope-flap"></div>
                    <div className="envelope-front-left"></div>
                    <div className="envelope-front-right"></div>
                    <div className="envelope-seal"></div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {showDiaryDrawer && (
            <>
              <div
                className="drawer-overlay"
                onClick={() => setShowDiaryDrawer(false)}
              ></div>

              <aside className="diary-drawer">
                <div className="diary-drawer-header">
                  <h2 className="diary-drawer-title">破關記錄</h2>
                  <button
                    className="diary-close-btn"
                    onClick={() => setShowDiaryDrawer(false)}
                    aria-label="關閉側邊欄"
                  >
                    <UiIcon name="close" size={19} />
                  </button>
                </div>

                <div className="diary-drawer-content">
                  <div className="record-card">
                    <div className="record-title">目前玩家</div>
                    <div className="record-text">
                      名稱：{userName}{"\n"}
                      登入碼：{userCode}
                    </div>
                  </div>

                  {records.length === 0 ? (
                    <div className="record-card">
                      <div className="record-title">尚無破關紀錄</div>
                      <div className="record-text">
                        完成關卡後，這裡會顯示你的秒數、總時間與日期。
                      </div>
                    </div>
                  ) : (
                    records.map((rec) => (
                      <div className="record-card" key={rec.id}>
                        <div className="record-title">
                          第 {rec.puzzle_id?.replace("puzzle_0", "")} 關
                        </div>
                        <div className="record-text">
                          秒數：{rec.time_seconds}s{"\n"}
                          總時間：{rec.total_seconds}s{"\n"}
                          日期：
                          {rec.timestamp?.toDate
                            ? rec.timestamp.toDate().toLocaleString()
                            : rec.timestamp?.seconds
                            ? new Date(rec.timestamp.seconds * 1000).toLocaleString()
                            : "載入中"}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </aside>
            </>
          )}
        </>
      ) : showPrelude ? (
        <div className="prelude-screen">
          <section className="prelude-panel">
            <div className="prelude-kicker">STREET OBSERVATION · PRELUDE</div>
            <h1 className="prelude-title">{PRELUDE_TITLE}</h1>
            <p className="prelude-subtitle">{PRELUDE_DESCRIPTION}</p>

            <div className="prelude-grid">
              {PRELUDE_BLOCKS.map((block, index) => {
                const photo = preludePhotos[block.id];
                const photoName = preludePhotoNames[block.id];

                return (
                  <article className="prelude-block" key={block.id}>
                    <div className="prelude-block-head">
                      <span>{block.label}</span>
                      <strong>0{index + 1}</strong>
                    </div>

                    <div className="prelude-content-placeholder">
                      <h2>{block.title || `觀察項目 ${index + 1}`}</h2>
                      <p>{block.description}</p>
                    </div>

                    <div className="prelude-upload-zone">
                      <strong>上傳觀察照片</strong>
                      <label className="prelude-upload-button">
                        {photo ? "更換照片" : "選擇照片"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            handlePreludePhotoSelect(block.id, file);
                            event.target.value = "";
                          }}
                        />
                      </label>
                    </div>

                    {photo && (
                      <div className="prelude-photo-card">
                        <img src={photo} alt={`觀察照片 ${index + 1}`} />
                        <div className="prelude-photo-meta">
                          <span>{photoName || `觀察照片 ${index + 1}`}</span>
                          <button type="button" onClick={() => handleRemovePreludePhoto(block.id)}>
                            移除
                          </button>
                        </div>
                      </div>
                    )}

                    <label
                      className={`prelude-choice-placeholder ${preludeChecks[block.id] ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(preludeChecks[block.id])}
                        onChange={(event) =>
                          setPreludeChecks((prev) => ({
                            ...prev,
                            [block.id]: event.target.checked
                          }))
                        }
                      />
                      <span>我已觀察到這個街道元素</span>
                    </label>
                  </article>
                );
              })}
            </div>

            <div className="prelude-actions">
              <button className="glow-btn prelude-continue-btn" onClick={handleFinishPrelude}>
                開始闖關
              </button>
            </div>
          </section>
        </div>
      ) : !hasStartedGame && showLevelSelect ? (
        <div className="level-select-screen mission-files-screen">
          <button className="field-notebook-trigger" onClick={openNotebook} aria-label="開啟闖關紀錄">
            <span className="field-notebook-art" aria-hidden="true">
              <span className="field-notebook-art-cover"></span>
              <span className="field-notebook-art-pages"></span>
              <span className="field-notebook-art-band"></span>
            </span>
            <span className="field-notebook-label">闖關紀錄</span>
          </button>
          <div className="level-select-header mission-files-header">
            <div className="mission-kicker">CONFIDENTIAL CITY CASES</div>
            <h1 className="level-select-title">任務檔案</h1>
            <p className="level-select-subtitle">請選擇你要開啟的調查信件</p>
          </div>

          {isCompletedViewer && (
            <div className="completed-viewer-banner" role="status">
              <UiIcon name="lock" size={19} />
              <div>
                <strong>此活動碼已完成全部任務</strong>
                <span>為避免重複作答，三個關卡已鎖定。請開啟右上方「闖關紀錄」查看你的作答紀錄與交通知識。</span>
              </div>
            </div>
          )}

          <div className="mission-files-grid">
            {CASE_FILES.map((file, index) => {
              const firstLevel = file.levels[0];
              const completedLevelSet = getCompletedLevelSet();

              // 關卡解鎖以 Firebase / records 的實際破關紀錄為主，
              // 不再只依賴 localStorage 的 unlockedLevel，避免換裝置或重新登入後卡片又被鎖住。
              const unlockedByRecords = isCaseUnlockedByRecords(index, completedLevelSet);
              const unlockedByLocalProgress = index === 0 || unlockedLevel >= firstLevel;
              const isUnlocked = unlockedByRecords || unlockedByLocalProgress;

              const isCompleted = file.levels.every((level) =>
                completedLevelSet.has(level)
              );

              // 已完成玩家不可再次進入正式關卡，避免二次作答。
              // 破關內容統一從「闖關紀錄」Notebook 查看。
              const canEnterLevel = !isCompletedViewer && isUnlocked;

              const statusText = isCompletedViewer
                ? "已完成・查看紀錄"
                : isCompleted
                ? "已完成"
                : isUnlocked
                ? "可開始"
                : "尚未解鎖";

              return (
                <button
                  key={file.id}
                  className={`mission-file-card ${file.theme} ${canEnterLevel ? "unlocked" : "locked"} ${isCompleted ? "completed" : ""}`}
                  onClick={() => {
                    if (!canEnterLevel) return;
                    handleStartGame(file.levels[0]);
                  }}
                  disabled={!canEnterLevel}
                  style={{ animationDelay: `${0.12 + index * 0.1}s` }}
                >
                  <div className="mission-file-topline">
                    <span>{file.code}</span>
                    <span className="mission-status">
                      <span className="mission-status-dot"></span>
                      {statusText}
                    </span>
                  </div>

                  <div className="mission-file-seal" aria-hidden="true">
                    <CaseFileIcon type={file.icon} />
                  </div>

                  <div className="mission-file-label">{file.id}</div>
                  <h2 className="mission-file-title">{file.title}</h2>

                  <div
                    className="mission-file-level-list"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "8px",
                      margin: "12px 0 14px"
                    }}
                  >
                    {file.levels.map((level) => {
                      const meta = LEVEL_FILES.find((item) => item.id === level);
                      const done = completedLevelSet.has(level);

                      return (
                        <span
                          key={level}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 10px",
                            borderRadius: "999px",
                            border: "1px solid rgba(255,255,255,0.18)",
                            background: done
                              ? "rgba(236, 197, 105, 0.20)"
                              : "rgba(255,255,255,0.08)",
                            fontSize: "13px",
                            fontWeight: 800,
                            letterSpacing: "0.04em"
                          }}
                        >
                          <span className="mission-status-check">{done ? <UiIcon name="check" size={13} strokeWidth={2.2} /> : <span className="mission-status-empty" />}</span>
                          <span>{meta?.label || `第 ${level} 關`}</span>
                        </span>
                      );
                    })}
                  </div>

                  <p className="mission-file-theme">{file.subtitle}</p>

                  <div className="mission-file-footer" aria-hidden="true">
                    <UiIcon name="arrowRight" size={18} strokeWidth={1.8} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={`card ${currentChapter >= 1 ? "mission-style-card" : ""} ${isWrong ? "wrong-glow" : ""}`}>
          <div className="status-bar">
            <div className="timer-display">
              <UiIcon name="clock" size={17} strokeWidth={1.8} />
              <span>{formatTime(questionElapsedTime)}</span>
            </div>

            <div className="online-display">
              <UiIcon name="users" size={17} strokeWidth={1.8} />
              <span>{onlineCount}</span>
            </div>
          </div>

          <header className="puzzle-heading">
            <div className="puzzle-chapter-label">
              <span className="puzzle-chapter-rule" />
              <span>{CHAPTERS[currentChapter].chapterLabel || `第 ${currentChapter} 關`}</span>
              <span className="puzzle-chapter-en">CHAPTER {String(currentChapter).padStart(2, "0")}</span>
            </div>
            <h1 className="puzzle-title">
              {(CHAPTERS[currentChapter].displayTitle || [CHAPTERS[currentChapter].title.replace(/^.*?｜/, "")]).map((line, index) => (
                <span key={index}>{line}</span>
              ))}
            </h1>
          </header>


          {isWrong ? (
            <div className="error-area">
              <p className="error-text">答案還不太對喔！</p>
              <p className="hint-text" style={{ whiteSpace: "pre-line" }}>
                {CHAPTERS[currentChapter].wrongHint}
              </p>
              {!showHint ? (
                <button className="help-btn" onClick={() => setShowHint(true)}>
                  查看提示
                </button>
              ) : (
                <>
                  <div
                    className="hint-text"
                    style={{ textAlign: "left", whiteSpace: "normal" }}
                  >
                    {(CHAPTERS[currentChapter].hints || []).map((hint, index) => (
                      <p key={index} style={{ margin: index === 0 ? "0" : "12px 0 0" }}>
                        {index + 1}. {hint}
                      </p>
                    ))}
                  </div>
                  <button
                    className="glow-btn"
                    onClick={() => {
                      setIsWrong(false);
                      setShowHint(false);
                      setUserInput("");
                    }}
                  >
                    重新輸入
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
                  {storyPhase === "task" ? (
                    <section className="physical-task-panel" aria-labelledby="physical-task-title">
                      <div className="physical-task-heading">
                        <span className="physical-task-kicker">MISSION BRIEF</span>
                        <h2 id="physical-task-title">{CHAPTERS[currentChapter].taskTitle}</h2>
                        <span className="physical-task-heading-line" />
                      </div>
                      <div className="physical-task-copy">
                        {CHAPTERS[currentChapter].taskContent.split("\n\n").map((paragraph, index) => (
                          <p className={index === 0 ? "is-lead" : ""} key={`${currentChapter}-task-${index}`}>
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    </section>
                  ) : (
                    <div className="typewriter-text">{displayedText}</div>
                  )}

                  {showUI && storyPhase === "story" && (
                    <div className="input-area">
                      <button className="glow-btn" onClick={handleStoryContinue}>
                        繼續
                      </button>
                    </div>
                  )}

                  {showUI && storyPhase === "task" && (
                    <div className="input-area">
                      {isCompletedViewer ? (
                        <>
                          <div
                            className="read-only-message"
                            style={{
                              width: "100%",
                              padding: "15px 18px",
                              borderRadius: "16px",
                              border: "1px solid rgba(240, 199, 104, 0.35)",
                              background: "rgba(240, 199, 104, 0.10)",
                              color: "#f7e9bd",
                              fontWeight: 800,
                              lineHeight: 1.65,
                              textAlign: "center"
                            }}
                          >
                            <UiIcon name="lock" size={18} />
                            <span>此活動碼已完成全部任務，目前為唯讀模式。你可以查看關卡內容與闖關紀錄，但不能再次作答。</span>
                          </div>
                          <button
                            className="back-page-btn"
                            onClick={handleExitToLevelSelect}
                          >
                            回任務檔案
                          </button>
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={userInput}
                            onChange={(e) => setUserInput(e.target.value)}
                            placeholder="在此輸入解答..."
                          />
                          <button className="glow-btn" onClick={handleLevelComplete}>
                            確認提交
                          </button>
                          <button
                            className="back-page-btn"
                            onClick={() => setShowExitConfirm(true)}
                          >
                            回上頁
                          </button>
                        </>
                      )}
                    </div>
                  )}
            </>
          )}
        </div>
      )}

      {showLoginModal && (
        <div className="overlay transition-overlay">
          <div className="transition-card float-in-card">
            <h2 className="puzzle-title modal-heading"><UiIcon name="id" size={24} /> 玩家登入</h2>

            <div style={{
              fontSize: "17px",
              lineHeight: "1.7",
              color: "#5a4c3c",
              marginBottom: "18px",
              textAlign: "left",
              whiteSpace: "pre-wrap"
            }}>
              請輸入主辦方提供的活動碼。只有有效活動碼才能進入作答頁面。
            </div>

            <div className="input-area">
              <input
                type="text"
                value={loginCodeInput}
                onChange={(e) => setLoginCodeInput(e.target.value)}
                placeholder="輸入主辦方提供的活動碼"
              />
              <button className="glow-btn" onClick={handleLoginUser}>
                登入
              </button>
              <button
                className="back-cancel-btn"
                onClick={() => {
                  setShowLoginModal(false);
                  setIsEnvelopeOpening(false);
                  setAuthError("");
                  setLoginCodeInput("");
                }}
              >
                取消
              </button>
            </div>

            {authError && (
              <div style={{
                marginTop: "14px",
                color: "#c0392b",
                fontSize: "16px",
                fontWeight: "bold"
              }}>
                {authError}
              </div>
            )}
          </div>
        </div>
      )}

      {showExitConfirm && (
        <div className="overlay transition-overlay">
          <div className="transition-card float-in-card">
            <h2 className="puzzle-title modal-heading"><UiIcon name="alert" size={23} /> 確認返回</h2>
            <div className="typewriter-text transition-text">
              跳出即須重新挑戰，確定嗎？
            </div>

            <div className="modal-action-row">
              <button
                className="back-cancel-btn"
                onClick={() => setShowExitConfirm(false)}
              >
                繼續
              </button>

              <button
                className="glow-btn"
                onClick={handleExitToLevelSelect}
              >
                確定
              </button>
            </div>
          </div>
        </div>
      )}

      {showChapterTransition && (
        <div
          className="overlay transition-overlay"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "22px",
            background: "rgba(3, 16, 14, 0.58)",
            backdropFilter: "blur(6px)"
          }}
        >
          <div
            className="transition-card float-in-card"
            style={{
              width: "min(92vw, 680px)",
              maxHeight: "84vh",
              overflowY: "auto",
              borderRadius: "30px",
              padding: "42px 34px 36px",
              textAlign: "center",
              background:
                "linear-gradient(145deg, rgba(255, 250, 235, 0.98), rgba(232, 213, 171, 0.96))",
              border: "1px solid rgba(247, 231, 189, 0.7)",
              boxShadow:
                "0 26px 70px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.65)"
            }}
          >
            <h2
              className="puzzle-title"
              style={{
                margin: "0 0 18px",
                textAlign: "center",
                fontSize: "clamp(2rem, 7vw, 2.8rem)",
                lineHeight: 1.15,
                color: "#173f36",
                fontFamily: "Noto Sans TC, sans-serif",
                fontWeight: 900,
                letterSpacing: "0.08em"
              }}
            >
              過關成功
            </h2>

            <div
              className="typewriter-text transition-text"
              style={{
                margin: "0 auto 30px",
                maxWidth: "580px",
                textAlign: "left",
                fontSize: "clamp(1.05rem, 4.4vw, 1.22rem)",
                lineHeight: 1.85,
                color: "#3b5b52",
                whiteSpace: "pre-wrap"
              }}
            >
              {transitionMessage}
            </div>

            <button
              className="glow-btn"
              onClick={handleNextChapter}
              style={{
                width: "min(100%, 310px)",
                borderRadius: "999px",
                padding: "16px 22px",
                background:
                  "linear-gradient(135deg, #123b34, #1f5a4e)",
                color: "#f7e7bd",
                border: "1px solid rgba(247, 231, 189, 0.45)",
                boxShadow:
                  "0 14px 30px rgba(11, 47, 39, 0.38), inset 0 1px 0 rgba(255,255,255,0.15)",
                fontSize: "1.18rem",
                fontWeight: 900,
                letterSpacing: "0.08em"
              }}
            >
              繼續闖關
            </button>
          </div>
        </div>
      )}


      {showFinalCompletion && (
        <div className="final-completion-screen">
          <section className="final-completion-card">
            <div className="final-completion-kicker">FINAL MISSION · 第四關</div>
            <div className="final-completion-mark"><UiIcon name="check" size={34} strokeWidth={1.8} /></div>
            <div className="final-completion-step">第四關｜最後任務</div>
            <h1>CROSSWALK</h1>
            <p className="final-completion-meaning">第三關解出的 CROSSWALK，就是「行人穿越道」。</p>
            <div className="final-completion-message">
              <strong>現在，請打開最後一包信封。</strong>
              <p>你已完成前三關的道路安全調查。最後一包信封裡，是郵差老張想送給你的謝禮，以及他留給你的一段話。</p>
            </div>
            <button className="glow-btn final-completion-btn" onClick={handleOpenResultSummary}>
              我想查看闖關總結
            </button>
          </section>
        </div>
      )}

      {showNotebook && (
        <div
          className="field-notebook-overlay"
          onClick={() => setShowNotebook(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            background:
              "radial-gradient(circle at 50% 20%, rgba(43, 75, 64, 0.42), rgba(3, 13, 12, 0.86) 62%)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "22px",
            backdropFilter: "blur(5px)"
          }}
        >
          <div
            className="field-notebook-book"
            onClick={(event) => event.stopPropagation()}
            style={{
              position: "relative",
              width: "min(940px, 96vw)",
              minHeight: "600px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0",
              borderRadius: "28px",
              padding: "14px 14px 14px 24px",
              background:
                "linear-gradient(90deg, rgba(83,65,38,0.86) 0%, rgba(228,207,163,0.9) 3%, rgba(218,196,152,0.9) 48%, rgba(76,57,31,0.55) 50%, rgba(218,196,152,0.9) 52%, rgba(228,207,163,0.9) 97%, rgba(83,65,38,0.86) 100%)",
              boxShadow:
                "0 28px 85px rgba(0,0,0,0.44), 0 0 0 1px rgba(247,231,189,0.12)"
            }}
          >
            <button
              className="field-notebook-close"
              onClick={() => setShowNotebook(false)}
              aria-label="關閉闖關紀錄"

            >
              <UiIcon name="close" size={22} strokeWidth={1.7} />
            </button>

            <section
              key={`notebook-left-${currentBookPage}`}
              className={`field-notebook-left-page notebook-page-turn notebook-turn-${notebookTurnDirection}`}
              style={{
                padding: 0,
                background: "transparent",
                border: "none",
                boxShadow: "none"
              }}
            >
              {renderNotebookPage(notebookPagesForLayout[currentBookPage], "left")}
            </section>

            <section
              key={`notebook-right-${currentBookPage}`}
              className={`field-notebook-right-page notebook-page-turn notebook-turn-${notebookTurnDirection}`}
              style={{
                position: "relative",
                padding: 0,
                background: "transparent",
                border: "none",
                boxShadow: "none"
              }}
            >
              {renderNotebookPage(isMobileLayout ? null : notebookPagesForLayout[currentBookPage + 1], "right")}

              <div
                className="field-book-controls"

              >
                <button
                  className="field-book-nav"
                  onClick={prevBookPage}
                  disabled={currentBookPage === 0}

                >
                  <UiIcon name="arrowLeft" size={16} />
                  <span>PREV</span>
                </button>

                <button
                  className="field-book-nav"
                  onClick={nextBookPage}
                  disabled={currentBookPage >= (isMobileLayout ? notebookPagesForLayout.length - 1 : notebookPagesForLayout.length - 2)}

                >
                  {currentBookPage >= (isMobileLayout ? notebookPagesForLayout.length - 1 : notebookPagesForLayout.length - 2)
                    ? <span>最後一頁</span>
                    : <><span>NEXT</span><UiIcon name="arrowRight" size={16} /></>}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {isGameFinished && (() => {
        const demoLevels = [1, 2, 3];
        const completedRecords = getUniqueRecords(records).filter((record) => {
          const level = Number(String(record.puzzle_id).replace("puzzle_0", ""));
          return demoLevels.includes(level);
        });

        const finalRecord = completedRecords.find(
          (record) => record.puzzle_id === `puzzle_0${DEMO_END_LEVEL}`
        );

        const demoTotalSeconds = Number(finalRecord?.total_seconds || totalElapsedTime || 0);
        const wrongRecords = completedRecords.filter((record) => record.wrong);

        const levelRows = demoLevels.map((level) => {
          const record = completedRecords.find(
            (item) => item.puzzle_id === `puzzle_0${level}`
          );

          return {
            level,
            title: CHAPTERS[level]?.title || `第 ${level} 關`,
            chapterLabel: CHAPTERS[level]?.chapterLabel || `第 ${level} 關`,
            titleLines: CHAPTERS[level]?.displayTitle || [CHAPTERS[level]?.title || `第 ${level} 關`],
            time: Number(record?.time_seconds || 0),
            wrong: Boolean(record?.wrong),
            attempts: Number(record?.attempt_count || (record?.wrong ? 2 : record ? 1 : 0)),
            completed: Boolean(record),
            concept: CHAPTERS[level]?.concept || DEMO_KNOWLEDGE_POINTS[level] || ""
          };
        });

        const completedCount = levelRows.filter((item) => item.completed).length;
        const totalAttempts = levelRows.reduce((sum, item) => sum + Number(item.attempts || 0), 0);
        const answerAccuracy = totalAttempts > 0
          ? Math.round((completedCount / totalAttempts) * 100)
          : 0;
        const maxTime = Math.max(...levelRows.map((item) => item.time || 0), 1);

        return (
          <div
            className="result-screen"
            id="result-screen"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 4000,
              minHeight: "100vh",
              overflowY: "auto",
              overflowX: "hidden",
              WebkitOverflowScrolling: "touch",
              padding: "24px 14px 42px",
              background:
                "radial-gradient(circle at top, rgba(220, 167, 77, 0.24), transparent 34%), linear-gradient(135deg, #0a2a26, #061917)",
              display: "block"
            }}
          >
            <div
              className="result-panel"
              style={{
                width: "min(560px, 94vw)",
                margin: "0 auto",
                borderRadius: "34px",
                padding: "22px",
                background: "linear-gradient(135deg, #fff8e8, #e7d1a4)",
                color: "#173f36",
                boxShadow: "0 28px 90px rgba(0,0,0,0.42)"
              }}
            >
              <div
                style={{
                  borderRadius: "26px",
                  padding: "24px 18px",
                  background: "rgba(255,255,255,0.52)",
                  border: "1px solid rgba(23,63,54,0.12)"
                }}
              >
                <div style={{ fontSize: "12px", letterSpacing: "0.16em", fontWeight: 900, color: "#a36f2f" }}>
                  TRAFFIC PUZZLE · CLEAR REPORT
                </div>

                <h1 style={{ margin: "10px 0 6px", fontSize: "clamp(2rem, 9vw, 3rem)", lineHeight: 1.15, color: "#173f36" }}>
                  闖關結果紀錄表
                </h1>

                <p style={{ margin: 0, color: "#52655d", fontSize: "16px", lineHeight: 1.7 }}>
                  {userName || userCode || "玩家"} 的交通安全學習成果
                </p>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr",
                    gap: "12px",
                    marginTop: "22px"
                  }}
                >
                  <div style={{ borderRadius: "20px", padding: "18px", background: "#173f36", color: "#f4efe3" }}>
                    <div style={{ fontSize: "13px", opacity: 0.82 }}>完賽名次（依總遊玩時間排序）</div>
                    <strong style={{ fontSize: "32px" }}>{finalRank ? `第 ${finalRank} 名` : "計算中"}</strong>
                    <div style={{ marginTop: "4px", fontSize: "13px", opacity: 0.78 }}>
                      目前共有 {finalRankTotal || "--"} 位玩家完成全部關卡
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                    <div style={{ borderRadius: "20px", padding: "16px", background: "#d9a246", color: "#173f36" }}>
                      <div style={{ fontSize: "13px", opacity: 0.82 }}>總遊玩時間</div>
                      <strong style={{ fontSize: "26px" }}>{formatTime(demoTotalSeconds)}</strong>
                    </div>

                    <div style={{ borderRadius: "20px", padding: "16px", background: "#e8eee5", color: "#173f36" }}>
                      <div style={{ fontSize: "13px", opacity: 0.82 }}>答題正確率</div>
                      <strong style={{ fontSize: "26px" }}>{answerAccuracy}%</strong>
                    </div>

                    <div style={{ gridColumn: "1 / -1", borderRadius: "18px", padding: "14px 16px", background: "rgba(23,63,54,0.09)", color: "#173f36" }}>
                      <div style={{ fontSize: "13px", opacity: 0.78 }}>完成當下在線人數</div>
                      <strong style={{ fontSize: "24px" }}>{Number.isFinite(Number(finalRecord?.online_count_at_completion)) ? `${finalRecord.online_count_at_completion} 人` : "此筆舊紀錄沒有保存"}</strong>
                    </div>
                  </div>
                </div>

                <section style={{ marginTop: "26px" }}>
                  <h2 style={{ margin: "0 0 12px", color: "#173f36", fontSize: "24px" }}>學習趨勢表</h2>

                  <div
                    style={{
                      borderRadius: "18px",
                      overflow: "hidden",
                      border: "1px solid rgba(23,63,54,0.14)",
                      background: "rgba(255,255,255,0.42)"
                    }}
                  >
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.5fr 0.8fr 0.9fr",
                        gap: "8px",
                        padding: "12px 14px",
                        background: "rgba(23,63,54,0.12)",
                        color: "#173f36",
                        fontWeight: 900,
                        fontSize: "14px"
                      }}
                    >
                      <span>關卡</span>
                      <span>時間</span>
                      <span>狀態</span>
                    </div>

                    {levelRows.map((item) => (
                      <div
                        key={item.level}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1.5fr 0.8fr 0.9fr",
                          gap: "8px",
                          padding: "13px 14px",
                          borderTop: "1px solid rgba(23,63,54,0.10)",
                          color: "#36564d",
                          fontSize: "14px",
                          lineHeight: 1.55
                        }}
                      >
                        <strong className="result-level-title">
                          <span className="result-level-label">{item.chapterLabel}</span>
                          <span className="result-level-lines">
                            {item.titleLines.map((line, index) => (
                              <span key={`${item.level}-result-title-${index}`}>{line}</span>
                            ))}
                          </span>
                        </strong>
                        <span>{item.completed ? formatTime(item.time) : "--"}</span>
                        <span>{item.completed ? `${item.wrong ? "修正後答對" : "首次答對"} · ${item.attempts}次` : "未完成"}</span>

                        <div style={{ gridColumn: "1 / -1", height: "7px", borderRadius: "999px", background: "rgba(23,63,54,0.10)", overflow: "hidden" }}>
                          <div
                            style={{
                              width: item.completed ? `${Math.max(12, Math.round((item.time / maxTime) * 100))}%` : "0%",
                              height: "100%",
                              borderRadius: "999px",
                              background: item.wrong ? "#a96a42" : "#d9a246"
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section style={{ marginTop: "26px" }}>
                  <h2 style={{ margin: "0 0 12px", color: "#173f36", fontSize: "24px" }}>知識點摘要</h2>

                  <div style={{ display: "grid", gap: "12px" }}>
                    {levelRows.map((item) => (
                      <div
                        key={item.level}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "28px 1fr",
                          gap: "10px",
                          alignItems: "flex-start",
                          padding: "14px",
                          borderRadius: "16px",
                          background: "rgba(255,255,255,0.48)",
                          border: "1px solid rgba(23,63,54,0.10)"
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: "22px",
                            height: "22px",
                            marginTop: "2px",
                            borderRadius: "50%",
                            background: item.completed ? "#173f36" : "rgba(23,63,54,0.18)",
                            color: "#f7e7bd",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "13px",
                            fontWeight: 900,
                            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.2)"
                          }}
                        >
                          <UiIcon name="check" size={14} strokeWidth={2.3} />
                        </span>

                        <div>
                          <strong className="result-concept-title">
                            <span>{item.chapterLabel}</span>
                            <span className="result-concept-title-lines">
                              {item.titleLines.map((line, index) => (
                                <span key={`${item.level}-concept-title-${index}`}>{line}</span>
                              ))}
                            </span>
                          </strong>
                          <p style={{ margin: 0, color: "#52655d", lineHeight: 1.7, fontSize: "15px" }}>
                            {item.concept}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="street-observation-review">
                  <div className="street-observation-review-head">
                    <span>STREET OBSERVATION</span>
                    <h2>今天的街道觀察</h2>
                    <p>這些照片記錄了你在任務開始前發現的街道元素，完成調查後，可以回頭看看自己找到了哪些通行問題。</p>
                  </div>

                  {Object.keys(preludePhotos).length > 0 ? (
                    <div className="street-observation-gallery">
                      {PRELUDE_BLOCKS.map((block, index) => {
                        const photo = preludePhotos[block.id];
                        if (!photo) return null;

                        return (
                          <figure className="street-observation-photo" key={block.id}>
                            <img src={photo} alt={`街道觀察 ${index + 1}`} />
                            <figcaption>{block.title || `觀察項目 ${index + 1}`}</figcaption>
                          </figure>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="street-observation-empty">
                      本次尚未加入觀察照片。
                    </div>
                  )}
                </section>
              </div>
            </div>

            <div
              className="result-actions"
              style={{
                width: "min(560px, 94vw)",
                margin: "20px auto 0",
                display: "grid",
                justifyItems: "center",
                gap: "12px"
              }}
            >
              <button
                className="glow-btn result-download-btn"
                onClick={handleDownloadObservation}
              >
                儲存今日街道觀察
              </button>

              <button
                className="glow-btn result-download-btn"
                onClick={handleDownloadResult}
              >
                儲存闖關學習紀錄
              </button>

              <button className="back-cancel-btn" onClick={handleFinishChallenge}>
                已結束挑戰
              </button>
            </div>

            {(observationImageUrl || reportImageUrl) && (
              <div className="result-download-previews">
                <p>圖片已生成。手機可長按圖片儲存，電腦會直接下載 PNG。</p>

                {observationImageUrl && (
                  <div className="result-download-preview-card">
                    <strong>今日的街道觀察</strong>
                    <img src={observationImageUrl} alt="今日的街道觀察" />
                  </div>
                )}

                {reportImageUrl && (
                  <div className="result-download-preview-card">
                    <strong>闖關學習紀錄</strong>
                    <img src={reportImageUrl} alt="闖關學習紀錄" />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

export default App;