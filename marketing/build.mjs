// Makes the flyer's PDF (to print) and PNG (to send on WhatsApp): node marketing/build.mjs
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
await page.goto(new URL("flyer.html", import.meta.url).href);
await page.pdf({ path: "marketing/BizPilot-flyer.pdf", format: "A4", printBackground: true });
await page.screenshot({ path: "marketing/BizPilot-flyer.png" });
await browser.close();
