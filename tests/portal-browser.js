'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {pilot}=require('./operations-fixtures');
const {directory}=require('./portal-fixtures');
const {account}=require('./storefront-fixtures');
async function run(base,messages) {
  const folder=process.env.PORTAL_SCREENSHOTS||'docs/design/phase5';
  await fs.mkdir(folder,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--disable-background-networking']});
  try {
    for(const [device,width,height] of [['desktop',1440,960],['mobile',390,844]]) {
      const {owner,launch}=await pilot(base,messages,'studio'+device);
      const customer=await account(base,messages,'asha'+device);
      const pilotBusiness=await launch('Willow Studio');
      await directory(pilotBusiness,[customer]);
      const slug='willow-'+device;
      let errors=0;
      async function context() {
        const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
        await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
        const page=await ctx.newPage();
        page.on('pageerror',()=>errors++);
        page.on('dialog',d=>d.accept());
        page.setDefaultTimeout(7500);
        const click=name=>page.getByRole('button',{name,exact:true}).click();
        const input=(name,value)=>page.getByLabel(name,{exact:true}).first().fill(value);
        const wait=name=>page.getByText(name,{exact:true}).first().waitFor();
        async function login(user) {
          await input('Email address',user.email);
          await input('Password',user.password);
          await click('Sign in');
        }
        async function shot(key) {
          await page.evaluate(()=>window.scrollTo(0,0));
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
          await page.screenshot({path:folder+'/'+device+'-'+key+'.png',fullPage:true,animations:'disabled'});
        }
        return {click,input,wait,shot,login,page,ctx};
      }
      const staff=await context(),buyer=await context();
      await staff.page.goto(base+'/workspace');
      await staff.login(owner);
      await staff.page.locator('#switch').selectOption(pilotBusiness.businessId);
      await staff.click('Portal studio');
      await staff.input('Business title','Willow Studio');
      await staff.input('Page slug',slug);
      await staff.input('Public introduction','Book a studio visit, check invoices or ask us about your next custom journal.');
      for(const name of ['orders','invoices','appointments','support','notifications']) {
        await staff.page.getByRole('checkbox',{name,exact:true}).check();
      }
      await staff.page.locator('[data-module=support] select[name=workflow]').selectOption('direct');
      await staff.click('Save private draft');
      await staff.wait('Publish v1');
      await staff.shot('studio');
      await staff.click('Publish v1');
      await staff.wait('Live v1 · /b/'+slug+' →');
      await staff.click('Customer desk');
      await staff.click('Invite C0');
      await staff.wait('Invitation sent.');
      await buyer.page.goto(base+'/b/'+slug);
      await buyer.wait('Willow Studio');
      await buyer.shot('public');
      await buyer.page.goto(base+'/workspace#claim='+customer.token('claim'));
      assert.ok(!buyer.page.url().includes('#'));
      await buyer.login(customer);
      await buyer.page.getByRole('checkbox',{name:'Allow approved in-app updates'}).check();
      await buyer.click('Link my account');
      await buyer.click('Open Willow Studio');
      await buyer.wait('INV-0001');
      const support=buyer.page.locator('article').filter({has:buyer.page.getByRole('heading',{name:'Ask for help'})});
      await support.getByLabel('Details').fill('Can I change the cover colour?');
      await support.getByRole('button',{name:'Submit request'}).click();
      await buyer.wait('Request received.');
      await staff.click('Customer desk');
      await staff.page.locator('.portal-table summary').first().click();
      await staff.click('Mark completed');
      await staff.wait('Changes saved.');
      await staff.page.locator('.portal-table summary').first().click();
      await staff.click('Approve notification');
      await staff.wait('Changes saved.');
      await staff.shot('desk');
      await buyer.click('All businesses');
      await buyer.click('Open Willow Studio');
      await buyer.page.locator('article').filter({hasText:'Notifications'}).getByText(/completed/).first().waitFor();
      await buyer.shot('customer');
      await staff.click('Portal studio');
      await staff.input('Business title','Willow Studio Two');
      await staff.click('Save private draft');
      await staff.click('Publish v2');
      await staff.click('Restore v1');
      await staff.wait('Live v3 · /b/'+slug+' →');
      await buyer.page.goto(base+'/b/'+slug);
      await buyer.wait('Willow Studio');
      assert.equal(errors,0);
      await staff.ctx.close();
      await buyer.ctx.close();
      console.log('PASS '+device+' studio, private preview, publish, public page, invitation, claim, own invoice, support, notice and rollback');
    }
  } finally {await browser.close();}
}
module.exports={run};
