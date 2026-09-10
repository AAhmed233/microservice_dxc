import fs from 'fs';
import {DARIJA_AR,ARABIZI,TYPOS,FOLLOWUPS,NON_REGRESSION} from './darija-corpus.mjs';
const WF='../Workflows/';
const R=JSON.parse(fs.readFileSync(WF+'BANKING-CHAT-00-MAIN-ROUTER.json','utf8'));
const A=JSON.parse(fs.readFileSync(WF+'BANKING-CHAT-03-BANKING-READ-MCP.json','utf8'));
const rn=Object.fromEntries(R.nodes.map(n=>[n.name,n]));
const an=Object.fromEntries(A.nodes.map(n=>[n.name,n]));
const STATIC={}; const store={};
const $=(n)=>({first:()=>({json:store[n]}),all:()=>[{json:store[n]}]});
const noop={log:()=>{}};
function exec(nodes,name,inp){
  const o=new Function('$input','$','$execution','console','$getWorkflowStaticData',
    nodes[name].parameters.jsCode)({first:()=>({json:inp}),all:()=>[{json:inp}]},$,{id:'e'},noop,()=>STATIC);
  store[name]=o[0].json; return o[0].json;
}
const iff=(nodes,name,j)=>!!new Function('$json','return ('+nodes[name].parameters.conditions.conditions[0].leftValue.slice(1).replace(/^\{\{|\}\}$/g,'')+')')(j);
const TOK='eyJhbGciOiJSUzI1NiJ9.abcdefghijklmnop.sig';

// --- pipeline complet, Mistral remplace par un stub NEUTRE (il rend UNKNOWN /
//     une derive) : on mesure donc la robustesse DETERMINISTE du systeme.
function pipeline(message,sessionId,mistralIntent='UNKNOWN',mistralRewrite=null){
  const inp={headers:{'content-type':'application/json',authorization:'Bearer '+TOK},
    query:{},method:'POST',body:{message,sessionId,context:'authenticated'}};
  let j=exec(rn,'Validate And Classify',inp);
  const routerIntent=j.intent;
  j=exec(rn,'Load Conversation Context',j);
  let resolved=null;
  if(iff(rn,'IF Needs Context Resolution',j)){
    store['Mistral Resolve Context']={message:{content:JSON.stringify({standalone:mistralRewrite})}};
    j=exec(rn,'Apply Resolved Message',store['Mistral Resolve Context']);
    resolved=j._contextResolved?j.message:null;
  }
  let action=null, lang=null, agentIntent=j.intent;
  if(j.intent==='BANKING_READ'||j.intent==='TRANSFER'){
    const guard=exec(an,'Agent 3 Guard And Parse',{message:j.message,token:TOK,
      sessionId:j.sessionId,correlationId:j.correlationId,intent:j.intent});
    store['Agent 3 Guard And Parse']=guard;
    exec(an,'Build Intent Request',guard);
    const v=exec(an,'Validate Intent Action',{message:{content:JSON.stringify({action:mistralIntent})}});
    action=v.bankingAction;
    const ba=exec(an,'Build Answer Request',Object.assign({},v,{facts:{action:v.bankingAction}}));
    lang=ba.language;
  }
  // l'intention FINALE est celle d'apres la resolution de contexte
  return {routerIntent,finalIntent:j.intent,agentIntent,action,lang,resolved,state:j};
}
function saveTurn(state,action){
  store['Sanitize Response']={message:'rep',sessionId:state.sessionId,intent:state.intent,
    status:'COMPLETED',data:{bankingAction:action},requiresAuthentication:false};
  exec(rn,'Save Conversation Turn',store['Sanitize Response']);
}

let pass=0,fail=0; const fails=[];
function check(label,ok,detail){ if(ok)pass++; else {fail++; fails.push(label+'  '+detail);} }

const groups=[['DARIJA (ecriture arabe)',DARIJA_AR],['ARABIZI / darija latine',ARABIZI],['VARIANTES ORTHOGRAPHIQUES',TYPOS]];
for(const [title,set] of groups){
  let p=0;
  for(const [msg,exp] of set){
    const r=pipeline(msg,'s-'+Math.random());
    const ok=r.routerIntent==='BANKING_READ' && r.action===exp;
    if(ok)p++;
    check(title,ok,`"${msg}" -> router=${r.routerIntent} action=${r.action} (attendu ${exp})`);
  }
  console.log(`${title.padEnd(30)} ${p}/${set.length}`);
}
// relances
let fp=0,ft=0;
for(const [q1,act,suites] of FOLLOWUPS){
  const sid='s-f-'+Math.random();
  const a=pipeline(q1,sid); saveTurn(a.state,act);
  for(const s of suites){
    ft++;
    // Mistral derive volontairement : seule la garantie deterministe peut sauver
    const r=pipeline(s,sid,'UNKNOWN','Quels sont mes autres comptes ?');
    const ok=r.finalIntent==='BANKING_READ' && r.action===act;
    if(ok)fp++;
    check('RELANCE',ok,`[${act}] "${s}" -> brut=${r.routerIntent} final=${r.finalIntent} action=${r.action} resolu="${r.resolved}"`);
    saveTurn(r.state,act);
  }
}
console.log(`${'RELANCES (heritage action)'.padEnd(30)} ${fp}/${ft}`);
// non regression
let np=0;
for(const [msg,exp,lang] of NON_REGRESSION){
  const r=pipeline(msg,'s-n-'+Math.random());
  const ok=r.routerIntent==='BANKING_READ' && r.action===exp && r.lang===lang;
  if(ok)np++;
  check('NON-REGRESSION',ok,`"${msg}" -> ${r.routerIntent}/${r.action}/${r.lang} (attendu BANKING_READ/${exp}/${lang})`);
}
console.log(`${'NON-REGRESSION fr/en/ar'.padEnd(30)} ${np}/${NON_REGRESSION.length}`);
// langue darija
const langCas=[...DARIJA_AR.slice(0,10).map(x=>[x[0],'ar']),...ARABIZI.slice(0,10).map(x=>[x[0],'ar-MA'])];
let lp=0;
for(const [msg,exp] of langCas){
  const r=pipeline(msg,'s-l-'+Math.random());
  if(r.lang===exp)lp++; else fails.push('LANGUE  "'+msg+'" -> '+r.lang+' (attendu '+exp+')');
}
console.log(`${'LANGUE de reponse'.padEnd(30)} ${lp}/${langCas.length}`);
console.log(`\nTOTAL ${pass+lp}/${pass+fail+langCas.length}   echecs: ${fail+(langCas.length-lp)}`);
if(process.env.SHOW) fails.slice(0,Number(process.env.SHOW)).forEach(f=>console.log('  KO '+f));
