'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {account}=require('./storefront-fixtures');

async function run(base,messages) {
  const folder='docs/design/phase6';
  await fs.mkdir(folder,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-background-networking']});
  let errors=0;
  try {
    for(const [device,width,height] of [['desktop',1440,960],['mobile',390,844]]) {
      const owner=await account(base,messages,'sam'+device);
      const staff=await account(base,messages,'admin'+device,'admin');
      const subject='Archive my notes · '+device;
      async function login(user) {
        const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
        await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
        const page=await ctx.newPage();
        page.on('pageerror',()=>errors++);
        page.on('console',m=>{if(m.text().includes('Content Security Policy')) errors++;});
        page.setDefaultTimeout(6000);
        await page.goto(base+'/workspace');
        const button=name=>page.getByRole('button',{name,exact:true});
        await page.getByLabel('Email address').fill(user.email);
        await page.getByLabel('Password').fill(user.password);
        await button('Sign in').click();
        await page.locator('#switch').waitFor();
        async function shot(key) {
          await page.evaluate(()=>window.scrollTo(0,0));
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
            [...document.querySelectorAll('input,select,textarea')].every(e=>e.labels?.length)&&
            [...document.querySelectorAll('button')].every(e=>e.textContent.trim())&&document.querySelectorAll('h1').length===1));
          await page.screenshot({path:folder+'/'+device+'-'+key+'.png',fullPage:true,animations:'disabled'});
        }
        return {page,ctx,button,shot};
      }
      const member=await login(owner);
      const {page,button}=member;
      await button('Support & data').focus();
      await page.keyboard.press('Enter');
      await page.getByRole('heading',{name:'New request'}).waitFor();
      await page.getByLabel('Topic').focus();
      await page.keyboard.press('Tab');
      assert.ok(await page.getByLabel('Subject').evaluate(e=>document.activeElement===e&&getComputedStyle(e).outlineStyle!=='none'));
      await page.keyboard.type(subject);
      await page.keyboard.press('Tab');
      await page.keyboard.type('Can I keep a local copy for my records?');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.getByText(subject,{exact:true}).waitFor();
      await page.getByRole('status').filter({hasText:'Request submitted'}).waitFor();
      await member.shot('requests');
      await page.getByText('Download your data',{exact:true}).click();
      const [file]=await Promise.all([page.waitForEvent('download'),button('Download support JSON').click()]);
      assert.equal(JSON.parse(await fs.readFile(await file.path(),'utf8')).cases[0].subject,subject);
      console.log('PASS',device,'keyboard submit, labels, visible focus, live feedback, download');
      const agent=await login(staff);
      await agent.button('Support queue').click();
      await agent.button('Send confirmation').click();
      await agent.page.getByText(/Check your email and open/).waitFor();
      await agent.page.goto(base+'/workspace#elevate='+staff.token('elevate'));
      await agent.button('Confirm access').click();
      await agent.page.getByRole('heading',{name:'Platform activity'}).waitFor();
      await agent.button('Support queue').click();
      const card=agent.page.locator('article').filter({hasText:subject});
      await card.getByText('Respond to request').click();
      await card.locator('textarea').fill('Open Notes and select Export JSON. Keep the file in a secure location.');
      await card.locator('select').selectOption('resolved');
      await card.getByText('Save response').click();
      await card.getByText('Preview retention').waitFor();
      await agent.shot('queue');
      await button('Support & data').click();
      await page.getByText(/Open Notes and select/).waitFor();
      assert.equal(errors,0);
      console.log('PASS',device,'step-up, support response, no horizontal overflow, CSP or runtime errors');
      await page.goto(base+'/manager/');
      await page.getByLabel('Username').fill('demo-manager');
      await page.getByLabel('Password').fill(process.env.MANAGER_INITIAL_PASSWORD);
      await page.getByRole('button',{name:/Sign in/}).click();
      await page.getByText('Content overview').waitFor();
      assert.equal(await page.evaluate(()=>localStorage.getItem('cr_manager_token')),null);
      assert.equal(await button('Payments').count(),0);
      await member.shot('manager');
      if(device==='mobile') {
        await button('Open menu').click();
        await button('Close menu').waitFor();
        await page.keyboard.press('Escape');
        assert.ok(await button('Open menu').evaluate(e=>e===document.activeElement&&e.getAttribute('aria-expanded')==='false'));
      }
      await page.reload();
      await page.getByLabel('Password').waitFor();
      assert.equal(errors,0);
      console.log('PASS',device,'limited manager navigation and no persisted credentials');
      await member.ctx.close();
      await agent.ctx.close();
    }
  } finally {await browser.close();}
}
module.exports={run};
