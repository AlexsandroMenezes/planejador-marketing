{
const $=id=>document.getElementById(id);
const TPL_APP=$("app").outerHTML,TPL_MAIN=$("main").outerHTML;
const HEAD=[...document.head.children].filter(e=>e.matches("meta,title,link,style#css")).map(e=>e.outerHTML).join("\n");
let S;try{S=JSON.parse($("state").textContent)}catch(e){S={items:[],com:{title:"",due:"",aud:"",body:""}}}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pd=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||"");return m?new Date(+m[1],m[2]-1,+m[3]):null};
const pad=n=>String(n).padStart(2,"0");
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const ddmm=d=>`${pad(d.getDate())}/${pad(d.getMonth()+1)}`;
const full=d=>`${ddmm(d)}/${d.getFullYear()}`;
const wd=["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"];
const mn=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const KIND={ev:["Evento","p-ev","t-ev"],dl:["Prazo de entrega","p-dl","t-dl"],sp:["Horário especial","p-sp","t-sp"]};
const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),TODAY=iso(today);
const valid=()=>S.items.filter(x=>pd(x.date));
const byDate=(a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind);
const val=v=>v?esc(v):'<span class="tbd">A definir</span>';
const late=x=>!x.done&&x.date<TODAY;
const toast=t=>{const e=$("toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),3000)};
const ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
let api=null,canEdit=false;
let sel=ss("pl-sel")||TODAY,tab=ss("pl-tab")||"prox",q="";
if(!pd(sel))sel=TODAY;
let view={y:pd(sel).getFullYear(),m:pd(sel).getMonth()};

$("msel").innerHTML=mn.map((m,i)=>`<option value="${i}">${m}</option>`).join("");

function renderCal(){
  const{y,m}=view;
  $("mtitle").textContent=`${mn[m]} ${y}`;$("msel").value=m;$("ysel").value=y;
  const first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());
  const rows=Math.ceil((first.getDay()+new Date(y,m+1,0).getDate())/7);
  const map={};valid().forEach(x=>(map[x.date]=map[x.date]||[]).push(x));
  let h=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(x=>`<div class="h">${x}</div>`).join("");
  for(let i=0;i<rows*7;i++){
    const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),k=iso(d),its=(map[k]||[]).sort(byDate);
    const cls=["d",d.getMonth()!==m?"oth":"",k<TODAY?"past":"",k===TODAY?"today":"",k===sel?"sel":"",its.length?"has":""].join(" ");
    const tags=its.slice(0,3).map(x=>`<span class="tag ${(KIND[x.kind]||KIND.ev)[2]}${x.done?" ok":""}">${esc(x.kind==="sp"&&x.time?x.time:x.title)}</span>`).join("")+(its.length>3?`<span class="more">+${its.length-3}</span>`:"");
    h+=`<button type="button" class="${cls}" data-day="${k}" aria-label="${d.getDate()} de ${mn[d.getMonth()]} de ${d.getFullYear()}${its.length?`, ${its.length} agendamento${its.length>1?"s":""}`:""}"${k===sel?' aria-current="date"':""}><span class="n">${d.getDate()}</span>${tags}</button>`;
  }
  $("cal").innerHTML=h;
}

function renderDay(){
  const d=pd(sel),its=valid().filter(x=>x.date===sel).sort(byDate);
  $("day").innerHTML=`<h3>${d.getDate()} de ${mn[d.getMonth()].toLowerCase()} de ${d.getFullYear()}</h3><p class="wd">${wd[d.getDay()]}${sel===TODAY?" · hoje":""}</p>`+
   (its.length?its.map(x=>{const[kl,kc]=KIND[x.kind]||KIND.ev;return `<div class="mini${x.done?" ok":""}"><b>${esc(x.title)}</b><div class="pills"><span class="pill ${kc}">${kl}</span>${x.done?'<span class="pill p-ok">Concluído</span>':late(x)?'<span class="pill p-late">Atrasado</span>':""}</div><span class="meta">Horário: ${x.time?esc(x.time):"a definir"} · Responsável: ${x.owner?esc(x.owner):"a definir"}</span><span class="edit-only"><button class="btn" type="button" data-edit="${esc(x.id)}">Editar</button></span></div>`}).join(""):'<p class="mini" style="color:var(--mute)">Nenhum agendamento neste dia.</p>')+
   `<p style="margin:12px 0 0"><button class="btn pri edit-only" type="button" id="addday">Agendar neste dia</button></p>`;
}

const TABS=[["prox","Próximas",x=>!x.done&&x.date>=TODAY,1],["late","Atrasadas",late,1],["mes","Mês exibido",x=>{const d=pd(x.date);return d.getFullYear()===view.y&&d.getMonth()===view.m},1],["ok","Concluídas",x=>x.done,-1],["all","Todas",()=>true,-1]];
function renderAgenda(){
  if(!TABS.some(t=>t[0]===tab))tab="prox";
  $("tabs").innerHTML=TABS.map(([k,l,f])=>`<button type="button" class="tab" data-tab="${k}" aria-pressed="${k===tab}">${l}<small>${valid().filter(f).length}</small></button>`).join("");
  const t=TABS.find(t=>t[0]===tab),f=t[2],dir=t[3],qq=q.trim().toLowerCase();
  const its=valid().filter(f).filter(x=>!qq||[x.title,x.place,x.owner,x.note].join(" ").toLowerCase().includes(qq)).sort((a,b)=>dir*byDate(a,b));
  const empty={prox:"Nenhuma tarefa futura pendente.",late:"Nenhuma tarefa atrasada.",mes:`Nenhum agendamento em ${mn[view.m].toLowerCase()} de ${view.y}.`,ok:"Nenhuma tarefa concluída ainda.",all:"Nenhum agendamento cadastrado."}[tab];
  $("agenda").innerHTML=its.length?its.map(x=>{
    const d=pd(x.date),[kl,kc]=KIND[x.kind]||KIND.ev,hiT=x.kind==="sp"&&x.time;
    return `<div class="item k-${esc(x.kind)}${x.done?" ok":""}">
      <div class="date">${ddmm(d)}<small>${wd[d.getDay()]}, ${d.getFullYear()}</small></div>
      <div><h3><span class="t">${esc(x.title)}</span> <span class="pill ${kc}">${kl}</span>${x.done?'<span class="pill p-ok">Concluído</span>':late(x)?'<span class="pill p-late">Atrasado</span>':""}</h3>
      <dl class="fields">
        <div class="f${x.kind==="dl"?" hi":""}"><dt>${x.kind==="dl"?"Prazo final":"Data"}</dt><dd>${full(d)}</dd></div>
        <div class="f${hiT?" hi":""}"><dt>Horário</dt><dd>${val(x.time)}</dd></div>
        <div class="f"><dt>Local</dt><dd>${val(x.place)}</dd></div>
        <div class="f"><dt>Responsável</dt><dd>${val(x.owner)}</dd></div>
      </dl>
      ${x.note?`<p class="note">${esc(x.note)}</p>`:""}
      <div class="acts"><button class="btn" type="button" data-go="${esc(x.date)}">Ver no calendário</button><span class="edit-only" style="gap:8px 12px;flex-wrap:wrap;align-items:center"><label class="done"><input type="checkbox" data-done="${esc(x.id)}"${x.done?" checked":""}> Concluído</label><button class="btn" type="button" data-edit="${esc(x.id)}">Editar</button></span></div></div></div>`;
  }).join(""):`<p class="empty">${qq?"Nada encontrado para essa busca.":empty}</p>`;
}

function renderNext(){
  const up=valid().filter(x=>!x.done&&x.date>=TODAY).sort(byDate),lt=valid().filter(late);
  const dl=up.find(x=>x.kind==="dl"),ev=up.find(x=>x.kind!=="dl");
  const days=x=>{const n=Math.round((pd(x.date)-today)/864e5);return n===0?"É hoje":n===1?"Falta 1 dia":`Faltam ${n} dias`};
  const when=x=>{const d=pd(x.date);return `${full(d)}, ${wd[d.getDay()]}`};
  let h="";
  if(lt.length)h+=`<div class="next late"><span>Tarefas atrasadas</span><b>${lt.length}</b><span>Veja na aba Atrasadas</span></div>`;
  if(dl)h+=`<div class="next due"><span>Próximo prazo: ${esc(dl.title)}</span><b>${days(dl)}</b><span>${when(dl)}</span></div>`;
  if(ev)h+=`<div class="next"><span>Próximo: ${esc(ev.title)}</span><b>${days(ev)}</b><span>${when(ev)}${ev.time?" · "+esc(ev.time):""}</span></div>`;
  $("next").innerHTML=h||'<div class="next"><b>Tudo em dia</b><span>Nenhum compromisso pendente.</span></div>';
}

function renderCom(){
  const c=S.com,d=pd(c.due);
  $("cmeta").innerHTML=`<div class="due"><span>Prazo de entrega</span><b>${d?`${ddmm(d)} · ${wd[d.getDay()]}`:"A definir"}</b></div><div><span>Público</span><b>${esc(c.aud||"A definir")}</b></div>`;
  $("letter").innerHTML=`<h3>${esc(c.title)}</h3>`+String(c.body||"").split(/\n\s*\n/).map(p=>`<p>${esc(p.trim()).replace(/\*\*(.+?)\*\*/g,'<span class="hl">$1</span>')}</p>`).join("");
}

function render(){renderCal();renderDay();renderAgenda();renderNext();renderCom()}
function go(y,m){const d=new Date(y,m,1);view={y:d.getFullYear(),m:d.getMonth()};renderCal();if(tab==="mes")renderAgenda()}
function pick(k){sel=k;ss("pl-sel",k);const d=pd(k);if(d.getFullYear()!==view.y||d.getMonth()!==view.m){view={y:d.getFullYear(),m:d.getMonth()};renderAgenda()}renderCal();renderDay()}

function buildDoc(){
  const json=JSON.stringify(S).replace(/</g,"\\u003c");
  return `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n${HEAD}\n</head>\n<body>\n${TPL_APP}\n<script type="application/json" id="state">${json}<\/script>\n${TPL_MAIN}\n</body>\n</html>`;
}
let timer=null;
function save(msg){
  render();
  if(!canEdit){toast("Você não tem permissão para salvar alterações.");return}
  $("mode").textContent="Salvando...";
  clearTimeout(timer);
  timer=setTimeout(async()=>{
    try{await api.publish(buildDoc());toast(msg||"Alterações salvas")}
    catch(e){const c=e&&(e.code||e.name||e.message)||"";
      if(/conflict/i.test(c))toast("Outra pessoa salvou ao mesmo tempo. A página foi atualizada.");
      else if(/not_granted|not_writer/i.test(c)){setEdit(false);toast("Você pode visualizar, mas não editar este planejador.")}
      else toast("Não foi possível salvar. Tente de novo.");
      $("mode").textContent="";}
  },500);
}
function setEdit(on){canEdit=on;document.body.classList.toggle("can-edit",on);$("mode").textContent=on?"Você pode editar: as mudanças aparecem para todos.":""}

/* diálogos */
let editing=null,lastFocus=null;
const open=id=>{lastFocus=document.activeElement;$(id).classList.add("open");const f=$(id).querySelector("input,button");f&&f.focus()};
const close=id=>{$(id).classList.remove("open");if(lastFocus&&document.contains(lastFocus))lastFocus.focus()};
function openEv(id,date){
  editing=id?S.items.find(x=>x.id===id):null;const x=editing||{title:"",kind:"ev",date:date||sel,time:"",place:"",owner:"",note:""};
  $("t-dlg").textContent=editing?"Editar agendamento":"Novo agendamento";
  $("e-title").value=x.title;$("e-kind").value=x.kind;$("e-date").value=x.date;$("e-time").value=x.time;$("e-place").value=x.place;$("e-owner").value=x.owner;$("e-note").value=x.note;
  $("e-del").style.display=editing?"":"none";open("ov-ev");
}
$("fev").addEventListener("submit",e=>{e.preventDefault();
  const v={title:$("e-title").value.trim(),kind:$("e-kind").value,date:$("e-date").value,time:$("e-time").value.trim(),place:$("e-place").value.trim(),owner:$("e-owner").value.trim(),note:$("e-note").value.trim()};
  if(!v.title||!pd(v.date))return;
  const was=!!editing;
  if(editing)Object.assign(editing,v);else S.items.push({id:"e"+Date.now().toString(36),done:false,...v});
  sel=v.date;ss("pl-sel",sel);const d=pd(sel);view={y:d.getFullYear(),m:d.getMonth()};
  close("ov-ev");save(was?"Agendamento atualizado":"Agendamento criado");
});
$("e-cancel").addEventListener("click",()=>close("ov-ev"));
$("e-del").addEventListener("click",()=>{$("del-name").textContent=editing.title+" ("+full(pd(editing.date))+"). Esta ação remove o agendamento para todos.";$("ov-ev").classList.remove("open");open("ov-del")});
$("d-no").addEventListener("click",()=>{close("ov-del");open("ov-ev")});
$("d-yes").addEventListener("click",()=>{S.items=S.items.filter(x=>x!==editing);close("ov-del");save("Agendamento excluído")});
$("add").addEventListener("click",()=>openEv(null));
document.addEventListener("click",e=>{
  const ed=e.target.closest("[data-edit]");if(ed){openEv(ed.dataset.edit);return}
  const dy=e.target.closest("[data-day]");if(dy){pick(dy.dataset.day);return}
  const g=e.target.closest("[data-go]");if(g){pick(g.dataset.go);$("cal").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});return}
  const t=e.target.closest("[data-tab]");if(t){tab=t.dataset.tab;ss("pl-tab",tab);renderAgenda();return}
  if(e.target.id==="addday")openEv(null,sel);
});
$("agenda").addEventListener("change",e=>{const id=e.target.dataset.done;if(!id)return;const x=S.items.find(i=>i.id===id);if(x){x.done=e.target.checked;save(x.done?"Marcado como concluído":"Marcado como pendente")}});
$("prev").addEventListener("click",()=>go(view.y,view.m-1));
$("nextm").addEventListener("click",()=>go(view.y,view.m+1));
$("tday").addEventListener("click",()=>pick(TODAY));
$("msel").addEventListener("change",e=>go(view.y,+e.target.value));
$("ysel").addEventListener("change",e=>{const y=parseInt(e.target.value,10);if(y>=1900&&y<=2999)go(y,view.m);else e.target.value=view.y});
$("q").addEventListener("input",e=>{q=e.target.value;renderAgenda()});
$("editc").addEventListener("click",()=>{const c=S.com;$("c-title").value=c.title;$("c-due").value=c.due;$("c-aud").value=c.aud;$("c-body").value=c.body;open("ov-c")});
$("c-cancel").addEventListener("click",()=>close("ov-c"));
$("fc").addEventListener("submit",e=>{e.preventDefault();S.com={title:$("c-title").value.trim(),due:$("c-due").value,aud:$("c-aud").value.trim(),body:$("c-body").value.replace(/\r/g,"")};close("ov-c");save("Comunicado atualizado")});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){document.querySelectorAll(".ov.open").forEach(o=>close(o.id));return}
  const dy=document.activeElement&&document.activeElement.closest&&document.activeElement.closest("[data-day]");
  if(dy&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();const d=pd(dy.dataset.day),s={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];pick(iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()+s)));const n=document.querySelector(`[data-day="${sel}"]`);n&&n.focus()}
});
document.querySelectorAll(".ov").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)close(o.id)}));

$("copy").addEventListener("click",async()=>{
  const t=[S.com.title,...String(S.com.body).split(/\n\s*\n/).map(p=>p.trim().replace(/\*\*(.+?)\*\*/g,"$1"))].join("\n\n");
  try{await navigator.clipboard.writeText(t);toast("Texto copiado")}catch(e){toast("Não foi possível copiar. Selecione o texto e copie manualmente.")}
});

render();
if(window.claude&&window.claude.use){window.claude.use("artifact").then(a=>{if(a){api=a;setEdit(true)}}).catch(()=>{})}
}
