// @ts-nocheck
// Reads a bounded clone only. The original handler keeps its original Request,
// headers, payload, receipts, recipients and delivery method on a clear result.
const excluded = /^(?:.*(?:turnstile|captcha|token|secret|password).*|submission_?id|idempotency_?key|request_?id|website_?identifier|notification_?phone|form_?name|form_?id|source|source_?url|page|page_?url|page_?title|consent|privacy|honeypot|website|company_?website|fax)$/i;
export function visitorFields(input) {
  const result = {};
  function visit(value, path = '', depth = 0) {
    if (depth > 5 || Object.keys(result).length >= 100) return;
    if (typeof value === 'string') { if (value.trim()) result[path || 'message'] = value.slice(0,32768); return; }
    if (Array.isArray(value)) { value.slice(0,30).forEach((item,i)=>visit(item,path+'['+i+']',depth+1)); return; }
    if (value && typeof value === 'object') for (const [key,item] of Object.entries(value)) {
      if (!excluded.test(key)) visit(item,(path?path+'.':'')+key,depth+1);
    }
  }
  visit(input);
  return result;
}
export async function screenFields(env, site, path, input) {
  try {
    const fields=visitorFields(input);
    if (!Object.keys(fields).length || JSON.stringify(fields).length>65536) return undefined;
    const service=env.FORM_SPAM_FILTER;
    if (!service) { console.warn(JSON.stringify({event:'form_filter.unavailable',site,classification:'missing_binding'})); return undefined; }
    const result=await service.screen({site,path,fields});
    if (result?.disposition==='quarantined') return Response.json({ok:true,accepted:true,success:true,status:'accepted',message:'Thank you! Your request has been received.'},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    if (result?.disposition==='retry') return Response.json({ok:false,accepted:false,error:'Please try again or call us.',message:'Please try again or call us.'},{status:503,headers:{'Cache-Control':'no-store'}});
    if (result?.disposition!=='clear') throw new Error('invalid_filter_response');
  } catch {
    // An unavailable optional filter must not interrupt established delivery.
    // No visitor details, keywords, tokens, IPs or upstream errors are logged.
    console.warn(JSON.stringify({event:'form_filter.unavailable',site,classification:'service_unavailable'}));
  }
  return undefined;
}
export async function filterStatus(request,env) {
  if (new URL(request.url).pathname!=='/api/form-keyword-status' || !['GET','HEAD'].includes(request.method)) return undefined;
  let ready=false;
  try { ready=(await env.FORM_SPAM_FILTER.status())?.ready===true; } catch {}
  return Response.json({ready,filter_version:'keyword-filter-v1'},{status:ready?200:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
export async function screenRequest(request,env,site) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') || Number(request.headers.get('Content-Length')||0)>65536) return undefined;
  let copy;
  try {
    copy=request.clone(); const reader=copy.body?.getReader(); if(!reader)return undefined;
    const chunks=[]; let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){reader.cancel().catch(()=>{});return undefined;}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    const input=JSON.parse(new TextDecoder().decode(bytes));
    return screenFields(env,site,new URL(request.url).pathname.replace(/\/+$/,'')||'/',input);
  } catch { return undefined; }
}
