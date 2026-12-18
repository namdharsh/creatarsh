'use strict';
const nodemailer = require('nodemailer');
const { Fault } = require('./validation');
const subjects = {verify:'Complete your registration',recover:'Reset your password',
  join:'Join a workspace',claim:'Claim your customer invitation',elevate:'Confirm platform access',notice:'Account information'};
function createMailer(config) {
  const local = !config.isProduction && process.env.SMTP_HOST === '127.0.0.1';
  const smtp = nodemailer.createTransport({
    host:process.env.SMTP_HOST, port:local ? 1025 : 465, secure:!local,
    auth:local ? undefined : {user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD},
    connectionTimeout:8000, greetingTimeout:8000, socketTimeout:12000,
    disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false
  });
  return async function send(to, purpose, token) {
    const message = token
      ? subjects[purpose] + ' at ' + config.identityOrigin + '/workspace#' + purpose + '=' + token +
        '\nThis private link expires in ' + ({verify:'30 minutes',recover:'15 minutes',join:'48 hours',claim:'48 hours',elevate:'5 minutes'})[purpose] + '.'
      : 'If you already have an account, sign in or use recovery. Otherwise register at ' + config.identityOrigin + '/workspace.';
    try {
      const result = await smtp.sendMail({from:process.env.SMTP_FROM,to,subject:'CREATARSH · '+subjects[purpose],
        text:message+'\nIf you did not request this, ignore this message. Never share account links.'});
      if (!result.accepted.length) throw Error();
    } catch { throw new Fault(503,'MAIL_UNAVAILABLE'); }
  };
}
module.exports = {createMailer};
