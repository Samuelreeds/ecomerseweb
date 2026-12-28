// Local QA only. No Supabase requests leave the browser. Run from workspace via:
// node tests/storefront.smoke.cjs   (or BASE_URL=http://127.0.0.1:4173 node tests/storefront.smoke.cjs)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5178';
const origin = new URL(BASE_URL).origin;
if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw Error('Run only on a local server');
const ID = 'c258268f-84ef-4344-b5fb-7a2767055238';
const SCENTS = ['apple', 'lemon', 'lychee', 'passion'].map((key, index) => ({
  key, sku:'NOIR-DW50-'+(index+1), branch: index<2 ? 'fresh' : 'sweet',
  name:['Green Apple','Lemon','Lychee','Passion'][index],
  id:'66dfdc15-f87d-4c8c-a877-8d73b630068'+index,
}));
const ASSETS = '/noir-home/assets/';
const launch = () => chromium.launch({
  executablePath: process.env.BROWSER_PATH || undefined, headless: true,
  args: ['--disable-dev-shm-usage', '--disable-background-networking','--disable-quic',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
});

async function makePage(browser, options = {}) {
  const {
    width = 1440, height = 900, language = 'EN', currency = 'USD', soldOut = [],
    viewport = { width, height }, prices = {}, omitted = [], inactive = [], overrides = {},
    content = [], campaigns = [], settings = {}, reducedMotion = 'reduce', scale = 1,
    slides = [], delay = 0, stock = {}, base = origin, debug = false,
  } = options;
  if (new URL(base).origin !== origin) throw Error('Use BASE_URL to choose your localhost server');
  const context = await browser.newContext({ baseURL: base, viewport, reducedMotion, deviceScaleFactor: scale,
    serviceWorkers:'block', locale:'en-US', ...options.context });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  page.setDefaultNavigationTimeout(25000);
  const api = [], external = [], errors = [], missing = [], consoleErrors = [];
  page.qa = {api,external,errors,missing,consoleErrors};
  page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('response', r => {if (r.status() >= 400 && new URL(r.url()).origin === origin) missing.push(r.status() + ' ' + r.url());});
  page.on('console', m => {
    if (m.type()==='error') consoleErrors.push(m.text().slice(0,450));
    if (debug && ['warning','error'].includes(m.type())) console.log(m.type(),m.text().slice(0,250));
  });
  await context.addInitScript(({language,currency}) => {
    if (!localStorage.getItem('noir_lang')) localStorage.setItem('noir_lang',language);
    if (!localStorage.getItem('noir_currency')) localStorage.setItem('noir_currency',currency);
  }, { language, currency });
  const variants = SCENTS.filter(s=>!omitted.includes(s.key)).map(({key,sku,id,name},i) => ({
    id, product_id: ID, sku, scent: name, size: '500 mL', images:[ASSETS+key+'.jpg'],
    price: prices[key] ?? 3.5, discount_price: null, ordering: i, is_active: !inactive.includes(key),
  }));
  const product = {
    id:ID, name:'NOIR Dishwashing Liquid', name_khmer:'ទឹកលាងចាន NOIR', variant_label:'Scent',
    status:'active', category:'Home Care', product_type:'Dishwashing Liquid', category_id:'dishwashing',
    price:3.5, code:'NOIR-DW50', featured:true, is_new:true, is_best_seller:true,
    images:[ASSETS+'collection.webp'], product_variants:variants,
  };
  const balances = SCENTS.map(({id,key}) => {
    const available = soldOut.includes(key) ? 0 : (stock[key] ?? 20);
    return {variant_id:id, available, on_hand:available};
  });
  const cors = {
    'access-control-allow-origin': origin,'access-control-allow-credentials':'true',
    'access-control-allow-methods':'GET,POST,PATCH,DELETE,HEAD,OPTIONS',
    'access-control-allow-headers':'*', 'access-control-max-age':'3600',
  };
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/]).*/, sock => sock.close());
  await context.route('**/*', async route => {
    const req=route.request(), url=new URL(req.url());
    if(url.origin===origin) return route.continue();
    if(url.hostname !== 'placeholder.supabase.co'){
      external.push(url.origin + url.pathname);
      if(req.resourceType() === 'stylesheet') return route.fulfill({status:200,headers:cors, contentType:'text/css',body:''});
      if(req.resourceType() === 'image') return route.fulfill({status:200,headers:cors,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'});
      return route.abort('blockedbyclient');
    }
    const headers={...cors,'access-control-allow-headers':req.headers()['access-control-request-headers'] || '*'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers,body:''});
    const key=url.pathname.replace(/^\/rest\/v1\//,'');
    api.push({ key, method:req.method(), params:Object.fromEntries(url.searchParams) });
    const productId=url.searchParams.get('id');
    let data=({
      products: (!productId || productId==='eq.'+ID || productId.includes('in.('+ID)) ? [product] : [],
      product_variants:variants, variant_stock_balances:balances,
      categories:[{id:'dishwashing',name:'Dishwashing Liquid',title:'Dishwashing Liquid',status:true,ordering:1}],
      site_content:content, store_settings:[{id:1, ad_modal_enabled:false, ...settings}],
      'rpc/active_promotions_public':campaigns, 'rpc/price_cart':null, sliders:slides,
      ...overrides,
    });
    const result=Object.hasOwn(data,key)?data[key]:[];
    if(delay && ['products','variant_stock_balances'].includes(key)) await new Promise(resolve=>setTimeout(resolve,delay));
    const value=typeof result==='function' ? await result(url,req) : result;
    const single=(req.headers()['accept']||'').includes('vnd.pgrst.object');
    const body=single && Array.isArray(value) ? (value[0] ?? null) : value;
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  return page;
}

const launchQuiz = page => page.locator('main button[data-panel="quiz"]:visible').first();
const activePanel = page => page.locator('dialog[open]:visible').filter({has:page.locator('[data-pick], [data-select], [data-save], [data-product]')}).first();
const waitFonts = async page => page.evaluate(async()=>{ await document.fonts.ready; });
const settle = page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
async function openHome(page, url='/') {
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await launchQuiz(page).waitFor({state:'visible',timeout:15000});
  await waitFonts(page);
  await settle(page);
  return page;
}
async function shot(page, file, fullPage=false){
  await waitFonts(page);
  await settle(page);
  return page.screenshot({path:file,fullPage,animations:'disabled'});
}
async function checkWidth(page) {
  const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert.ok(size[0]<=size[1]+1, 'horizontal overflow '+JSON.stringify(size));
}
const report = page=>({error:page.qa.errors,missing:page.qa.missing,console:page.qa.consoleErrors.slice(0,3),external:[...new Set(page.qa.external)],api:[...new Set(page.qa.api.map(r=>r.key))]});
async function assertClean(page) {
  assert.deepEqual(page.qa.errors,[]);
  assert.deepEqual(page.qa.missing,[]);
  assert.deepEqual(page.qa.api.filter(a=>a.key.includes('order')&&a.method==='POST'),[]);
  if(process.env.DEBUG_QA)console.log(report(page));
}
async function pickScent(page,s,{alreadyOpen=false}={}){
  if(!alreadyOpen)await launchQuiz(page).click();
  const panel=activePanel(page);
  await panel.locator('[data-pick="'+s.branch+'"]').waitFor({state:'visible'});
  const focused=await panel.evaluate(el=>el.contains(el.getRootNode().activeElement));
  assert.ok(focused,'keyboard focus entered scent finder');
  await panel.locator('[data-pick="'+s.branch+'"]').click();
  await panel.locator('[data-pick="'+s.key+'"]').click();
  await panel.locator('a[data-select="'+s.key+'"]').waitFor({state:'visible'});
  return panel;
}
async function runChoice(page,s,lang,cart=false) {
  await openHome(page);
  const expectedLang=lang==='KH'?'km':'en';
  assert.equal(await page.locator('html').getAttribute('lang'),expectedLang);
  await checkWidth(page);
  const panel=await pickScent(page,s);
  const click=panel.locator('a[data-select="'+s.key+'"]');
  const href='/product/'+ID+'?scent='+s.sku;
  await panel.locator('a[data-select="'+s.key+'"][href*="'+s.sku+'"]').waitFor({state:'visible'});
  const dest=new URL(await click.getAttribute('href'),origin);
  assert.equal(dest.origin,origin); assert.equal(dest.pathname+dest.search,href);
  const inner=await panel.innerText();
  if (lang==='KH') assert.match(inner,/[\u1780-\u17ff]/);
  else assert.ok(inner.toLowerCase().includes(s.name.toLowerCase()));
  assert.match(inner,/\$3\.50|៛/);
  if (s.key==='passion') assert.match(inner,/out of stock|អស់/i);
  if (cart) {
    const save=panel.locator('[data-save="'+s.key+'"]');
    await save.click(); assert.equal(await save.getAttribute('aria-pressed'),'true');
  }
  await click.click();
  await page.waitForURL(origin+href);
  await page.locator('main').getByText(new RegExp('SKU\\s*:\\s*'+s.sku+'$','i')).first().waitFor({state:'visible'});
  await checkWidth(page);
  assert.notEqual(await page.locator('html').evaluate(el=>el.style.overflow),'hidden','finder unlocks the page');
  assert.equal(await page.locator('dialog[open]').count(),0);
  if(s.key==='passion') {
    assert.ok(await page.locator('main').getByRole('button',{name:/out of stock|អស់ពីស្តុក/i}).first().isDisabled());
    assert.ok(await page.locator('main').getByRole('button',{name:/buy now|ទិញឥឡូវនេះ/i}).first().isDisabled());
    assert.ok(await page.locator('main input[type=email]').first().isVisible());
  }
  if(cart){
    await page.locator('main').getByRole('button',{name:/add to bag/i}).first().click();
    const drawer=page.locator('aside.translate-x-0');
    await drawer.locator('a[href="/checkout"]').waitFor({state:'visible'});
    assert.match((await drawer.innerText()).toLowerCase(),/lemon/);
    const entries=await page.evaluate(()=>JSON.parse(localStorage.getItem('atelier_cart')));
    assert.equal(entries.length,1);
    assert.equal(entries[0].variant_id,s.id); assert.equal(entries[0].quantity,1); assert.equal(entries[0].price,3.50);
    await drawer.getByRole('button',{name:/close cart/i}).click();
    await page.goBack();
    await launchQuiz(page).waitFor({state:'visible'});
    await page.locator('main [data-save="lemon"][aria-pressed=true]').first().waitFor({state:'attached'});
    await page.reload();
    await launchQuiz(page).waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('atelier_cart'))[0].variant_id),s.id);
    await page.locator('main [data-save="lemon"][aria-pressed=true]').first().waitFor({state:'attached'});
  }
  console.log('PASS',lang,s.key,s.sku,s.key==='passion'?'(sold out, restock form)':cart?'(verified cart, saved scent and reload)':'');
}
async function navigation(page) {
  await openHome(page,'/#scent-finder');
  await activePanel(page).locator('[data-pick="fresh"]').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').first().waitFor({state:'hidden'});
  await page.locator('header a[href="/#scent-finder"]:visible').first().click();
  await activePanel(page).locator('[data-pick="fresh"]').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').first().waitFor({state:'hidden'});
  const launcher=launchQuiz(page);
  await launcher.focus(); await page.keyboard.press('Enter');
  await activePanel(page).locator('[data-pick="fresh"]').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').first().waitFor({state:'hidden'});
  assert.ok(await launcher.evaluate(el=>el===el.getRootNode().activeElement),'finder returned keyboard focus');
  await page.locator('header button[title="Switch currency"]:visible').click();
  const dialog=await pickScent(page,SCENTS[0]);
  await dialog.getByText(/៛/).first().waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').first().waitFor({state:'hidden'});
  await page.locator('header button[title="Switch language"]:visible').click();
  await page.locator('html[lang=km]').waitFor({state:'attached'});
  const kh=await pickScent(page,SCENTS[1]);
  assert.match(await kh.innerText(),/[\u1780-\u17ff]/);
  console.log('PASS deep link, repeated navigation, Escape, keyboard focus, currency, language switch');
}
async function suite() {
  const browser=await launch();
  try {
    for (const config of [{width:1440,height:900,language:'EN'},{width:390,height:844,language:'KH',currency:'KHR'}]) {
      const page = await makePage(browser,{...config,soldOut:['passion']});
      try {
        for (const s of SCENTS) await runChoice(page,s,config.language,config.language==='EN'&&s.key==='lemon');
        if(config.language==='EN') await navigation(page);
        await assertClean(page);
      } catch(e) {
        console.error(page.url(),report(page), (await page.locator('body').innerText()).slice(0,1000));
        await shot(page,path.join(__dirname,'store-failure.png')).catch(()=>{});
        throw e;
      } finally { await page.context().close(); }
    }
    console.log('PASS all local storefront scenarios with mock stock and prices. No external requests forwarded.');
  } finally {await browser.close();}
}
module.exports={launch, makePage, openHome, shot, pickScent, activePanel, launchQuiz, SCENTS, ID, suite, checkWidth, report, runChoice, navigation};
if(require.main===module) suite().catch(e=>{console.error(e);process.exitCode=1;});
