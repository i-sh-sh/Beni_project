#!/usr/bin/env node
/*
 * שער עקביות תוכן — החלטת מועצה 0005.
 *
 * למה הוא קיים: המספר "22" חי בשמונה מקומות בכתב יד — תיאור המטא,
 * og:description, הסכמה, תת־הכותרת בהירו, data-count-to, פסקת הגישה,
 * ה-lead באודות ורשימת העובדות. תיקון אחד של הלקוח נגע בכולם, ושום דבר
 * לא היה תופס החמצה של אחד. זה בדיוק מה שהסקריפט הזה בודק.
 *
 * הרצה:  node tools/check-content.mjs
 * יוצא עם קוד 1 אם נמצאה סתירה.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(root, f), "utf8");

const PAGES = ["index.html", "privacy.html", "404.html"];

/* --- העובדות שהאתר מצהיר עליהן. מקור אחד, כאן. --------------------- */
const FACTS = {
  שם_המותג: "פופ סטייל",
  שם_היועץ: "בני לפקוביץ",
  /* 30.12.2026: "נמצא במקצוע משנת 2000". מספר שנים מתיישן כל ינואר,
     שנת התחלה לא. שנות הייעוץ ירדו מהאתר לבקשת הלקוח. */
  שנת_התחלה: 2000,
  דומיין: "www.pop-style.design",
};

/* --- מספרים שכבר אינם נכונים ואסור שישרדו בשום מקום ---------------- */
const STALE = [
  { pat: /\b22 שנ/g, why: 'שנות הניסיון עודכנו ל-25 ב-7.11.2026' },
  { pat: /\b11 שנ/g, why: 'פירוק שנות הניהול (11+11) ירד ב-7.11.2026' },
  { pat: /data-count-to="(?:22|11)"/g, why: "מונה עם ערך ישן" },
  { pat: /\b25 שנ/g, why: 'מ-30.12.2026 האתר אומר "משנת 2000" ולא מספר שנים' },
  { pat: /\b7 שנים|שבע (?:השנים )?האחרונות|בשבע השנים/g, why: 'שנות הייעוץ ירדו ב-30.12.2026' },
  { pat: /אושר עד/g, why: 'שם הרשת ירד ב-30.12.2026: "רשת מזון מהמובילות בארץ"' },
  { pat: /TEMPORARY NAME/g, why: "סימון השם הזמני ירד עם המעבר לפופ סטייל" },
];

let bad = 0;
const fail = (m) => { bad++; console.log("  ✗ " + m); };

console.log("עקביות תוכן\n");

/* 1. מספרים שפג תוקפם */
console.log("מספרים שפג תוקפם");
for (const page of PAGES) {
  const html = read(page);
  for (const { pat, why } of STALE) {
    const hits = html.match(pat);
    if (hits) fail(`${page}: ${hits.length}× ${hits[0]} — ${why}`);
  }
}
if (!bad) console.log("  ✓ אין");

/* 2. שנת ההתחלה — מופיעה, ואין לצידה מספר שנים */
console.log("\nשנת התחלה");
{
  const html = read("index.html");
  const n = (html.match(new RegExp(`משנת ${FACTS.שנת_התחלה}`, "g")) || []).length;
  const counts = [...html.matchAll(/(\d{1,2})\s*שנ(?:ה|ות|ים)\s+(?:ניסיון|נסיון)/g)].map((m) => m[0]);
  if (n < 4) fail(`"משנת ${FACTS.שנת_התחלה}" מופיע ${n}× בלבד — מצופה בתיאור, בהירו, בגישה ובאודות`);
  else if (counts.length) fail(`נשאר מספר שנים: ${counts.join(", ")}`);
  else console.log(`  ✓ משנת ${FACTS.שנת_התחלה}: ${n} מופעים, אין מספר שנים`);
}

/* 4. שם המותג בכותרת, ושם היועץ שורד באזורים שנקבעו */
console.log("\nשמות");
{
  const html = read("index.html");
  /* ראש המסמך נושא את הלוגו הרשמי ולא טקסט: הלטינית חיה בתוך הסימן.
     השם העברי חייב להופיע ב-title וב-OG, שם הוא הקול של המותג.
     ב-0009 הכותרת העליונה הוחלפה בראש הרצועה — אותו תפקיד, שם אחר. */
  if (!html.includes('class="doc-head__logo"'))
    fail("ראש המסמך אינו נושא את הלוגו");
  else console.log("  ✓ ראש המסמך: הלוגו הרשמי");

  /* ה-manifest נשכח במעבר השם ונשא את "בני לפקוביץ" עוד יום. */
  const mf = read("site.webmanifest");
  for (const key of ["name", "short_name"]) {
    const m = mf.match(new RegExp(`"${key}":\\s*"([^"]*)"`));
    if (!m || !m[1].includes(FACTS.שם_המותג)) fail(`site.webmanifest ${key} אינו "${FACTS.שם_המותג}"`);
    else console.log(`  ✓ manifest ${key}: ${FACTS.שם_המותג}`);
  }

  for (const [where, re] of [
    ["<title>", /<title>([^<]*)<\/title>/],
    ["og:site_name", /og:site_name" content="([^"]*)"/],
  ]) {
    const m = html.match(re);
    if (!m || !m[1].includes(FACTS.שם_המותג)) fail(`${where} אינו מכיל "${FACTS.שם_המותג}"`);
    else console.log(`  ✓ ${where}: ${FACTS.שם_המותג}`);
  }

  const n = (html.match(new RegExp(FACTS.שם_היועץ, "g")) || []).length;
  if (n < 3) fail(`"${FACTS.שם_היועץ}" מופיע ${n}× בלבד — הוא אמור לשרוד באודות, בגישה ובחתימה`);
  else console.log(`  ✓ ${FACTS.שם_היועץ}: ${n} מופעים`);
}

/* 5. אין קישור חיוג בשום מקום */
console.log("\nאין חיוג ישיר");
{
  let n = 0;
  for (const f of [...PAGES, "assets/js/main.js", "assets/js/schema.js"]) {
    const hits = read(f).match(/["']tel:/g);
    if (hits) { n += hits.length; fail(`${f}: ${hits.length}× קישור tel:`); }
  }
  if (!n) console.log("  ✓ אין");
  if (/"telephone"|\.telephone\s*=/.test(read("assets/js/schema.js")))
    fail("schema.js מחזיר telephone — גוגל יציג כפתור חיוג בתוצאות");
}

/* 6. הדומיין זהה בכל מקום שמצהיר עליו */
console.log("\nדומיין");
{
  const files = ["index.html", "sitemap.xml", "robots.txt", "assets/js/site.config.js"];
  const wrong = files.filter((f) => read(f).includes("http") && !read(f).includes(FACTS.דומיין));
  if (wrong.length) fail(`חסר ${FACTS.דומיין} ב: ${wrong.join(", ")}`);
  else console.log(`  ✓ ${FACTS.דומיין}`);
}

/* 7. נכסי חבילת המיתוג קיימים ולא הוחלפו בשחזור ידני */
console.log("\nנכסי המותג");
{
  const need = ["assets/brand/logo.svg", "assets/brand/icon.svg",
                "assets/brand/favicon.svg", "assets/brand/apple-touch-icon.png",
                "favicon.ico"];
  let ok = 0;
  for (const f of need) {
    try { readFileSync(join(root, f)); ok++; }
    catch { fail(`חסר ${f}`); }
  }
  if (ok === need.length) console.log(`  ✓ ${ok} נכסים`);
  const css = readFileSync(join(root, "assets/css/style.css"), "utf8");
  if (!/--blue:\s*#0088ff/i.test(css)) fail("--blue אינו הכחול הרשמי #0088FF");
  else console.log("  ✓ #0088FF");
}

console.log("");
if (bad) { console.log(`${bad} סתירות.`); process.exit(1); }
console.log("התוכן עקבי.");
