'use strict';
// Offline arithmetic only. No client data, network calls or release decisions.
const {readFileSync}=require('node:fs');
const keys=['earnedPaise','refundPaise','deliveryMinutes','supportMinutes','loadedHourlyPaise',
  'gatewayPaise','hostingPaise','otherDirectPaise'];
function requireValid(ok) {
  if(!ok) throw Error('Invalid pilot input');
}
function calculate(rows) {
  requireValid(Array.isArray(rows)&&rows.length>=3&&rows.length<=5);
  const seen=new Set();
  let net=0n,cost=0n,delivery=0n,support=0n;
  for(const row of rows) {
    requireValid(row&&typeof row.code==='string'&&/^P[1-5]$/.test(row.code)&&!seen.has(row.code));
    requireValid(Object.keys(row).length===keys.length+1);
    seen.add(row.code);
    for(const key of keys) requireValid(Number.isSafeInteger(row[key])&&row[key]>=0);
    requireValid(row.deliveryMinutes>0&&row.loadedHourlyPaise>0);
    const [earned,refund,minutes,help,rate,gateway,hosting,other]=keys.map(k=>BigInt(row[k]));
    net+=earned-refund;
    delivery+=minutes;
    support+=help;
    cost+=(rate*(minutes+help)+30n)/60n+gateway+hosting+other;
  }
  return {businesses:rows.length,deliveryMinutes:String(delivery),supportMinutes:String(support),
    netEarnedPaise:String(net),directCostPaise:String(cost),contributionPaise:String(net-cost),
    contributionBasisPoints:net>0n?String((net-cost)*10000n/net):null};
}
if(require.main===module) {
  try {
    const data=readFileSync(0,'utf8');
    requireValid(data.length<8192);
    console.log(JSON.stringify(calculate(JSON.parse(data))));
  } catch {console.error('Invalid pilot totals. See docs/OWNER_REVIEW.md.');process.exitCode=1;}
}
module.exports={calculate};
