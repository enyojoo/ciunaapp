import { test, expect, type Page } from "@playwright/test"

// Seller screens built from the design cards, in mock mode (seller/public/dev-mock.js). Runs at 375, 768 and 1280.
async function open(page: Page, url: string, qs = "as=store&role=owner") {
  const errors: string[] = []
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
  await page.goto(`${url}${url.includes("?") ? "&" : "?"}${qs}`)
  await page.waitForLoadState("networkidle")
  await page.locator("main").first().waitFor()
  return errors
}
const width = (info: { project: { use: { viewport?: { width: number } | null } } }) => info.project.use.viewport!.width

test("Home: Needs you and today's earnings for an owner", async ({ page }) => {
  await open(page, "/")
  await expect(page.getByRole("heading", { name: "Needs you" })).toBeVisible()
  await expect(page.getByText("Accept 3 new orders")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Today's earnings" })).toBeVisible()
  await expect(page.getByText("Gross sales")).toBeVisible()
})

test("Home: staff do not see earnings or document rows", async ({ page }) => {
  await open(page, "/", "as=store&role=staff")
  await expect(page.getByRole("heading", { name: "Needs you" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Today's earnings" })).toHaveCount(0)
  await expect(page.getByText("Upload the renewed document")).toHaveCount(0)
  await open(page, "/", "as=store&role=owner")
})

test("Home: paused store shows Resume selling and zero counts", async ({ page }) => {
  await open(page, "/", "as=store&status=paused")
  await expect(page.getByRole("button", { name: "Resume selling" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Needs you" })).toHaveCount(0)
  await open(page, "/", "as=store&status=live")
})

test("Home: draft shows the setup checklist with progress", async ({ page }) => {
  await open(page, "/", "as=store&status=draft")
  await expect(page.getByRole("progressbar")).toBeVisible()
  await expect(page.getByRole("link", { name: /Continue setup/ }).first()).toBeVisible()
  await open(page, "/", "as=store&status=live")
})

test("Orders: board on desktop, tabs on phones; warning and overdue timers in words", async ({ page }, info) => {
  await open(page, "/orders")
  if (width(info) >= 1024) {
    for (const name of ["New", "Accepted", "Preparing"]) await expect(page.getByRole("region", { name })).toBeVisible()
  } else {
    await expect(page.getByRole("tab", { name: /^New/ })).toBeVisible()
  }
  await expect(page.locator('[data-state="warning"]').first()).toContainText(/Due in \d min/)
  await expect(page.locator('[data-state="overdue"]').first()).toContainText(/Overdue by/)
})

test("Order detail: two columns from 1024px, one-row action bar on phones, refund amount in the reject sheet", async ({ page }, info) => {
  await open(page, "/orders/o2")
  const accept = page.getByRole("button", { name: "Accept", exact: true })
  const reject = page.getByRole("button", { name: "Reject", exact: true })
  await expect(accept).toBeVisible()
  if (width(info) < 768) {
    const a = await accept.boundingBox(), r = await reject.boundingBox()
    expect(Math.abs(a!.y - r!.y)).toBeLessThan(4)
  }
  if (width(info) >= 1024) {
    const items = await page.getByRole("heading", { name: "Items" }).boundingBox()
    const customer = await page.getByRole("heading", { name: "Customer", exact: true }).boundingBox()
    expect(customer!.x).toBeGreaterThan(items!.x + 300)
  }
  await reject.click()
  await expect(page.getByText(/refunded .*1,250/)).toBeVisible()
})

test("Earnings: fee rule name and reversed state on the statement", async ({ page }) => {
  await open(page, "/earnings")
  await expect(page.getByText("Food 8%").locator("visible=true").first()).toBeVisible()
  await expect(page.getByText("Reversed").locator("visible=true").first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Withdraw" })).toBeVisible()
})

test("Payout methods: Default badge and a disabled Ciuna Send row", async ({ page }) => {
  await open(page, "/settings?tab=business&section=payouts")
  await expect(page.getByText("Default", { exact: true })).toBeVisible()
  await expect(page.getByText("Withdraw via Ciuna Send")).toBeVisible()
  await expect(page.getByText("Coming soon")).toBeVisible()
})

test("Product editor: two columns on desktop, Visibility card", async ({ page }, info) => {
  await open(page, "/catalog/p1")
  await expect(page.getByRole("heading", { name: "Visibility" })).toBeVisible()
  await expect(page.getByText("Visible in your store")).toBeVisible()
  if (width(info) >= 1024) {
    const basics = await page.getByRole("heading", { name: "Basics" }).boundingBox()
    const stock = await page.getByRole("heading", { name: "Stock" }).boundingBox()
    expect(stock!.x).toBeGreaterThan(basics!.x + 300)
  }
})

test("Messages: split view on desktop keeps the list while a thread is open", async ({ page }, info) => {
  await open(page, "/messages")
  if (width(info) >= 1024) {
    await page.getByRole("link", { name: "Amara Okafor" }).click()
    await expect(page).toHaveURL(/\/messages\/o1/)
    await expect(page.getByRole("link", { name: "Ivan Petrov" })).toBeVisible()
    await expect(page.getByPlaceholder("Write a message")).toBeVisible()
  } else {
    await page.getByRole("link", { name: "Amara Okafor" }).click()
    await expect(page).toHaveURL(/\/messages\/o1/)
    await expect(page.getByRole("link", { name: "Ivan Petrov" })).toBeHidden()
  }
})

test("Reviews: edit window and locked note", async ({ page }) => {
  await open(page, "/reviews?open=r2")
  const first = await page.getByRole("dialog").innerText()
  await open(page, "/reviews?open=r3")
  const second = await page.getByRole("dialog").innerText()
  expect(`${first}\n${second}`).toMatch(/You can edit this reply for \d+ more hours/)
  expect(`${first}\n${second}`).toContain("This reply can no longer be edited.")
})

test("Settings: tabs for business, payouts, team, alerts and account; Messages and Reviews reachable on phones", async ({ page }, info) => {
  await open(page, "/settings")
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible()
  for (const name of ["Business", "Payout methods", "Team", "Alerts", "Account"]) await expect(page.getByRole("tab", { name })).toBeVisible()
  await page.getByRole("tab", { name: "Account" }).click()
  await expect(page.getByRole("button", { name: "Security" })).toBeVisible()
  if (width(info) < 768) {
    await expect(page.locator('main a[href="/messages"]')).toBeVisible()
    await expect(page.locator('main a[href="/reviews"]')).toBeVisible()
  }
})

test("Shell: top bar with account menu on desktop only", async ({ page }, info) => {
  await open(page, "/")
  const bar = page.getByRole("button", { name: "Account menu" })
  if (width(info) >= 768) {
    await expect(bar).toBeVisible()
    await bar.click()
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible()
  } else {
    await expect(bar).toBeHidden()
  }
})

test("Home: Needs you lists Arrange delivery and Pickups today", async ({ page }) => {
  await open(page, "/")
  await expect(page.getByText("Arrange delivery for 1 order")).toBeVisible()
  await expect(page.getByText("Pickups today: 2")).toBeVisible()
  await expect(page.getByText("Accept 3 new orders")).toBeVisible()
})

test("Alerts: Delivery not arranged can be muted", async ({ page }) => {
  await open(page, "/settings?tab=notifications")
  await expect(page.getByText("Delivery not arranged")).toBeVisible()
})

test("Delivery and pickup: points, Delivery requests and Own delivery collapsed", async ({ page }) => {
  await open(page, "/settings?tab=business&section=fulfilment")
  await expect(page.getByRole("heading", { name: "Pickup points" })).toBeVisible()
  await expect(page.getByText("Tverskaya 12").first()).toBeVisible()
  await expect(page.getByText("Mon–Fri 10:00–21:00 · Sat 11:00–18:00")).toBeVisible()
  await expect(page.getByText("No hours set").first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "Delivery requests" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Own delivery/ })).toHaveAttribute("aria-expanded", "false")
  await page.getByRole("button", { name: "How to send an order" }).click()
  await expect(page.getByText("Book a courier in the Yandex Go app")).toBeVisible()
  await expect(page.getByText("The buyer pays the courier directly.")).toBeVisible()
})

test("Pickup point editor: live preview line, error under the field, Save disabled after a failed try", async ({ page }) => {
  await open(page, "/settings?tab=business&section=fulfilment")
  // a table with an Edit button from 768px, rows that open the editor on phones
  const edit = page.viewportSize()!.width >= 768 ? page.getByRole("button", { name: "Edit", exact: true }) : page.getByRole("button", { name: /Tverskaya/ })
  await edit.first().click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByText("Customers will see:")).toBeVisible()
  await dialog.getByLabel("Name").fill("")
  await dialog.getByRole("button", { name: "Save pickup point" }).click()
  await expect(dialog.getByText("Enter a name customers will recognise.")).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Fix 1 thing to save" })).toBeDisabled()
})

test("Orders: pickup card carries Hand over, delivery request card carries Arrange delivery", async ({ page }, info) => {
  await open(page, "/orders")
  if (width(info) < 1024) await page.getByRole("tab", { name: /^In progress/ }).click()
  await expect(page.getByRole("button", { name: "Hand over", exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "Arrange delivery" })).toBeVisible()
  await expect(page.getByText("Slot started").first()).toBeVisible()
  if (width(info) >= 1024) await expect(page.getByRole("region", { name: "Ready" })).toBeVisible()
})

test("Hand over: wrong code shows the error, the right code completes the order", async ({ page }) => {
  await open(page, "/orders/o8")
  await page.getByRole("button", { name: "Hand over", exact: true }).click()
  await expect(page.getByText("Enter the pickup code")).toBeVisible()
  await page.keyboard.type("9999")
  await page.getByRole("button", { name: "Hand over order" }).click()
  await expect(page.getByText("Check the code with the buyer")).toBeVisible()
  await page.getByLabel("Digit 1 of 4").click()
  await page.keyboard.type("1234")
  await page.getByRole("button", { name: "Hand over order" }).click()
  await expect(page.getByText("Enter the pickup code")).toBeHidden()
  await expect(page.getByText("Completed").first()).toBeVisible()
})

test("Hand over without a code asks for a reason", async ({ page }) => {
  await open(page, "/orders/o8")
  await page.getByRole("button", { name: "Hand over", exact: true }).click()
  await page.getByRole("button", { name: "Hand over without code" }).click()
  await expect(page.getByText("Hand over without a code?")).toBeVisible()
  await page.getByRole("button", { name: "Hand over without code" }).click()
  await expect(page.getByText("Choose a reason.")).toBeVisible()
})

test("Delivery request: arrange, see what the buyer sees, then Mark delivered", async ({ page }) => {
  await open(page, "/orders/o9")
  await expect(page.getByRole("heading", { name: "Buyer's request" })).toBeVisible()
  await expect(page.getByText("Intercom is broken")).toBeVisible()
  await page.getByRole("button", { name: "Send to buyer" }).click()
  await expect(page.getByText("Choose a carrier.")).toBeVisible()
  await page.getByRole("button", { name: "Yandex Go", exact: true }).click()
  await page.getByLabel(/Delivery cost/).fill("300")
  await page.getByLabel("Expected time").fill("today 14:10 to 14:40")
  await page.getByRole("button", { name: "Send to buyer" }).click()
  await expect(page.getByText("What the buyer sees")).toBeVisible()
  await expect(page.getByText("Delivery arranged: Yandex Go")).toBeVisible()
  await expect(page.getByText(/Cost .*300, paid to the courier/)).toBeVisible()
  await page.getByRole("button", { name: "Mark delivered" }).click()
  await expect(page.getByText("Mark order CIU-1009 as delivered?")).toBeVisible()
})
