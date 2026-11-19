import { expect, test } from '@playwright/test'

// Seeded by database/seed.sql. Tests only read seed data or create uniquely titled stories,
// so they do not depend on each other or on run order.
const PASSWORD = 'demo1234'

async function login(page, username = 'alice') {
  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByRole('heading', { name: `Welcome ${username}` })).toBeVisible()
}

const storyHeading = (page, title) => page.getByRole('heading', { name: title, level: 3 })

test('logs in and lands on discovery', async ({ page }) => {
  await login(page)
  await expect(page.getByRole('heading', { name: 'Discover stories' })).toBeVisible()
  await expect(storyHeading(page, 'The Lighthouse Keeper')).toBeVisible()
  // Only public, published stories are listed (seeded: public draft, archived and private stories)
  await expect(storyHeading(page, 'Hidden Draft Fantasy')).toHaveCount(0)
  await expect(storyHeading(page, 'Archived Space Opera')).toHaveCount(0)
  await expect(storyHeading(page, 'Private Ghost Story')).toHaveCount(0)
})

test('loads more stories', async ({ page }) => {
  // Shrink the page size so the seeded stories span several pages; the backend is still real
  await page.route(/\/api\/stories\?/, (route) => {
    const url = new URL(route.request().url())
    url.searchParams.set('size', '2')
    return route.continue({ url: url.toString() })
  })
  await login(page)

  const cards = page.getByRole('heading', { level: 3 })
  await expect(cards).toHaveCount(2)
  await page.getByRole('button', { name: 'Load more' }).click()
  await expect(cards).toHaveCount(4)
})

test('filters discovery by tag', async ({ page }) => {
  await login(page)
  await expect(storyHeading(page, 'The Lighthouse Keeper')).toBeVisible()

  await page.getByRole('group', { name: 'Filter by tag' }).getByRole('button', { name: 'fantasy' }).click()

  await expect(page).toHaveURL(/tags=fantasy/)
  await expect(storyHeading(page, "The Clockmaker's Daughter")).toBeVisible()
  await expect(storyHeading(page, 'The Lighthouse Keeper')).toHaveCount(0)
  // Draft, archived and private stories never appear in discovery
  await expect(storyHeading(page, 'Hidden Draft Fantasy')).toHaveCount(0)

  // The filter lives in the URL, so it survives a refresh
  await page.reload()
  await expect(page).toHaveURL(/tags=fantasy/)
})

test('searches discovery by title', async ({ page }) => {
  await login(page)
  await page.getByLabel('Search stories').fill('Kepler')

  await expect(page).toHaveURL(/q=Kepler/)
  await expect(storyHeading(page, 'Signal from Kepler')).toBeVisible()
  await expect(storyHeading(page, 'The Lighthouse Keeper')).toHaveCount(0)

  // The search lives in the URL, so it survives a refresh
  await page.reload()
  await expect(page).toHaveURL(/q=Kepler/)
  await expect(page.getByLabel('Search stories')).toHaveValue('Kepler')

  await page.getByLabel('Search stories').fill('zzz-no-such-story')
  await expect(page.getByText('No stories match your search')).toBeVisible()
})

test('creates a story with tags', async ({ page }) => {
  const title = `E2E story ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  await login(page)
  await page.getByRole('link', { name: 'My stories' }).click()
  await page.getByRole('button', { name: '+ Create Story' }).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title').fill(title)
  for (const tag of ['mystery', 'sci-fi']) {
    await dialog.getByLabel('Tags').click()
    await page.getByRole('option', { name: tag }).click()
  }
  await dialog.getByRole('button', { name: 'Create', exact: true }).click()

  await expect(dialog).toBeHidden()
  const card = page.getByRole('link').filter({ has: storyHeading(page, title) })
  await expect(card).toBeVisible()
  await expect(card.getByText('mystery')).toBeVisible()
  await expect(card.getByText('sci-fi')).toBeVisible()
})

test('opens My stories with the seeded stories', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'My stories' }).click()

  await expect(page.getByRole('heading', { name: 'My stories' })).toBeVisible()
  await expect(storyHeading(page, 'The Lighthouse Keeper')).toBeVisible()
  await expect(storyHeading(page, 'Whispers in the Vents')).toBeVisible()
  // Another user's story is not listed
  await expect(storyHeading(page, "The Dragon's Bargain")).toHaveCount(0)
})
