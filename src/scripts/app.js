{
const $=id=>document.getElementById(id);
const TPL_APP=$("app").outerHTML,TPL_MAIN=$("main").outerHTML;
const HEAD=[...document.head.children].filter(e=>e.matches("meta,title,link,style#css")).map(e=>e.outerHTML).join("\n");
let S;try{S=JSON.parse($("state").textContent)}catch(e){S={items:[],com:{title:"",due:"",aud:"",body:""}}}
if(!Array.isArray(S.items))S.items=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pd=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||"");return m?new Date(+m[1],m[2]-1,+m[3]):null};
const pad=n=>String(n).padStart(2,"0");
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const ddmm=d=>`${pad(d.getDate())}/${pad(d.getMonth()+1)}`;
const full=d=>`${ddmm(d)}/${d.getFullYear()}`;
const wd=["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"];
const mn=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const KIND={ev:["Evento","p-ev","t-ev"],dl:["Prazo de entrega","p-dl","t-dl"],sp:["Horário especial","p-sp","t-sp"]};
const ST={aberto:["Aberta","s-ab"],fila:["Na fila","s-fi"],andamento:["Em andamento","s-an"],fechado:["Fechada","s-fe"]};
// Rótulos no masculino para a janela de chamado.
const STCH={aberto:"ABERTO",fila:"NA FILA",andamento:"EM ANDAMENTO",fechado:"FECHADO"};
const PR={baixa:["Prioridade baixa","pr-baixa"],normal:["Prioridade normal","pr-normal"],alta:["Prioridade alta","pr-alta"],urgente:["Urgente","pr-urgente"]};
// Tarefas salvas antes dos status usavam done (true/false): viram fechada ou aberta.
const HLK=["date","time","place","owner","req","area"];
const hlOf=x=>Array.isArray(x.hl)?x.hl.filter(k=>HLK.includes(k)):[x.kind==="dl"&&"date",x.kind==="sp"&&x.time&&"time"].filter(Boolean);
let hlMexeu=false;
const hlBoxes=()=>[...document.querySelectorAll("input[name=e-hl]")];
const norm=x=>{if(!ST[x.status])x.status=x.done?"fechado":"aberto";delete x.done;if(!KIND[x.kind])x.kind="ev";return x};
S.items.forEach(norm);
const closed=x=>x.status==="fechado";
const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),TODAY=iso(today);
const valid=()=>S.items.filter(x=>pd(x.date));
const byDate=(a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind);
const val=v=>v?esc(v):'<span class="tbd">A definir</span>';
const late=x=>!closed(x)&&x.date<TODAY;
const stPill=x=>{const[l,c]=ST[x.status]||ST.aberto;return `<span class="pill ${c}">${l}</span>`+(late(x)?'<span class="pill p-late">Atrasada</span>':"")};
const prPill=x=>PR[x.prio]?`<span class="pill ${PR[x.prio][1]}">${PR[x.prio][0]}</span>`:"";
const toast=t=>{const e=$("toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),3500)};
const ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||"null");if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};

/* Comunicados: lista em S.coms; S.destaque guarda o id do que está valendo.
   S.com espelha o destaque, para manter compatibilidade com versões antigas da página. */
const CST={rascunho:["Rascunho","s-fi"],revisao:["Em revisão","s-ab"],aprovado:["Aprovado","s-an"],enviado:["Enviado","s-fe"]};
const normCom=c=>({id:String(c.id||newId("m")),title:String(c.title||""),due:pd(c.due)?c.due:"",aud:String(c.aud||""),body:String(c.body||""),st:CST[c.st]?c.st:"aprovado",ex:!!c.ex});
const syncCom=()=>{const f=S.coms.find(c=>c.id===S.destaque);S.com=f?{title:f.title,due:f.due,aud:f.aud,body:f.body}:{title:"",due:"",aud:"",body:""}};
function normComs(){
  if(!Array.isArray(S.coms))S.coms=S.com&&(S.com.title||S.com.body)?[{id:"destaque",...S.com}]:[];
  S.coms=S.coms.map(normCom);
  if(!S.coms.some(c=>c.id===S.destaque))S.destaque=S.coms[0]?S.coms[0].id:null;
  syncCom();
}

/* Quem está vendo.
   PREVIEW: página aberta fora do Claude (viewer ou servidor local): tudo funciona na tela, sem salvar.
   Administrador (Editor ou dono): edita todas as tarefas e o comunicado.
   Colaborador: abre chamados e edita os que abriu. Leitor: só visualiza. */
const PREVIEW=!(window.claude&&window.claude.use);
let api=null,canEdit=false,db=null,dbReady=false,user=null,me={id:null,write:null};
const admin=()=>canEdit||PREVIEW;
// Na pré-visualização, as alterações ficam guardadas neste navegador (localStorage).
const PKEY="agenda-marketing-preview";
let oldCom=null;
if(PREVIEW){try{const p=JSON.parse(localStorage.getItem(PKEY)||"null");if(p&&Array.isArray(p.items)){S.items=p.items.map(norm);if(Array.isArray(p.coms)){S.coms=p.coms;S.destaque=p.destaque}else if(p.com)oldCom=p.com}}catch(e){}}
normComs();
// Pré-visualização salva antes da lista de comunicados: o texto guardado substitui o do destaque.
if(oldCom){const f=S.coms.find(c=>c.id===S.destaque);if(f){Object.assign(f,normCom({...oldCom,id:f.id,st:f.st}));syncCom()}}
let csel=ss("pl-com")||S.destaque;
const savePreview=()=>{try{localStorage.setItem(PKEY,JSON.stringify({items:S.items,com:S.com,coms:S.coms,destaque:S.destaque}));return true}catch(e){return false}};
const previewMsg=msg=>savePreview()?`Pré-visualização: ${msg?msg.toLowerCase()+", ":""}salvo neste navegador.`:"Pré-visualização: não foi possível salvar neste navegador.";

/* Banco de dados JSON: aberta pelo servidor local (npm start), a página grava tudo em dados/banco.json.
   SRV guarda a versão do banco lida por último; null quando não há servidor (arquivo ou GitHub Pages). */
let SRV=null,fila=Promise.resolve(),pend=0;
const dbMsg=msg=>`${String(msg).replace(/\.$/,"")}. Salvo no banco de dados.`;
const okMsg=msg=>SRV!==null?dbMsg(msg):PREVIEW?previewMsg(msg):msg;
async function lerBanco(){const r=await fetch("api/dados",{cache:"no-store"});if(!r.ok)throw new Error("sem banco");return r.json()}
function aplicarBanco(d){SRV=d.versao;S.items=(Array.isArray(d.items)?d.items:[]).map(norm);S.coms=Array.isArray(d.coms)?d.coms:[];S.destaque=d.destaque;normComs();render()}
// Gravações em fila, uma de cada vez. Se outra pessoa salvou antes, o servidor recusa e a página recarrega os dados.
function salvarBanco(msg){
  render();pend++;
  fila=fila.then(async()=>{
    try{
      const r=await fetch("api/dados",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({versao:SRV,items:S.items,coms:S.coms,destaque:S.destaque})});
      if(r.status===409){aplicarBanco(await r.json());toast("Outra pessoa salvou antes de você. A página foi atualizada: confira e refaça a alteração.");return}
      if(!r.ok)throw new Error("falha");
      SRV=(await r.json()).versao;if(msg)toast(dbMsg(msg));
    }catch(e){toast("Não foi possível salvar no banco de dados. Verifique se o servidor está ligado e tente de novo.")}
    finally{pend--}
  });
  return fila;
}
// Busca alterações de outras pessoas, sem atrapalhar quem está com uma janela aberta.
async function sincronizar(){
  if(pend||document.querySelector(".ov.open"))return;
  try{const d=await lerBanco();if(d.versao!==SRV&&!pend&&!document.querySelector(".ov.open"))aplicarBanco(d)}catch(e){}
}
const mine=x=>!!x.by&&x.by===me.id;
const canTicket=()=>admin()||me.write!==false;
// O solicitante de um chamado é guardado pelo id da pessoa; o nome é resolvido na hora de mostrar.
const reqHtml=x=>x.req?esc(x.req):x.by?`<span data-by="${esc(x.by)}">Colaborador</span>`:"";
const ownBtn=x=>!admin()&&mine(x)?`<button class="btn" type="button" data-chedit="${esc(x.id)}">Editar chamado</button>`:"";

/* Configurações: preferências de exibição e perfil, salvas só neste navegador. */
const CKEY="agenda-marketing-config";
const HUD=[["sub","Subtítulo do cabeçalho"],["stripe","Faixa colorida da marca"],["day","Painel do dia selecionado"],["alerts","Lembretes de prazos e atrasos"],["legend","Legenda do calendário"],["closed","Tarefas fechadas no calendário"],["agenda","Seção Agenda e tarefas"],["com","Seção Comunicados"]];
const CFG0={theme:"auto",text:"normal",tab:"prox",hide:[]};
let CFG={...CFG0,...(ls(CKEY)||{})};if(!Array.isArray(CFG.hide))CFG.hide=[];
const shown=k=>!CFG.hide.includes(k);

let sel=ss("pl-sel")||TODAY,tab=ss("pl-tab")||CFG.tab||"prox",q="";
if(!pd(sel))sel=TODAY;
let view={y:pd(sel).getFullYear(),m:pd(sel).getMonth()};

$("msel").innerHTML=mn.map((m,i)=>`<option value="${i}">${m}</option>`).join("");

function renderCal(){
  const{y,m}=view,what=admin()?"tarefa":"chamado";
  $("mtitle").textContent=`${mn[m]} ${y}`;$("msel").value=m;
  const sd=pd(sel);$("dlabel").textContent=sel===TODAY?"Hoje":`${ddmm(sd)}/${sd.getFullYear()}`;$("dsel").value=sel;
  $("tday").hidden=sel===TODAY&&y===today.getFullYear()&&m===today.getMonth();
  let ys="";for(let a=y-5;a<=y+5;a++)ys+=`<option value="${a}">${a}</option>`;$("ysel").innerHTML=ys;$("ysel").value=y;
  const first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());
  const rows=Math.ceil((first.getDay()+new Date(y,m+1,0).getDate())/7);
  const map={};valid().filter(x=>shown("closed")||!closed(x)).forEach(x=>(map[x.date]=map[x.date]||[]).push(x));
  let h=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(x=>`<div class="h">${x}</div>`).join("");
  for(let i=0;i<rows*7;i++){
    const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),k=iso(d),its=(map[k]||[]).sort(byDate);
    const cls=["d",d.getMonth()!==m?"oth":"",k<TODAY?"past":"",k===TODAY?"today":"",k===sel?"sel":"",its.length?"has":""].join(" ");
    const tags=its.slice(0,3).map(x=>`<span class="tag ${(KIND[x.kind]||KIND.ev)[2]} st-${esc(x.status)}${closed(x)?" ok":""}" data-tagedit="${esc(x.id)}" title="${esc(x.title)} · ${(ST[x.status]||ST.aberto)[0]}">${esc(x.kind==="sp"&&x.time?x.time:x.title)}</span>`).join("")+(its.length>3?`<span class="more">+${its.length-3}</span>`:"");
    h+=`<div class="${cls}" data-day="${k}"><button type="button" class="dpick" aria-label="${d.getDate()} de ${mn[d.getMonth()]} de ${d.getFullYear()}${its.length?`, ${its.length} tarefa${its.length>1?"s":""}`:""}" title="Ver o dia ${full(d)}"${k===sel?' aria-current="date"':""}><span class="dh"><span class="n">${d.getDate()}</span>${its.length?`<span class="cnt${its.length===1?" one":""}" aria-hidden="true">${its.length}</span>`:""}</span>${tags}</button><button type="button" class="add" data-add="${k}" aria-label="${admin()?"Nova tarefa":"Abrir chamado"} em ${full(d)}" title="${admin()?"Nova tarefa":"Abrir chamado"} em ${full(d)}">+</button></div>`;
  }
  $("cal").innerHTML=h;
}

function renderDay(){
  const d=pd(sel),its=valid().filter(x=>x.date===sel).sort(byDate);
  $("day").innerHTML=`<h3>${d.getDate()} de ${mn[d.getMonth()].toLowerCase()} de ${d.getFullYear()}</h3><p class="wd">${wd[d.getDay()]}${sel===TODAY?" · hoje":""}</p>`+
   (its.length?its.map(x=>{const[kl,kc]=KIND[x.kind]||KIND.ev,r=reqHtml(x);return `<div class="mini${closed(x)?" ok":""}"><b>${esc(x.title)}</b><div class="pills"><span class="pill ${kc}">${kl}</span>${stPill(x)}${prPill(x)}</div><span class="meta">Horário: ${x.time?esc(x.time):"a definir"} · Responsável: ${x.owner?esc(x.owner):"a definir"}${r?" · Solicitante: "+r:""}</span><span class="edit-only"><button class="btn" type="button" data-edit="${esc(x.id)}">Editar</button></span>${ownBtn(x)}</div>`}).join(""):'<p class="mini" style="color:var(--mute)">Nenhuma tarefa neste dia.</p>')+
   (its.some(x=>admin()||mine(x))?`<p style="margin:12px 0 0"><button class="btn" type="button" id="dayedit">Editar tarefas do dia</button></p>`:"")+
   `<p class="hint" style="margin:12px 0 0">Para ${admin()?"criar uma tarefa":"abrir um chamado"}, clique no <b>+</b> da data no calendário.</p>`;
}

const TABS=[["prox","Próximas",x=>!closed(x)&&x.date>=TODAY,1],["late","Atrasadas",late,1],["mes","Mês exibido",x=>{const d=pd(x.date);return d.getFullYear()===view.y&&d.getMonth()===view.m},1],["aberto","Abertas",x=>x.status==="aberto",1],["fila","Na fila",x=>x.status==="fila",1],["andamento","Em andamento",x=>x.status==="andamento",1],["ok","Fechadas",closed,-1],["all","Todas",()=>true,-1]];
function renderAgenda(){
  if(!TABS.some(t=>t[0]===tab))tab="prox";
  $("tabs").innerHTML=TABS.map(([k,l,f])=>`<button type="button" class="tab" data-tab="${k}" aria-pressed="${k===tab}">${l}<small>${valid().filter(f).length}</small></button>`).join("");
  const t=TABS.find(t=>t[0]===tab),f=t[2],dir=t[3],qq=q.trim().toLowerCase();
  const its=valid().filter(f).filter(x=>!qq||[x.title,x.place,x.owner,x.req,x.area,x.note].join(" ").toLowerCase().includes(qq)).sort((a,b)=>dir*byDate(a,b));
  const empty={prox:"Nenhuma tarefa futura pendente.",late:"Nenhuma tarefa atrasada.",mes:`Nenhuma tarefa em ${mn[view.m].toLowerCase()} de ${view.y}.`,aberto:"Nenhuma tarefa aberta.",fila:"Nenhuma tarefa na fila.",andamento:"Nenhuma tarefa em andamento.",ok:"Nenhuma tarefa fechada ainda.",all:"Nenhuma tarefa cadastrada."}[tab];
  $("agenda").innerHTML=its.length?its.map(x=>{
    const d=pd(x.date),[kl,kc]=KIND[x.kind]||KIND.ev,hl=hlOf(x),hi=k=>hl.includes(k)?" hi":"",r=reqHtml(x);
    return `<div class="item k-${esc(x.kind)}${closed(x)?" ok":""}">
      <div class="date">${ddmm(d)}<small>${wd[d.getDay()]}, ${d.getFullYear()}</small></div>
      <div><h3><span class="t">${esc(x.title)}</span> <span class="pill ${kc}">${kl}</span>${stPill(x)}${prPill(x)}</h3>
      <dl class="fields">
        <div class="f${hi("date")}"><dt>${x.kind==="dl"?"Prazo final":"Data"}</dt><dd>${full(d)}</dd></div>
        <div class="f${hi("time")}"><dt>Horário</dt><dd>${val(x.time)}</dd></div>
        <div class="f${hi("place")}"><dt>Local</dt><dd>${val(x.place)}</dd></div>
        <div class="f${hi("owner")}"><dt>Responsável</dt><dd>${val(x.owner)}</dd></div>
        ${r?`<div class="f${hi("req")}"><dt>Solicitante</dt><dd>${r}</dd></div>`:""}
        ${x.area?`<div class="f${hi("area")}"><dt>Setor ou unidade</dt><dd>${esc(x.area)}</dd></div>`:""}
      </dl>
      ${x.note?`<p class="note">${esc(x.note)}</p>`:""}
      <div class="acts"><button class="btn" type="button" data-go="${esc(x.date)}">Ver no calendário</button><span class="edit-only" style="gap:8px 12px;flex-wrap:wrap;align-items:center"><label class="stsel">Status <select data-st="${esc(x.id)}">${Object.keys(ST).map(k=>`<option value="${k}"${k===x.status?" selected":""}>${ST[k][0]}</option>`).join("")}</select></label><button class="btn" type="button" data-edit="${esc(x.id)}">Editar</button></span>${ownBtn(x)}${pd(x.atualizado)?`<span class="status">Atualizada em ${full(pd(x.atualizado))}</span>`:""}</div></div></div>`;
  }).join(""):`<p class="empty">${qq?"Nada encontrado para essa busca.":empty}</p>`;
}

function renderNext(){
  const up=valid().filter(x=>!closed(x)&&x.date>=TODAY).sort(byDate),lt=valid().filter(late);
  const dn=x=>Math.round((pd(x.date)-today)/864e5);
  const days=x=>{const n=dn(x);return n===0?"É hoje":n===1?"Falta 1 dia":`Faltam ${n} dias`};
  const when=x=>{const d=pd(x.date);return `${full(d)}, ${wd[d.getDay()]}`};
  const LIM=3;
  // Um balão para cada tarefa que acontece em até LIM dias
  const lista=up.filter(x=>dn(x)<=LIM),MAX=6,vis=lista.slice(0,MAX),resto=lista.length-vis.length;
  let h="";
  if(lt.length)h+=`<div class="next late imp"><span>Tarefas atrasadas</span><b>${lt.length}</b><span>Veja na aba Atrasadas</span></div>`;
  h+=vis.map(x=>{const rot=x.kind==="dl"?"Prazo":(KIND[x.kind]||KIND.ev)[0];
    return `<div class="next k-${esc(x.kind)}${x.kind==="dl"?" due":""} imp" data-go="${esc(x.date)}" role="button" tabindex="0" title="Ver no calendário"><span>${rot}: ${esc(x.title)}</span><b>${days(x)}</b><span>${when(x)}${x.time?" · "+esc(x.time):""}</span></div>`}).join("");
  if(resto>0)h+=`<div class="next more-next"><span>E mais</span><b>${resto} ${resto===1?"tarefa":"tarefas"}</b><span>Nos próximos ${LIM} dias. Veja na aba Próximas</span></div>`;
  $("next").innerHTML=h||`<div class="next"><b>Tudo em dia</b><span>Nenhum compromisso nos próximos ${LIM} dias.</span></div>`;
}

const curCom=()=>S.coms.find(x=>x.id===csel)||null;
function renderCom(){
  if(!S.coms.some(c=>c.id===csel))csel=S.destaque;
  const c=curCom(),isF=x=>x.id===S.destaque;
  const dd=v=>{const d=pd(v);return d?full(d):"sem prazo"};
  const list=[...S.coms].sort((a,b)=>isF(b)-isF(a));
  $("clist").innerHTML=list.length?list.map(x=>`<button type="button" class="citem" data-com="${esc(x.id)}" aria-pressed="${x.id===csel}"><span class="ct">${esc(x.title||"Sem título")}</span><span class="cpills">${isF(x)?'<span class="pill p-feat">Em destaque</span>':""}<span class="pill ${CST[x.st][1]}">${CST[x.st][0]}</span>${x.ex?'<span class="pill p-ex">Exemplo</span>':""}</span><span class="cm">${esc(x.aud||"Público a definir")} · ${dd(x.due)}</span></button>`).join(""):'<p class="cempty">Nenhum comunicado cadastrado ainda.</p>';
  const d=c&&pd(c.due);
  $("cmeta").innerHTML=c?`<div class="due"><span>Prazo de entrega</span><b>${d?`${ddmm(d)} · ${wd[d.getDay()]}`:"A definir"}</b></div><div><span>Público</span><b>${esc(c.aud||"A definir")}</b></div>`:"";
  $("copy").disabled=$("editc").disabled=!c;
  $("featc").hidden=!c||isF(c);
  $("letter").classList.toggle("featured",!!c&&isF(c));
  $("letter").innerHTML=c?`<span class="ribbon${isF(c)?"":" alt"}">${isF(c)?"Comunicado em destaque":"Comunicado · "+CST[c.st][0].toLowerCase()}</span><h3>${esc(c.title)}</h3>`+c.body.split(/\n\s*\n/).map(p=>`<p>${esc(p.trim()).replace(/\*\*(.+?)\*\*/g,'<span class="hl">$1</span>')}</p>`).join("")
    :`<h3>Nenhum comunicado</h3><p>${admin()?"Use “Novo comunicado” para criar o primeiro.":"Quando a equipe de marketing publicar um comunicado, ele aparece aqui."}</p>`;
}

async function fillNames(){
  if(!user)return;
  const ids=[...new Set([...document.querySelectorAll("[data-by]")].map(e=>e.dataset.by))];if(!ids.length)return;
  const ps=await user.profiles(ids);
  document.querySelectorAll("[data-by]").forEach(e=>{const p=ps[e.dataset.by];if(p)e.textContent=p.isMe?(p.name?p.name+" (você)":"você"):(p.name||"Colaborador")});
}
function render(){renderCal();renderDay();renderAgenda();renderNext();renderCom();fillNames()}
function go(y,m){const d=new Date(y,m,1);view={y:d.getFullYear(),m:d.getMonth()};renderCal();if(tab==="mes")renderAgenda()}
function pick(k){sel=k;ss("pl-sel",k);const d=pd(k);if(d.getFullYear()!==view.y||d.getMonth()!==view.m){view={y:d.getFullYear(),m:d.getMonth()};renderAgenda()}renderCal();renderDay();fillNames()}

/* Comunicado (e tarefas, quando o banco não está disponível): salvo publicando a própria página. */
function buildDoc(){
  const json=JSON.stringify(S).replace(/</g,"\\u003c");
  return `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n${HEAD}\n</head>\n<body>\n${TPL_APP}\n<script type="application/json" id="state">${json}<\/script>\n${TPL_MAIN}\n</body>\n</html>`;
}
let timer=null;
function save(msg){
  if(SRV!==null){salvarBanco(msg);return}
  render();
  if(!canEdit){toast(PREVIEW?previewMsg(msg):"Só administradores da Agenda Marketing podem salvar esta alteração.");return}
  $("mode").textContent="Salvando...";
  clearTimeout(timer);
  timer=setTimeout(async()=>{
    try{await api.publish(buildDoc());toast(msg||"Alterações salvas");applyRole()}
    catch(e){const c=e&&(e.code||e.name||e.message)||"";
      if(/conflict/i.test(c))toast("Outra pessoa salvou ao mesmo tempo. A página foi atualizada.");
      else if(/not_granted|not_writer/i.test(c)){setEdit(false);toast("Você pode visualizar, mas não editar a Agenda Marketing.")}
      else toast("Não foi possível salvar. Tente de novo.");
      applyRole();}
  },500);
}

/* Tarefas e chamados: um documento por tarefa no banco compartilhado (coleção "tarefas"). */
let lastSnap=null;
const fromSnap=()=>lastSnap.map(d=>norm({...d.data(),id:d.id}));
const plain=x=>{const o={...x};delete o.id;return o};
function writeErr(e){
  const c=e&&e.code;
  if(c==="invalid_argument"){me.write=false;applyRole();return "Você não tem permissão para salvar. Peça o papel de Colaborador na Agenda Marketing."}
  if(c==="quota_exceeded")return "A agenda atingiu o limite de armazenamento. Avise quem administra.";
  return "Não foi possível salvar. Tente de novo.";
}
async function persist(x,msg,del){
  render();
  if(db){
    try{const r=db.doc("tarefas/"+x.id);await(del?r.delete():r.set(plain(x)));if(msg)toast(msg)}
    catch(e){toast(writeErr(e));if(lastSnap){S.items=fromSnap();render()}}
    return;
  }
  if(SRV!==null){salvarBanco(msg);return}
  if(PREVIEW){if(msg)toast(previewMsg(msg));else savePreview();return}
  if(canEdit){save(msg);return}
  toast("Não foi possível salvar agora. Tente de novo em instantes.");
}
function subscribe(){
  const t=setTimeout(()=>{if(!dbReady)toast("Ainda não foi possível carregar as tarefas mais recentes. A lista pode estar desatualizada.")},10000);
  db.collection("tarefas").onSnapshot(snap=>{
    if(snap.metadata.fromCache&&snap.empty)return;
    if(!snap.metadata.fromCache)clearTimeout(t);
    lastSnap=snap.docs;dbReady=true;S.items=fromSnap();render();
  },()=>clearTimeout(t));
}

function applyRole(){
  document.body.classList.toggle("can-edit",admin());
  $("mode").textContent=canEdit?"Você pode editar: as mudanças aparecem para todos.":SRV!==null?"Banco de dados conectado: as alterações ficam salvas para todos que usam a agenda.":PREVIEW?"Pré-visualização: as alterações ficam salvas só neste navegador.":me.write===false?"Seu acesso é só de leitura.":"Use “Abrir chamado” para pedir algo à equipe de marketing.";
  render();
}
function setEdit(on){canEdit=on;applyRole()}

/* diálogos */
let editing=null,lastFocus=null,lastDay=null;
const focusDay=k=>{const n=document.querySelector(`.cal [data-day="${k}"] .dpick`);n&&n.focus()};
const open=id=>{lastFocus=document.activeElement;lastDay=lastFocus&&lastFocus.dataset?lastFocus.dataset.day||null:null;$(id).classList.add("open");const f=$(id).querySelector("input,button");f&&f.focus()};
const close=id=>{$(id).classList.remove("open");if(lastFocus&&document.contains(lastFocus))lastFocus.focus();else if(lastDay)focusDay(lastDay)};
const setSel=k=>{sel=k;ss("pl-sel",sel);const d=pd(sel);view={y:d.getFullYear(),m:d.getMonth()}};

/* popup do dia: lista as tarefas da data e permite abrir mais uma */
let dayK=null;
function openDay(k){
  dayK=k;const d=pd(k),its=valid().filter(x=>x.date===k).sort(byDate),A=admin();
  $("t-day").textContent=`${full(d)} · ${wd[d.getDay()]}`;
  $("day-sub").textContent=`${its.length} tarefa${its.length>1?"s":""} nesta data. ${A?"Altere os campos e clique em Salvar alterações, ou abra uma tarefa pelo título.":"Você pode alterar os chamados que abriu."}`;
  fillDayList(its);
  open("ov-day");fillNames();
}
/* Cada tarefa editável do dia tem campos diretos; "Salvar alterações" grava tudo de uma vez. */
const opts=(map,cur,empty)=>(empty?`<option value="">${empty}</option>`:"")+Object.keys(map).map(k=>`<option value="${k}"${k===cur?" selected":""}>${map[k][0]}</option>`).join("");
function fillDayList(its){
  const A=admin();
  $("dlist").innerHTML=its.map(x=>{
    const[kl,kc]=KIND[x.kind]||KIND.ev,can=A||mine(x),r=reqHtml(x),id=esc(x.id);
    const body=`<b>${esc(x.title)}</b><span class="pills"><span class="pill ${kc}">${kl}</span>${stPill(x)}${prPill(x)}</span><span class="meta">Horário: ${x.time?esc(x.time):"a definir"} · Responsável: ${x.owner?esc(x.owner):"a definir"}${r?" · Solicitante: "+r:""}</span>`;
    const head=can?`<button type="button" class="dtitle" ${A?"data-dayedit":"data-daych"}="${id}" title="Abrir o formulário completo">${body}</button>`:`<div class="dtitle">${body}</div>`;
    const row=can?`<div class="drow">${A?`<label>Status<select data-f="status" data-id="${id}">${opts(ST,x.status)}</select></label>`:""}<label>Prioridade<select data-f="prio" data-id="${id}">${opts(PR,x.prio||"","Sem prioridade")}</select></label><label>Responsável<input data-f="owner" data-id="${id}" maxlength="100" value="${esc(x.owner||"")}"></label></div>`:"";
    return `<div class="ditem st-${esc(x.status)}${closed(x)?" ok":""}${can?"":" ro"}">${head}${row}</div>`;
  }).join("");
  dayDirty();
}
const dayChanges=()=>{const ch=new Map();document.querySelectorAll("#dlist [data-f]").forEach(el=>{const x=S.items.find(i=>i.id===el.dataset.id);if(!x)return;const v=el.value.trim();if(v!==(x[el.dataset.f]||""))(ch.get(x)||ch.set(x,{}).get(x))[el.dataset.f]=v});return ch};
function dayDirty(){const n=dayChanges().size;$("day-save").disabled=!n;$("day-save").textContent=n?`Salvar alterações (${n})`:"Salvar alterações"}
$("dlist").addEventListener("input",dayDirty);$("dlist").addEventListener("change",dayDirty);
$("day-save").addEventListener("click",async()=>{
  const ch=dayChanges();if(!ch.size)return;
  for(const[x,v]of ch){if(v.status&&!ST[v.status])delete v.status;if(v.prio&&!PR[v.prio])v.prio="";Object.assign(x,v,{atualizado:TODAY});await persist(x,null)}
  toast(okMsg(ch.size>1?`${ch.size} tarefas atualizadas`:"Tarefa atualizada"));
  fillDayList(valid().filter(i=>i.date===dayK).sort(byDate));fillNames();
});
$("day-close").addEventListener("click",()=>{if(dayChanges().size)toast("Alterações não salvas foram descartadas.");close("ov-day")});

/* formulário completo de tarefa (administradores) */
const hTxt=t=>{const[h,m]=t.split(":");return +h+"h"+(m==="00"?"":m)};
const hVal=(h,m)=>String(h).padStart(2,"0")+":"+String(m||0).padStart(2,"0");
function setHora(id,v){v=(v||"").trim();const a=$(id+"-i"),b=$(id+"-f"),n=[...v.matchAll(/(\d{1,2})\s*(?:[h:]\s*(\d{2})?)/gi)].filter(x=>+x[1]<24&&(!x[2]||+x[2]<60));a.value=b.value="";a.dataset.orig="";if(!v)return;if(!n.length){a.dataset.orig=v;return}const ate=/^até/i.test(v)&&n.length===1;(ate?b:a).value=hVal(n[0][1],n[0][2]);if(n[1])b.value=hVal(n[1][1],n[1][2])}
function getHora(id){const a=$(id+"-i").value,b=$(id+"-f").value;if(!a&&!b)return $(id+"-i").dataset.orig||"";return a&&b?hTxt(a)+" às "+hTxt(b):a?hTxt(a):"até "+hTxt(b)}
["e-time","ch-time"].forEach(id=>["-i","-f"].forEach(s=>$(id+s).addEventListener("input",()=>{$(id+"-i").dataset.orig=""})));
function setArea(id,v){const s=$(id);v=(v||"").trim();s.querySelectorAll("option[data-extra]").forEach(o=>o.remove());if(v&&![...s.options].some(o=>o.value===v)){const o=document.createElement("option");o.value=o.textContent=v;o.dataset.extra="1";s.append(o)}s.value=v}
$("e-hl").addEventListener("change",()=>{hlMexeu=true});
$("e-kind").addEventListener("change",()=>{if(hlMexeu||(editing&&Array.isArray(editing.hl)))return;const hl=hlOf({kind:$("e-kind").value,time:getHora("e-time")});hlBoxes().forEach(c=>c.checked=hl.includes(c.value))});
function openEv(id,date){
  editing=id?S.items.find(x=>x.id===id):null;const x=editing||{title:"",kind:"ev",date:date||sel,time:"",place:"",owner:"",note:"",status:"aberto",req:"",area:"",prio:""};
  $("t-dlg").textContent=editing?"Editar tarefa":date&&pd(date)?`Nova tarefa para ${full(pd(date))}`:"Nova tarefa";
  $("e-title").value=x.title;$("e-kind").value=x.kind;$("e-date").value=x.date;setHora("e-time",x.time);$("e-place").value=x.place||"";$("e-owner").value=x.owner||"";$("e-note").value=x.note||"";
  $("e-status").value=ST[x.status]?x.status:"aberto";$("e-req").value=x.req||"";setArea("e-area",x.area);$("e-prio").value=PR[x.prio]?x.prio:"";
  hlMexeu=false;{const hl=hlOf(x);hlBoxes().forEach(c=>c.checked=hl.includes(c.value))}
  $("e-del").style.display=editing?"":"none";
  const pn=$("e-perm");pn.hidden=!PREVIEW||SRV!==null;pn.textContent="Pré-visualização: a tarefa fica salva só neste navegador. Para a equipe ver, use a Agenda Marketing publicada.";
  open("ov-ev");
}
$("fev").addEventListener("submit",e=>{e.preventDefault();
  const v={title:$("e-title").value.trim(),kind:$("e-kind").value,date:$("e-date").value,time:getHora("e-time"),place:$("e-place").value.trim(),owner:$("e-owner").value.trim(),note:$("e-note").value.trim(),status:$("e-status").value,req:$("e-req").value.trim(),area:$("e-area").value.trim(),prio:$("e-prio").value,atualizado:TODAY};
  if(!v.title||!pd(v.date))return;
  if(!ST[v.status])v.status="aberto";
  if(hlMexeu||(editing&&Array.isArray(editing.hl)))v.hl=hlBoxes().filter(c=>c.checked).map(c=>c.value);
  const was=!!editing;let x=editing;
  if(x)Object.assign(x,v);else{x={id:newId("e"),aberto:TODAY,...v};S.items.push(x)}
  setSel(v.date);close("ov-ev");persist(x,was?"Tarefa atualizada":"Tarefa criada");
});
$("e-cancel").addEventListener("click",()=>close("ov-ev"));

/* janela de chamado (para todos; quem não administra edita só os próprios) */
let chEd=null;
function openCh(id,date){
  chEd=id?S.items.find(x=>x.id===id):null;
  const x=chEd||{title:"",note:"",date:date||TODAY,kind:"ev",prio:"",area:"",owner:"",time:"",status:"aberto",req:""};
  $("t-ch").textContent=chEd?"Editar chamado":"Abrir chamado";
  $("ch-title").value=x.title;$("ch-desc").value=x.note||"";$("ch-date").value=x.date||"";$("ch-kind").value=KIND[x.kind]?x.kind:"ev";
  $("ch-prio").value=PR[x.prio]?x.prio:"";setArea("ch-area",x.area);$("ch-owner").value=x.owner||"";setHora("ch-time",x.time);$("ch-req").value=x.req||"";
  const st=ST[x.status]?x.status:"aberto",b=$("ch-badge");b.textContent=STCH[st];b.className="badge st-"+st;
  $("ch-save").textContent=chEd?"Salvar alterações":"Criar chamado";
  $("ch-del").hidden=!chEd;
  const by=chEd?chEd.by:me.id;
  $("ch-reqwrap").hidden=!!by;$("ch-req").required=!by;
  $("ch-who").innerHTML=by?`Solicitante: <b data-by="${esc(by)}">você</b>`:"Informe seu nome no campo Solicitante.";
  const pn=$("ch-perm");
  if(!canTicket()){pn.hidden=false;pn.textContent="Seu acesso à Agenda Marketing é só de leitura. Para abrir chamados, peça o papel de Colaborador a quem administra a agenda.";$("ch-save").disabled=true}
  else{pn.hidden=!PREVIEW||SRV!==null;pn.textContent="Pré-visualização: o chamado fica salvo só neste navegador. Para a equipe ver, use a Agenda Marketing publicada.";$("ch-save").disabled=false}
  open("ov-ch");$("ch-title").focus();fillNames();
}
$("fch").addEventListener("submit",e=>{e.preventDefault();if(!canTicket())return;
  const v={title:$("ch-title").value.trim(),note:$("ch-desc").value.trim(),date:$("ch-date").value,kind:$("ch-kind").value,prio:$("ch-prio").value,area:$("ch-area").value.trim(),owner:$("ch-owner").value.trim(),time:getHora("ch-time"),atualizado:TODAY};
  if(!$("ch-reqwrap").hidden)v.req=$("ch-req").value.trim();
  if(!v.title||!pd(v.date))return;
  let x,msg;
  if(chEd){x=chEd;Object.assign(x,v);msg="Chamado atualizado"}
  else{x={id:newId("c"),status:"aberto",place:"",req:"",by:me.id||null,aberto:TODAY,...v};S.items.push(x);msg="Chamado aberto. A equipe de marketing acompanha por aqui."}
  setSel(x.date);close("ov-ch");persist(x,msg);
});
$("ch-cancel").addEventListener("click",()=>close("ov-ch"));
$("ch-x").addEventListener("click",()=>close("ov-ch"));

/* exclusão, usada pelo formulário de tarefa e pela janela de chamado */
let delCtx=null;
function askConfirm(title,msg,yes,back,run){delCtx={back,run};$("t-dd").textContent=title;$("del-name").textContent=msg;$("d-yes").textContent=yes;$(back).classList.remove("open");open("ov-del")}
function askDel(x,back){askConfirm("Excluir esta tarefa?",`${x.title} (${full(pd(x.date))}). Esta ação remove a tarefa para todos.`,"Excluir",back,()=>{S.items=S.items.filter(i=>i!==x);persist(x,"Tarefa excluída",true)})}
$("e-del").addEventListener("click",()=>askDel(editing,"ov-ev"));
$("ch-del").addEventListener("click",()=>askDel(chEd,"ov-ch"));
$("d-no").addEventListener("click",()=>{close("ov-del");if(delCtx)open(delCtx.back);delCtx=null});
$("d-yes").addEventListener("click",()=>{if(!delCtx)return;const{run}=delCtx;delCtx=null;close("ov-del");run()});

$("next").addEventListener("keydown",e=>{const g=e.target.closest(".next[data-go]");if(g&&(e.key==="Enter"||e.key===" ")){e.preventDefault();g.click()}});
$("add").addEventListener("click",()=>openEv(null));
document.addEventListener("click",e=>{
  const cm=e.target.closest("[data-com]");if(cm){csel=cm.dataset.com;ss("pl-com",csel);renderCom();return}
  const ed=e.target.closest("[data-edit]");if(ed){openEv(ed.dataset.edit);return}
  const ce=e.target.closest("[data-chedit]");if(ce){openCh(ce.dataset.chedit);return}
  const de=e.target.closest("[data-dayedit]");if(de){close("ov-day");openEv(de.dataset.dayedit);return}
  const dc=e.target.closest("[data-daych]");if(dc){close("ov-day");openCh(dc.dataset.daych);return}
  // No calendário: a tarefa abre a edição (se a pessoa pode editá-la); o dia abre a lista ou um novo cadastro.
  // "+" da data: único caminho para abrir chamado (ou nova tarefa, para administradores).
  const ad=e.target.closest("[data-add]");if(ad){const k=ad.dataset.add;pick(k);focusDay(k);admin()?openEv(null,k):openCh(null,k);return}
  const te=e.target.closest("[data-tagedit]");
  if(te){const x=S.items.find(i=>i.id===te.dataset.tagedit);if(x&&(admin()||mine(x))){const k=te.closest("[data-day]").dataset.day;pick(k);focusDay(k);admin()?openEv(x.id):openCh(x.id);return}}
  // Clicar na data só seleciona o dia e mostra as tarefas no painel.
  const dy=e.target.closest("[data-day]");if(dy){const k=dy.dataset.day;pick(k);focusDay(k);return}
  const g=e.target.closest("[data-go]");if(g){pick(g.dataset.go);$("cal").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});return}
  const t=e.target.closest("[data-tab]");if(t){tab=t.dataset.tab;ss("pl-tab",tab);renderAgenda();fillNames();return}
  if(e.target.id==="dayedit")openDay(sel);
});
$("agenda").addEventListener("change",e=>{const id=e.target.dataset.st;if(!id)return;const x=S.items.find(i=>i.id===id);if(x&&ST[e.target.value]){x.status=e.target.value;x.atualizado=TODAY;persist(x,"Status: "+ST[x.status][0].toLowerCase())}});
$("prev").addEventListener("click",()=>go(view.y,view.m-1));
$("nextm").addEventListener("click",()=>go(view.y,view.m+1));
$("tday").addEventListener("click",()=>{pick(TODAY);focusDay(TODAY)});
$("dsel").addEventListener("click",e=>{try{e.target.showPicker()}catch(_){}});
$("dsel").addEventListener("change",e=>{const k=e.target.value;if(pd(k)){pick(k);focusDay(k)}});
$("msel").addEventListener("change",e=>go(view.y,+e.target.value));
$("ysel").addEventListener("change",e=>go(+e.target.value,view.m));
$("q").addEventListener("input",e=>{q=e.target.value;renderAgenda();fillNames()});
/* comunicados: criar, editar, destacar e excluir (administradores) */
let cEd=null;
function openCom(c){
  cEd=c||null;const x=c||{title:"",due:"",aud:"",body:"",st:"rascunho"};
  $("t-dc").textContent=c?"Editar comunicado":"Novo comunicado";
  $("c-title").value=x.title;$("c-due").value=x.due;$("c-aud").value=x.aud;$("c-st").value=x.st;$("c-body").value=x.body;
  const f=!!c&&c.id===S.destaque;$("c-featwrap").hidden=f;$("c-feat").checked=!S.coms.length;
  $("c-del").hidden=!c;
  open("ov-c");
}
$("editc").addEventListener("click",()=>{const c=curCom();if(c)openCom(c)});
$("newc").addEventListener("click",()=>openCom(null));
$("featc").addEventListener("click",()=>{const c=curCom();if(!c)return;S.destaque=c.id;syncCom();save("Comunicado colocado em destaque")});
$("c-cancel").addEventListener("click",()=>close("ov-c"));
$("c-del").addEventListener("click",()=>{const c=cEd;if(!c)return;
  askConfirm("Excluir este comunicado?",`${c.title}. Esta ação remove o comunicado para todos.`,"Excluir","ov-c",()=>{
    S.coms=S.coms.filter(x=>x!==c);if(S.destaque===c.id)S.destaque=S.coms[0]?S.coms[0].id:null;syncCom();csel=S.destaque;ss("pl-com",csel||"");save("Comunicado excluído")});
});
$("fc").addEventListener("submit",e=>{e.preventDefault();
  const v={title:$("c-title").value.trim(),due:pd($("c-due").value)?$("c-due").value:"",aud:$("c-aud").value.trim(),st:CST[$("c-st").value]?$("c-st").value:"rascunho",body:$("c-body").value.replace(/\r/g,"")};
  if(!v.title)return;
  let c=cEd;if(c)Object.assign(c,v);else{c=normCom({...v,id:newId("m")});S.coms.push(c)}
  if($("c-feat").checked||!S.destaque)S.destaque=c.id;
  syncCom();csel=c.id;ss("pl-com",csel);close("ov-c");save(cEd?"Comunicado atualizado":"Comunicado criado");
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){document.querySelectorAll(".ov.open").forEach(o=>close(o.id));return}
  const dy=document.activeElement&&document.activeElement.closest&&document.activeElement.closest("[data-day]");
  if(dy&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();const d=pd(dy.dataset.day),s={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];pick(iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()+s)));focusDay(sel)}
});
document.querySelectorAll(".ov").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)close(o.id)}));

$("copy").addEventListener("click",async()=>{
  const c=curCom();if(!c)return;
  const t=[c.title,...c.body.split(/\n\s*\n/).map(p=>p.trim().replace(/\*\*(.+?)\*\*/g,"$1"))].join("\n\n");
  try{await navigator.clipboard.writeText(t);toast("Texto copiado")}catch(e){toast("Não foi possível copiar. Selecione o texto e copie manualmente.")}
});

/* configurações (engrenagem) */
function applyCfg(){
  const r=document.documentElement;
  if(CFG.theme==="light"||CFG.theme==="dark")r.dataset.theme=CFG.theme;else delete r.dataset.theme;
  if(CFG.text==="lg")r.dataset.text="lg";else delete r.dataset.text;
  HUD.forEach(([k])=>document.body.classList.toggle("no-"+k,!shown(k)));
}
function renderCfg(){
  document.querySelectorAll("#ov-cfg [name=cfg-theme]").forEach(i=>i.checked=i.value===CFG.theme);
  document.querySelectorAll("#ov-cfg [name=cfg-text]").forEach(i=>i.checked=i.value===CFG.text);
  $("cfg-hud").innerHTML=HUD.map(([k,l])=>`<label class="sw"><span>${l}</span><input type="checkbox" data-hud-k="${k}"${shown(k)?" checked":""}></label>`).join("");
  $("cfg-tab").innerHTML=TABS.map(([k,l])=>`<option value="${k}"${k===CFG.tab?" selected":""}>${l}</option>`).join("");
  $("cfg-wipe").hidden=$("cfg-wipe-hint").hidden=!PREVIEW||SRV!==null;
}
$("cfg").addEventListener("click",()=>{renderCfg();open("ov-cfg")});
$("cfg-x").addEventListener("click",()=>close("ov-cfg"));
$("cfg-ok").addEventListener("click",()=>close("ov-cfg"));
$("ov-cfg").addEventListener("change",e=>{
  const t=e.target;
  if(t.name==="cfg-theme")CFG.theme=t.value;
  else if(t.name==="cfg-text")CFG.text=t.value;
  else if(t.dataset.hudK){const k=t.dataset.hudK;CFG.hide=CFG.hide.filter(x=>x!==k);if(!t.checked)CFG.hide.push(k)}
  else if(t.id==="cfg-tab"){CFG.tab=t.value;tab=t.value;ss("pl-tab",tab)}
  else return;
  ls(CKEY,CFG);applyCfg();render();
});
$("cfg-reset").addEventListener("click",()=>{CFG={...CFG0,hide:[]};ls(CKEY,null);tab=CFG.tab;ss("pl-tab",tab);applyCfg();renderCfg();render();toast("Configurações restauradas")});
$("cfg-wipe").addEventListener("click",()=>askConfirm("Apagar os dados deste navegador?","Tarefas, chamados e comunicados alterados na pré-visualização voltam aos dados iniciais. As preferências continuam.","Apagar","ov-cfg",()=>{ls(PKEY,null);location.reload()}));

applyCfg();
setEdit(false);
// Aberta pelo servidor local, a página passa a usar o banco de dados JSON.
if(PREVIEW&&/^https?:$/.test(location.protocol)){
  lerBanco().then(d=>{aplicarBanco(d);applyRole();setInterval(sincronizar,15000)}).catch(()=>{});
}
if(!PREVIEW){
  const use=n=>window.claude.use(n).catch(()=>null);
  Promise.all([use("user"),use("artifact")]).then(async([u,a])=>{
    user=u&&typeof u.profiles==="function"?u:null;api=a&&typeof a.publish==="function"?a:null;let adm=!!api;
    if(u&&typeof u.me==="function"){const m=await u.me();me.id=m.id;adm=!!api&&m.canEdit;me.write=await u.can("data.write")}
    setEdit(adm);
  });
  use("db").then(d=>{if(d&&typeof d.collection==="function"){db=d;subscribe()}});
}
}
