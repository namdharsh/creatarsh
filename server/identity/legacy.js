'use strict';
const mongoose=require('mongoose');
const {User,atomic}=require('./models');
const {authenticate,cookies}=require('./sessions');
const {personal}=require('./context');
const {ensure}=require('./validation');

// A matching address alone never authorizes access to an existing customer.
async function enrollable(user,address,tx) {
  const Customer=mongoose.model('Customer');
  if (user?.customerId) {
    return !!await Customer.exists({_id:user.customerId,email:address,active:true}).session(tx);
  }
  return !await Customer.exists({email:address}).session(tx);
}
async function retired(customerId) {
  return !!await User.exists({customerId,verifiedAt:{$ne:null}});
}
// Explicit compatibility transport only. No ambient cookie fallback on bearer routes.
async function mappedCustomer(req,config) {
  ensure(!req.headers.authorization,403,'AMBIGUOUS_CREDENTIALS');
  cookies(config).protect(req,null,()=>{});
  return atomic(async tx=>{
    const {user}=personal(await authenticate(req,tx));
    ensure(user.customerId && await enrollable(user,user.email,tx),403,'CUSTOMER_REQUIRED');
    return {type:'customer',sub:String(user.customerId),email:user.email};
  });
}
module.exports={enrollable,retired,mappedCustomer};
