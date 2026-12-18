'use strict';
const {Note,User,audit}=require('./models');
const {ensure,fields,id,text}=require('./validation');

// The caller supplies an authorized context, never user-provided Mongo filters.
function notes({scope,tx,user,business}) {
  const businessId=business?._id;
  ensure(tx && scope && (businessId ? scope.businessId===businessId : scope.ownerId===user._id),403,'ACCESS_DENIED');
  const key=businessId ? {businessId} : {ownerId:user._id};
  const content=body=>{
    fields(body,['text']);
    return text(body.text,1000);
  };
  const record=async (action,targetId)=>audit(tx,action,user._id,{businessId,targetId});
  const find=async noteId=>ensure(await Note.findOne({...scope,_id:id(noteId)}).session(tx).lean(),404,'NOT_FOUND');
  async function list(query) {
    fields(query,['before']);
    const filter={...scope};
    if (query.before!==undefined) filter._id={$lt:id(query.before)};
    return Note.find(filter).sort({_id:-1}).limit(100).session(tx).lean();
  }
  async function create(body) {
    if(!businessId) await User.updateOne({_id:user._id},{$inc:{revision:1}},{session:tx});
    ensure(await Note.countDocuments(scope).session(tx)<500,429,'NOTE_LIMIT');
    const note=await new Note({...key,authorId:user._id,text:content(body)}).save({session:tx});
    await record('NOTE_CREATED',note._id);
    return note;
  }
  async function update(noteId,body,commentId) {
    const filter={...scope,_id:id(noteId)};
    const property=commentId ? 'comments.$.text' : 'text';
    if (commentId) filter['comments._id']=id(commentId);
    const note=await Note.findOneAndUpdate(filter,{$set:{[property]:content(body)}},{session:tx,returnDocument:'after'});
    ensure(note,404,'NOT_FOUND');
    await record(commentId?'COMMENT_UPDATED':'NOTE_UPDATED',note._id);
    return note;
  }
  async function comment(noteId,body) {
    const note=await Note.findOneAndUpdate({...scope,_id:id(noteId),'comments.99':{$exists:false}},
      {$push:{comments:{authorId:user._id,text:content(body)}}},{session:tx,returnDocument:'after'});
    ensure(note,404,'NOT_FOUND_OR_FULL');
    await record('COMMENT_CREATED',note._id);
    return note;
  }
  async function remove(noteId) {
    const note=await Note.findOneAndDelete({...scope,_id:id(noteId)},{session:tx});
    ensure(note,404,'NOT_FOUND');
    await record('NOTE_DELETED',note._id);
  }
  async function exportNotes(query) {
    fields(query,['noteId','before']);
    ensure(!(query.noteId!==undefined && query.before!==undefined));
    const items=query.noteId!==undefined ? [await find(query.noteId)] : await list(query);
    await record('NOTES_EXPORTED',query.noteId);
    return {items,nextBefore:items.length===100?items.at(-1)._id:null};
  }
  return {find,list,create,update,comment,remove,exportNotes};
}
module.exports={notes};
