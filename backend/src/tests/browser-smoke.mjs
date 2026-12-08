// Run with Vite and the unconfigured API running. Set PLAYWRIGHT_MODULE to a
// playwright-core ESM entry point and EDGE_PATH to a Chromium executable.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createApp} from '../server.js'

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright-core')
const base='http://localhost:5173'
const original='Create a single-page website. Include a contact form. Use only black and white but make the site colourful.'
const item={category:'deliverables',title:'Single-page website',description:'Create a single-page website',status:'confirmed',
  quote:'Create a single-page website',explanation:'Explicit deliverable.',question:''}
const fixture={requirements:[item],vagueTerms:[],conflicts:[{first:'Use only black and white',second:'make the site colourful',
  explanation:'The palette instructions conflict.',question:'Which colour restriction applies?'}]}
const api=createApp({env:{},log:()=>{},ai:{configured:true,async generate(_prompt,data,schema){
  if (!data.reply) return schema.parse(fixture)
  return schema.parse({resolvedConflicts:[],changes:[
    {...item,targetId:'r-6-0',category:'deadline/timeline',title:'Deadline',description:'Deliver by 20 December 2027',quote:'Deliver by 20 December 2027',conflictsWithPrevious:false},
    {...item,targetId:'r-1-0',description:'Create a two-page website',quote:'Create a two-page website instead',conflictsWithPrevious:true},
  ]})
}}}).listen(3012)
const browser=await chromium.launch({executablePath:process.env.EDGE_PATH,headless:true})
const context=await browser.newContext({viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true})
const page=await context.newPage()
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
page.on('dialog',dialog=>dialog.accept())
const button = name => page.getByRole('button',{name,exact:true})
const tab = name => page.getByRole('navigation',{name:'Result sections'}).getByRole('button',{name})
const nav = (name) => page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name})
try {
  await page.goto(base)
  await page.getByRole('heading',{name:'Turn unclear requests into clear project briefs.'}).waitFor()
  await button('quickly').focus()
  await page.getByText('What date should the site be ready?').waitFor()
  if(process.env.SCREENSHOT_DIR){
    await mkdir(process.env.SCREENSHOT_DIR,{recursive:true})
    await page.screenshot({path:process.env.SCREENSHOT_DIR+'/home.png',fullPage:true})
  }
  await button('Try an Example').click()
  await button('Review Request').click()
  await page.getByRole('alert').filter({hasText:'Gemini configuration is missing'}).waitFor()
  await button('Use limited offline analysis').click()
  await page.getByText('Limited offline analysis – no AI',{exact:true}).waitFor()
  assert.equal(await page.locator('.counts strong').first().textContent(),'0')
  console.log('PASS missing-key error and explicitly chosen offline analysis')
  await context.route('http://localhost:3001/api/**',async route=>{
    const response=await route.fetch({url:route.request().url().replace(':3001',':3012')})
    await route.fulfill({response})
  })
  await nav('Saved Briefs').click()
  await button('Create new').click()
  await page.getByLabel('Paste the project request').fill(original)
  await page.getByLabel('Paste the project request').press('Control+Enter')
  await page.getByRole('heading',{name:'Review results'}).waitFor()
  await tab('Requirements').click()
  const row=page.locator('.requirement').filter({hasText:'Single-page website'}).first()
  await row.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({state:'hidden'})
  await row.click()
  await button('Show source highlight').click()
  assert.equal(await page.locator('mark[data-selected=true]').textContent(),item.quote)
  await tab('Conflicts').click()
  await page.getByRole('heading',{name:'Conflicting instructions'}).waitFor()
  await page.getByRole('button',{name:/make the site colourful/}).click()
  assert.equal(await page.locator('mark[data-selected=true]').textContent(),'make the site colourful')
  if(process.env.SCREENSHOT_DIR) await page.screenshot({path:process.env.SCREENSHOT_DIR+'/review.png',fullPage:true})
  console.log('PASS schema-bound mocked analysis, keyboard proof and contradiction evidence')
  await tab('Brief').click()
  await page.getByLabel('Title',{exact:true}).fill('Website review')
  await page.getByLabel('Overview',{exact:true}).fill('Manually reviewed overview')
  await button('Copy brief').click()
  const clipboard=await page.evaluate(()=>navigator.clipboard.readText())
  assert.match(clipboard,/Manually reviewed overview/)
  await button('Download').click()
  const [txt]=await Promise.all([page.waitForEvent('download'),button('Text (.txt)').click()])
  assert.equal(txt.suggestedFilename(),'briefready-brief.txt')
  const pdf=await page.pdf()
  assert.equal(pdf.subarray(0,4).toString(),'%PDF')
  await tab('Checklist').click()
  await page.getByRole('checkbox').first().check()
  await button('Add deliverable').click()
  await page.getByLabel('Deliverable 2',{exact:true}).fill('Manual deliverable')
  await button('Delete').last().click()
  await button('Undo delete').click()
  assert.equal(await page.getByLabel('Deliverable 2',{exact:true}).inputValue(),'Manual deliverable')
  await tab('Questions').click()
  await page.getByRole('textbox',{name:'High priority question'}).first().fill('Which colours should apply?')
  await tab('Reply & History').click()
  await page.getByLabel('Client Reply').fill('Deliver by 20 December 2027. Create a two-page website instead.')
  await button('Update Brief').click()
  await page.getByRole('heading',{name:'Needs your review'}).waitFor()
  await page.getByRole('heading',{name:'Newly confirmed'}).waitFor()
  await tab('Brief').click()
  assert.match(await page.getByLabel('Timeline').inputValue(),/20 December 2027/)
  assert.match(await page.getByLabel('Deliverables').inputValue(),/single-page/)
  await tab('Reply & History').click()
  await button('Accept change').click()
  await tab('Brief').click()
  assert.match(await page.getByLabel('Deliverables').inputValue(),/two-page/)
  assert.equal(await page.getByLabel('Overview').inputValue(),'Manually reviewed overview')
  await button('Save').click()
  await page.reload()
  await nav('Saved Briefs').click()
  await page.getByRole('heading',{name:'Website review'}).waitFor()
  const [backup]=await Promise.all([page.waitForEvent('download'),button('Export JSON backup').click()])
  await page.getByLabel('Import JSON backup').setInputFiles(await backup.path())
  await page.getByRole('heading',{name:'Website review (imported)'}).waitFor()
  await page.locator('.saved-row').filter({has:page.getByRole('heading',{name:'Website review',exact:true})}).getByRole('button',{name:'Open'}).click()
  await tab('Brief').click()
  assert.equal(await page.getByLabel('Overview').inputValue(),'Manually reviewed overview')
  console.log('PASS draft editing, clipboard, TXT, checklist, questions, replies, autosave and JSON backup')
  for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:900})
    for(const name of ['Home','How It Works','About','Saved Briefs','Review Brief']){
      await nav(name).click()
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),name+' overflows at '+width)
    }
    if(width===360){
      await page.getByRole('navigation',{name:'Mobile workspace'}).getByRole('button',{name:'Results'}).click()
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Results overflow at 360')
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS 5 pages at 360 / 768 / 1440px and no uncaught browser errors')
} finally {
  await browser.close()
  api.close()
}
