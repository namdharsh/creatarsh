'use strict';
const {chromium}=require('playwright');
const {pilot}=require('./operations-fixtures');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

async function run(base,messages) {
  const out='docs/design/phase4';
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--disable-background-networking']});
  try {
    for(const [device,width,height] of [['desktop',1440,960],['mobile',390,844]]) {
      const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
      await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      const page=await ctx.newPage();
      let errors=0;
      page.on('pageerror',e=>{errors++;console.error(e.name)});
      page.setDefaultTimeout(8000);
      const click=name=>page.getByRole('button',{name,exact:true}).click();
      const input=(name,value)=>page.getByLabel(name,{exact:true}).first().fill(value);
      const wait=text=>page.getByText(text,{exact:true}).first().waitFor();
      const shot=async name=>{
        await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0);});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
        await page.screenshot({path:out+'/'+device+'-'+name+'.png',fullPage:true,animations:'disabled'});
      };
      await page.goto(base+'/',{waitUntil:'networkidle'});
      await shot('home');
      assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('.nav a')).every(a=>!a.hash||document.getElementById(a.hash.slice(1)))));
      await click('Stock');
      await wait('42 units');
      await click('Customers');
      await wait('₹6,200 due');
      if(device==='mobile') {
        await click('Open navigation');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
      }
      await page.locator('a[href="/workspace"]').first().click();
      await wait('Welcome back');
      const {owner,launch}=await pilot(base,messages,'owner'+device);
      const {businessId}=await launch('Willow Studio');
      page.on('dialog',d=>d.accept());
      await page.goto(base+'/workspace');
      await input('Email address',owner.email);
      await input('Password',owner.password);
      await click('Sign in');
      await page.locator('#switch').selectOption(businessId);
      await click('Business operations');
      await click('Choose modules');
      await page.getByRole('checkbox').last().waitFor();
      for(const check of await page.getByRole('checkbox').all()) await check.check();
      async function save(label) {
        await click(label);
        await wait('Saved to Willow Studio.');
        await page.locator('#app:not([inert])').waitFor();
      }
      await save('Save modules');
      const tab=async name=>{
        await page.getByRole('navigation',{name:'Business tools'}).getByRole('button',{name,exact:true}).click();
        await page.locator('.op-tabs [aria-current=page]').filter({hasText:name}).waitFor();
      };
      await tab('Contacts');
      const record=async(kind,code,name,price)=>{
        await page.locator('select[name=kind]').selectOption(kind);
        await input('Code',code);
        await input('Name',name);
        if(price) await input('Amount (₹)',price);
        await save('Add record');
        await wait(name);
      };
      await record('customer','C01','Asha Patel');
      await record('supplier','S01','Maple Mill');
      await tab('Catalogue');
      await record('product','P01','Linen journal','450.25');
      await record('service','S02','Monogram','100');
      await tab('Stock');
      await input('Change (+ or − units)','12');
      await input('Reason','Opening stock');
      await save('Post adjustment');
      await wait('12 units');
      await tab('Sales');
      await input('Units','2');
      await click('+ Add line');
      await page.locator('select[name=itemId]').last().selectOption({index:1});
      await wait('Invoice total · ₹1,000.50');
      await save('Post invoice');
      await input('Amount (₹)','850');
      await save('Record payment');
      await shot('sales');
      await tab('Expenses');
      await input('Amount (₹)','160');
      await input('Description','Binding supplies');
      await save('Record expense');
      await tab('Stock');
      await wait('10 units');
      await tab('Reports');
      await wait('₹690.00');
      await wait('₹1,000.50 − ₹850.00 = ₹150.50');
      await shot('reports');
      await tab('Settings & data');
      await page.locator('input[type=file]').setInputFiles({name:'batch.json',mimeType:'application/json',buffer:Buffer.from('[{"kind":"unknown"}]')});
      await click('Validate import');
      await wait('Row 1 · invalid kind');
      const download=page.waitForEvent('download');
      await click('Download journal and records');
      assert.equal((await download).suggestedFilename(),'creatarsh-operations.json');
      await tab('Overview');
      await shot('dashboard');
      await tab('Expenses');
      await page.getByText('Correct #0004',{exact:true}).click();
      await input('Reason for reversal','Supplier returned the funds');
      await save('Post reversal');
      await tab('Reports');
      await wait('₹850.00');
      await wait('Reversal of #0004 · Supplier returned the funds');
      await tab('Settings & data');
      await page.locator('input[type=file]').setInputFiles({name:'batch.json',mimeType:'application/json',buffer:Buffer.from('[{"kind":"customer","code":"C99","name":"Ravi Shah"}]')});
      await save('Validate import');
      await tab('Contacts');
      await wait('Ravi Shah');
      assert.equal(errors,0);
      await ctx.close();
      console.log('PASS '+device+' setup, parties, catalogue, adjustment, mixed sale, payment, expense, reports, import errors and export');
    }
  } finally {await browser.close();}
}
module.exports={run};
