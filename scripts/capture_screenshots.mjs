import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";

const OUT_DIR = path.join(process.cwd(), "screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE = "http://localhost:3005";

async function main() {
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
    args: ["--no-sandbox"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 860 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    // 1. Login Page
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "01-login.png") });

    // Sign in as Partnership Team
    await page.getByText("Partnership Team").first().click();
    await page.waitForURL(`${BASE}/`, { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "02-dashboard.png") });

    // 3. Projects Explorer (Rural Devt)
    await page.goto(`${BASE}/projects?vertical=rural-development`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "03-projects-rural.png") });

    // 4. Detailed MoU Line Items + Monthly Gantt (Project 1 scrolled to show table + months cleanly)
    await page.goto(`${BASE}/projects/1`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    // Scroll down slightly so the MoU Line Items & Monthly Gantt Matrix is front-and-center, and scroll table slightly right to reveal Jun-Oct milestones
    await page.evaluate(() => {
      window.scrollTo(0, 320);
      const scroller = document.querySelector(".overflow-x-auto");
      if (scroller) scroller.scrollLeft = 360;
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "04-gantt-matrix.png") });

    // 4b. Also capture Project 36 (Evernorth Choutapalli) top view showing RED alerts + single donor + notes
    await page.goto(`${BASE}/projects/36`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.evaluate(() => window.scrollTo(0, 260));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "04b-rag-alerts.png") });

    // 5. Partnership <-> Ops Collaboration Hub
    await page.goto(`${BASE}/collaboration`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "05-collaboration-hub.png") });

    // 6. Excel Upload & Live Preview
    await page.goto(`${BASE}/import`, { waitUntil: "networkidle" });
    const sampleFile = path.join(process.cwd(), "samples/Rural_Devt_Demo_Upload.xlsx");
    await page.locator('input[type="file"]').setInputFiles(sampleFile);
    await page.getByText("Import Preview:").waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "06-excel-import.png") });

    // 7. Donor-Ready Report
    await page.goto(`${BASE}/reports?verticalSlug=rural-development`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "07-donor-report.png") });

    // 8. Donors (1:Many)
    await page.goto(`${BASE}/donors`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "08-donors.png") });

    console.log("All clean screenshots captured!");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
