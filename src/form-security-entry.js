import { screenRequest, filterStatus } from './form-spam-client.js';
// Verification only: the original delivery handler receives the original request body.
import original from "./worker.js";
export * from "./worker.js";
import client from './form-security-client.js';
const rules = [{"endpoint":"/api/inquiry","selector":"form.inquiry-form"}];
const hosts = ["eaglestacos.com","www.eaglestacos.com"];
const endpoints = new Set(rules.map(rule => rule.endpoint.replace(/\/+$/, '')));
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export default {
  ...original,
  async fetch(request,env,context) {
    const keywordStatus=await filterStatus(request,env); if(keywordStatus)return keywordStatus;
    const url=new URL(request.url), path=url.pathname.replace(/\/+$/,'') || '/';
    if (path === '/api/form-security' && ['GET','HEAD'].includes(request.method)) {
      const ready=Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
      const response=json({configured:ready,protected_routes:[...endpoints],keyword_filter:Boolean(env.FORM_SPAM_FILTER)},ready?200:503);
      return request.method==='HEAD'?new Response(null,response):response;
    }
    if (path === '/_forms/security.js' && ['GET','HEAD'].includes(request.method)) {
      return new Response(request.method==='HEAD'?null:client.replace('__FORM_SECURITY_CONFIG__',JSON.stringify({sitekey:env.TURNSTILE_SITE_KEY || '',rules})),{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
    if (request.method==='POST' && endpoints.has(path)) {
      const fail=(message,status=403)=>json({ok:false,accepted:false,error:message,message},status);
      if (!env.TURNSTILE_SECRET_KEY || !env.TURNSTILE_SITE_KEY) return fail('Security verification is temporarily unavailable. Please call us.',503);
      const token=request.headers.get('X-Turnstile-Token');
      if (!token || token.length>2048 || !hosts.includes(url.hostname)) return fail('Please complete the security verification and try again.');
      try {
        const body=new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token});
        const ip=request.headers.get('CF-Connecting-IP');if(ip)body.set('remoteip',ip);
        const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body,signal:AbortSignal.timeout(8000)});
        if(!response.ok)return fail('Security verification is temporarily unavailable. Please try again or call us.',503);
        const result=await response.json();
        if(result.success!==true || result.hostname!==url.hostname || result.action!=='contact')return fail('Please complete the security verification and try again.');
      }catch{return fail('Security verification is temporarily unavailable. Please try again or call us.',503);}
    }
    if (request.method==='POST' && endpoints.has(path)) { const screened=await screenRequest(request,env,"eagles-tacos"); if(screened)return screened; }
    const response=await original.fetch.call(original,request,env,context);
    if(request.method!=='GET' || response.status!==200 || !response.headers.get('Content-Type')?.includes('text/html') || /^\/(?:api|pay|owner|admin|portal|invoicing|billing|approval-pilot)(?:[/.]|$)/i.test(url.pathname))return response;
    const headers=new Headers(response.headers);headers.delete('ETag');headers.delete('Content-Length');headers.set('Cache-Control','public, max-age=0, must-revalidate');
    return new HTMLRewriter().on('head',{element(element){element.prepend('<script src="/_forms/security.js"></script>',{html:true});}}).transform(new Response(response.body,{status:response.status,statusText:response.statusText,headers}));
  }
};
