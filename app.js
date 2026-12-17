{
const allOwners=()=>[...new Set([...team,...cfg.owners,...deals.map(d=>d.owner).filter(Boolean)])].sort((a,b)=>a.localeCompare(b));
const STAGES=[['lead','New lead','#3b4fd8',10],['contacted','Contacted','#4583d0',25],['meeting','Meeting','#2aa8ad',45],['proposal','Proposal sent','#7fbf5a',60],['negotiation','Negotiation','#e0a200',75],['won','Won','#1f9d55',100],['lost','Lost','#e8452c',0],['bad','Bad lead','#8a6d5a',0]];
const SM=Object.fromEntries(STAGES.map(s=>[s[0],s]));
const SOURCES=['Referral','At Buzz Lead Generation Campaign','Instagram','LinkedIn','Website','Walk-in','Cold outreach','Event','Other'],TASKS=['Call','Email','WhatsApp','Meeting','Send proposal','Other'];
const DEF_BIZ=['Atraski India','Atraski Events','Atraski Studios','At Buzz','At Stay','ATT'];
const AVC=['#3b4fd8','#2aa8ad','#7a4fd8','#d8563b','#1f9d55','#c2840a','#2d6fb8'];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}),money=n=>inr.format(+n||0);
const pad=n=>String(n).padStart(2,'0'),ymd=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const stamp=()=>{const d=new Date();return ymd(d)+' '+pad(d.getHours())+'-'+pad(d.getMinutes())};
const fmtY=s=>{if(!s)return'';const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})};
const fmtM=k=>k.length===4?k:new Date(+k.slice(0,4),+k.slice(5,7)-1,1).toLocaleDateString('en-IN',{month:'short',year:'numeric'});
const fmtD=s=>{if(!s)return'';const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-IN',{day:'numeric',month:'short'})};
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<60?m+'m ago':m<1440?Math.round(m/60)+'h ago':Math.round(m/1440)+'d ago'};
const ini=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const avc=n=>AVC[[...String(n)].reduce((a,c)=>a+c.charCodeAt(0),0)%AVC.length];
const isOpen=d=>!['won','lost','bad'].includes(d.stage);

let teamRows=[],access=[],staff=[];
let me=null,team=[],users=[],rev=-1,db=null,mcp=null,deals=[],cfg={businesses:DEF_BIZ,owners:[]},view='people',q='',F={biz:[],stage:[],owner:[],source:[],score:[],won:[]},sort=['updated','desc'],sel=new Set(),edit=null,loaded=false,connecting=false,showF=false,preset='all',dirty=false,openG=new Set(['biz','stage']);
const PRESETS=[['all','All',d=>true],['hot','Hot leads',d=>isOpen(d)&&band(score(d))==='hot'],['due','Tasks due',d=>isOpen(d)&&!!d.next&&d.next<=ymd()],['notask','No next step',d=>isOpen(d)&&!d.next],['won','Won',d=>d.stage==='won'],['lost','Lost',d=>d.stage==='lost'],['bad','Bad lead',d=>d.stage==='bad']];
const BCOL=['#3b4fd8','#e0a200','#2aa8ad','#d8563b','#7a4fd8','#1f9d55','#c2408a','#2d6fb8'];
const bcol=b=>BCOL[Math.max(0,cfg.businesses.indexOf(b))%BCOL.length];
const bizTag=b=>b?`<span class="tag"><i class="dot" style="background:${bcol(b)}"></i>${esc(b)}</span>`:'';
const stageSel=d=>{const s=SM[d.stage||'lead'];return`<select class="inl" data-stage-of="${esc(d.id)}" style="--c:${s[2]};background-color:color-mix(in srgb,${s[2]} 14%,transparent)" aria-label="Stage of ${esc(d.name)}">${STAGES.map(x=>`<option value="${x[0]}" ${x[0]===s[0]?'selected':''}>${x[1]}</option>`).join('')}</select>`};
function toast(text,undo){const el=document.createElement('div');el.className='toast';const s=document.createElement('span');s.textContent=text;el.append(s);if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=async()=>{el.remove();try{await undo();toast('Undone.')}catch(e){toast(errText(e))}};el.append(b)}const tc=$('toasts');try{tc.hidePopover?.();tc.showPopover?.()}catch{}tc.append(el);while($('toasts').children.length>3)$('toasts').firstChild.remove();setTimeout(()=>el.remove(),undo?8000:4500)}
const setSync=t=>{$('sync').textContent=t;$('syncw').classList.toggle('live',/^Live/.test(t))};
const strip=d=>{const{id,...r}=d;return r};

function score(d){if(d.stage==='lost'||d.stage==='bad')return 0;let s=SM[d.stage||'lead'][3];const last=(d.log||[]).at(-1)?.at||d.updated||0;if(Date.now()-last<7*864e5)s+=10;if(+d.value>=100000)s+=10;if(d.next&&d.next<ymd()&&isOpen(d))s-=15;return Math.max(0,Math.min(100,s))}
const band=s=>s>=60?'hot':s>=35?'warm':'cold';
const scoreTag=d=>{const s=score(d),b=band(s);return`<span class="sc ${b}">${b[0].toUpperCase()+b.slice(1)} ${s}</span>`};
const stTag=d=>{const s=SM[d.stage||'lead'];return`<span class="st" style="--c:${s[2]}"><i></i>${s[1]}</span>`};
const nextTag=d=>{if(d.stage==='won')return d.closedOn?`<span class="wonon">Won ${esc(fmtY(d.closedOn))}</span>`:'<span class="mute">Won</span>';if(!d.next||!isOpen(d))return'<span class="mute">—</span>';const t=ymd();return`<span class="${d.next<t?'late':d.next===t?'due':''}">${esc(d.task||'Task')} · ${d.next<t?'late, ':d.next===t?'today':''}${d.next===t?'':esc(fmtD(d.next))}</span>`};
const who=d=>`<div class="who" data-open="${esc(d.id)}"><span class="av" style="background:${avc(d.name)}">${esc(ini(d.name))}</span><div><b>${esc(d.name)}</b><small>${esc([d.title,d.company].filter(Boolean).join(' · ')||d.city||'')}</small></div></div>`;

function base(){const s=q.trim().toLowerCase();return deals.filter(d=>!s||[d.name,d.title,d.company,d.phone,d.email,d.service,d.owner,d.city,(d.tags||[]).join(' ')].join(' ').toLowerCase().includes(s))}
function filtered(usePre=view==='people'){const pf=usePre?PRESETS.find(p=>p[0]===preset)[2]:()=>true;return base().filter(d=>pf(d)&&(!F.biz.length||F.biz.includes(d.business))&&(!F.stage.length||F.stage.includes(d.stage||'lead'))&&(!F.owner.length||F.owner.includes(d.owner||''))&&(!F.source.length||F.source.includes(d.source||''))&&(!F.score.length||F.score.includes(band(score(d))))&&(!F.won.length||d.stage==='won'&&F.won.some(k=>(d.closedOn||'').startsWith(k))))}
function sorted(l){const[k,dir]=sort,m=dir==='asc'?1:-1;const v=d=>k==='score'?score(d):k==='value'?+d.value||0:k==='stage'?STAGES.findIndex(s=>s[0]===d.stage):k==='updated'?d.updated||0:String(d[k]||'').toLowerCase();return[...l].sort((a,b)=>v(a)>v(b)?m:v(a)<v(b)?-m:0)}

function fgroup(key,label,opts){const n=F[key].length;if(!opts.length)return'';return`<details class="fgrp" data-g="${key}" ${n||openG.has(key)?'open':''}><summary>${label}${n?' · '+n:''}</summary>${opts.map(([v,l,c])=>`<label class="ck"><input type="checkbox" data-f="${key}" value="${esc(v)}" ${F[key].includes(v)?'checked':''}>${key==='biz'?`<i class="dot" style="background:${bcol(v)}"></i>`:''}${esc(l)}<em>${c}</em></label>`).join('')}</details>`}
function filtersHTML(){const b=filtered(true).length?base():base(),cnt=f=>b.filter(f).length;
  return`<aside class="filters" aria-label="Filters"><h3>Filters</h3>${fgroup('biz','Business',cfg.businesses.map(x=>[x,x,cnt(d=>d.business===x)]))}${fgroup('stage','Stage',STAGES.map(s=>[s[0],s[1],cnt(d=>(d.stage||'lead')===s[0])]))}${fgroup('score','Lead score',[['hot','Hot (60+)',cnt(d=>band(score(d))==='hot')],['warm','Warm (35–59)',cnt(d=>band(score(d))==='warm')],['cold','Cold (under 35)',cnt(d=>band(score(d))==='cold')]])}${fgroup('owner','Owner',allOwners().map(o=>[o,o,cnt(d=>d.owner===o)]))}${fgroup('source','Source',SOURCES.map(s=>[s,s,cnt(d=>d.source===s)]).filter(x=>x[2]))}${fgroup('won','Won in',wonKeys(b).map(k=>[k,k.length===4?k+' (whole year)':fmtM(k),cnt(d=>d.stage==='won'&&(d.closedOn||'').startsWith(k))]))}</aside>`}
function wonKeys(l){const ks=new Set();for(const d of l)if(d.stage==='won'&&d.closedOn){ks.add(d.closedOn.slice(0,4));ks.add(d.closedOn.slice(0,7))}return[...ks].sort((a,b)=>b.slice(0,4).localeCompare(a.slice(0,4))||a.length-b.length||b.localeCompare(a))}
const PAGE=100,COLMAX=60;
function th(k,l,c=''){const on=sort[0]===k;return`<th data-sort="${k}" class="${c}" aria-sort="${on?(sort[1]==='asc'?'ascending':'descending'):'none'}">${l}${on?(sort[1]==='asc'?' ↑':' ↓'):''}</th>`}
function skel(){return`<div class="tablecard">${'<div class="skel"></div>'.repeat(7)}</div>`}
function onboarding(){return`<div class="box"><h2>Start your Atraski CRM</h2><p>Bring in the people you already work with, then keep every call, meeting and deal in one place across all ${cfg.businesses.length} businesses.</p><div class="start"><button data-act="import"><b>Import a list</b><span class="note">Paste from Excel or Google Sheets, or upload a CSV.</span></button><button data-act="new"><b>Add a contact</b><span class="note">Type in one person and their deal.</span></button><a href="#backup"><b>Restore a backup</b><span class="note">Load a backup file downloaded earlier.</span></a></div></div>`}
function vPeople(){
  if(connecting&&!loaded)return skel();
  if(!deals.length)return onboarding();
  const l=sorted(filtered(true));for(const id of[...sel])if(!l.some(d=>d.id===id))sel.delete(id);
  const pre=filtered(false),nf=Object.values(F).flat().length;
  const tabs=`<div class="views" role="tablist" aria-label="Saved views">${PRESETS.map(p=>`<button role="tab" aria-selected="${preset===p[0]}" data-preset="${p[0]}">${p[1]}<em>${pre.filter(p[2]).length}</em></button>`).join('')}</div>`;
  const chips=Object.entries(F).flatMap(([k,v])=>v.map(x=>`<button class="fchip" data-unf="${k}" data-v="${esc(x)}" aria-label="Remove filter">${esc(k==='stage'?SM[x][1]:k==='score'?x[0].toUpperCase()+x.slice(1):k==='won'?'Won in '+fmtM(x):x)} ✕</button>`)).join('');
  const bar=sel.size?`<div class="tbar bulk"><b>${sel.size} selected</b><span style="display:flex;flex-wrap:wrap;gap:6px"><select data-bulk="stage" aria-label="Set stage"><option value="">Set stage…</option>${STAGES.map(s=>`<option value="${s[0]}">${s[1]}</option>`).join('')}</select><select data-bulk="owner" aria-label="Assign owner"><option value="">Assign owner…</option>${allOwners().map(o=>`<option>${esc(o)}</option>`).join('')}</select><select data-bulk="business" aria-label="Move to business"><option value="">Move to business…</option>${cfg.businesses.map(o=>`<option>${esc(o)}</option>`).join('')}</select><input type="date" data-bulk="next" aria-label="Set task due date" title="Set task due date"><button class="btn g s" data-act="bulkenrich">Enrich from Apollo</button><button class="btn g s" data-act="sheet">Export</button><button class="btn d s" data-act="bulkdel">Delete</button><button class="btn g s" data-act="unsel">Cancel</button></span></div>`
  :`<div class="tbar"><span class="tl2"><button class="btn g s" data-act="togf" aria-expanded="${showF}">${showF?'Hide filters':'Filters'}${nf?' · '+nf:''}</button><b>${l.length}</b><span class="mute">${l.length===1?'person':'people'}</span>${chips}${nf?'<button class="btn g s" data-act="clearf">Clear all</button>':''}</span><span style="display:flex;gap:6px"><button class="btn g s" data-act="import">Import</button><button class="btn g s" data-act="sheet">Export</button></span></div>`;
  const rows=l.slice(0,lim).map(d=>`<tr data-row="${esc(d.id)}" class="${sel.has(d.id)?'sel':''}"><td><input type="checkbox" data-pick="${esc(d.id)}" aria-label="Select ${esc(d.name)}" ${sel.has(d.id)?'checked':''}></td><td>${who(d)}</td><td class="hide-m" style="white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis">${d.company?`<a href="#companies" data-co="${esc(d.company)}" style="color:inherit">${esc(d.company)}</a>`:'<span class="mute">—</span>'}</td><td class="hide-s">${bizTag(d.business)}</td><td>${stageSel(d)}</td><td class="hide-s">${scoreTag(d)}</td><td class="hide-s" style="white-space:nowrap">${esc(d.owner||'')}</td><td class="hide-m" style="white-space:nowrap">${nextTag(d)}</td><td class="n">${d.value?money(d.value):''}</td></tr>`).join('');
  const op=deals.filter(isOpen),due=op.filter(d=>d.next&&d.next<=ymd()).length,hot=op.filter(d=>band(score(d))==='hot').length,won=deals.filter(d=>d.stage==='won'&&(d.closedOn||'').startsWith(ymd().slice(0,7)));
  const pk=`<div class="pk"><div><b>${money(op.reduce((a,d)=>a+(+d.value||0),0))}</b><span>Open pipeline · ${op.length} people</span></div><button class="acc" data-preset="hot" aria-pressed="${preset==='hot'}"><b>${hot}</b><span>Hot leads</span></button><button class="${due?'bad':''}" data-preset="due" aria-pressed="${preset==='due'}"><b>${due}</b><span>Tasks due or late</span></button><button data-preset="won" aria-pressed="${preset==='won'}"><b>${money(won.reduce((a,d)=>a+(+d.value||0),0))}</b><span>Won this month · ${won.length}</span></button></div>`;
  return pk+tabs+`<div class="split ${showF?'':'nof'}">${showF?filtersHTML():''}<div class="tablecard">${bar}${l.length?`<div style="overflow-x:auto"><table><thead><tr><th><input type="checkbox" data-act="all" aria-label="Select all" ${sel.size&&sel.size===l.length?'checked':''}></th>${th('name','Name')}${th('company','Company','hide-m')}${th('business','Business','hide-s')}${th('stage','Stage')}${th('score','Score','hide-s')}${th('owner','Owner','hide-s')}${preset==='won'?th('closedOn','Won on','hide-m'):'<th class="hide-m">Next step</th>'}${th('value','Value','n')}</tr></thead><tbody>${rows}</tbody></table></div>${l.length>lim?`<div class="more"><span class="mute">Showing ${lim} of ${l.length}</span><button class="btn g s" data-act="more">Show ${Math.min(PAGE,l.length-lim)} more</button><button class="btn g s" data-act="moreall">Show all</button></div>`:''}`:`<div class="empty">No one matches. ${nf||preset!=='all'||q?'<button class="btn g s" data-act="reset">Show everyone</button>':''}</div>`}</div></div>`;
}
function vCompanies(){
  const m=new Map();for(const d of base()){const k=(d.company||'').trim()||'(No company)';if(!m.has(k))m.set(k,[]);m.get(k).push(d)}
  const rows=[...m].map(([c,l])=>({c,l,open:l.filter(isOpen).reduce((a,d)=>a+(+d.value||0),0),won:l.filter(d=>d.stage==='won').reduce((a,d)=>a+(+d.value||0),0),biz:[...new Set(l.map(d=>d.business))],last:Math.max(...l.map(d=>d.updated||0)),top:Math.max(...l.map(score))})).sort((a,b)=>b.open+b.won-(a.open+a.won));
  return`<div class="tablecard"><div class="tbar"><span><b>${rows.length}</b> <span class="mute">companies</span></span></div>${rows.length?`<div style="overflow-x:auto"><table><thead><tr><th>Company</th><th>People</th><th class="hide-s">Businesses</th><th>Best score</th><th class="n">Open pipeline</th><th class="n">Won</th><th class="hide-s">Last touch</th></tr></thead><tbody>${rows.map(r=>`<tr><td><a href="#people" data-co="${esc(r.c==='(No company)'?'':r.c)}" style="color:inherit;font-weight:700">${esc(r.c)}</a></td><td>${r.l.length}</td><td class="hide-s">${r.biz.map(b=>`<span class="tag">${esc(b)}</span>`).join(' ')}</td><td><span class="sc ${band(r.top)}">${r.top}</span></td><td class="n">${money(r.open)}</td><td class="n">${money(r.won)}</td><td class="hide-s mute">${r.last?ago(r.last):''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No companies yet.</div>'}</div>`;
}
function vDeals(){
  if(connecting&&!loaded)return skel();const f=filtered(false);
  return`<div class="tbar" style="padding:0 0 12px;min-height:0"><span class="mute">Drag a card to change its stage. Filters from People apply here too.</span>${Object.values(F).flat().length?'<button class="btn g s" data-act="clearf">Clear filters</button>':''}</div><div class="board">${STAGES.map(([k,l,c])=>{const it=f.filter(d=>(d.stage||'lead')===k);return`<section class="col" style="--c:${c}" data-stage="${k}" aria-label="${l}"><div class="colh"><div><h3>${l} · ${it.length}</h3><small>${money(it.reduce((a,d)=>a+(+d.value||0),0))}</small></div><button class="btn g s" data-addstage="${k}" aria-label="Add a contact to ${l}">+</button></div><div class="cards">${sorted(it).slice(0,COLMAX).map(d=>`<button class="card" draggable="true" data-open="${esc(d.id)}"><b>${esc(d.name)}</b><div class="note">${esc(d.company||d.service||'')}</div>${k==='won'&&d.closedOn?`<div class="note wonon">Won ${esc(fmtY(d.closedOn))}</div>`:''}<div class="r">${bizTag(d.business)}<b>${d.value?money(d.value):''}</b></div><div class="r">${scoreTag(d)}<span class="note">${esc(d.owner||'')}</span></div></button>`).join('')||'<div class="note" style="padding:6px">Drop here</div>'}${it.length>COLMAX?`<div class="note colmore">+${it.length-COLMAX} more. Filter by stage in People to see them all.</div>`:''}</div></section>`}).join('')}</div>`;
}
function vTasks(){
  const t=ymd(),l=base().filter(d=>d.next&&isOpen(d)).sort((a,b)=>a.next.localeCompare(b.next));
  const g=[['Overdue',l.filter(d=>d.next<t)],['Due today',l.filter(d=>d.next===t)],['Upcoming',l.filter(d=>d.next>t)]];
  const none=base().filter(d=>isOpen(d)&&!d.next);
  const row=d=>`<div class="row">${who(d)}<span class="note">${esc(d.company||'')} · ${esc(d.business||'')}</span><span style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">${nextTag(d)}<span class="mute">${esc(d.phone||'')}</span><button class="btn s" data-done="${esc(d.id)}">Complete</button><button class="btn g s" data-snooze="${esc(d.id)}">+3 days</button></span></div>`;
  return g.map(([h,x])=>`<div class="box" style="margin-bottom:14px"><h2>${h} · ${x.length}</h2><div class="list">${x.map(row).join('')||'<div class="note">Nothing here.</div>'}</div></div>`).join('')+(none.length?`<div class="box"><h2>Open contacts with no next task · ${none.length}</h2><p>Every open contact should have a next step. Open one to add a task.</p><div class="list">${none.slice(0,50).map(d=>`<div class="row">${who(d)}<span>${stTag(d)}</span></div>`).join('')}</div>${none.length>50?`<p class="note" style="margin-top:8px">Showing 50 of ${none.length}. Use the “No next step” view in People to see them all.</p>`:''}</div>`:'');
}
function vHome(){
  if(connecting&&!loaded)return skel();
  const t=ymd(),m=t.slice(0,7),open=deals.filter(isOpen),won=deals.filter(d=>d.stage==='won'&&(d.closedOn||'').startsWith(m));
  const due=open.filter(d=>d.next&&d.next<=t),hot=open.filter(d=>band(score(d))==='hot');
  const byB=cfg.businesses.map(b=>[b,open.filter(d=>d.business===b).reduce((a,d)=>a+(+d.value||0),0)]),mx=Math.max(1,...byB.map(x=>x[1]));
  const byS=STAGES.slice(0,5).map(s=>[s,open.filter(d=>(d.stage||'lead')===s[0]).length]),ms=Math.max(1,...byS.map(x=>x[1]));
  const feed=deals.flatMap(d=>(d.log||[]).map(a=>({...a,d}))).sort((a,b)=>b.at-a.at).slice(0,8);
  return backupNag()+`<div class="kpis"><div class="kpi"><b>${money(open.reduce((a,d)=>a+(+d.value||0),0))}</b><span>Open pipeline · ${open.length} contacts</span></div><div class="kpi"><b>${money(won.reduce((a,d)=>a+(+d.value||0),0))}</b><span>Won this month · ${won.length} deals</span></div><div class="kpi"><b class="${due.length?'late':''}">${due.length}</b><span>Tasks due or overdue</span></div><div class="kpi"><b>${hot.length}</b><span>Hot leads (score 60+)</span></div></div>
  <div class="grid2">${wonByMonth()}<div class="box"><h2>Open pipeline by business</h2>${byB.map(([b,v])=>`<div class="hb"><span>${esc(b)}</span><div class="tr"><div class="fl" style="width:${v/mx*100}%"></div></div><b>${money(v)}</b></div>`).join('')}</div>
  <div class="box"><h2>Open contacts by stage</h2>${byS.map(([s,n])=>`<div class="hb" style="--c:${s[2]}"><span>${s[1]}</span><div class="tr"><div class="fl" style="width:${n/ms*100}%"></div></div><b>${n}</b></div>`).join('')}</div>
  <div class="box"><h2>Due today and overdue</h2><div class="list">${due.slice(0,6).map(d=>`<div class="row">${who(d)}${nextTag(d)}</div>`).join('')||'<div class="note">You’re clear for today.</div>'}</div>${due.length>6?'<a href="#tasks" style="color:var(--acc);display:inline-block;margin-top:8px">All '+due.length+' tasks</a>':''}</div>
  <div class="box"><h2>Recent activity</h2><div class="feed">${feed.map(a=>`<div><b data-open="${esc(a.d.id)}" style="cursor:pointer">${esc(a.d.name)}</b><span>${esc(a.type?a.type+(a.out&&a.out!=='—'?' · '+a.out:'')+(a.text?': ':''):'')}${esc(a.text||'')}</span><time>${ago(a.at)}</time></div>`).join('')||'<div class="note">Activity you log on contacts shows up here.</div>'}</div></div></div>`;
}
function wonByMonth(){const n=new Date(),ms=[...Array(6)].map((_,i)=>{const x=new Date(n.getFullYear(),n.getMonth()-i,1);return x.getFullYear()+'-'+pad(x.getMonth()+1)});
  const rows=ms.map(m=>{const l=deals.filter(d=>d.stage==='won'&&(d.closedOn||'').startsWith(m));return[m,l.length,l.reduce((a,d)=>a+(+d.value||0),0)]}),mx=Math.max(1,...rows.map(r=>r[2]));
  return`<div class="box"><h2>Won by month</h2>${rows.map(([m,c,v])=>`<div class="hb" style="--c:#1f9d55"><span><a href="#people" data-wonm="${m}" style="color:inherit">${fmtM(m)}</a> · ${c}</span><div class="tr"><div class="fl" style="width:${v/mx*100}%"></div></div><b>${money(v)}</b></div>`).join('')}</div>`}
// ---------- ad data: read-only view of the leads the ad sync brings in. People with the 'ads' role see only this
// page; crm_ad_view() leaves out phone, email and deal details, and the database refuses them everything else.
const ROLES={admin:'Admin',member:'Member',ads:'Ad data only'};
let ads=[],adSync=null,adsErr='',adMonth='all',adSet='all',adStage='all';
const AD_ST=[['all','All',()=>true],['open','In progress',a=>!!a.stage&&isOpen(a)],['won','Won',a=>a.stage==='won'],['lost','Lost',a=>a.stage==='lost'],['bad','Bad lead',a=>a.stage==='bad']];
const num=n=>(+n).toLocaleString('en-IN'),pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
// "Came in from the ad <ad> · <ad set> · <platform>" or "Came in through the Facebook form <form> · <platform>"
function adOrigin(t){const p=String(t||'').replace(/^Came in (from the ad|through the Facebook form) /,'').split(' · '),isAd=/^Came in from the ad /.test(t||''),pl=p.length>1&&/^(Instagram|Facebook)$/.test(p.at(-1))?p.pop():'';return{ad:p[0]||'—',set:isAd&&p.length>1?p.slice(1).join(' · '):'—',plat:pl||'—'}}
async function loadAds(){try{const r=await q1(SB.rpc('crm_ad_view'));ads=(r?.leads||[]).map(a=>({...a,...adOrigin(a.origin)}));adSync=r?.sync||null;adsErr=''}catch(e){adsErr=e.message}}
function vAds(){const months=[...new Set(ads.map(a=>a.day.slice(0,7)))].sort().reverse(),sets=[...new Set(ads.map(a=>a.set))].sort();
  if(adMonth!=='all'&&!months.includes(adMonth))adMonth='all';if(adSet!=='all'&&!sets.includes(adSet))adSet='all';
  const l=ads.filter(a=>(adMonth==='all'||a.day.startsWith(adMonth))&&(adSet==='all'||a.set===adSet)),rep=x=>x.filter(a=>/repl/i.test(a.wa)).length,st=(x,k)=>x.filter(a=>a.stage===k).length;
  const opt=(v,t,c)=>`<option value="${esc(v)}" ${v===c?'selected':''}>${esc(t)}</option>`,by=k=>[...new Set(l.map(a=>a[k]))].map(n=>[n,l.filter(a=>a[k]===n)]).sort((a,b)=>b[1].length-a[1].length);
  const tbl=(title,k)=>`<div class="box" style="padding-bottom:0"><h2>${title}</h2><div style="overflow-x:auto;margin:-12px -16px 0"><table><thead><tr><th>Name</th><th class="n">Leads</th><th class="n">Replied</th><th class="n">Won</th><th class="n">Lost</th><th class="n">Bad</th></tr></thead><tbody>${by(k).map(([n,x])=>`<tr><td>${esc(n)}</td><td class="n">${x.length}</td><td class="n">${rep(x)}</td><td class="n">${st(x,'won')}</td><td class="n">${st(x,'lost')}</td><td class="n">${st(x,'bad')}</td></tr>`).join('')||'<tr><td colspan="6" class="mute">No leads yet.</td></tr>'}</tbody></table></div></div>`;
  const warn=adsErr?'Ad data could not be loaded: '+adsErr:adSync&&!adSync.ok?'The last automatic update had a problem, so the newest leads may be missing.':'';
  return(warn?`<div class="banner"><span>${esc(warn)}</span></div>`:'')+`<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><select id="ad_month" aria-label="Month" style="width:auto">${opt('all','All months',adMonth)}${months.map(m=>opt(m,fmtM(m),adMonth)).join('')}</select><select id="ad_set" aria-label="Ad set" style="width:auto;max-width:100%">${opt('all','All ad sets',adSet)}${sets.map(x=>opt(x,x,adSet)).join('')}</select><span class="note">${adSync?'Updates by itself every 10 minutes · last checked '+ago(Date.parse(adSync.at)):''}</span></div>
<div class="kpis"><div class="kpi"><b>${num(l.length)}</b><span>Leads</span></div><div class="kpi"><b>${rep(l)}</b><span>Replied on WhatsApp · ${pct(rep(l),l.length)}</span></div><div class="kpi"><b>${st(l,'won')}</b><span>Won · ${pct(st(l,'won'),l.length)}</span></div><div class="kpi"><b>${st(l,'lost')}</b><span>Lost · ${pct(st(l,'lost'),l.length)}</span></div><div class="kpi"><b>${st(l,'bad')}</b><span>Bad leads · ${pct(st(l,'bad'),l.length)}</span></div></div>
<div class="grid2" style="margin-bottom:18px">${tbl('By ad set','set')}${tbl('By ad','ad')}</div>
<div class="views" role="tablist" aria-label="Filter leads by result">${AD_ST.map(p=>`<button role="tab" aria-selected="${adStage===p[0]}" data-adst="${p[0]}">${p[1]}<em>${l.filter(p[2]).length}</em></button>`).join('')}</div>
<div class="box" style="padding-bottom:0"><h2>Leads</h2><div style="overflow-x:auto;margin:-12px -16px 0"><table><thead><tr><th>Date</th><th>Name</th><th>Ad</th><th>Ad set</th><th>Platform</th><th>Wants</th><th>Budget</th><th>Brand type</th><th>Stage</th><th>WhatsApp</th><th>Remarks</th></tr></thead><tbody>${l.filter(AD_ST.find(p=>p[0]===adStage)[2]).map(a=>`<tr><td style="white-space:nowrap">${esc(fmtY(a.day))}</td><td>${esc(a.name)}</td><td>${esc(a.ad)}</td><td>${esc(a.set)}</td><td>${esc(a.plat)}</td><td>${esc(a.service)}</td><td style="white-space:nowrap">${esc(a.budget)}</td><td>${esc(a.brand)}</td><td style="white-space:nowrap">${SM[a.stage]?stTag(a):'—'}</td><td>${esc(a.wa)}</td><td style="min-width:240px">${a.remarks.map(esc).join('<br>')}</td></tr>`).join('')||'<tr><td colspan="11" class="mute" style="padding:18px 16px">No ad leads here yet.</td></tr>'}</tbody></table></div></div>`}
function backupNag(){const lb=cfg.lastBackup;if(!deals.length||(lb&&Date.now()-lb<7*864e5))return'';const d=lb?Math.floor((Date.now()-lb)/864e5):0;return`<div class="banner"><span>${lb?'Your last backup download was '+d+' days ago.':'No backup downloaded yet.'}</span><button class="btn g s" data-act="backup">Download a backup</button></div>`}
function vBackup(){const adm=me?.role==='admin';return`<div class="box" style="max-width:860px"><h2>Download your data</h2><p>Everything is saved in Supabase, the same database At Buzz HQ uses, and the whole team sees changes as they happen. Download a copy whenever you like: a CSV to open in Excel or Google Sheets, or a full backup file you can restore from.</p><div style="display:flex;flex-wrap:wrap;gap:8px"><button class="btn" data-act="sheet">Download Excel / CSV</button><button class="btn g" data-act="backup">Download full backup (.json)</button></div><div class="status" id="dStat">${cfg.lastBackup?'Last full backup: '+esc(new Date(cfg.lastBackup).toLocaleString('en-IN')):'No full backup downloaded yet.'}</div></div>
<div class="box" style="max-width:860px;margin-top:16px"><h2>Restore from a backup</h2><p>${adm?'Choose a backup file downloaded from this CRM or from the Claude version. Contacts with the same ID are replaced; anything added since is kept.':'Only an admin can restore a backup.'}</p>${adm?'<input type="file" id="rFile" accept=".json,application/json">':''}<div class="status" id="rStat"></div></div>`}
function vSettings(){const adm=me?.role==='admin';
  const src={hq_admin:'Owner',added:'Added here'};
  const extra=new Map(access.map(a=>[a.email,a]));
  const rows=teamRows.map(t=>`<div class="row"><span><b>${esc(t.name)}</b> <span class="role ${t.role}">${ROLES[t.role]||'Member'}</span><br><span class="note">${esc(t.email)} · ${esc(src[t.source]||'')}</span></span>${!adm||t.email===me.email?(t.email===me.email?'<span class="note">You</span>':''):t.source==='hq_admin'?'<span class="note">Owner</span>':`<span style="display:flex;gap:6px;flex-wrap:wrap">${Object.keys(ROLES).filter(k=>k!==t.role).map(k=>`<button class="btn g s" data-uact="${k}" data-uid="${esc(t.email)}">${{admin:'Make admin',member:'Make member',ads:'Ad data only'}[k]}</button>`).join('')}${extra.has(t.email)?`<button class="btn d s" data-uact="remove" data-uid="${esc(t.email)}">Remove access</button>`:''}</span>`}</div>`).join('');
  const inTeam=new Set(teamRows.map(t=>t.email)),pick=staff.filter(s=>!inTeam.has(s.email));
  return`<div class="grid2"><div class="box"><h2>Who can use the CRM</h2><p>Only the people listed here can open the CRM. They sign in with their At Buzz HQ email and password.${adm?' Add someone below.':' Ask an admin to add someone.'}</p><div class="list">${rows||'<div class="note">Loading…</div>'}</div>${adm?`<div class="fg" style="margin-top:12px"><label>Give access to<select id="nu_email"><option value="">Choose a team member…</option>${pick.map(s=>`<option value="${esc(s.email)}">${esc(s.name)} · ${esc(s.dept||'')}</option>`).join('')}</select></label><label>Role<select id="nu_role"><option value="member">Member</option><option value="admin">Admin</option><option value="ads">Ad data only</option></select></label><span style="align-self:end"><button class="btn" data-act="adduser">Give access</button></span></div><p class="note" style="margin-top:8px">Members see every contact. “Ad data only” can look at the Ad data page and nothing else, without phone numbers or emails. Someone not in the list needs an At Buzz HQ login first.</p>`:''}</div>
<div class="box"><h2>Businesses in the ecosystem</h2><p>Every contact belongs to one of these.${adm?'':' Only an admin can change this list.'}</p><div class="list">${cfg.businesses.map((b,i)=>`<div class="row"><span>${esc(b)} <span class="note">· ${deals.filter(d=>d.business===b).length}</span></span>${adm?`<button class="btn g s" data-rmb="${i}">Remove</button>`:''}</div>`).join('')}</div>${adm?'<div style="display:flex;gap:8px;margin-top:12px"><input id="nb" placeholder="New business name"><button class="btn" data-act="addb">Add</button></div>':''}</div>
<div class="box"><h2>Other owners</h2><p>Names you can assign contacts to who don’t use the CRM, such as a partner agency. Everyone with access is an owner already.</p><div class="list">${cfg.owners.map((o,i)=>`<div class="row"><span>${esc(o)} <span class="note">· ${deals.filter(d=>d.owner===o).length}</span></span><button class="btn g s" data-rmo="${i}">Remove</button></div>`).join('')||'<div class="note">None yet.</div>'}</div><div style="display:flex;gap:8px;margin-top:12px"><input id="no" placeholder="Name"><button class="btn" data-act="addo">Add</button></div></div>
<div class="box"><h2>How the lead score works</h2><p>Stage sets the base (New lead 10, Contacted 25, Meeting 45, Proposal 60, Negotiation 75, Won 100, Lost and Bad lead 0). Activity in the last 7 days adds 10, a deal of ₹1,00,000 or more adds 10, and an overdue task takes off 15. Hot is 60 and up, Warm 35 to 59, Cold under 35.</p></div></div>`}
async function userAct(act,email){const t=teamRows.find(x=>x.email===email);if(!t)return;
  if(act==='remove'&&!await ask('Remove '+t.name+'’s extra CRM access?'+' They can no longer open the CRM. Their contacts stay.'))return;
  try{if(act==='remove')await q1(SB.from('crm_access').delete().eq('email',email));else await q1(SB.from('crm_access').upsert({email,role:act,active:true,added_by:me.name}));toast('Updated '+t.name+'.');await loadUsers(true);load()}catch(e){toast(e.message)}}
async function addUser(){const email=$('nu_email').value,role=$('nu_role').value;if(!email)return toast('Choose a team member.');const s=staff.find(x=>x.email===email);
  try{await q1(SB.from('crm_access').upsert({email,role,active:true,added_by:me.name}));toast((s?.name||email)+' can now use the CRM with their At Buzz HQ login.');await loadUsers(true);load()}catch(e){toast(e.message)}}

const TITLES={home:['Home','Your whole ecosystem at a glance'],people:['People','Every contact across all businesses'],companies:['Companies','Contacts grouped by brand'],deals:['Deals','Pipeline by stage'],tasks:['Tasks','Calls, emails and meetings to do'],ads:['Ad data','Leads from the At Buzz Lead Generation Campaign, pulled in automatically'],backup:['Backup & export','Download your data or restore a backup'],settings:['Businesses & team','Set up the ecosystem']};
let lim=100,limKey='',compKey='';
function render(){
  const k=[view,q,preset,JSON.stringify(F),sort.join()].join('|');if(k!==limKey){limKey=k;lim=PAGE}
  document.querySelectorAll('.nav').forEach(a=>a.classList.toggle('on',a.dataset.v===view));
  $('ttl').textContent=TITLES[view][0];$('tsub').textContent=TITLES[view][1];
  $('c_people').textContent=deals.length||'';$('c_comp').textContent=new Set(deals.map(d=>d.company).filter(Boolean)).size||'';
  const due=deals.filter(d=>isOpen(d)&&d.next&&d.next<=ymd()).length;$('c_tasks').textContent=due||'';
  $('dl_own').innerHTML=allOwners().map(o=>`<option value="${esc(o)}">`).join('');
  const comps=[...new Set(deals.map(d=>d.company).filter(Boolean))].sort(),ck=comps.join('\n');if(ck!==compKey){compKey=ck;$('dl_comp').innerHTML=comps.map(o=>`<option value="${esc(o)}">`).join('')}
  $('main').innerHTML=({home:vHome,people:vPeople,companies:vCompanies,deals:vDeals,tasks:vTasks,ads:vAds,backup:vBackup,settings:vSettings})[view]();
}

// ---------- record sheet
const opts=(el,l,v)=>{el.innerHTML=l.map(x=>Array.isArray(x)?`<option value="${esc(x[0])}">${esc(x[1])}</option>`:`<option>${esc(x)}</option>`).join('');if(v!=null)el.value=v};
const FIELDS=['name','title','company','phone','email','city','linkedin','website','value','owner','next','service','notes'];
function openRec(id,tab='d',pre={}){enrRes=null;dirty=false;
  const d=id?deals.find(x=>x.id===id):null;edit=d?{...d,log:[...(d.log||[])]}:{log:[]};
  opts($('f_biz'),cfg.businesses,d?d.business:(F.biz.length===1?F.biz[0]:cfg.businesses[0]));opts($('f_stage'),STAGES.map(s=>[s[0],s[1]]),d?.stage||pre.stage||'lead');opts($('f_source'),SOURCES,d?.source||'Referral');opts($('f_task'),TASKS,d?.task||'Call');
  for(const k of FIELDS)$('f_'+k).value=d?.[k]??'';$('f_won').value=d?.closedOn||'';$('f_tags').value=(d?.tags||[]).join(', ');
  head();drawEnr();$('r_del').hidden=!d;$('r_msg').textContent='';$('a_txt').value='';showTab(d?tab:'d');drawTl();drawOl();
  if(!$('rec').open)$('rec').showModal();if(!d)setTimeout(()=>$('f_name').focus(),50);
}
async function closeRec(){if(dirty&&!await ask('Discard your unsaved changes to this contact?'))return;dirty=false;$('rec').close()}
function head(){const d=edit,n=$('f_name').value||'New contact';$('r_name').textContent=n;$('r_av').textContent=ini(n);$('r_av').style.background=avc(n);
  $('r_sub').textContent=[$('f_title').value,$('f_company').value].filter(Boolean).join(' · ')||'Add a job title and company';
  const ph=$('f_phone').value.trim(),em=$('f_email').value.trim(),li=$('f_linkedin').value.trim(),wa=ph.replace(/\D/g,'');
  $('r_meta').innerHTML=(d.id?scoreTag({...d,stage:$('f_stage').value}):'')+bizTag($('f_biz').value)+($('f_owner').value?`<span class="tag">Owner: ${esc($('f_owner').value)}</span>`:'');
  $('r_qa').innerHTML=(ph?`<button type="button" class="btn g s" data-copy="${esc(ph)}">Copy phone</button>`:'')+(wa.length>=10?`<a class="btn g s" href="https://wa.me/${esc(wa.length===10?'91'+wa:wa)}">WhatsApp</a>`:'')+(em?`<button type="button" class="btn g s" data-copy="${esc(em)}">Copy email</button>`:'')+(li.startsWith('https://')?`<a class="btn g s" href="${esc(li)}">LinkedIn</a>`:'')+(d.id?`<span class="sp"></span><button type="button" class="btn g s" data-tab="a">Log activity</button><button type="button" class="btn g s" data-act="enrich">Enrich from Apollo</button>`:'');
  const isWon=$('f_stage').value==='won';$('l_won').hidden=!isWon;if(isWon&&!$('f_won').value)$('f_won').value=ymd();if(isWon&&$('f_won').value)$('r_meta').innerHTML+=`<span class="tag wonon">Won ${esc(fmtY($('f_won').value))}</span>`;
  const cur=$('f_stage').value,ci=STAGES.findIndex(s=>s[0]===cur);$('r_steps').innerHTML=STAGES.map((s,i)=>`<button type="button" data-step="${s[0]}" class="${s[0]==='lost'||s[0]==='bad'?'lost ':''}${s[0]===cur?'cur':(cur!=='lost'&&cur!=='bad'&&i<ci?'done':'')}" title="${s[1]}" aria-pressed="${s[0]===cur}">${s[1]}</button>`).join('')}
function showTab(t){$('t_d').hidden=t!=='d';$('t_a').hidden=t!=='a';$('t_o').hidden=t!=='o';document.querySelectorAll('.stabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t))}
function drawOl(){const h=edit.history||[];$('ol_ct').textContent=h.length||'';
  $('ol').innerHTML=h.slice().reverse().map((a,i)=>`<div><time>${esc(a.d||'Earlier')}${a.src?' · '+esc(a.src):''}</time><b>${i===0?'Latest':'Earlier'}</b>${a.t?' — '+esc(a.t):''}</div>`).join('')||'<div class="note">No old logs for this contact.</div>'}
function drawTl(){$('tl').innerHTML=(edit.log||[]).slice().reverse().map(a=>`<div><time>${esc(new Date(a.at).toLocaleString('en-IN'))}${a.by?' · '+esc(a.by):''}</time><b>${esc(a.type||'Update')}</b>${a.out&&a.out!=='—'?' · '+esc(a.out):''}${a.text?' — '+esc(a.text):''}</div>`).join('')||'<div class="note">No activity yet.</div>'}
const msg=t=>$('r_msg').textContent=t;
const errText=e=>e?.code&&e?.message?e.message:'Could not save. Check your connection and try again.';
async function save(){
  if(!db)return msg('The database is not connected.');const v=k=>$('f_'+k).value.trim();if(!v('name'))return msg('Add a name.');
  const prev=edit.stage,stage=$('f_stage').value;
  const data={name:v('name'),title:v('title'),company:v('company'),business:$('f_biz').value,phone:v('phone'),email:v('email'),city:v('city'),linkedin:v('linkedin'),website:v('website'),stage,value:+v('value')||0,owner:v('owner'),source:$('f_source').value,task:$('f_task').value,next:v('next'),service:v('service'),notes:v('notes'),tags:v('tags')?v('tags').split(',').map(s=>s.trim()).filter(Boolean):[],log:edit.log||[],...(edit.history?.length?{history:edit.history}:{}),...(edit.apollo?{apollo:edit.apollo}:{}),created:edit.created||Date.now(),updated:Date.now(),closedOn:stage==='won'?($('f_won').value||ymd()):''};
  if(edit.id&&prev!==stage)data.log=[...data.log,{at:Date.now(),type:'Stage',text:SM[prev||'lead'][1]+' → '+SM[stage][1]}];
  $('r_save').disabled=true;
  try{await(edit.id?db.collection('deals').doc(edit.id):db.collection('deals').doc()).set(data);if(data.owner&&!allOwners().includes(data.owner))await saveCfg({owners:[...cfg.owners,data.owner]});dirty=false;$('rec').close();toast(edit.id?'Saved '+data.name+'.':'Added '+data.name+'.')}catch(e){msg(errText(e))}finally{$('r_save').disabled=false}
}
async function patch(id,p,logEntry){const d=deals.find(x=>x.id===id);if(!d||!db)return;const u={...p,updated:Date.now()};if(logEntry)u.log=[...(d.log||[]),{at:Date.now(),...logEntry}];try{await db.collection('deals').doc(id).update(u)}catch(e){toast(errText(e))}}
async function setStage(id,s){const d=deals.find(x=>x.id===id);if(!d||(d.stage||'lead')===s)return;const prev={stage:d.stage||'lead',closedOn:d.closedOn||'',log:d.log||[]};await patch(id,{stage:s,closedOn:s==='won'?ymd():''},{type:'Stage',text:SM[prev.stage][1]+' → '+SM[s][1]});toast(d.name+' moved to '+SM[s][1]+'.',()=>db.collection('deals').doc(id).update({...prev,updated:Date.now()}))}
async function saveCfg(p){cfg={...cfg,...p};render();if(db)try{await db.doc('config/main').set(cfg)}catch(e){flash(errText(e))}}
const flash=t=>toast(t);
function ask(t){return new Promise(r=>{$('askP').textContent=t;$('ask').showModal();const done=v=>{$('ask').close();$('askYes').onclick=$('askNo').onclick=null;r(v)};$('askYes').onclick=()=>done(true);$('askNo').onclick=()=>done(false)})}
$('ask').addEventListener('cancel',e=>{e.preventDefault();$('askNo').click()});
async function bulk(field,val){if(!val)return;const ids=[...sel],prev=[];for(const id of ids){const d=deals.find(x=>x.id===id);if(!d)continue;prev.push([id,{[field]:d[field]??'',stage:d.stage||'lead',closedOn:d.closedOn||'',log:d.log||[]}]);const p={[field]:val};if(field==='stage'){p.closedOn=val==='won'?ymd():'';await patch(id,p,{type:'Stage',text:SM[d.stage||'lead'][1]+' → '+SM[val][1]})}else await patch(id,p)}sel.clear();render();toast('Updated '+prev.length+' contacts.',async()=>{for(const[id,p]of prev)await db.collection('deals').doc(id).update({...p,updated:Date.now()})})}

// ---------- Apollo enrichment
const APOLLO='Apollo.io',FREE=/@(gmail|yahoo|hotmail|outlook|icloud|rediffmail|live|proton|protonmail|ymail|aol)\./i;
const domainOf=d=>{const w=String(d.website||'').trim().replace(/^https?:\/\//,'').replace(/^www\./,'').split(/[\/?#]/)[0];if(w.includes('.'))return w.toLowerCase();const e=String(d.email||'');return e.includes('@')&&!FREE.test(e)?e.split('@')[1].toLowerCase():''};
function apolloErr(e){return e?.code&&e?.message?e.message:'Apollo didn’t answer. If it went through, a credit may have been used.'}
function input(d){const i={};if(d.name)i.name=d.name;if(d.company)i.organization_name=d.company;if(d.email)i.email=d.email;const li=String(d.linkedin||'');if(li.startsWith('https://')&&li.includes('linkedin.com'))i.linkedin_url=li;const dm=domainOf(d);if(dm)i.domain=dm;return i}
function parse(p){if(!p||typeof p!=='object')return null;const x=p.person||p.match||(Array.isArray(p.matches)?p.matches[0]:null)||(p.first_name||p.name?p:null);if(!x)return null;const o=x.organization||{};const city=[x.city,x.state,x.country].filter(Boolean).join(', ');
  return{id:x.id||'',name:x.name||[x.first_name,x.last_name].filter(Boolean).join(' '),title:x.title||'',headline:x.headline||'',email:x.email&&!/not_unlocked|email_not/i.test(x.email)?x.email:'',linkedin:x.linkedin_url||'',city:x.city||'',location:city,company:o.name||x.organization_name||'',website:o.primary_domain||o.website_url||'',industry:o.industry||'',employees:o.estimated_num_employees||'',companyLinkedin:o.linkedin_url||'',seniority:x.seniority||''}}
const creditsLine=p=>{const c=p?.mcp_credits;if(!c||typeof c!=='object')return'';const b=c.balance_after??c.balance_before;const sp=c.spent?.credits??c.spent?.amount??(typeof c.spent==='number'?c.spent:null);return[sp!=null?'Credits used: '+sp:'',b!=null?'Balance: '+Number(b).toLocaleString('en-IN'):''].filter(Boolean).join(' · ')};
let enrRes=null;
function drawEnr(note){const el=$('enr');if(!edit?.id){el.innerHTML='';return}const a=edit.apollo;
  if(enrRes){const cur={title:$('f_title').value,email:$('f_email').value,linkedin:$('f_linkedin').value,city:$('f_city').value,company:$('f_company').value,website:$('f_website').value};
    const rows=['title','email','linkedin','city','company','website'].filter(k=>enrRes[k]&&enrRes[k]!==cur[k]);
    el.innerHTML=`<div class="enr"><h3>Apollo found ${esc(enrRes.name||'a match')}</h3>${rows.length?`<p class="note">Tick what to copy into this contact. Fields you’ve left empty are ticked already.</p>${rows.map(k=>`<label class="ck"><input type="checkbox" data-ef="${k}" ${cur[k]?'':'checked'}><span><b>${esc(k[0].toUpperCase()+k.slice(1))}:</b> ${esc(enrRes[k])}${cur[k]?` <s>${esc(cur[k])}</s>`:''}</span></label>`).join('')}`:'<p class="note">Everything Apollo has already matches this contact.</p>'}<dl>${[['Headline',enrRes.headline],['Seniority',enrRes.seniority],['Industry',enrRes.industry],['Employees',enrRes.employees],['Location',enrRes.location]].filter(r=>r[1]).map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>${note?`<p class="note">${esc(note)}</p>`:''}<div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="btn s" data-act="applyenr">Apply and save</button><button type="button" class="btn g s" data-act="dropenr">Discard</button></div></div>`;return}
  el.innerHTML=a?`<div class="enr"><h3>Apollo data <span class="note">${esc(new Date(a.at).toLocaleDateString('en-IN'))}</span></h3><dl>${[['Headline',a.headline],['Seniority',a.seniority],['Industry',a.industry],['Employees',a.employees],['Location',a.location]].filter(r=>r[1]).map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>${note?`<p class="note">${esc(note)}</p>`:''}</div>`:note?`<div class="enr"><p class="note" style="margin:0">${esc(note)}</p></div>`:''}
async function enrichOne(){
  if(!edit?.id)return;const d={...edit,...Object.fromEntries(FIELDS.map(k=>[k,$('f_'+k).value.trim()]))};
  if(!d.email&&!d.linkedin&&!d.company&&!domainOf(d))return drawEnr('Add an email, LinkedIn URL, company or website first so Apollo can find the right person.');
  if(!await ask('Enriching '+d.name+' will use 1 credit (no charge if not found). Do you want to proceed?'))return;
  if(!mcp)return drawEnr(apolloErr());drawEnr('Asking Apollo…');
  try{const r=await mcp.callTool(APOLLO,'apollo_people_match',input(d),{cache:false});const x=parse(r.payload),cl=creditsLine(r.payload);
    if(!x){enrRes=null;edit.apollo={...(edit.apollo||{}),at:Date.now(),miss:true};return drawEnr('Apollo found no match, so no credit was charged.'+(cl?' '+cl:''))}
    enrRes=x;edit.apollo={id:x.id,at:Date.now(),headline:x.headline,seniority:x.seniority,industry:x.industry,employees:x.employees,location:x.location,companyLinkedin:x.companyLinkedin};drawEnr(cl);
  }catch(e){drawEnr(apolloErr(e))}}
function applyEnr(){document.querySelectorAll('[data-ef]').forEach(c=>{if(c.checked)$('f_'+c.dataset.ef).value=enrRes[c.dataset.ef]});edit.log=[...(edit.log||[]),{at:Date.now(),type:'Enriched',text:'Updated from Apollo'}];enrRes=null;head();drawEnr();save()}
async function bulkEnrich(){const ids=[...sel];if(!ids.length)return;
  if(!await ask('Enriching '+ids.length+' contacts will cost up to '+ids.length+' credits (no charge for anyone not found). Only empty fields get filled in. Proceed?'))return;
  if(!mcp)return flash(apolloErr());let ok=0,miss=0,cl='';
  for(const [i,id] of ids.entries()){const d=deals.find(x=>x.id===id);if(!d)continue;flash('Enriching '+(i+1)+' of '+ids.length+'…');
    try{const r=await mcp.callTool(APOLLO,'apollo_people_match',input(d),{cache:false});const x=parse(r.payload);cl=creditsLine(r.payload)||cl;
      if(!x){miss++;continue}const p={apollo:{id:x.id,at:Date.now(),headline:x.headline,seniority:x.seniority,industry:x.industry,employees:x.employees,location:x.location,companyLinkedin:x.companyLinkedin}};
      for(const k of['title','email','linkedin','city','company','website'])if(x[k]&&!d[k])p[k]=x[k];await patch(id,p,{type:'Enriched',text:'Updated from Apollo'});ok++}
    catch(e){flash(apolloErr(e)+' Stopped after '+ok+'.');sel.clear();return render()}}
  sel.clear();render();flash('Apollo: '+ok+' enriched, '+miss+' not found.'+(cl?' '+cl:''))}

// ---------- CSV import
const MAP={name:['name','full name','contact','contact name','client name','person'],first:['first name','firstname'],last:['last name','lastname','surname'],phone:['phone','mobile','phone number','mobile number','contact number','number','whatsapp','cell'],email:['email','e-mail','email id','mail','email address'],company:['company','brand','organisation','organization','client','company name','business name'],title:['title','designation','job title','role','position'],city:['city','location','place'],value:['value','deal value','amount','budget','deal size'],stage:['stage','status'],source:['source','lead source'],notes:['notes','note','remarks','comments'],service:['service','requirement','services','interest'],business:['business','vertical','division'],owner:['owner','assigned to','sales person','salesperson'],linkedin:['linkedin','linkedin url','linkedin profile'],website:['website','site','domain','url']};
function parseCSV(t){const del=(t.split('\n')[0].match(/\t/g)||[]).length>(t.split('\n')[0].match(/,/g)||[]).length?'\t':',';const rows=[];let r=[],f='',qd=false;for(let i=0;i<t.length;i++){const c=t[i];if(qd){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else qd=false}else f+=c}else if(c==='"'&&f==='')qd=true;else if(c===del){r.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;r.push(f);if(r.some(x=>x.trim()))rows.push(r);r=[];f=''}else f+=c}r.push(f);if(r.some(x=>x.trim()))rows.push(r);return rows}
let impRows=[];
function impParse(){const rows=parseCSV($('impTxt').value);impRows=[];if(rows.length<2){$('impPrev').textContent=rows.length?'Add at least one row under the headings.':'';$('impGo').disabled=true;return}
  const h=rows[0].map(x=>x.trim().toLowerCase()),col={};for(const[k,syn]of Object.entries(MAP)){const i=h.findIndex(x=>syn.includes(x));if(i>=0)col[k]=i}
  if(col.name==null&&col.first==null){$('impPrev').textContent='No Name column found. Add a heading called Name (or First name).';$('impPrev').className='status err';$('impGo').disabled=true;return}
  const g=(r,k)=>col[k]!=null?String(r[col[k]]??'').trim():'';const em=new Set(deals.map(d=>(d.email||'').toLowerCase()).filter(Boolean)),ph=new Set(deals.map(d=>String(d.phone||'').replace(/\D/g,'').slice(-10)).filter(x=>x.length>=8));let dup=0;
  for(const r of rows.slice(1)){const name=g(r,'name')||[g(r,'first'),g(r,'last')].filter(Boolean).join(' ');if(!name)continue;const o={name};for(const k of['phone','email','company','title','city','source','notes','service','owner','linkedin','website'])if(g(r,k))o[k]=g(r,k);
    const st=g(r,'stage').toLowerCase(),sm=STAGES.find(s=>s[0]===st||s[1].toLowerCase()===st);o.stage=sm?sm[0]:'lead';o.value=+g(r,'value').replace(/[^\d.]/g,'')||0;const b=g(r,'business');o.business=cfg.businesses.find(x=>x.toLowerCase()===b.toLowerCase())||'';
    o.dup=(o.email&&em.has(o.email.toLowerCase()))||(o.phone&&ph.has(o.phone.replace(/\D/g,'').slice(-10)));if(o.dup)dup++;impRows.push(o)}
  const n=impRows.length-($('impDup').checked?dup:0);$('impPrev').className='status';$('impPrev').textContent=`${impRows.length} rows found. Matched columns: ${Object.keys(col).join(', ')}.${dup?' '+dup+' already in the CRM'+($('impDup').checked?' will be skipped.':'.'):''} ${n} will be added.`;$('impGo').disabled=!n}
function openImp(){opts($('impBiz'),cfg.businesses,F.biz.length===1?F.biz[0]:cfg.businesses[0]);$('impTxt').value='';$('impFile').value='';$('impPrev').textContent='';$('impGo').disabled=true;$('imp').showModal()}
async function runImp(){if(!db)return;const list=impRows.filter(r=>!(r.dup&&$('impDup').checked)),own=$('impOwn').value.trim(),biz=$('impBiz').value;$('impGo').disabled=true;$('impPrev').className='status';$('impPrev').textContent='Importing '+list.length+' contacts…';
  try{const now=Date.now(),rows=list.map(({dup,...o})=>({data:{...o,business:o.business||biz,owner:o.owner||own,task:'Call',next:'',tags:[],log:[{at:now,type:'Imported',text:'Added by CSV import',by:me?.name||''}],created:now,updated:now,closedOn:o.stage==='won'?ymd():''}}));
    for(let i=0;i<rows.length;i+=500)await q1(SB.from('crm_deals').insert(rows.slice(i,i+500)));
    if(own&&!allOwners().includes(own))await saveCfg({owners:[...cfg.owners,own]});$('imp').close();toast('Imported '+rows.length+' contacts.');load()}catch(e){$('impPrev').textContent=e.message;$('impPrev').className='status err';$('impGo').disabled=false}}
$('impTxt').addEventListener('input',impParse);$('impDup').addEventListener('change',impParse);
$('impFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;$('impTxt').value=await f.text();impParse()});

// ---------- backups and exports (downloads)
function stat(id,t,c){const el=$(id);if(el){el.textContent=t;el.className='status '+(c||'')}else flash(t)}
const cell=v=>{v=String(v??'');if(/^[=@\t\r]/.test(v)||(/^[+-]/.test(v)&&!/^[+-][\d\s().-]*$/.test(v)))v="'"+v;return/[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function exportCSV(){const l=sel.size?deals.filter(d=>sel.has(d.id)):view==='backup'?deals:filtered();
  const cols=['name','title','company','business','stage','value','owner','phone','email','city','linkedin','website','source','task','next','service','tags','notes','closedOn'];
  const rows=[['Name','Job title','Company','Business','Stage','Value (INR)','Owner','Phone','Email','City','LinkedIn','Website','Source','Next task','Task due','Service','Tags','Notes','Won on','Lead score'],...l.map(d=>[...cols.map(c=>c==='stage'?SM[d.stage||'lead'][1]:c==='tags'?(d.tags||[]).join('; '):d[c]),score(d)])];
  download('Atraski CRM '+stamp()+'.csv','﻿'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');stat('dStat','Downloaded '+l.length+' contacts as a CSV file. It opens in Excel and Google Sheets.','ok')}
async function backup(){download('Atraski CRM backup '+stamp()+'.json',JSON.stringify({app:'Atraski Group CRM',version:3,savedAt:new Date().toISOString(),config:cfg,deals}),'application/json');await saveCfg({lastBackup:Date.now()});stat('dStat','Downloaded a full backup of '+deals.length+' contacts. Keep it somewhere safe, such as Google Drive.','ok')}
function findB(t){try{const j=JSON.parse(t);return j&&Array.isArray(j.deals)?j:null}catch{return null}}
async function restoreFile(f){if(!f)return;const data=findB(await f.text());if(!data)return stat('rStat','That file isn’t a CRM backup this page can read.','err');
  if(!await ask('Write '+data.deals.length+' contacts from this backup into the CRM? Contacts with the same ID will be replaced.'))return stat('rStat','Restore cancelled.');
  const ok=/^[A-Za-z0-9_-]{1,64}$/,rows=data.deals.filter(d=>d&&typeof d==='object'&&String(d.name||'').trim()).map(d=>{const{id,...rest}=d;const r={data:rest};if(typeof id==='string'&&ok.test(id))r.id=id;return r});
  let n=0;try{const withId=rows.filter(r=>r.id),noId=rows.filter(r=>!r.id);for(let i=0;i<withId.length;i+=500){await q1(SB.from('crm_deals').upsert(withId.slice(i,i+500)));n+=withId.slice(i,i+500).length;stat('rStat','Restored '+n+' of '+rows.length+'…')}
    for(let i=0;i<noId.length;i+=500){await q1(SB.from('crm_deals').insert(noId.slice(i,i+500)));n+=noId.slice(i,i+500).length}
    if(data.config&&Array.isArray(data.config.businesses))await saveCfg({businesses:[...new Set([...cfg.businesses,...data.config.businesses.map(String)])],owners:[...new Set([...cfg.owners,...(data.config.owners||[]).map(String)])]});
    toast('Restored '+n+' contacts.');load()}catch(e){stat('rStat',e.message+' Restored '+n+' before stopping.','err')}}

// ---------- events
document.addEventListener('click',async e=>{
  if(menuOpen&&!e.target.closest('#me')){menuOpen=false;drawMe()}
  const t=e.target.closest('[data-act],[data-open],[data-done],[data-snooze],[data-uact],[data-rmb],[data-rmo],[data-sort],[data-co],[data-copy],[data-tab],[data-step],[data-wonm],[data-preset],[data-adst],[data-unf],[data-addstage]');
  if(!t){const r=e.target.closest('tr[data-row]');if(r&&!e.target.closest('input,select,a,button,label'))openRec(r.dataset.row);return}const a=t.dataset;
  if(a.copy){e.preventDefault();try{await navigator.clipboard.writeText(a.copy);t.textContent='Copied'}catch{t.textContent=a.copy}return}
  if(a.tab){showTab(a.tab);return}
  if(a.step){$('f_stage').value=a.step;dirty=true;head();return}
  if(a.wonm){for(const k in F)F[k]=[];F.won=[a.wonm];preset='won';view='people';location.hash='people';return render()}
  if(a.adst){adStage=a.adst;return render()}
  if(a.preset){preset=a.preset;sel.clear();return render()}
  if(a.unf){F[a.unf]=F[a.unf].filter(x=>x!==a.v);return render()}
  if(a.addstage){return openRec(null,'d',{stage:a.addstage})}
  if(a.open!=null&&!t.closest('dialog'))return openRec(a.open);
  if(a.co!=null){q=a.co;$('srch').value=q;if(view==='people'){e.preventDefault();render()}return}
  if(a.sort){sort=[a.sort,sort[0]===a.sort&&sort[1]==='desc'?'asc':'desc'];render();return}
  if(a.done){const d=deals.find(x=>x.id===a.done);return patch(a.done,{next:''},{type:d?.task||'Task',text:'Done'})}
  if(a.snooze){const d=deals.find(x=>x.id===a.snooze);if(!d)return;const[y,m,dd]=d.next.split('-').map(Number),n=new Date(y,m-1,dd+3);return patch(a.snooze,{next:ymd(n)})}
  if(a.uact)return userAct(a.uact,a.uid);
  if(a.rmb){const b=cfg.businesses[+a.rmb],n=deals.filter(d=>d.business===b).length;if(await ask('Remove '+b+' from the list?'+(n?' Its '+n+' contacts stay saved but drop out of the filters.':'')))saveCfg({businesses:cfg.businesses.filter(x=>x!==b)});return}
  if(a.rmo){saveCfg({owners:cfg.owners.filter((_,i)=>i!==+a.rmo)});return}
  switch(a.act){
    case'new':return openRec(null);
    case'enrich':return enrichOne();case'applyenr':return applyEnr();case'dropenr':enrRes=null;return drawEnr();case'bulkenrich':return bulkEnrich();
    case'clearf':for(const k in F)F[k]=[];return render();
    case'reset':for(const k in F)F[k]=[];preset='all';q='';$('srch').value='';return render();
    case'unsel':sel.clear();return render();
    case'import':return openImp();case'impclose':return $('imp').close();case'impgo':return runImp();
    case'togf':showF=!showF;return render();
    case'more':lim+=PAGE;return render();
    case'moreall':lim=1e9;return render();
    case'backup':return backup();case'sheet':return exportCSV();case'adduser':return addUser();
    case'menu':menuOpen=!menuOpen;return drawMe();
    case'pwd':menuOpen=false;drawMe();$('p_new').value='';$('p_msg').textContent='';return $('pwd').showModal();
    case'logout':menuOpen=false;me=null;if(live)SB.removeChannel(live);await SB.auth.signOut().catch(()=>{});db=mcp=null;deals=[];users=[];ads=[];adSync=null;loaded=false;byId.clear();history.replaceState(null,'',location.pathname);return showAuth('login','You’re signed out.');
    case'addb':{const v=$('nb').value.trim();if(v&&!cfg.businesses.includes(v))saveCfg({businesses:[...cfg.businesses,v]});return}
    case'addo':{const v=$('no').value.trim();if(v&&!cfg.owners.includes(v))saveCfg({owners:[...cfg.owners,v]});return}
    case'bulkdel':{const ids=[...sel];if(!await ask('Delete '+ids.length+' contacts?'))return;const gone=[];for(const id of ids){const d=deals.find(x=>x.id===id);try{await db.collection('deals').doc(id).delete();if(d)gone.push(d)}catch(er){toast(errText(er));break}}sel.clear();render();toast('Deleted '+gone.length+' contacts.',async()=>{for(const d of gone)await db.collection('deals').doc(d.id).set(strip(d))});return}
  }
});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='ad_month'){adMonth=t.value;return render()}
  if(t.id==='ad_set'){adSet=t.value;return render()}
  if(t.id==='rFile'){restoreFile(t.files[0]);return}
  if(t.dataset.f){const k=t.dataset.f;F[k]=t.checked?[...F[k],t.value]:F[k].filter(x=>x!==t.value);render();return}
  if(t.dataset.pick){t.checked?sel.add(t.dataset.pick):sel.delete(t.dataset.pick);render();return}
  if(t.dataset.act==='all'){const l=filtered();if(t.checked)l.forEach(d=>sel.add(d.id));else sel.clear();render();return}
  if(t.dataset.bulk)bulk(t.dataset.bulk,t.value);
  if(t.dataset.stageOf)setStage(t.dataset.stageOf,t.value);
});
let srchT=null;$('srch').addEventListener('input',e=>{clearTimeout(srchT);srchT=setTimeout(()=>{q=e.target.value;render()},120)});
['f_name','f_title','f_company','f_phone','f_email','f_linkedin','f_owner'].forEach(id=>$(id).addEventListener('input',head));$('f_biz').addEventListener('change',head);$('f_stage').addEventListener('change',head);$('f_won').addEventListener('change',head);
document.addEventListener('dragstart',e=>{const c=e.target.closest?.('.card');if(c)e.dataTransfer.setData('text/plain',c.dataset.open)});
document.addEventListener('dragover',e=>{const c=e.target.closest?.('.col');if(c){e.preventDefault();c.classList.add('over')}});
document.addEventListener('dragleave',e=>{const c=e.target.closest?.('.col');if(c&&!c.contains(e.relatedTarget))c.classList.remove('over')});
document.addEventListener('drop',e=>{const c=e.target.closest?.('.col');if(!c)return;e.preventDefault();c.classList.remove('over');setStage(e.dataTransfer.getData('text/plain'),c.dataset.stage)});
$('frm').addEventListener('submit',e=>{e.preventDefault();save()});
$('r_x').onclick=closeRec;$('rec').addEventListener('cancel',e=>{e.preventDefault();closeRec()});
$('frm').addEventListener('input',()=>{dirty=true});$('frm').addEventListener('change',()=>{dirty=true});
document.addEventListener('toggle',e=>{const g=e.target.dataset?.g;if(g)e.target.open?openG.add(g):openG.delete(g)},true);
document.addEventListener('keydown',e=>{if($('rec').open&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();save();return}
  if(document.querySelector('dialog[open]')||e.target.closest('input,textarea,select')||e.metaKey||e.ctrlKey||e.altKey||me?.role==='ads')return;
  if(e.key==='/'){e.preventDefault();$('srch').focus()}else if(e.key==='n'||e.key==='N'){e.preventDefault();openRec(null)}});
$('a_add').onclick=()=>{const txt=$('a_txt').value.trim();edit.log=[...(edit.log||[]),{at:Date.now(),type:$('a_type').value,out:$('a_out').value,text:txt,by:me?.name||''}];$('a_txt').value='';drawTl();msg('Added. Save to keep it.')};
$('r_del').onclick=async()=>{if(!edit.id||!db)return;if(!await ask('Delete '+edit.name+'?'))return;const d=deals.find(x=>x.id===edit.id);try{await db.collection('deals').doc(edit.id).delete();dirty=false;$('rec').close();if(d)toast('Deleted '+d.name+'.',()=>db.collection('deals').doc(d.id).set(strip(d)))}catch(e){msg(errText(e))}};
const route=()=>{const h=location.hash.slice(1);view=me?.role==='ads'?'ads':TITLES[h]?h:'people';if(view==='settings'&&me?.role==='admin')loadUsers();render()};addEventListener('hashchange',route);route();

// ---------- Supabase connection (same project and logins as At Buzz HQ)
const SB=supabase.createClient(window.CRM_CONFIG.url,window.CRM_CONFIG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const ERR={'42501':'You don’t have permission to do that.','23514':'That contact is missing a name or is too large to save.','PGRST301':'Your session ended. Sign in again.'};
function fail(error){const e=new Error(ERR[error?.code]||error?.message||'Something went wrong.');e.code=error?.code||'error';if(/JWT|session/i.test(error?.message||'')&&me){me=null;showAuth('login','Your session ended. Sign in again.')}throw e}
const q1=async p=>{let r;try{r=await p}catch(x){const e=new Error('You seem to be offline. Check your connection and try again.');e.code='offline';throw e}if(r.error)fail(r.error);return r.data};
let syncT=null,needIds=false;const sync=ids=>{if(ids===true)needIds=true;clearTimeout(syncT);syncT=setTimeout(load,150)};
const clip=d=>{const{id,...rest}=d;return rest};
const dealApi=id=>({
  set:async d=>{await q1(id?SB.from('crm_deals').upsert({id,data:clip(d)}):SB.from('crm_deals').insert({data:clip(d)}));sync()},
  update:async p=>{const cur=deals.find(x=>x.id===id);if(!cur){const e=new Error('That contact no longer exists.');e.code='not_found';throw e}await q1(SB.from('crm_deals').update({data:{...clip(cur),...p}}).eq('id',id));sync()},
  delete:async()=>{await q1(SB.from('crm_deals').delete().eq('id',id));byId.delete(id);deals=[...byId.values()];sync()}});
const DB={collection:()=>({doc:id=>dealApi(id)}),doc:()=>({set:async c=>{await q1(SB.from('crm_config').update({data:{businesses:c.businesses,owners:c.owners,lastBackup:c.lastBackup||0}}).eq('id','main'));sync()}})};
const MCP={callTool:async(_s,_t,input)=>{const{data,error}=await SB.functions.invoke('crm-apollo',{body:{input}});
  if(error){let j=null;try{j=await error.context.json()}catch{}const e=new Error(j?.error||'Apollo didn’t answer. If it went through, a credit may have been used.');e.code=j?.code||'apollo_error';throw e}return{payload:data.payload}}};
// Contacts are kept in memory. The first load fetches every page at once; after that only rows changed
// since the last fetch are downloaded (updated_at is set by the crm_touch trigger). Deletions come from
// the live feed, or from a light check of IDs when the tab comes back into view.
const byId=new Map();let maxTs='',loading=null;
const put=rows=>{for(const r of rows){byId.set(r.id,{...r.data,id:r.id});if(r.updated_at>maxTs)maxTs=r.updated_at}};
// fetches as many pages at once as there were contacts last time (plus one), then any further pages
async function pages(cols){const pg=f=>q1(SB.from('crm_deals').select(cols).order('id').range(f,f+999));
  const k=Math.ceil((+localStorage.getItem('crm_n')||0)/1000)+1,out=(await Promise.all([...Array(k)].map((_,i)=>pg(i*1000)))).flat();
  for(let f=k*1000;out.length===f;f+=1000)out.push(...await pg(f));
  try{localStorage.setItem('crm_n',String(out.length))}catch{}return out}
// looks back 2 minutes before the newest change seen, so a save that committed late is not missed
async function delta(){let since=new Date((Date.parse(maxTs)||0)-120000).toISOString();for(;;){const rows=await q1(SB.from('crm_deals').select('id,data,updated_at').gt('updated_at',since).order('updated_at').limit(1000));put(rows);if(rows.length<1000)return;since=rows.at(-1).updated_at}}
async function idCheck(){const ids=(await pages('id')).map(r=>r.id),have=new Set(ids);
  for(const id of[...byId.keys()])if(!have.has(id))byId.delete(id);
  const miss=ids.filter(id=>!byId.has(id));for(let i=0;i<miss.length;i+=200)put(await q1(SB.from('crm_deals').select('id,data,updated_at').in('id',miss.slice(i,i+200))))}
async function meta(){const[conf,tm]=await Promise.all([q1(SB.from('crm_config').select('data').eq('id','main').maybeSingle()),q1(SB.rpc('crm_team'))]);
  const c=conf?.data||{};cfg={businesses:Array.isArray(c.businesses)&&c.businesses.length?c.businesses.map(String):DEF_BIZ,owners:Array.isArray(c.owners)?c.owners.map(String):[],lastBackup:+c.lastBackup||0};
  teamRows=tm||[];team=teamRows.filter(t=>t.role!=='ads').map(t=>t.name)}
async function load(){if(!me)return;if(loading){sync();return loading}loading=(async()=>{try{
    if(me.role==='ads'){await loadAds();loaded=true;connecting=false;setSync(adsErr?'Could not load data':'Live · synced');return render()}
    if(!loaded){byId.clear();maxTs='';const[rows]=await Promise.all([pages('id,data,updated_at'),meta(),loadAds()]);put(rows);needIds=false}
    else{const chk=needIds;needIds=false;await Promise.all([delta(),meta(),loadAds()]);if(chk)await idCheck()}
    deals=[...byId.values()];loaded=true;connecting=false;setSync('Live · synced');if(view==='settings'&&me.role==='admin')await loadUsers(true);render()}
  catch(e){connecting=false;setSync(e.code==='offline'?'Offline · retrying':'Could not load data');render()}
  finally{loading=null}})();return loading}
async function loadUsers(quiet){try{[access,staff]=await Promise.all([q1(SB.from('crm_access').select('*').order('email')),q1(SB.rpc('crm_staff'))])}catch{}if(!quiet)render()}
let live=null;function listen(){if(live)SB.removeChannel(live);live=SB.channel('crm-live').on('postgres_changes',{event:'*',schema:'public',table:'crm_deals'},p=>{if(p.eventType==='DELETE'&&p.old?.id&&byId.delete(p.old.id)){deals=[...byId.values()];render()}else sync()}).on('postgres_changes',{event:'*',schema:'public',table:'crm_config'},sync).on('postgres_changes',{event:'*',schema:'public',table:'crm_access'},sync).subscribe(s=>{if(s==='SUBSCRIBED')setSync('Live · synced');else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT')setSync('Reconnecting…')})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me)sync(true)});
setInterval(()=>{if(me&&!document.hidden)sync(true)},120000);

// ---------- sign in (At Buzz HQ logins)
let authMode='login',menuOpen=false;
function showAuth(mode,note=''){authMode=mode;$('app').hidden=true;$('auth').hidden=false;for(const d of document.querySelectorAll('dialog[open]'))d.close();
  const M={login:['Sign in','Use the same email and password as At Buzz HQ.','Sign in'],forgot:['Reset your password','We’ll email you a link to choose a new password.','Email me a reset link'],change:['Choose a new password','Pick a password of at least 8 characters.','Save password'],denied:['No CRM access yet','Your login works, but the CRM isn’t turned on for you. Ask Anish to add you under Businesses & team.','Sign out']}[mode];
  $('authT').textContent=M[0];$('authP').textContent=note||M[1];$('authGo').textContent=M[2];
  $('l_email').hidden=!(mode==='login'||mode==='forgot');$('l_pw').hidden=mode!=='login';$('l_pw2').hidden=mode!=='change';$('authAlt').hidden=!(mode==='login'||mode==='forgot');
  $('authAlt').textContent=mode==='forgot'?'Back to sign in':'Forgot password?';
  $('authMsg').textContent='';$('authMsg').className='status';setTimeout(()=>(mode==='change'?$('u_pw2'):$('u_email')).focus(),30)}
$('authAlt').onclick=()=>showAuth(authMode==='forgot'?'login':'forgot');
$('authF').addEventListener('submit',async e=>{e.preventDefault();const go=$('authGo'),m=$('authMsg');go.disabled=true;m.textContent='';m.className='status';
  try{
    if(authMode==='login'){const email=$('u_email').value.trim();if(!email||!$('u_pw').value)throw new Error('Enter your email and password.');
      const{error}=await SB.auth.signInWithPassword({email,password:$('u_pw').value});if(error)throw new Error(/invalid/i.test(error.message)?'That email and password don’t match.':error.message);$('u_pw').value='';await boot()}
    else if(authMode==='forgot'){const email=$('u_email').value.trim();if(!email)throw new Error('Enter your email.');const{error}=await SB.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error;m.textContent='If that email has a login, a reset link is on its way.';m.className='status ok'}
    else if(authMode==='change'){const pw=$('u_pw2').value;if(pw.length<8)throw new Error('Use at least 8 characters.');const{error}=await SB.auth.updateUser({password:pw});if(error)throw error;$('u_pw2').value='';toast('Password saved.');await boot()}
    else{await SB.auth.signOut();showAuth('login')}}
  catch(er){m.textContent=er.message;m.className='status err'}finally{go.disabled=false}});
function enter(u){me=u;$('auth').hidden=true;$('app').hidden=false;db=DB;mcp=MCP;drawMe();connecting=true;setSync('Connecting…');document.body.classList.toggle('adsonly',u.role==='ads');route();load();if(u.role!=='ads')listen()}
function drawMe(){if(!me)return;$('me').innerHTML=`<button data-act="menu" aria-expanded="${menuOpen}" aria-haspopup="true"><span class="av">${esc(ini(me.name))}</span><span class="hide-s">${esc(me.name.split(' ')[0])}</span></button>${menuOpen?`<div class="menu"><small>${esc(me.email)} · ${ROLES[me.role]||'Member'}</small><button data-act="pwd">Change password</button><button data-act="logout">Sign out</button></div>`:''}`}
$('pwdF').addEventListener('submit',async e=>{e.preventDefault();const pw=$('p_new').value;if(pw.length<8){$('p_msg').textContent='Use at least 8 characters.';$('p_msg').className='status err';return}
  const{error}=await SB.auth.updateUser({password:pw});if(error){$('p_msg').textContent=error.message;$('p_msg').className='status err';return}$('pwd').close();toast('Password changed. It works in At Buzz HQ too.')});
$('p_no').onclick=()=>$('pwd').close();$('infoOk').onclick=()=>$('info').close();
async function boot(){const{data:{session}}=await SB.auth.getSession();if(!session)return showAuth('login');
  let m;try{m=await q1(SB.rpc('crm_me'))}catch(e){return showAuth('login',e.message)}
  if(!m?.role)return showAuth('denied');enter({name:m.name||m.email,email:m.email,role:m.role})}
SB.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY')setTimeout(()=>showAuth('change'),0);else if(ev==='SIGNED_OUT'&&me){me=null;showAuth('login','You’re signed out.')}});
if(/type=recovery/.test(location.hash))showAuth('change');else boot();
}
