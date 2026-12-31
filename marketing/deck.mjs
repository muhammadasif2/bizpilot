// Builds the two presentation PDFs from the screenshots in shots/: node marketing/deck.mjs
import { writeFileSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

// [screenshot, [title, summary, points], [Urdu title, summary, points]]
const slides = [
  ["dashboard",
    ["Dashboard", "The day at a glance, as soon as the app opens.", ["Today's sales and profit", "Udhaar given today and udhaar to collect", "Low and out of stock alerts", "Money received and paid over 7 days"]],
    ["ڈیش بورڈ", "ایپ کھلتے ہی دن کی پوری تصویر۔", ["آج کی فروخت اور منافع", "آج دیا گیا ادھار اور وصول ہونے والا ادھار", "کم اور ختم اسٹاک کی اطلاع", "سات دن میں آئی اور گئی رقم"]]],
  ["pos",
    ["Billing (POS)", "Make a bill in seconds, with a scanner or the keyboard.", ["Scan a barcode, or type a name and pick with the arrows", "Full, part or udhaar payment; change is shown", "Discount and tax for the owner or manager", "Enter moves ahead and saves; F9 saves the bill"]],
    ["بلنگ (POS)", "اسکینر یا کی بورڈ سے چند سیکنڈ میں بل۔", ["بارکوڈ اسکین کریں یا نام لکھ کر تیر سے چنیں", "پوری، جزوی یا ادھار ادائیگی؛ بقایا خود نظر آتا ہے", "رعایت اور ٹیکس مالک یا مینیجر کے لیے", "Enter سے آگے بڑھیں اور محفوظ کریں؛ F9 سے بل"]]],
  ["receipt",
    ["Receipt and returns", "A clean receipt for every sale.", ["Print the receipt", "Take goods back against the original bill", "Stock and udhaar are corrected by the return", "Press Enter to start the next bill"]],
    ["رسید اور واپسی", "ہر فروخت کی صاف رسید۔", ["رسید پرنٹ کریں", "اصل بل سے سامان واپس لیں", "واپسی پر اسٹاک اور ادھار خود درست ہوتے ہیں", "Enter دبا کر اگلا بل شروع کریں"]]],
  ["sales",
    ["Sales history", "Every bill, easy to find again.", ["Bill number, date, customer and total", "Paid and udhaar bills marked", "Open any bill to print it or return goods"]],
    ["فروخت کا ریکارڈ", "ہر بل آسانی سے دوبارہ ملتا ہے۔", ["بل نمبر، تاریخ، گاہک اور کل رقم", "ادا شدہ اور ادھار بل الگ نظر آتے ہیں", "کوئی بھی بل کھول کر پرنٹ یا واپسی کریں"]]],
  ["customers",
    ["Customers", "Know who owes you, and how much.", ["Name, phone and udhaar of every customer", "An optional udhaar limit for each one", "WhatsApp reminder with the amount already typed"]],
    ["گاہک", "کس سے کتنا لینا ہے، ہمیشہ معلوم۔", ["ہر گاہک کا نام، فون اور ادھار", "ہر گاہک کے لیے ادھار کی حد", "رقم کے ساتھ تیار WhatsApp یاد دہانی"]]],
  ["customer",
    ["Customer account (khata)", "The paper khata, kept for you.", ["Every sale, payment and return in order", "Running balance after each entry", "Receive money and the balance updates"]],
    ["گاہک کا کھاتہ", "کاغذ والا کھاتہ، خود بخود۔", ["ہر فروخت، ادائیگی اور واپسی ترتیب سے", "ہر اندراج کے بعد بقایا", "رقم وصول کریں، بقایا خود بدل جاتا ہے"]]],
  ["inventory",
    ["Inventory", "All products and their stock in one list.", ["Sale price, quantity and status", "Search by name, SKU or barcode", "Stock value of the whole shop", "Import from Excel or CSV, and export"]],
    ["انوینٹری", "تمام اشیاء اور ان کا اسٹاک ایک فہرست میں۔", ["قیمتِ فروخت، مقدار اور حالت", "نام، SKU یا بارکوڈ سے تلاش", "پوری دکان کے اسٹاک کی مالیت", "Excel یا CSV سے امپورٹ اور ایکسپورٹ"]]],
  ["inventory-new",
    ["Add a product", "One form for everything about an item.", ["Category, brand and unit from your own lists", "Sizes or colours as variants", "Barcode, prices, opening and minimum stock", "A product picture"]],
    ["نئی پروڈکٹ", "ہر چیز کی پوری معلومات ایک فارم میں۔", ["اپنی فہرست سے کیٹیگری، برانڈ اور یونٹ", "سائز یا رنگ الگ الگ", "بارکوڈ، قیمتیں، ابتدائی اور کم از کم اسٹاک", "پروڈکٹ کی تصویر"]]],
  ["inventory-lists",
    ["Categories, brands and units", "Every shop keeps its own lists.", ["Add, rename or remove", "Pick them while adding a product"]],
    ["کیٹیگری، برانڈ اور یونٹ", "ہر دکان کی اپنی فہرست۔", ["شامل کریں، نام بدلیں یا ہٹائیں", "پروڈکٹ بناتے وقت ان میں سے چنیں"]]],
  ["inventory-history",
    ["Stock history", "Stock never changes without a record.", ["Every purchase, sale, return and adjustment", "Quantity, balance, bill number and who did it"]],
    ["اسٹاک کی ہسٹری", "ریکارڈ کے بغیر اسٹاک نہیں بدلتا۔", ["ہر خرید، فروخت، واپسی اور تبدیلی", "مقدار، بقایا، بل نمبر اور کرنے والا"]]],
  ["suppliers",
    ["Suppliers", "Who you buy from, and what you owe.", ["Contact details of every supplier", "The amount you owe each one, and the total"]],
    ["سپلائرز", "کس سے خریدتے ہیں اور کتنا دینا ہے۔", ["ہر سپلائر کی رابطہ معلومات", "ہر ایک کو دینے والی رقم اور کل رقم"]]],
  ["supplier",
    ["Supplier account", "A statement you can check against theirs.", ["Opening balance, purchases, returns and payments", "Running balance", "Record a payment by cash or bank"]],
    ["سپلائر کا کھاتہ", "ان کے حساب سے ملانے کے لیے پورا کھاتہ۔", ["ابتدائی بقایا، خرید، واپسی اور ادائیگیاں", "ہر اندراج کے بعد بقایا", "نقد یا بینک سے ادائیگی درج کریں"]]],
  ["purchases",
    ["Purchases", "Goods coming in, added to stock.", ["Purchase orders and received bills", "Stock and average cost update by themselves", "Return goods to the supplier"]],
    ["خریداری", "آنے والا مال سیدھا اسٹاک میں۔", ["خریداری کے آرڈر اور وصول شدہ بل", "اسٹاک اور اوسط لاگت خود بدلتے ہیں", "سپلائر کو مال واپس کریں"]]],
  ["closing",
    ["Daily closing (Shop Summary)", "The evening account, added up for you.", ["Type expenses, factory bill, pack and note count", "Totals, pending and excess or less are worked out", "Pending carries to the next day", "Print the sheet or send a WhatsApp summary"]],
    ["روزانہ حساب", "شام کا حساب خود جڑ جاتا ہے۔", ["خرچے، فیکٹری بل، پیک اور نوٹوں کی گنتی لکھیں", "کل، باقی اور زیادہ یا کم خود نکلتے ہیں", "باقی رقم اگلے دن منتقل ہوتی ہے", "شیٹ پرنٹ کریں یا WhatsApp خلاصہ بھیجیں"]]],
  ["expenses",
    ["Expenses", "Rent, bills, salaries and daily spending.", ["Category, amount, cash or bank, and a note", "A wrong entry is voided, not erased"]],
    ["خرچے", "کرایہ، بل، تنخواہ اور روز کے خرچے۔", ["قسم، رقم، نقد یا بینک اور نوٹ", "غلط اندراج منسوخ ہوتا ہے، مٹتا نہیں"]]],
  ["reports",
    ["Reports and profit & loss", "See whether the shop is earning.", ["Sales, cost of goods, expenses and net profit", "Money in and money out", "Best sellers and stock that is not moving", "Any date range; print or save as PDF"]],
    ["رپورٹس اور نفع نقصان", "دیکھیں دکان کما رہی ہے یا نہیں۔", ["فروخت، مال کی لاگت، خرچے اور خالص منافع", "آنے اور جانے والی رقم", "زیادہ بکنے والی اور رکی ہوئی اشیاء", "کوئی بھی تاریخ؛ پرنٹ یا PDF"]]],
  ["settings",
    ["Settings", "Your business details.", ["Name, type and phone number", "The phone number receives the daily summary", "On the installed app: licence and computer code"]],
    ["ترتیبات", "آپ کے کاروبار کی معلومات۔", ["نام، قسم اور فون نمبر", "روزانہ خلاصہ اسی نمبر پر جاتا ہے", "انسٹال شدہ ایپ میں: لائسنس اور کمپیوٹر کوڈ"]]],
];

const text = {
  en: {
    dir: "ltr", file: "BizPilot-English", sample: "Screens show made-up sample data.",
    title: "Smart inventory and business manager", tag: "Billing, stock, udhaar and the daily account for your shop, in one app.",
    who: "For grocery, retail, wholesale, electronics and clothing shops",
    whyTitle: "Why BizPilot",
    why: ["Works without internet; your data stays on your computer", "English and Urdu, light and dark", "Fast billing with a barcode scanner or keyboard", "A backup every time the app is closed, and restore when needed", "Each business sees only its own records"],
    startTitle: "Getting started",
    start: ["Install on a 64-bit Windows 10 or 11 computer", "Create your account and business", "Add products, or import them from Excel", "Try it free for 14 days, then activate with a key", "Internet is needed only to send WhatsApp messages"],
    contact: "For a demo, contact:",
  },
  ur: {
    dir: "rtl", file: "BizPilot-Urdu", sample: "تصویروں میں فرضی نمونہ ڈیٹا ہے۔",
    title: "اسمارٹ انوینٹری اور کاروبار مینیجر", tag: "آپ کی دکان کی بلنگ، اسٹاک، ادھار اور روز کا حساب، ایک ہی ایپ میں۔",
    who: "کریانہ، ریٹیل، ہول سیل، الیکٹرانکس اور کپڑے کی دکانوں کے لیے",
    whyTitle: "BizPilot کیوں",
    why: ["انٹرنیٹ کے بغیر چلتی ہے؛ ڈیٹا آپ کے کمپیوٹر پر رہتا ہے", "انگریزی اور اردو، روشن اور گہرا انداز", "بارکوڈ اسکینر یا کی بورڈ سے تیز بلنگ", "ایپ بند ہونے پر ہر بار بیک اپ، ضرورت پر بحالی", "ہر کاروبار صرف اپنا ریکارڈ دیکھتا ہے"],
    startTitle: "شروع کیسے کریں",
    start: ["کمپیوٹر پر \u2066Windows 10\u2069 یا \u206611\u2069 (\u206664-bit\u2069) ہو، پھر انسٹال کریں", "اپنا اکاؤنٹ اور کاروبار بنائیں", "پروڈکٹس لکھیں یا Excel سے لائیں", "14 دن مفت آزمائیں، پھر key سے ایکٹیویٹ کریں", "انٹرنیٹ صرف WhatsApp پیغام کے لیے چاہیے"],
    contact: "ڈیمو کے لیے رابطہ:",
  },
};

const css = (rtl) => `
  @page { size: 297mm 167mm; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: ${rtl ? '"Noto Nastaliq Urdu", ' : ""}-apple-system, "Segoe UI", Arial, sans-serif; color: #1b1b1b;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  section { width: 297mm; height: 167mm; overflow: hidden; break-after: page; position: relative; }
  section:last-child { break-after: auto; }
  .dark { background: #2f2766; color: #fff; padding: 22mm 24mm; display: flex; flex-direction: column; justify-content: center; }
  .brand { color: #b9aefc; font: 700 20pt -apple-system, Arial, sans-serif; }
  .dark h1 { font-size: ${rtl ? 30 : 36}pt; line-height: ${rtl ? 2 : 1.15}; margin: 3mm 0; }
  .dark p { font-size: 14pt; color: #e4e0ff; line-height: ${rtl ? 2.2 : 1.5}; }
  .feature { display: grid; grid-template-columns: 82mm 1fr; gap: 7mm; padding: 10mm 10mm; background: #f6f5fc; align-items: center; }
  h2 { color: #4b3fb5; font-size: ${rtl ? 19 : 22}pt; line-height: ${rtl ? 2 : 1.2}; }
  .lead { font-size: ${rtl ? 11.5 : 12.5}pt; line-height: ${rtl ? 2.2 : 1.45}; margin: 2mm 0 3mm; color: #444; }
  ul { list-style: none; }
  li { font-size: ${rtl ? 10.5 : 11.5}pt; line-height: ${rtl ? 2.2 : 1.4}; padding: ${rtl ? "1mm" : "2.2mm"} 0; border-top: 1px solid #ddd9f5; }
  .shot { border: 1px solid #cfcbe8; border-radius: 3mm; overflow: hidden; box-shadow: 0 2mm 6mm #2f276622; background: #fff; }
  .shot img { display: block; width: 100%; }
  .page { position: absolute; bottom: 3mm; inset-inline-end: 6mm; font: 8pt Arial; color: #888; }
  .plain { padding: 18mm 24mm; }
  .plain h2 { margin-bottom: 6mm; }
  .plain li { font-size: ${rtl ? 13 : 15}pt; padding: ${rtl ? "2mm" : "4mm"} 0; }
  .contact { margin-top: 8mm; font-size: 14pt; font-weight: 700; }
  .blank { display: inline-block; width: 70mm; border-bottom: 1.5px solid currentColor; }
`;

const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;

const browser = await chromium.launch({ channel: "chrome" });
for (const [lang, t] of Object.entries(text)) {
  const rtl = t.dir === "rtl";
  const pages = [
    `<section class="dark"><div class="brand">BizPilot</div><h1>${t.title}</h1><p>${t.tag}</p><p>${t.who}</p></section>`,
    `<section class="plain"><h2>${t.whyTitle}</h2>${list(t.why)}</section>`,
    ...slides.map(([shot, en, ur], i) => {
      const [title, lead, points] = rtl ? ur : en;
      return `<section class="feature"><div><h2>${title}</h2><p class="lead">${lead}</p>${list(points)}</div>
        <div class="shot"><img src="shots/${lang}/${shot}.png" alt="${title}" /></div><span class="page">${i + 3}</span></section>`;
    }),
    `<section class="plain"><h2>${t.startTitle}</h2>${list(t.start)}<div class="contact">${t.contact} <span class="blank"></span></div><p class="lead">${t.sample}</p></section>`,
  ];
  const html = new URL(`deck-${lang}.html`, import.meta.url);
  writeFileSync(html, `<!doctype html><html lang="${lang}" dir="${t.dir}"><meta charset="utf-8"><title>${t.file}</title><style>${css(rtl)}</style><body>${pages.join("")}</body></html>`);
  const page = await browser.newPage({ viewport: { width: 1123, height: 631 } });
  await page.goto(html.href);
  await page.evaluate(() => document.fonts.ready);
  // A page whose text runs past the edge would be cut off in the PDF.
  const over = await page.evaluate(() =>
    [...document.querySelectorAll("section")].map((s, i) => {
      const bottom = Math.max(...[...s.querySelectorAll("li, p, h1, h2, .shot, .contact")].map((e) => e.getBoundingClientRect().bottom));
      return bottom > s.getBoundingClientRect().bottom - 4 ? i + 1 : null;
    }).filter(Boolean));
  console.log(lang, pages.length, "pages; overflowing:", over.join(",") || "none");
  await page.pdf({ path: `marketing/${t.file}.pdf`, width: "297mm", height: "167mm", printBackground: true });
  await page.setViewportSize({ width: 1123, height: 631 });
  const sections = await page.locator("section").all();
  for (const [i, s] of sections.entries()) await s.screenshot({ path: `${process.argv[2]}/${lang}-${String(i + 1).padStart(2, "0")}.png` });
  await page.close();
  rmSync(html);
}
await browser.close();
