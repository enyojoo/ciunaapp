import { test, expect, type Page } from "@playwright/test"

// The menu opens and closes by group, related pages are tabs of one page, and opened pages stay loaded.
const page$ = (page: Page, href: string) => page.locator(`[data-page="${href}"]`)

/** Page loads and router fetches after the first one: switching must cause none. */
function countLoads(page: Page) {
  const seen: string[] = []
  page.on("request", (r) => { if (r.isNavigationRequest() || r.headers()["rsc"]) seen.push(r.url()) })
  return seen
}

test("tabs switch in place, keep what was typed and have their own address", async ({ page }) => {
  await page.goto("/catalog-review")
  const tabs = page.getByTestId("section-tabs")
  await expect(tabs.getByRole("tab", { name: "Listings" })).toHaveAttribute("aria-selected", "true")
  // The other tabs load by themselves, hidden.
  for (const href of ["/kyc", "/approvals", "/deletions"]) await expect(page$(page, href)).toBeAttached({ timeout: 30_000 })
  await page.locator("#catalog-search").fill("rice")
  const loads = countLoads(page)
  await tabs.getByRole("tab", { name: "Identity checks" }).click()
  await expect(page).toHaveURL(/\/kyc$/)
  await expect(page$(page, "/kyc")).toBeVisible()
  await expect(page$(page, "/catalog-review")).toBeHidden()
  await page.keyboard.press("ArrowRight")
  await expect(page).toHaveURL(/\/approvals$/)
  await page.goBack()
  await expect(page$(page, "/kyc")).toBeVisible()
  await page.goBack()
  await expect(page.locator("#catalog-search")).toHaveValue("rice")
  expect(loads).toEqual([])
  await tabs.getByRole("tab", { name: "Approvals" }).click()
  await page.reload()
  await expect(page$(page, "/approvals")).toBeVisible()
})

test("a page opened before comes back without loading again", async ({ page }) => {
  await page.goto("/audit")
  const nav = page.getByRole("navigation", { name: "Office" })
  await nav.getByRole("link", { name: "Analytics" }).click()
  await expect(page$(page, "/analytics")).toBeVisible()
  const loads = countLoads(page)
  await nav.getByRole("link", { name: "Audit log" }).click()
  await expect(page$(page, "/audit")).toBeVisible()
  await expect(page$(page, "/analytics")).toBeHidden()
  await expect(page.locator("h1:visible")).toHaveText("Audit log")
  expect(loads).toEqual([])
})

test("groups open and close, and stay that way", async ({ page }) => {
  await page.goto("/dashboard")
  const nav = page.getByRole("navigation", { name: "Office" })
  const money = nav.getByRole("button", { name: /Orders and money/ })
  await expect(money).toHaveAttribute("aria-expanded", "false")
  await expect(nav.getByRole("link", { name: "Payouts" })).toHaveCount(0)
  await money.click()
  await expect(nav.getByRole("link", { name: "Payouts" })).toBeVisible()
  await page.reload()
  await expect(nav.getByRole("link", { name: "Payouts" })).toBeVisible()
  // A page inside a closed group opens its group.
  await page.goto("/cities")
  await expect(nav.getByRole("link", { name: "Categories and cities" })).toHaveAttribute("aria-current", "page")
})

test("no two loaded tabs share a field id", async ({ page }) => {
  for (const [href, last] of [["/catalog-review", "/deletions"], ["/food/products", "/mart/vendors"], ["/merchants", "/kyb"], ["/rates", "/limits"], ["/categories", "/cities"], ["/marketplace", "/bookings"], ["/experts/profiles", "/experts/services"], ["/home-slides", "/announcements"], ["/support", "/assistant"]]) {
    await page.goto(href!)
    await expect(page$(page, last!)).toBeAttached({ timeout: 30_000 })
    await page.waitForTimeout(700)
    const twice = await page.evaluate(() => { const ids = [...document.querySelectorAll("main [id]")].map((e) => e.id); return ids.filter((id, i) => ids.indexOf(id) !== i) })
    expect(twice, href).toEqual([])
  }
})
