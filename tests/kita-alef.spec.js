// kita-alef — בדיקת עשן בדפדפן אמיתי (Playwright).
// הכנה לכיתה א׳: 5 נושאים, 10 שאלות בכל נושא, כולן בחירה עם כפתור הקראה.
// הרצה מקומית: npm run test:e2e
const { test, expect } = require("@playwright/test");

async function registerKita(page) {
  await page.goto("/kita-alef/");
  await page.fill("#childName", "בדיקה");
  await page.click("#setupGo");
  await expect(page.locator("#view-home.active")).toBeVisible();
}

async function openTopic(page, index) {
  await page.locator("#homeTopics .card.tap").nth(index).click();
  await expect(page.locator("#view-topic.active")).toBeVisible();
  await expect(page.locator("#topicBody .qcard")).toHaveCount(10);
}

// דמה להשמעת קליפים: מחליפים את HTMLAudioElement.play לפני טעינת הדף
// ורושמים כל קריאה (מקור הקובץ). ב־Chromium ללא התקן קול אי אפשר
// לבדוק ניגון אמיתי, לכן הדמה מחזירה הצלחה או כישלון לפי ok.
function stubAudio(page, ok) {
  return page.addInitScript((working) => {
    window.__audioCalls = [];
    HTMLAudioElement.prototype.play = function () {
      window.__audioCalls.push({ src: this.currentSrc || this.src });
      if (!working) return Promise.reject(new Error("play failed"));
      return Promise.resolve();
    };
  }, ok);
}

test("kita-alef home shows 6 topics", async ({ page }) => {
  await registerKita(page);
  await expect(page.locator("#homeTopics .card.tap")).toHaveCount(6);
});

test("every topic opens with 10 questions, choice buttons and a speak button", async ({ page }) => {
  await registerKita(page);
  for (let i = 0; i < 6; i++) {
    await openTopic(page, i);
    const cards = page.locator("#topicBody .qcard");
    for (let j = 0; j < 10; j++) {
      await expect(cards.nth(j).locator(".choicebtn").first()).toBeVisible();
      await expect(cards.nth(j).locator(".speakbtn").first()).toBeVisible();
      await expect(cards.nth(j).locator(".choicebtn")).toHaveCount(3);
    }
    await page.locator('#view-topic [data-back="home"]').click();
    await expect(page.locator("#view-home.active")).toBeVisible();
  }
});

test("correct choice marks the question correct", async ({ page }) => {
  await registerKita(page);
  await openTopic(page, 0); // אותיות — שאלה 6: אותיות דומות, האות הגדולה היא ב
  const card = page.locator("#topicBody .qcard").nth(5);
  const big = await card.locator(".bigletter").textContent();
  await card.locator(".choicebtn").filter({ hasText: new RegExp("^" + big.trim() + "$") }).first().click();
  await card.getByRole("button", { name: /בדוק/ }).click();
  await expect(card.locator(".badge.green")).toBeVisible();
});

test("wrong choice twice shows a hint, third time marks needs-review", async ({ page }) => {
  await registerKita(page);
  await openTopic(page, 0); // אותיות — שאלה 6: אותיות דומות, האות הגדולה היא ב
  const card = page.locator("#topicBody .qcard").nth(5);
  const big = (await card.locator(".bigletter").textContent()).trim();
  const wrong = card.locator(".choicebtn").filter({ hasText: new RegExp("^(?!" + big + "$).+$") }).first();
  for (let attempt = 0; attempt < 3; attempt++) {
    await wrong.click();
    await card.getByRole("button", { name: /בדוק/ }).click();
    if (attempt === 1) await expect(card.locator(".hintbox")).toBeVisible();
  }
  await expect(card.locator(".badge.yellow")).toBeVisible();
});

test("speak button clicks without a page error", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await stubAudio(page, true);
  await registerKita(page);
  await openTopic(page, 1); // צלילים
  const btn = page.locator("#topicBody .qcard").first().locator(".speakbtn");
  await btn.click();
  await expect(btn).toHaveAttribute("data-spoken", "1");
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("letters hear-and-pick: first questions have no big letter, speak button works", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await stubAudio(page, true);
  await registerKita(page);
  await openTopic(page, 0); // אותיות — 5 שאלות שמיעה, אחר כך 5 אותיות דומות
  const cards = page.locator("#topicBody .qcard");
  // שאלות השמיעה: אין אות גדולה, יש כפתור הקראה
  await expect(cards.nth(0).locator(".bigletter")).toHaveCount(0);
  await expect(cards.nth(4).locator(".bigletter")).toHaveCount(0);
  // שאלות האותיות הדומות: יש אות גדולה
  await expect(cards.nth(5).locator(".bigletter")).toHaveCount(1);
  await expect(cards.nth(9).locator(".bigletter")).toHaveCount(1);
  const btn = cards.nth(0).locator(".speakbtn");
  await btn.click();
  await expect(btn).toHaveAttribute("data-spoken", "1");
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("nikud topic: 10 questions, hear-a-syllable, picture and pointed-letter types", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await stubAudio(page, true);
  await registerKita(page);
  await openTopic(page, 5); // ניקוד
  const cards = page.locator("#topicBody .qcard");
  await expect(cards).toHaveCount(10);
  for (let j = 0; j < 10; j++) {
    await expect(cards.nth(j).locator(".choicebtn")).toHaveCount(3);
    await expect(cards.nth(j).locator(".speakbtn")).toBeVisible();
  }
  // שאלות שמיעת הברה: אין אות גדולה מוצגת
  await expect(cards.nth(0).locator(".bigletter")).toHaveCount(0);
  // שאלות הברה מנוקדת מוצגת: יש אות גדולה עם ניקוד
  const big = await cards.nth(7).locator(".bigletter").textContent();
  expect(big.trim().length).toBeGreaterThan(1); // אות + סימן ניקוד
  const btn = cards.nth(0).locator(".speakbtn");
  await btn.click();
  await expect(btn).toHaveAttribute("data-spoken", "1");
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("root home links to kita-alef and back", async ({ page }) => {
  await page.goto("/");
  await page.fill("#childName", "בדיקה");
  await page.click("#setupGo");
  await expect(page.locator("#view-home.active")).toBeVisible();
  await page.click("#goKitaAlef");
  await expect(page).toHaveURL(/kita-alef\//);
  await expect(page.locator("#view-setup.active")).toBeVisible();
});

// דמה ל־speechSynthesis: ב־Chromium ללא קולות אי אפשר לבדוק השמעה אמיתית,
// לכן מחליפים את האובייקט לפני טעינת הדף ובודקים את הקריאות אליו.
function stubSpeech(page, voices, working) {
  return page.addInitScript(
    ({ vs, ok }) => {
      window.__ttsCalls = [];
      window.__ttsVoices = vs;
      const fake = {
        _speaking: false, _pending: false, _paused: false,
        get speaking() { return this._speaking; },
        get pending() { return this._pending; },
        get paused() { return this._paused; },
        getVoices() { window.__ttsCalls.push({ call: "getVoices" }); return window.__ttsVoices; },
        addEventListener() {},
        cancel() { this._speaking = false; this._pending = false; window.__ttsCalls.push({ call: "cancel" }); },
        resume() { this._paused = false; window.__ttsCalls.push({ call: "resume" }); },
        speak(u) {
          window.__ttsCalls.push({ call: "speak", text: u.text, lang: u.lang });
          if (!ok) return; // דמה תקול: ההשמעה לא מתחילה לעולם
          this._speaking = true;
          setTimeout(() => { try { u.onstart && u.onstart(); } catch (e) {} }, 10);
          setTimeout(() => { this._speaking = false; try { u.onend && u.onend(); } catch (e) {} }, 60);
        },
      };
      Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
    },
    { vs: voices, ok: working }
  );
}

test("speak button plays the pre-recorded clip for the question", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await stubAudio(page, true);
  await stubSpeech(page, [{ name: "Carmit", lang: "he-IL" }], true);
  await registerKita(page);
  await openTopic(page, 0); // אותיות — שאלה 1: הקליפ הוא audio/1-0.mp3
  const btn = page.locator("#topicBody .qcard").first().locator(".speakbtn");
  await btn.click();
  await page.waitForTimeout(300);
  const calls = await page.evaluate(() => window.__audioCalls);
  expect(calls).toHaveLength(1);
  expect(calls[0].src.startsWith("data:audio/mpeg;base64,")).toBe(true); // הקליפ מוטמע ב־audio.js
  const clipCount = await page.evaluate(() => Object.keys(AUDIO).length);
  expect(clipCount).toBe(60);
  const ttsCalls = await page.evaluate(() => window.__ttsCalls);
  expect(ttsCalls.filter((c) => c.call === "speak")).toHaveLength(0); // הגיבוי לא הופעל
  await expect(btn).toHaveAttribute("data-spoken", "1");
  await page.waitForTimeout(1800);
  await expect(btn).toHaveText("🔊"); // ההשמעה הצליחה — לא מוצג 🔇
  expect(errors).toEqual([]);
});

test("speak button shows a mute state when clip and fallback both fail", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await stubAudio(page, false); // הקליפ נכשל
  await stubSpeech(page, [], false); // אין קולות, והגיבוי לא מתחיל
  await registerKita(page);
  await openTopic(page, 0);
  const btn = page.locator("#topicBody .qcard").first().locator(".speakbtn");
  await btn.click();
  await page.waitForTimeout(3500);
  await expect(btn).toHaveText("🔇");
  await expect(btn).toHaveAttribute("aria-label", "אין קול בעברית במכשיר הזה");
  expect(errors).toEqual([]);
});
