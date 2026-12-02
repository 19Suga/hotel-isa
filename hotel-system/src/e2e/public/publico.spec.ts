import { test, expect, type Page } from '@playwright/test'

async function abrir(page: Page, ruta: string) {
  await page.goto(ruta, { waitUntil: 'domcontentloaded' })
}

async function fechasFuturas(page: Page, selectorEntrada: string) {
  const minimo = await page.locator(selectorEntrada).getAttribute('min')
  if (!minimo) throw new Error('El buscador no define la fecha mínima.')
  const fecha = new Date(`${minimo}T12:00:00Z`)
  fecha.setUTCDate(fecha.getUTCDate() + 2)
  const entrada = fecha.toISOString().slice(0, 10)
  fecha.setUTCDate(fecha.getUTCDate() + 3)
  return { entrada, salida: fecha.toISOString().slice(0, 10) }
}

test('P01 la búsqueda de la portada espera ambas fechas', async ({ page }) => {
  await abrir(page, '/')
  await expect(page.locator('.lp-buscar-btn')).toBeDisabled()
})

test('P02 la portada pasa las fechas elegidas al catálogo', async ({ page }) => {
  await abrir(page, '/')
  const { entrada, salida } = await fechasFuturas(page, '#hotel-entrada')
  await page.locator('#hotel-entrada').fill(entrada)
  await page.locator('#hotel-salida').fill(salida)
  await page.locator('.lp-buscar-btn').click()
  await expect(page).toHaveURL(new RegExp(`/habitaciones\\?entrada=${entrada}&salida=${salida}`))
  await expect(page.locator('#catalogo-entrada')).toHaveValue(entrada)
})

test('P03 la portada rechaza una salida igual a la llegada', async ({ page }) => {
  await abrir(page, '/')
  const { entrada } = await fechasFuturas(page, '#hotel-entrada')
  await page.locator('#hotel-entrada').fill(entrada)
  await page.locator('#hotel-salida').fill(entrada)
  await expect(page.locator('.lp-buscar-btn')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('La salida debe ser posterior')
})

test('P04 el acceso a habitaciones navega al catálogo', async ({ page }) => {
  await abrir(page, '/')
  await page.locator('.lp-nav .lp-btn-gold').click()
  await expect(page).toHaveURL(/\/habitaciones$/)
  await expect(page.locator('#catalogo-entrada')).toBeVisible()
})

test('P05 crear cuenta desde portada abre el registro', async ({ page }) => {
  await abrir(page, '/')
  await page.locator('.lp-nav .lp-btn-outline').click()
  await expect(page).toHaveURL(/\/registro$/)
  await expect(page.locator('form input[type="email"]')).toBeVisible()
})

test('P06 las preguntas frecuentes se abren y cierran', async ({ page }) => {
  await abrir(page, '/')
  const primera = page.locator('.lp-faq-item').first()
  await primera.locator('button').click()
  await expect(primera.locator('.lp-faq-body')).toBeVisible()
  await primera.locator('button').click()
  await expect(primera.locator('.lp-faq-body')).toHaveCount(0)
})

test('P07 el idioma de portada se puede cambiar', async ({ page }) => {
  await abrir(page, '/')
  await page.locator('.lp-nav .lp-ajustes summary').click()
  await page.locator('.lp-nav button[aria-label="Inglés"]').click()
  await expect(page.locator('.lp-nav button[aria-label="Inglés"]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.lp-nav button[aria-label="Español"]').click()
  await expect(page.locator('.lp-nav button[aria-label="Español"]')).toHaveAttribute('aria-pressed', 'true')
})

test('P08 el menú móvil navega y se cierra', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrir(page, '/')
  const menu = page.locator('.lp-hamburger')
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.locator('.lp-mobile-menu a[href="#habitaciones"]').click()
  await expect(page).toHaveURL(/#habitaciones$/)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
})

test('P09 el catálogo no busca con fechas vacías', async ({ page }) => {
  await abrir(page, '/habitaciones')
  await expect(page.locator('.hp-buscar-btn')).toBeDisabled()
})

test('P10 el catálogo señala un rango de fechas inválido', async ({ page }) => {
  await abrir(page, '/habitaciones')
  const { entrada } = await fechasFuturas(page, '#catalogo-entrada')
  await page.locator('#catalogo-entrada').fill(entrada)
  await page.locator('#catalogo-salida').fill(entrada)
  await expect(page.locator('.hp-buscar-btn')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('La salida debe ser posterior')
})

test('P11 el catálogo permite cambiar el número de adultos', async ({ page }) => {
  await abrir(page, '/habitaciones')
  await page.locator('#catalogo-adultos').selectOption('4')
  await expect(page.locator('#catalogo-adultos')).toHaveValue('4')
})

test('P12 el catálogo enlaza con el inicio de sesión', async ({ page }) => {
  await abrir(page, '/habitaciones')
  await page.locator('.hp-auth-btn.outline').click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('form input[type="password"]')).toBeVisible()
})

test('P13 el catálogo permite volver a la portada', async ({ page }) => {
  await abrir(page, '/habitaciones')
  await page.locator('.hp-back-btn').click()
  await expect(page).toHaveURL('/')
  await expect(page.locator('#hotel-entrada')).toBeVisible()
})

test('P14 se puede mostrar y ocultar la contraseña de acceso', async ({ page }) => {
  await abrir(page, '/login')
  const campo = page.locator('form input').nth(1)
  await page.getByRole('button', { name: 'Mostrar contraseña' }).click()
  await expect(campo).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Ocultar contraseña' }).click()
  await expect(campo).toHaveAttribute('type', 'password')
})

test('P15 la recuperación es accesible desde el inicio de sesión', async ({ page }) => {
  await abrir(page, '/login')
  await page.locator('.forgot-link a').click()
  await expect(page).toHaveURL(/\/recuperar-contrasenia$/)
  await expect(page.locator('input[type="email"]')).toBeVisible()
})

test('P16 el registro detecta contraseñas que no coinciden', async ({ page }) => {
  await abrir(page, '/registro')
  await page.locator('form input[type="text"]').fill('Cliente ficticio')
  await page.locator('form input[type="email"]').fill('cliente@hotel-isa.test')
  await page.locator('form input[type="password"]').first().fill('abcdef123')
  await page.locator('form input[type="password"]').last().fill('diferente123')
  await page.locator('form button[type="submit"]').click()
  await expect(page.locator('.error-box')).toContainText('Las contraseñas no coinciden')
})

test('P17 una persona anónima no entra al panel del personal', async ({ page }) => {
  await abrir(page, '/personal/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('form input[type="email"]')).toBeVisible()
})
