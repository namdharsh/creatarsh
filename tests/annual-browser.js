'use strict';
const {chromium}=require('playwright');
const {account}=require('./storefront-fixtures');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

async function run(base,messages) {
  const out='docs/design/phase3';
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--disable-background-networking']});
  try {
    for(const [device,width,height] of [['desktop',1440,960],['mobile',390,844]]) {
      const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
      await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      const page=await ctx.newPage();
      let errors=0;
      page.on('pageerror',()=>errors++);
      page.setDefaultTimeout(5500);
      const click=name=>page.getByRole('button',{name,exact:true}).click();
      const input=(name,value)=>page.getByLabel(name,{exact:true}).first().fill(value);
      const wait=text=>page.getByText(text,{exact:true}).first().waitFor();
      const shot=async name=>{
        await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0);});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
        await page.screenshot({path:out+'/'+device+'-'+name+'.png',fullPage:true,animations:'disabled'});
      };
      const owner=await account(base,messages,'owner'+device);
      const admin=await account(base,messages,'support'+device,'admin');
      await admin.elevate();
      await page.goto(base+'/workspace');
      await input('Email address',owner.email);
      await input('Password',owner.password);
      await click('Sign in');
      await click('New business');
      await input('Business name','Willow Studio');
      await click('Create workspace');
      await click('Annual plan');
      await input('What should we build?','Track projects and export the studio register.');
      await click('Send requirements');
      await wait('Requirements');
      const bid=(await owner.api('/businesses/mine')).businesses[0].id;
      await admin.api('/platform/businesses/'+bid+'/annual/quote',{
        version:0,paise:165000,scope:'Project register with JSON export',terms:'Test agreement only. No real funds or refunds.'});
      await click('Annual plan');
      await wait('Accept quotation');
      await shot('quotation');
      await page.getByRole('checkbox').check();
      await click('Accept quotation');
      await wait('Create test checkout');
      await shot('accepted');
      assert.equal(errors,0);
      await ctx.close();
      console.log('PASS '+device+' owner request, quote review and acceptance');
    }
  } finally {await browser.close();}
}
module.exports={run};
