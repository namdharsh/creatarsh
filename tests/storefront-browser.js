'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {account}=require('./storefront-fixtures');

async function run(base,messages) {
  const directory='docs/design/phase2';
  await fs.mkdir(directory,{recursive:true});
  const editor=await account(base,messages,'riya','editor');
  const publisher=await account(base,messages,'kabir','publisher');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--disable-background-networking']});
  let errors=0;
  async function context(width,height) {
    const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
    ctx.setDefaultTimeout(6500);
    await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    ctx.on('page',page=>{
      page.on('pageerror',()=>errors++);
      page.on('dialog',dialog=>dialog.accept());
    });
    return ctx;
  }
  const button=(page,name)=>page.getByRole('button',{name,exact:true});
  const text=(page,name)=>page.getByText(name,{exact:true}).first().waitFor();
  const name=(page,label)=>page.getByRole('link',{name:label,exact:true});
  async function login(page,who) {
    await page.goto(base+'/dashboard');
    await page.getByLabel('Email address').fill(who.email);
    await page.getByLabel('Password',{exact:true}).fill(who.password);
    await button(page,'Sign in').click();
    await text(page,'Your workspaces');
  }
  async function verify(page,who) {
    await button(page,'Verify by email').click();
    await page.getByText(/Open the email in this browser/).waitFor();
    const tab=await page.context().newPage();
    await tab.goto(base+'/workspace#elevate='+who.token('elevate'));
    await button(tab,'Confirm access').click();
    await text(tab,'Content studio');
    await tab.close();
  }
  try {
    for(const [device,width,height] of [['desktop',1440,960],['mobile',390,844]]) {
      const ctx=await context(width,height);
      const page=await ctx.newPage();
      async function shot(key) {
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:directory+'/'+device+'-'+key+'.png',fullPage:true,animations:'disabled'});
        if(!await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)) throw Error('Page overflow');
      }
      await page.goto(base+'/');
      await shot('home');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.className),'skip');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'main');
      if(device==='mobile') {
        const menu=button(page,'Toggle navigation');
        await menu.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'/products');
        await page.keyboard.press('Escape');
        assert.equal(await menu.getAttribute('aria-expanded'),'false');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Enter');
      } else await name(page,'Products').click();
      await page.waitForURL(base+'/products');
      await shot('products');
      for(const section of ['industries','pricing','tools']) {
        await page.goto(base+'/'+section);
        await shot(section);
      }
      await name(page,'Search').click();
      await page.getByRole('searchbox').fill('resume');
      await page.keyboard.press('Enter');
      await page.locator('a[href="/tools/resume-studio"]').waitFor();
      await shot('search');
      await page.locator('a[href="/tools/resume-studio"]').click();
      await name(page,'Open Resume Studio').click();
      await page.waitForURL(base+'/tools/resume/templates.html');
      assert.equal(await page.locator('.template-card').count(),100);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      const selected=await page.locator('.template-card').nth(3).getAttribute('data-id');
      await page.locator('.template-card').nth(3).focus();
      await page.keyboard.press('Enter');
      await page.locator('#useTemplate').click();
      await page.locator('#name').fill('Riya Shah');
      await page.waitForFunction(()=>document.getElementById('resumePreview').textContent.includes('Riya Shah') &&
        localStorage.getItem('creatarshResumeDraftV2')?.includes('Riya Shah'));
      await page.reload();
      assert.equal(await page.locator('#name').inputValue(),'Riya Shah');
      assert.equal(await page.evaluate(()=>localStorage.getItem('creatarshSelectedTemplate')),selected);
      await shot('resume');
      await page.goto(base+'/tools/resume/templates.html');
      const nextCard=page.locator('.template-card').nth(6);
      const replacement=await nextCard.getAttribute('data-id');
      await nextCard.click();
      await page.locator('#useTemplate').click();
      await page.locator('#name').waitFor();
      assert.equal(await page.locator('#name').inputValue(),'Riya Shah');
      assert.equal(await page.evaluate(()=>localStorage.getItem('creatarshSelectedTemplate')),replacement);
      console.log('PASS '+device+' keyboard, public catalogue, search, 100 templates, selection, editor and saved draft');
      await page.goto(base+'/contact');
      await page.locator('[name=name]').fill('Riya Shah');
      await page.locator('[name=email]').fill('riya@example.invalid');
      await page.locator('[name=requirements]').fill('Synthetic test only. Please send a quote.');
      await button(page,'Send enquiry').click();
      await page.getByText(/Enquiry received/).waitFor();
      await login(page,editor);
      await shot('dashboard');
      await name(page,'Content studio').click();
      await page.getByRole('heading',{name:'Home & hero'}).waitFor();
      await shot('admin');
      if(device==='desktop') {
        await page.getByLabel('Title',{exact:true}).fill('A fresh idea.');
        await button(page,'Save draft').click();
        await text(page,'Draft saved. Preview this revision before submitting.');
        const [preview]=await Promise.all([ctx.waitForEvent('page'),name(page,'Preview').click()]);
        await preview.locator('h1').filter({hasText:'A fresh idea.'}).waitFor();
        await preview.close();
        await button(page,'Submit for approval').click();
        await text(page,'Revision 2 is submitted.');
        const other=await context(width,height);
        const reviewer=await other.newPage();
        await login(reviewer,publisher);
        await reviewer.goto(base+'/admin?revision=2');
        await verify(reviewer,publisher);
        await button(reviewer,'Approve').click();
        await text(reviewer,'Revision 2 is approved.');
        await button(page,'Refresh').click();
        await button(page,'Publish now').waitFor();
        await verify(page,editor);
        await button(page,'Publish now').click();
        await text(page,'Revision 2 is published.');
        await page.goto(base+'/');
        await page.locator('h1').filter({hasText:'A fresh idea.'}).waitFor();
        await reviewer.goto(base+'/admin?revision=1');
        await button(reviewer,'Restore this version').click();
        await text(reviewer,'Revision 3 is published.');
        await other.close();
        console.log('PASS browser draft, private preview, independent approval, email confirmation, publish and rollback');
      } else {
        await page.locator('#tabs').selectOption('plans');
        await page.getByRole('heading',{name:'Plans',exact:true}).waitFor();
        await shot('plans');
        await page.locator('#tabs').selectOption('history');
        await page.getByRole('heading',{name:'Revision history'}).waitFor();
        await shot('history');
      }
      await ctx.close();
      console.log('PASS '+device+' enquiry, account dashboard and responsive admin');
    }
    assert.equal(errors,0);
  } finally {await browser.close();}
}
module.exports={run};
