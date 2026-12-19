'use strict';
const express=require('express');
const path=require('node:path');
module.exports=function installResume(app,directory){
  // Serve only the working, installed Resume Studio files. CMS data cannot add scripts.
  app.use('/tools/resume',(req,res,next)=>{
    if (!/^\/(?:index\.html|templates\.html|styles\.css|templates\.css|app\.js|templates(?:-page)?\.js|assets\/creatarsh-logo\.png)?$/.test(req.path))
      return res.sendStatus(404);
    next();
  },express.static(path.join(directory,'tools','resume')));
};
