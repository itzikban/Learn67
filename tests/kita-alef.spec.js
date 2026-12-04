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

test("kita-alef home shows 5 topics", async ({ page }) => {
  await registerKita(page);
  await expect(page.locator("#homeTopics .card.tap")).toHaveCount(5);
});

test("every topic opens with 10 questions, choice buttons and a speak button", async ({ page }) => {
  await registerKita(page);
  for (let i = 0; i < 5; i++) {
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
  await openTopic(page, 0); // אותיות — שאלה 1: האות הגדולה היא א
  const card = page.locator("#topicBody .qcard").first();
  const big = await card.locator(".bigletter").textContent();
  await card.locator(".choicebtn").filter({ hasText: new RegExp("^" + big.trim() + "$") }).first().click();
  await card.getByRole("button", { name: /בדוק/ }).click();
  await expect(card.locator(".badge.green")).toBeVisible();
});

test("wrong choice twice shows a hint, third time marks needs-review", async ({ page }) => {
  await registerKita(page);
  await openTopic(page, 0); // אותיות — שאלה 1: האות הגדולה היא א
  const card = page.locator("#topicBody .qcard").first();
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
  await registerKita(page);
  await openTopic(page, 1); // צלילים
  const btn = page.locator("#topicBody .qcard").first().locator(".speakbtn");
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
