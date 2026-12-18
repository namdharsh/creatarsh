'use strict';
function healthRoutes(app,{isDatabaseReady,probe,service='creatarsh-api'}) {
  const live=(req,res)=>res.status(200).json({ok:true,service,status:'live'});
  let pending=null;
  const ready=(req,res)=>{
    const reply=database=>res.status(database?200:503).json({ok:database,service,status:database?'ready':'not_ready',database});
    if(!isDatabaseReady()) return reply(false);
    if(!probe) return reply(true);
    // Coalesce simultaneous checks. The driver also has an operation timeout.
    if(!pending) pending=Promise.resolve().then(probe).then(()=>true,()=>false).finally(()=>{pending=null;});
    const timeout=AbortSignal.timeout(1500);
    const deadline=new Promise(resolve=>timeout.addEventListener('abort',()=>resolve(false),{once:true}));
    return Promise.race([pending,deadline]).then(ok=>reply(Boolean(ok&&isDatabaseReady())));
  };
  for(const path of ['/health','/api/health/live']) app.get(path,live);
  for(const path of ['/ready','/api/health/ready']) app.get(path,ready);
}
module.exports={healthRoutes};
