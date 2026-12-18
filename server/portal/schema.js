'use strict';
const {ensure,fields,text}=require('../identity/validation');
const registry=Object.freeze({
  orders:'sales',invoices:'sales',appointments:'contacts',support:'contacts',notifications:'contacts'
});
const interactive=['orders','appointments','support'];
const themes=['forest','teal','olive'];
const kinds=['text','number','choice'];
const metrics=['total','open','completed','declined'];
const valid=value=>ensure(value,400,'INVALID_SCHEMA');
function plain(value,max=80) {
  const s=text(value,max);
  valid(!/[<>]|(?:javascript|vbscript|data)\s*:|\{\{|\$\{/i.test(s));
  return s;
}
function list(input,allowed,min=1) {
  valid(Array.isArray(input)&&input.length>=min&&input.length<=allowed.length&&
    new Set(input).size===input.length&&input.every(k=>allowed.includes(k)));
  return input;
}
function schema(value) {
  fields(value,['schema','slug','title','summary','theme','modules','forms','dashboard','groupBy']);
  const {slug,theme,groupBy}=value;
  valid(value.schema===1&&typeof slug==='string'&&/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(slug));
  valid(themes.includes(theme)&&['module','status'].includes(groupBy));
  const modules=list(value.modules,Object.keys(registry));
  valid(modules.some(m=>m!=='notifications'));
  const required=modules.filter(m=>interactive.includes(m));
  valid(Array.isArray(value.forms)&&value.forms.length===required.length);
  const forms=required.map(module=>{
    const form=value.forms.find(f=>f?.module===module);
    fields(form,['module','label','fields','columns','workflow']);
    valid(['review','direct'].includes(form.workflow));
    valid(module!=='appointments'||form.workflow==='review');
    valid(Array.isArray(form.fields)&&form.fields.length>0&&form.fields.length<=8);
    const keys=['status','created'];
    const inputs=form.fields.map(field=>{
      fields(field,['key','type','label','required','choices']);
      const {key,type,required}=field;
      valid(typeof key==='string'&&/^[a-z][a-z0-9_]{0,22}$/.test(key)&&!keys.includes(key)&&
        !(key in Object.prototype)&&typeof required==='boolean'&&kinds.includes(type));
      keys.push(key);
      const result={key,type,label:plain(field.label,50),required};
      if(type==='choice') {
        valid(Array.isArray(field.choices)&&field.choices.length>=2&&field.choices.length<=10);
        result.choices=field.choices.map(c=>plain(c,40));
        valid(new Set(result.choices).size===result.choices.length);
      } else valid(field.choices===undefined);
      return result;
    });
    return {module,label:plain(form.label,50),workflow:form.workflow,fields:inputs,columns:list(form.columns,keys)};
  });
  return {schema:1,slug,title:plain(value.title),summary:plain(value.summary,400),theme,modules,forms,
    dashboard:list(value.dashboard,metrics),groupBy};
}
function answers(form,values) {
  fields(values,form.fields.map(f=>f.key));
  const result=[];
  for(const field of form.fields) {
    const v=values[field.key];
    if(v===undefined||v==='') {ensure(!field.required);continue;}
    if(field.type==='number') ensure(Number.isSafeInteger(v)&&Math.abs(v)<=1000000);
    else if(field.type==='choice') ensure(field.choices.includes(v));
    else plain(v,400);
    result.push({key:field.key,label:field.label,value:v});
  }
  return result;
}
function available(config,enabled) {
  return config.modules.filter(m=>enabled.includes(registry[m]));
}
function compatible(config,enabled) {
  ensure(available(config,enabled).length===config.modules.length,409,'MODULE_DISABLED');
}
function transitions(row) {
  if(row.status==='pending') return [row.workflow==='review'?'accepted':'completed','declined'];
  return row.status==='accepted'?['completed','declined']:[];
}
function stats(config,rows) {
  const counts={total:rows.length,open:0,completed:0,declined:0},report={};
  for(const row of rows) {
    counts[transitions(row).length?'open':row.status]++;
    const key=row[config.groupBy];
    report[key]=(report[key]||0)+1;
  }
  return {dashboard:config.dashboard.map(key=>({key,value:counts[key]})),groupBy:config.groupBy,report};
}
module.exports={schema,answers,available,compatible,transitions,stats,registry,kinds,metrics,themes};
