'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs/promises');

// Only invoked with the isolated database and simulated visitor in local-mongo.js.
async function run(base,manager,mongoose) {
  const directory='docs/design/public';
  await fs.mkdir(directory,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--disable-background-networking']});
  try{
    for(const [device,width,height] of [['desktop',1440,960],['mobile',390,844]]){
      const mobile=device==='mobile';
      const page=await browser.newPage({viewport:{width,height},reducedMotion:mobile?'reduce':'no-preference'});
      page.setDefaultTimeout(7000);
      let errors=0;
      page.on('pageerror',e=>{errors++;console.error(e.name, new URL(page.url()).pathname, 'browser error');});
      await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      async function visit(path,save=false){
        assert.equal((await page.goto(base+path)).status(),200,path);
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.locator('h1').count(),1);
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://creatarsh.in'+path);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
          [...document.querySelectorAll('main h1,.site-header a,.service-card,.product-card')].every(el=>{
            const rect=el.getBoundingClientRect();
            return rect.left>=-1&&rect.right<=innerWidth+1;
          })),path);
        if(save) await page.screenshot({type:'jpeg',quality:90,animations:'disabled',
          path:directory+'/'+device+'-'+(path.slice(1)||'home')+'.jpg'});
      }
      await visit('/',true);
      assert.ok(await page.evaluate(()=>document.querySelector('.crystal').naturalWidth>0&&
        document.fonts.check('700 24px Manrope')&&document.fonts.check('italic 24px "Instrument Serif"')));
      assert.equal(await page.locator('.crystal').evaluate(el=>getComputedStyle(el).animationName),mobile?'none':'hover-stack');
      if(mobile){
        const menu=page.locator('.menu-toggle');
        await menu.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'/');
        await page.keyboard.press('Escape');
        assert.equal(await menu.getAttribute('aria-expanded'),'false');
        assert.ok(await menu.evaluate(el=>el===document.activeElement));
        await menu.click();
      }
      await page.locator('#main-nav a[href="/services"]').click();
      await page.waitForURL(base+'/services');
      for(const [name,card] of [['services','.service-card'],['products','.product-card']]){
        await visit('/'+name,true);
        const first=page.locator(card).first(),link=await first.getAttribute('href');
        const title=await first.locator('h3').innerText();
        await first.click();
        await page.waitForURL(base+link);
        assert.equal((await page.locator('h1').innerText()).trim(),title);
      }
      await visit('/about',true);
      for(const path of ['/ecosystem','/portfolio','/faq','/pricing','/tools']) await visit(path);
      await page.getByRole('link',{name:'Open Resume Studio'}).click();
      await page.waitForURL(base+'/tools/resume/templates.html');
      await page.goto(base+'/#about');
      await page.waitForURL(base+'/about');
      await visit('/');
      await page.getByRole('button',{name:'Stock'}).click();
      assert.ok(await page.locator('#demo-stock').isVisible());
      await visit('/contact',true);
      const email=device+'@example.invalid',message='Synthetic enquiry from the browser test';
      await page.getByLabel('Your name').fill('Demo Visitor');
      await page.getByLabel('Email address').fill(email);
      await page.getByLabel('Your message').fill(message);
      const submit=page.getByRole('button',{name:'Send enquiry'});
      await page.route('**/api/public/leads',r=>r.fulfill({status:503,json:{}}));
      await submit.click();
      await page.locator('#formMessage.error').waitFor();
      assert.equal(await page.getByLabel('Your message').inputValue(),message);
      await page.unroute('**/api/public/leads');
      await submit.click();
      await page.getByText(/Enquiry received/).waitFor();
      const rows=await mongoose.models.Lead.find({email,requirements:message}).lean();
      assert.equal(rows.length,1);
      assert.ok((await page.locator('#formMessage').textContent()).includes(rows[0].enquiryId));
      assert.equal(errors,0);
      await page.close();
      console.log('PASS',device,'public navigation, motion, details, demo, Resume Studio, enquiry failure and database retry');
    }
    const edit=payload=>fetch(base+'/api/manager/site',{method:'PUT',headers:{Authorization:'Bearer '+manager,
      'Content-Type':'application/json'},body:JSON.stringify(payload)});
    assert.equal((await edit({aboutText:'Synthetic studio description',sectionVisibility:{products:false}})).status,200);
    assert.match(await (await fetch(base+'/about')).text(),/Synthetic studio description/);
    assert.equal((await fetch(base+'/products/business-systems')).status,404);
    assert.doesNotMatch(await (await fetch(base+'/sitemap.xml')).text(),/\/products/);
    console.log('PASS Manager content refresh and hidden products');
  }finally{await browser.close();}
}
module.exports={run};
