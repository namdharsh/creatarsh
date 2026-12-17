'use strict';
const {chromium}=require('playwright');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

async function run(base,messages) {
  const out=process.env.PHASE1_SCREENSHOTS || 'docs/design/phase1';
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
      let email=device+'.riya@example.invalid';
      const password=randomBytes(18).toString('hex');
      async function openMail(type) {
        const token=messages.findLast(m=>m.email===email && m.type===type)?.token;
        assert.ok(token);
        await page.goto(base+'/workspace#'+type+'='+token);
        await page.waitForURL(base+'/workspace');
      }
      await page.goto(base+'/');
      await page.locator('a[href="/workspace"]').first().click();
      await wait('Welcome back');
      await shot('login');
      await click('Create account');
      await page.locator('form[data-task=register]').waitFor();
      await input('Email address',email);
      await click('Send verification link');
      await wait('Check your email for next steps.');
      await openMail('verify');
      await input('Your name','Riya Shah');
      await input('New password',password);
      await click('Verify and continue');
      await wait('Welcome back');
      await input('Email address',email);
      await input('Password',password);
      await click('Sign in');
      await wait('Personal notes');
      await input('New note','Plan the next studio visit.');
      await click('Add note');
      await wait('Plan the next studio visit.');
      await shot('personal');
      await click('New business');
      await input('Business name','Willow Studio');
      await click('Create workspace');
      await page.locator('h1').getByText('Willow Studio').waitFor();
      await input('New note','Review the new collection with the design team on Friday.');
      await click('Add note');
      await wait('Review the new collection with the design team on Friday.');
      await shot('business');
      await click('Team');
      await input('Email address',device+'.kabir@example.invalid');
      await click('Send invite');
      await wait('Invitation sent. It expires in 48 hours.');
      await shot('team');
      await page.locator('#switch').selectOption('');
      await wait('Plan the next studio visit.');
      await click('Sessions');
      await wait('This session');
      await click('Sign out');
      await click('Forgot password?');
      await page.locator('form[data-task=recover]').waitFor();
      await input('Email address',email);
      await click('Send reset link');
      await wait('Check your email for next steps.');
      await openMail('recover');
      await input('New password',randomBytes(18).toString('hex'));
      await click('Save new password');
      await wait('Password changed. Sign in again.');
      email=device+'.kabir@example.invalid';
      await click('Create account');
      await page.locator('form[data-task=register]').waitFor();
      await input('Email address',email);
      await click('Send verification link');
      await wait('Check your email for next steps.');
      await openMail('verify');
      await input('Your name','Kabir Patel');
      const invitedPassword=randomBytes(18).toString('hex');
      await input('New password',invitedPassword);
      await click('Verify and continue');
      await wait('Email verified. Sign in to continue.');
      await openMail('join');
      await wait('Use the invited address. If you’re new, create an account and reopen your invitation after verification.');
      await input('Email address',email);
      await input('Password',invitedPassword);
      await click('Sign in');
      await wait('Join Willow Studio as viewer?');
      await click('Accept invitation');
      await wait('Review the new collection with the design team on Friday.');
      assert.equal(await page.locator('[data-task=note],[data-action=export],[data-action=team]').count(),0);
      await click('Sign out');
      await wait('Welcome back');
      assert.equal(errors,0);
      await ctx.close();
      console.log('PASS '+device+' registration, verification, login, notes, business, invitation, viewer acceptance, switching, sessions, logout and recovery');
    }
  } finally {await browser.close();}
}
module.exports={run};
