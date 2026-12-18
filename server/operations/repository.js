'use strict';
const {Settings,Record,Entry,Command}=require('./models');
const {audit}=require('../identity/models');
const {ensure}=require('../identity/validation');

// Called only after tenant() has checked the selection and acquired the business
// write fence for mutations. No caller-supplied filters or writable tenant keys.
function repository({business,user,tx}) {
  const businessId=business._id,actorId=user._id;
  const scope={businessId};
  const options={session:tx};
  const insert=(Model,data)=>new Model({...data,businessId}).save(options);
  const log=(operation,targetId)=>audit(tx,'OPS_'+operation.toUpperCase(),actorId,{businessId,targetId});
  return {
    log,
    async settings(){
      return await Settings.findOne(scope).session(tx).lean() || {modules:[],version:0};
    },
    configure(modules,version){
      return Settings.findOneAndUpdate({...scope,version},{$set:{modules},$inc:{version:1}},
        {...options,returnDocument:'after',upsert:version===0});
    },
    records:()=>Record.find(scope).sort({code:1}).session(tx).lean(),
    entries:()=>Entry.find(scope).sort({sequence:1}).session(tx).lean(),
    create:data=>insert(Record,{...data,actorId,revision:1}),
    async revise(record,data){
      const result=await Record.findOneAndUpdate({...scope,_id:record._id,revision:record.revision},
        {$set:{...data,actorId},$inc:{revision:1}},{...options,returnDocument:'after'});
      return ensure(result,409,'STALE_RECORD');
    },
    post:data=>insert(Entry,{...data,actorId}),
    previous:key=>Command.findOne({...scope,key}).session(tx).lean(),
    async remember(key,digest,operation,ids){
      await insert(Command,{key,digest,actorId,operation,ids});
      for(const target of ids) await log(operation,target);
      return {ids};
    }
  };
}
module.exports={repository};
