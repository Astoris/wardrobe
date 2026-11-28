import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const port = 43921
const base = `http://127.0.0.1:${port}`
const shots = '/tmp/garderob-ui'
mkdirSync(shots, { recursive: true })

const preview = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
})

const errors = []
let serverLog = ''
preview.stdout.on('data', (chunk) => {
  serverLog += chunk.toString()
})
preview.stderr.on('data', (chunk) => {
  serverLog += chunk.toString()
})

try {
  await waitForServer()
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ru-RU' })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })

  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Гардероб' }).waitFor()
  await page.screenshot({ path: `${shots}/01-wardrobe-empty.png` })

  await page.getByRole('link', { name: 'Настройки' }).click().catch(() => {})
  await page.getByRole('button', { name: 'Настройки' }).click()
  await page.getByRole('heading', { name: 'Настройки' }).waitFor()
  const backgroundSwitch = page.getByRole('switch', { name: 'Убирать фон по умолчанию' })
  if ((await backgroundSwitch.getAttribute('aria-checked')) !== 'false') {
    await backgroundSwitch.click()
    await backgroundSwitch.waitFor({ state: 'visible' })
    await page.waitForFunction(() => document.querySelector('[role="switch"][aria-label="Убирать фон по умолчанию"]')?.getAttribute('aria-checked') === 'false')
  }

  await page.getByRole('button', { name: 'Гардероб' }).click()
  await page.getByRole('button', { name: 'Добавить вещь' }).click()
  await page.getByRole('heading', { name: 'Новая вещь' }).waitFor()
  await page.locator('[data-testid="photo-gallery"]').setInputFiles('/tmp/garderob-shirt.png')
  const formPhoto = page.getByRole('img', { name: 'Фото вещи' })
  await formPhoto.waitFor()
  const formBox = await formPhoto.boundingBox()
  if (!formBox || formBox.height < 200) throw new Error(`Превью фото слишком низкое: ${formBox?.height ?? 0}`)
  await page.getByRole('button', { name: 'Верх', exact: true }).click()
  await page.getByPlaceholder('Белая рубашка').fill('Льняная рубашка')
  await page.screenshot({ path: `${shots}/02-item-form.png` })
  await page.getByRole('button', { name: 'Сохранить в гардероб' }).click()
  await page.getByRole('heading', { name: 'Гардероб' }).waitFor()
  const card = page.getByRole('button', { name: /Льняная рубашка/ })
  await card.waitFor()
  const photoBox = await card.locator('img').boundingBox()
  if (!photoBox || photoBox.height < 120) throw new Error(`Кадр вещи слишком низкий: ${photoBox?.height ?? 0}`)
  await page.screenshot({ path: `${shots}/03-wardrobe-item.png` })

  await page.getByRole('button', { name: 'Образы' }).click()
  await page.getByRole('button', { name: 'Новый образ' }).click()
  await page.getByRole('heading', { name: 'Новый образ' }).waitFor()
  await page.getByRole('button', { name: 'Льняная рубашка' }).click()
  await page.screenshot({ path: `${shots}/04-builder.png` })
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByPlaceholder('Лён и молоко').fill('Песочный лён')
  await page.getByRole('button', { name: 'Лето' }).click()
  await page.getByRole('button', { name: 'Сохранить образ' }).click()
  await page.getByRole('heading', { name: 'Образы' }).waitFor()
  await page.getByRole('button', { name: /Песочный лён/ }).waitFor()
  await page.screenshot({ path: `${shots}/05-outfits.png` })

  await page.getByRole('button', { name: 'Календарь' }).click()
  await page.getByRole('heading', { name: /ноябрь|декабрь|январь|февраль|март|апрель|май|июнь|июль|август|сентябрь|октябрь/i }).waitFor()
  await page.getByRole('button', { name: /, сегодня/ }).click()
  await page.getByRole('button', { name: 'Назначить образ' }).click()
  await page.getByRole('button', { name: /Песочный лён/ }).click()
  await page.getByRole('dialog').getByText('Песочный лён').waitFor()
  await page.screenshot({ path: `${shots}/06-calendar.png` })
  await page.getByRole('dialog').getByRole('button', { name: 'Закрыть' }).click()

  await page.getByRole('button', { name: 'Настройки' }).click()
  await page.getByRole('heading', { name: 'Как подключить свой GitHub' }).waitFor()
  await page.screenshot({ path: `${shots}/07-settings.png` })

  await browser.close()
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  } else {
    console.log('iPhone flow ok')
  }
} catch (error) {
  console.error(error)
  console.error(serverLog.slice(-2000))
  process.exitCode = 1
} finally {
  preview.kill('SIGKILL')
  setTimeout(() => process.exit(process.exitCode ?? 0), 200)
}

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(base)
      if (response.ok) return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  throw new Error('Сервер сборки не поднялся')
}
