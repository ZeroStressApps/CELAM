const MONTHS=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const DAILY_CELEBRATION_PHRASES=["La vida, que ya es bastante motivo.", "Los pequeños momentos que nos hacen felices.", "Que estamos aquí y podemos compartir.", "Los días tranquilos y las buenas noticias.", "Las nuevas oportunidades que trae cada mañana.", "Las cosas sencillas que hacen grande la vida.", "Las ganas de seguir sumando momentos.", "Todo lo bueno que todavía está por llegar.", "Los ratos en familia, aunque a veces sean un caos.", "Las sobremesas que nunca tienen fin.", "Las risas que compartimos juntos.", "Los abrazos que siempre llegan a tiempo.", "Tener personas con las que contar.", "Las reuniones familiares y las historias de siempre.", "Los recuerdos que seguimos construyendo.", "Estar cerca, aunque a veces estemos lejos.", "Las buenas pelis y las mejores series.", "Un café sin prisas.", "Los domingos de sofá, peli y manta.", "Una buena comida en buena compañía.", "Las canciones que nos sabemos de memoria.", "Los viajes que soñamos y los que ya vivimos.", "Los paseos sin rumbo y las conversaciones inesperadas.", "Los días de sol y las tardes junto al mar.", "Las tonterías que nos hacen reír.", "Las anécdotas que nunca nos cansamos de contar.", "Las locuras familiares que algún día serán leyenda.", "Reírnos de nosotros mismos.", "Los planes improvisados que salen mejor de lo esperado.", "Que todavía nos queden tantas cosas por hacer.", "Los nuevos comienzos.", "Los sueños que siguen pendientes.", "Las segundas oportunidades.", "La gente bonita que se cruza en nuestro camino.", "Los proyectos que nos ilusionan.", "La capacidad de volver a empezar.", "Las sorpresas que todavía no conocemos.", "Que hoy es hoy y hay que aprovecharlo.", "Que siempre hay algo bueno que brindar.", "¡Que estamos vivos y eso ya merece una celebración!"];

function dailyCelebrationPhrase(date=new Date()){
  const dayNumber=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  const index=((dayNumber%DAILY_CELEBRATION_PHRASES.length)+DAILY_CELEBRATION_PHRASES.length)%DAILY_CELEBRATION_PHRASES.length;
  return DAILY_CELEBRATION_PHRASES[index];
}
const MIROLEJAS_2027=[
  {title:"LA JOTA MIRONA",text:"Cambian las modas y las generaciones, pero los Mirones seguimos dando guerra en todas las reuniones"},
  {title:"TORTILLA ESPAÑOLA",text:"Esto nos demuestra que el pensamiento crítico nos lleva a problemas irresolubles"},
  {title:"LA PEDIDA",text:"Lo que importa de verdad en una relación no es la perfección, sino la naturalidad, el sentido del humor y la complicidad de saber reírse juntos incluso en los momentos más ‘sonoros’ e incómodos"},
  {title:"¡UN RELOJ!",text:"Lo importante es el qué, es indiferente el cómo"},
  {title:"LA BAÑERA",text:"Hay que querer a tus hermanos para aumentar tu seguridad"},
  {title:"EL ENREDÓN",text:"Dios escribe derecho con los renglones torcidos. Vaya, ya me he enredao"},
  {title:"CHINITO TÚ, …",text:"Antes de darlo por sentado, mira bien lo que has encontrado"},
  {title:"EL BORREGUINO",text:"La paciencia tiene un límite...sobre todo cuando un borreguino con lacito rojo te madruga tres días seguidos; a veces hasta el regalo hecho con más cariño acaba pidiendo a gritos pasar a la cazuela"},
  {title:"VISITA TURÍSTICA A TOLEDO",text:"La capacidad de asombro es diferente en los adultos que los niños... Para gusto los colores!!!!"},
  {title:"EL CAMIÓN",text:"Con constancia y esfuerzo podemos conseguir todo aquello que nos propongamos. Todo esfuerzo antes o después tiene su recompensa"},
  {title:"ANGELITA Y EL SELLO",text:"Vísteme despacio que tengo prisa"},
  {title:"WHY I LIKE CHRISTMAS",text:"Si la ilusión guía el camino, no hay obstáculo en el destino"}
];
let activeMonthDetailTab="dates";
const REMINDERS_KEY="celam-personal-reminders-v1";
const POPUP_KEY="celam-shown-reminders-v1";
const REMINDERS_COLLECTION="reminders";
function reminderDisplayTitle(title){return String(title||"").replace(/\s·\s/g," ");}
let REMINDER_USER_UID="";
let REMINDER_USER_NAME="";
let REMINDERS_SYNCING=false;
let EDITING_REMINDER_ID="";

function reminderStorageKey(){
  return REMINDER_USER_UID ? `${REMINDERS_KEY}:${REMINDER_USER_UID}` : null;
}
function popupStorageKey(){
  return REMINDER_USER_UID ? `${POPUP_KEY}:${REMINDER_USER_UID}` : null;
}
function reminderDb(){
  return window.CELAM_FIRESTORE_DB || null;
}
function cacheReminders(){
  const key=reminderStorageKey();
  if(!key)return;
  try{localStorage.setItem(key,JSON.stringify(data.reminders));}catch(e){console.warn("CELAM: no se pudo guardar la copia local",e)}
}
function readCachedReminders(){
  const key=reminderStorageKey();
  if(!key)return [];
  try{
    const parsed=JSON.parse(localStorage.getItem(key)||"[]");
    return Array.isArray(parsed)?parsed:[];
  }catch(e){return []}
}

async function syncRemindersFromFirestore(){
  const db=reminderDb();
  const uid=REMINDER_USER_UID;
  if(!db||!uid)return;
  REMINDERS_SYNCING=true;
  try{
    const snap=await db.collection("users").doc(uid).collection(REMINDERS_COLLECTION).get();
    const remote=snap.docs.map(doc=>({id:doc.id,...doc.data()}));

    if(remote.length===0){
      // Primera sincronización: conserva los recordatorios locales existentes.
      // Solo se suben si Firestore está realmente vacío para ese usuario.
      const local=readCachedReminders();
      if(local.length){
        const batch=db.batch();
        local.forEach(r=>{
          const id=String(r.id||`${Date.now()}-${Math.random().toString(36).slice(2)}`);
          r.id=id;
          batch.set(db.collection("users").doc(uid).collection(REMINDERS_COLLECTION).doc(id),r);
        });
        await batch.commit();
        data.reminders=local;
      }else{
        data.reminders=[];
      }
    }else{
      data.reminders=remote;
    }
    cacheReminders();
    render();
    checkDueReminders();
  }catch(error){
    console.error("CELAM: no se pudieron sincronizar los recordatorios con Firestore:",error);
    // Si Firestore no está disponible, seguimos mostrando la copia local.
    data.reminders=readCachedReminders();
    render();
  }finally{
    REMINDERS_SYNCING=false;
  }
}

function setReminderUser(userOrUid, memberName=""){
  const uid=typeof userOrUid==="string"?userOrUid:(userOrUid?.uid||"");
  REMINDER_USER_UID=uid;
  REMINDER_USER_NAME=String(memberName||"");
  if(!uid){
    data.reminders=[];
    render();
    return;
  }

  data.reminders=readCachedReminders();
  render();
  // Firestore es la fuente compartida entre dispositivos.
  syncRemindersFromFirestore();
}
window.CELAM_SET_REMINDER_USER=setReminderUser;
const $=s=>document.querySelector(s);

function clone(o){return JSON.parse(JSON.stringify(o))}

function loadReminders(){
  return readCachedReminders();
}

async function saveReminders(){
  cacheReminders();
  const db=reminderDb(),uid=REMINDER_USER_UID;
  if(!db||!uid)return;

  try{
    const col=db.collection("users").doc(uid).collection(REMINDERS_COLLECTION);
    const existing=await col.get();
    const currentIds=new Set(data.reminders.map(r=>String(r.id)));
    const batch=db.batch();
    existing.docs.forEach(doc=>{
      if(!currentIds.has(doc.id))batch.delete(doc.ref);
    });
    data.reminders.forEach(r=>{
      const id=String(r.id||`${Date.now()}-${Math.random().toString(36).slice(2)}`);
      r.id=id;
      batch.set(col.doc(id),r);
    });
    await batch.commit();
    cacheReminders();
  }catch(error){
    console.error("CELAM: no se pudieron guardar los recordatorios en Firestore:",error);
  }
}

// Los recordatorios se guardan en Firestore por UID y además mantienen una copia local de respaldo.
// Datos oficiales: siempre vienen de data.js.
// Solo los recordatorios se guardan localmente en el dispositivo.
let data={
  year:Number(CELAM_DEFAULT_DATA.year)||2026,
  theme:CELAM_DEFAULT_DATA.theme||"Nuestro año juntos",
  people:[],
  reminders:[]
};

// Solo auth.js puede llamar a esta función después de validar autorización y consentimiento.
window.CELAM_LOAD_FAMILY_DATA=function(remoteData){
  if(!remoteData || !Array.isArray(remoteData.people)) throw new Error("Los datos familiares de Firestore no tienen el formato esperado.");
  data.year=Number(remoteData.year)||2026;
  data.theme=String(remoteData.theme||"Nuestro año juntos");
  data.people=normalizeFamilyPeople(remoteData.people).map(person=>Object.freeze({...person}));
  viewDate=new Date(data.year,new Date().getMonth(),1);
  render();
};

let viewDate=new Date(data.year,new Date().getMonth(),1);
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}
function initials(name){return String(name||"?").split(" ").filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()}
function normalizeFamilyPeople(source){
  const people=source.map(person=>({...person}));
  people.forEach(p=>{
    const originalName=String(p.name||"").trim().toLocaleLowerCase("es");
    const n=originalName;
    if(n==="alvaro") p.name="Álvaro";
    if(n==="marta c." || (n==="marta" && p.birthday==="2000-08-15")) p.name="Marta Comellas";
    if(n==="marta g." || (n==="marta" && p.birthday==="2000-02-23")) p.name="Marta Gago";
    if(n==="marta m." || (n==="marta" && p.birthday==="2000-06-04")) p.name="Marta Moreton";
    if(n==="laura r." || (n==="laura" && p.birthday==="2000-04-24")) p.name="Laura Rosinach";
    if(n==="laura s." || (n==="laura" && p.birthday==="2000-09-19")) p.name="Laura Somacarrera";
    if(n==="daniel j.") p.name="Daniel";
    if(n==="alfredo") p.saint="12/01";
    if(n==="pablo") p.saint="29/06";
    if(n==="lali") p.saint="10/12";
    if((n==="modesto" || n==="pilar") && p.saint) p.saint="";
    // Marta Moreton: el nombre puede llegar como "Marta M." desde Firestore.
    // La fecha se fuerza después de normalizar el nombre para que Agenda y Calendario
    // utilicen el mismo dato, sin depender del orden de las condiciones anteriores.
    if(
      String(p.name||"").trim().toLocaleLowerCase("es")==="marta moreton" ||
      originalName==="marta m." ||
      (originalName==="marta" && /^\d{4}-06-04$/.test(String(p.birthday||"")))
    ){
      p.name="Marta Moreton";
      p.birthday="2000-06-02";
    }
    if(n==="sofía" || n==="sofia") { p.name="Sofía"; p.birthday="2000-03-21"; p.saint="30/09"; p.calendarOnly=true; }
    if(n==="eduardo" && p.birthday==="2000-08-28") p.name="Eduardo padre";
    if(n==="eduardo" && p.birthday==="2000-01-10") p.name="Eduardo hijo";
    if(n==="guillermo" && p.birthday==="2000-02-16") p.name="Guillermo padre";
    if(n==="guillermo" && p.birthday==="2000-03-14") p.name="Guillermo hijo";
    if(n==="pilar" && p.birthday==="2000-12-28") p.birthday="";
    if(n==="modesto" && p.birthday==="2000-02-02") p.birthday="";
  });
  if(!people.some(p=>String(p.name||"").toLocaleLowerCase("es")==="sofía")){
    people.push({name:"Sofía",birthday:"2000-03-21",saint:"30/09",calendarOnly:true});
  }
  return people;
}
function personDisplayName(p){ return String(p?.name||"").trim(); }
function memorialEvents(y,m,d){
  const events=[];
  if(m===11&&d===3) events.push({type:"memorial",title:"Illa",icon:"🕯️"});
  if(m===3&&d===7) events.push({type:"memorial",title:"Papamó",icon:"🕯️"});
  return events;
}
function saintDate(v){
  const m=String(v||"").trim().match(/^(\d{1,2})[\/-](\d{1,2})$/);
  return m?{day:Number(m[1]),month:Number(m[2])}:null;
}
function birthdayDate(p,year){
  if(!p.birthday)return null;
  const d=new Date(p.birthday+"T00:00:00");
  return new Date(year,d.getMonth(),d.getDate());
}
function saintDateFor(p,year){
  const s=saintDate(p.saint);
  return s?new Date(year,s.month-1,s.day):null;
}
function dateKey(y,m,d){return `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`}
function nextAnnualDate(p,type,from=new Date()){
  const y=from.getFullYear();
  let d=type==="birthday"?birthdayDate(p,y):saintDateFor(p,y);
  if(!d)return null;
  const today=new Date(y,from.getMonth(),from.getDate());
  if(d<today)d=type==="birthday"?birthdayDate(p,y+1):saintDateFor(p,y+1);
  return d;
}
function render(){
  const currentYear=viewDate.getFullYear();
  if(currentYear!==2027) activeMonthDetailTab="dates";
  $("#yearTitle").textContent=currentYear;
  const anniversaryBadge=$("#anniversaryBadge");
  const anniversaryYears={2027:20,2037:30,2047:40,2057:50};
  const anniversary=anniversaryYears[currentYear];
  if(anniversaryBadge){
    anniversaryBadge.hidden=!anniversary;
    if(anniversary) anniversaryBadge.textContent=`✦ ${anniversary}.º ANIVERSARIO ✦`;
  }
  $("#themeTitle").textContent=data.theme;
  $("#monthTitle").textContent=MONTHS[viewDate.getMonth()];
  renderTodayCelebrations();
  renderCalendar();renderMonthEvents();renderNextBirthday();renderNextReminder();
  renderContacts();renderReminders();renderCalendarSearch("");
  checkDueReminders();
}
function eventsFor(y,m,d){
  const out=[];
  data.people.forEach(p=>{
    const b=birthdayDate(p,y);
    if(b&&b.getMonth()+1===m&&b.getDate()===d)out.push({type:"birthday",title:personDisplayName(p)});
    const s=saintDateFor(p,y);
    if(s&&s.getMonth()+1===m&&s.getDate()===d)out.push({type:"saint",title:personDisplayName(p)});
  });
  // Agrupaciones familiares para que las felicitaciones no se confundan.
  if(m===7&&d===29){
    const martas=out.filter(e=>e.type==="saint"&&/^Marta /.test(e.title));
    if(martas.length){
      for(let i=out.length-1;i>=0;i--) if(out[i].type==="saint"&&(/^Marta /.test(out[i].title)||out[i].title==="Beatriz")) out.splice(i,1);
      out.push({type:"saint",title:"Las Martas"},{type:"saint",title:"Beatriz"});
    }
  }
  if(m===10&&d===4){
    const franciscos=out.filter(e=>e.type==="saint"&&/^(Paco|Frank|Fran|Francisco)/i.test(e.title));
    if(franciscos.length){
      for(let i=out.length-1;i>=0;i--) if(out[i].type==="saint"&&/^(Paco|Frank|Fran|Francisco)/i.test(out[i].title)) out.splice(i,1);
      out.push({type:"saint",title:"Los Franciscos"});
    }
  }
  out.push(...memorialEvents(y,m,d));
  data.reminders.forEach(r=>{
    if(r.date===dateKey(y,m,d)&&!r.done)out.push({type:"reminder",title:r.title});
  });
  return out;
}

function renderTodayCelebrations(){
  const now=new Date(),items=eventsFor(now.getFullYear(),now.getMonth()+1,now.getDate())
    .filter(e=>e.type==="birthday"||e.type==="saint"||e.type==="memorial");
  const list=$("#todayCelebrationsList");
  if(!list)return;
  $("#todayCelebrationsTitle").textContent="Hoy celebramos...";
  list.innerHTML=items.length?items.map(e=>`<article class="today-celebration-item ${e.type}"><span class="today-celebration-icon" aria-hidden="true">${e.type==="birthday"?"🎂":e.type==="memorial"?"🕯️":"😇"}</span><div><strong>${esc(e.title.replace(/^🎂 /,""))}</strong><span>${e.type==="birthday"?"Cumpleaños":e.type==="memorial"?"En recuerdo":""}</span></div></article>`).join(""):`<p class="today-celebrations-empty">${esc(dailyCelebrationPhrase(now))}</p>`;
}

function renderCalendar(){
  const grid=$("#calendarGrid");grid.innerHTML="";
  const y=viewDate.getFullYear(),m=viewDate.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),prev=new Date(y,m,0).getDate();
  for(let i=0;i<42;i++){
    const offset=i-start+1;let dn=offset,cm=m,cy=y;
    if(offset<1){dn=prev+offset;cm=m-1;if(cm<0){cm=11;cy--}}
    else if(offset>days){dn=offset-days;cm=m+1;if(cm>11){cm=0;cy++}}
    const cell=document.createElement("div");cell.className="day"+(cm!==m?" other-month":"");
    const now=new Date();
    if(cy===now.getFullYear()&&cm===now.getMonth()&&dn===now.getDate())cell.classList.add("today");
    cell.innerHTML=`<div class="day-number">${dn}</div><div class="day-events"></div>`;
    const wrap=cell.querySelector(".day-events"),events=eventsFor(cy,cm+1,dn);
    events.slice(0,3).forEach(e=>{const p=document.createElement("div");p.className=`event-pill ${e.type}`;const icon=e.type==="saint"?"😇":e.type==="memorial"?"🕯️":"🎂";const name=document.createElement("span");name.className="event-name";name.textContent=e.type==="reminder"?e.title.replace(/\s·\s/g," ").replace(/\bcumpleaños\b/gi,"cumple"):e.title;const ico=document.createElement("span");ico.className="event-icon";ico.textContent=icon;p.append(ico,name);wrap.appendChild(p)});
    if(events.length>3){const p=document.createElement("div");p.className="event-pill more";p.textContent=`+${events.length-3} más`;wrap.appendChild(p)}
    grid.appendChild(cell);
  }
}
function renderMonthEvents(){
  const m=viewDate.getMonth()+1,y=viewDate.getFullYear(),items=[];
  data.people.forEach(p=>{
    const d=birthdayDate(p,y);
    if(d&&d.getMonth()+1===m)items.push({day:d.getDate(),icon:"🎂",title:personDisplayName(p),detail:"Cumpleaños"});
    const s=saintDateFor(p,y);
    if(s&&s.getMonth()+1===m)items.push({day:s.getDate(),icon:"saint",title:personDisplayName(p),detail:`${s.getDate()} de ${MONTHS[m-1].toLowerCase()}`});
  });
  if(m===7){
    for(let i=items.length-1;i>=0;i--) if(items[i].day===29&&items[i].icon==="saint") items.splice(i,1);
    items.push({day:29,icon:"😇",title:"Las Martas",detail:"Santo"},{day:29,icon:"😇",title:"Beatriz",detail:"Santo"});
  }
  if(m===10){
    for(let i=items.length-1;i>=0;i--) if(items[i].day===4&&items[i].icon==="saint") items.splice(i,1);
    items.push({day:4,icon:"😇",title:"Los Franciscos",detail:"Santo"});
  }
  if(m===11) items.push({day:3,icon:"🕯️",title:"Illa",detail:"En recuerdo"});
  if(m===3) items.push({day:7,icon:"🕯️",title:"Papamó",detail:"En recuerdo"});
  data.reminders.filter(r=>!r.done&&r.date.startsWith(`${y}-${String(m).padStart(2,"0")}-`)).forEach(r=>items.push({day:Number(r.date.slice(-2)),icon:"🔔",title:reminderDisplayTitle(r.title),detail:r.time?`${r.date.slice(-2)} de ${MONTHS[m-1].toLowerCase()} · ${r.time}`:`${r.date.slice(-2)} de ${MONTHS[m-1].toLowerCase()}`}));
  items.sort((a,b)=>a.day-b.day);

  const tabs=$("#monthDetailTabs"),eventsPanel=$("#monthEvents"),mirolejaPanel=$("#mirolejaPanel");
  const isMirolejaYear=y===2027;
  if(tabs){
    if(isMirolejaYear){
      tabs.hidden=false;
      tabs.style.display="flex";
      tabs.setAttribute("aria-hidden","false");
      if(!$("#datesTab")||!$("#mirolejaTab")){
        tabs.innerHTML='<button type="button" class="month-detail-tab active" id="datesTab" role="tab" aria-selected="true">Fechas importantes</button><button type="button" class="month-detail-tab" id="mirolejaTab" role="tab" aria-selected="false">Miroleja</button>';
      }
    }else{
      activeMonthDetailTab="dates";
      tabs.replaceChildren();
      tabs.hidden=true;
      tabs.style.display="none";
      tabs.setAttribute("aria-hidden","true");
    }
  }
  if(!isMirolejaYear) activeMonthDetailTab="dates";

  if(isMirolejaYear){
    const miroleja=MIROLEJAS_2027[m-1];
    $("#mirolejaTitle").textContent=miroleja.title;
    $("#mirolejaText").textContent=miroleja.text;
    $("#datesTab").classList.toggle("active",activeMonthDetailTab==="dates");
    $("#mirolejaTab").classList.toggle("active",activeMonthDetailTab==="miroleja");
    $("#datesTab").setAttribute("aria-selected",String(activeMonthDetailTab==="dates"));
    $("#mirolejaTab").setAttribute("aria-selected",String(activeMonthDetailTab==="miroleja"));
    eventsPanel.hidden=activeMonthDetailTab!=="dates";
    mirolejaPanel.hidden=activeMonthDetailTab!=="miroleja";
  }else{
    eventsPanel.hidden=false;
    mirolejaPanel.hidden=true;
  }
  $("#detailTitle").textContent=activeMonthDetailTab==="miroleja"&&isMirolejaYear?"Miroleja de "+MONTHS[m-1].toLowerCase():"Fechas importantes de "+MONTHS[m-1].toLowerCase();
  eventsPanel.innerHTML=items.length?items.map(i=>`<div class="event-item"><div class="event-date">${i.icon==="saint"?"😇":i.icon}<br>${i.day}</div><div><strong>${esc(i.title)}</strong><span>${esc(i.detail)}</span></div></div>`).join(""):`<div class="empty">Todavía no hay fechas configuradas para este mes.</div>`;
}
function renderNextBirthday(){
  const today=new Date();
  const fromTomorrow=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1);
  const candidates=[];
  data.people.forEach(p=>{
    const birthday=nextAnnualDate(p,"birthday",fromTomorrow);
    const saint=nextAnnualDate(p,"saint",fromTomorrow);
    if(birthday)candidates.push({person:p,date:birthday,type:"birthday"});
    if(saint)candidates.push({person:p,date:saint,type:"saint"});
  });
  candidates.sort((a,b)=>a.date-b.date);
  const next=candidates[0];
  const nameEl=$("#nextBirthdayName");
  const dateEl=$("#nextBirthdayDate");
  const card=nameEl?.closest(".info-card");
  if(card){
    const icon=card.querySelector(".card-icon");
    if(icon)icon.textContent=next?(next.type==="birthday"?"🎂":"😇"):"🎉";
  }
  if(!next){
    nameEl.textContent="No hay próximas celebraciones";
    dateEl.textContent="";
    return;
  }
  const sameDay=candidates.filter(item=>item.date.getTime()===next.date.getTime());
  nameEl.textContent=sameDay.map(item=>personDisplayName(item.person)).join(", ");
  dateEl.textContent=`${next.type==="birthday"?"🎂":"😇"} ${next.date.getDate()} de ${MONTHS[next.date.getMonth()].toLowerCase()}`;
}
function renderNextReminder(){
  const now=Date.now(),rs=data.reminders.filter(r=>!r.done&&new Date(`${r.date}T${r.time||"23:59"}`).getTime()>=now).sort((a,b)=>new Date(`${a.date}T${a.time||"23:59"}`)-new Date(`${b.date}T${b.time||"23:59"}`)),r=rs[0];
  $("#nextReminderTitle").textContent=r?reminderDisplayTitle(r.title):"No hay recordatorios";
  $("#nextReminderDate").textContent=r?`${r.date}${r.time?" · "+r.time:""}`:"Añade uno desde Recordatorios";
}

function renderContacts(){
  const c=$("#contactsList");
  const q=($("#agendaSearch")?.value||"").trim().toLowerCase();

  const people=data.people.filter(p => !p.calendarOnly).filter(p =>
    [personDisplayName(p),p.name,p.phone,p.email,p.address,p.address2]
      .some(v => String(v||"").toLowerCase().includes(q))
  );

  if(!people.length){
    c.innerHTML=`<div class="empty">
      ${q
        ? "No hemos encontrado a nadie con esa búsqueda."
        : "Todavía no hay familiares en la agenda."}
    </div>`;
    return;
  }

  c.innerHTML=people.map(p=>{

    const addresses=[p.address,p.address2].filter(Boolean);

    const addressHtml=addresses.map((address,i)=>{

      if(address==="Con Dios"){
        return `<div>🕊️ Con Dios</div>`;
      }

      return `
        <div class="address-line">
          📍 ${esc(address)}
          <a
            class="map-action"
            target="_blank"
            rel="noopener"
            href="${mapsUrl(address)}"
          >
            📍 Cómo llegar${addresses.length>1 ? ` (${i+1})` : ""}
          </a>
        </div>
      `;
    }).join("");

    const actions=[];

    if(p.phone){
      actions.push(`
        <a href="tel:${esc(p.phone)}">
          📞 Llamar
        </a>
      `);
    }

    if(p.email){
      actions.push(`
        <a href="mailto:${esc(p.email)}">
          ✉️ Email
        </a>
      `);
    }

    return `
      <article class="contact-card">

        <div class="contact-avatar">
          ${esc(initials(personDisplayName(p)))}
        </div>

        <div class="contact-body">

          <strong>${esc(personDisplayName(p))}</strong>

          <div class="contact-detail">

            ${p.birthday
              ? `🎂 ${formatBirthday(p.birthday)}`
              : ""}

            ${p.saint
              ? `<br>😇 Santo: ${esc(p.saint)}`
              : ""}

            ${addressHtml}

            ${p.phone
              ? `<br>📞 ${esc(p.phone)}`
              : ""}

            ${p.email
              ? `<br>✉️ ${esc(p.email)}`
              : ""}

          </div>

          <div class="contact-actions">
            ${actions.join("")}
          </div>

        </div>

      </article>
    `;

  }).join("");
}

function formatBirthday(v){const d=new Date(v+"T00:00:00");return `${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`}

// Limpia la dirección únicamente para Google Maps.
// Conserva calle + número + código postal + ciudad y elimina el piso/puerta.
// La dirección completa sigue mostrándose en la Agenda.
function mapsAddress(address){
  const parts = String(address || "")
    .split(",")
    .map(p => p.trim())
    .filter(Boolean);

  const cpIndex = parts.findIndex(p => /^\d{5}$/.test(p));

  if (cpIndex >= 2) {
    return [
      ...parts.slice(0, 2),
      ...parts.slice(cpIndex)
    ].join(", ");
  }

  return address;
}

function mapsUrl(address){
  const cleanAddress = mapsAddress(address);

  return "https://www.google.com/maps/dir/?api=1&destination="
    + encodeURIComponent(cleanAddress)
    + "&travelmode=driving";
}

function renderCalendarSearch(query){
  const c=$("#calendarSearchResults");if(!c)return;
  const q=String(query||"").trim().toLowerCase();
  if(!q){c.innerHTML="";return}
  const results=[];
  data.people.forEach((p,index)=>{
    const name=personDisplayName(p).toLowerCase();
    if(!name.includes(q))return;
    const b=birthdayDate(p,data.year),s=saintDateFor(p,data.year);
    if(b)results.push({index,type:"birthday",icon:"🎂",label:"Cumpleaños",day:b.getDate(),month:b.getMonth(),person:p});
    if(s)results.push({index,type:"saint",icon:"saint",label:"Santo",day:s.getDate(),month:s.getMonth(),person:p});
  });
  if(!results.length){c.innerHTML=`<div class="empty">No hemos encontrado a nadie con ese nombre.</div>`;return}
  c.innerHTML=results.map(r=>`<button class="search-result" data-search-person="${r.index}" data-search-month="${r.month}"><span>${r.icon==="saint"?"😇":r.icon}</span><div><strong>${esc(r.person.name)}</strong><small>${r.label}: ${r.day} de ${MONTHS[r.month].toLowerCase()}</small></div></button>`).join("");
  c.querySelectorAll("[data-search-person]").forEach(b=>b.onclick=()=>{
    viewDate=new Date(data.year,Number(b.dataset.searchMonth),1);
    render();
    document.querySelector("#calendarView .calendar-section")?.scrollIntoView({behavior:"smooth"});
  });
}

function renderReminders(){
  const c=$("#remindersList"),rs=[...data.reminders].sort((a,b)=>new Date(`${a.date}T${a.time||"23:59"}`)-new Date(`${b.date}T${b.time||"23:59"}`));
  if(!rs.length){c.innerHTML=`<div class="empty">No tienes recordatorios todavía.</div>`;return}
  c.innerHTML=rs.map((r,i)=>`<article class="reminder-item ${r.done?"completed":""}">
    <div class="reminder-main"><div class="reminder-icon">🔔</div><div><strong>${esc(reminderDisplayTitle(r.title))}</strong><span>${esc(r.date)}${r.time?" · "+esc(r.time):""}${r.note?" · "+esc(r.note):""}</span></div></div>
    <div class="reminder-actions"><button class="edit-btn" data-edit="${i}" aria-label="Modificar">✎</button><button class="done-btn" data-done="${i}" aria-label="Marcar completado">${r.done?"↩":"✓"}</button><button class="delete-btn" data-delete="${i}" aria-label="Eliminar">×</button></div>
  </article>`).join("");
  c.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{
    const r=rs[Number(b.dataset.edit)];
    openReminder(r);
  });
  c.querySelectorAll("[data-done]").forEach(b=>b.onclick=()=>{
    const r=rs[Number(b.dataset.done)],real=data.reminders.indexOf(r);
    data.reminders[real].done=!data.reminders[real].done;saveReminders().finally(render);
  });
  c.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{
    const r=rs[Number(b.dataset.delete)];
    data.reminders.splice(data.reminders.indexOf(r),1);saveReminders().finally(render);
  });
}

let reminderPeopleOptions=[];
function populateReminderPeople(){
  const select=$("#reminderPerson");if(!select)return;
  const excludedFromCongratulations=new Set(["modesto","pilar"]);
  reminderPeopleOptions=data.people
    .map((p,i)=>({p,i}))
    .filter(({p})=>!p.calendarOnly)
    .filter(({p})=>!excludedFromCongratulations.has(String(p.name||"").trim().toLocaleLowerCase("es")))
    .sort((a,b)=>{
      const aConDios=/\\bcon\\s+dios\\b/i.test(String(a.p.address||""));
      const bConDios=/\\bcon\\s+dios\\b/i.test(String(b.p.address||""));
      return Number(aConDios)-Number(bConDios);
    });
  $("#reminderPersonSearch").value="";
  filterReminderPeople("");
  updateReminderDate();
}
function filterReminderPeople(query){
  const select=$("#reminderPerson");if(!select)return;
  const previous=select.value;
  const q=String(query||"").trim().toLocaleLowerCase("es");
  const matches=reminderPeopleOptions.filter(({p})=>p.name.toLocaleLowerCase("es").includes(q));
  select.innerHTML=matches
    .map(({p,i})=>`<option value="${i}">${esc(p.name)}</option>`)
    .join("");
  if(matches.some(({i})=>String(i)===previous)) select.value=previous;
  else if(matches.length) select.value=String(matches[0].i);
  updateReminderDate();
}
function updateReminderDate(){
  const p=data.people[Number($("#reminderPerson")?.value||0)],type=$("#reminderType")?.value;
  if(!p||!type)return;
  const d=nextAnnualDate(p,type,new Date());
  if(!d)return;
  $("#reminderDate").value=dateKey(d.getFullYear(),d.getMonth()+1,d.getDate());
  $("#reminderPreview").textContent=`Se guardará para el próximo ${type==="birthday"?"cumpleaños":"santo"} de ${p.name}.`;
}
function openReminder(reminder=null){
  EDITING_REMINDER_ID = reminder?.id || "";
  $("#reminderForm").reset();
  populateReminderPeople();
  if(!reminder && $("#reminderType")){
    $("#reminderType").value="birthday";
    $("#reminderType").selectedIndex=0;
  }
  if(reminder){
    const personIndex=data.people.findIndex(p=>{
      const expected=`${p.name} ${reminder.type==="saint"?"santo":"cumpleaños"}`;
      const legacyExpected=`${p.name} · ${reminder.type==="saint"?"santo":"cumpleaños"}`;
      return expected===reminder.title || legacyExpected===reminder.title;
    });
    if(personIndex>=0){
      $("#reminderPerson").value=String(personIndex);
      $("#reminderPersonSearch").value=data.people[personIndex].name;
      filterReminderPeople(data.people[personIndex].name);
      $("#reminderPerson").value=String(personIndex);
    }
    if($("#reminderType")) $("#reminderType").value=reminder.type||"birthday";
    if($("#reminderDate")) $("#reminderDate").value=reminder.date||"";
    if($("#reminderTime")) $("#reminderTime").value=reminder.time||"";
    if($("#reminderNote")) $("#reminderNote").value=reminder.note||"";
    $("#reminderDialog h2").textContent="Modificar recordatorio";
    $("#reminderForm button[type=submit]").textContent="Guardar cambios";
  }else{
    $("#reminderDialog h2").textContent="No olvidarlo";
    $("#reminderForm button[type=submit]").textContent="Guardar recordatorio";
  }
  $("#reminderDialog").showModal();
}
function checkDueReminders(){
  const now=new Date();
  const key=dateKey(now.getFullYear(),now.getMonth()+1,now.getDate());
  if(!REMINDER_USER_UID)return;
  const popup=$("#birthdayPopup");
  if(!popup || popup.open)return;

  const popupKey=popupStorageKey();
  let shown=[];
  try{
    shown=JSON.parse(localStorage.getItem(popupKey)||"[]");
    if(!Array.isArray(shown))shown=[];
  }catch(e){shown=[]}

  const due=data.reminders
    .filter(r=>{
      if(r.done || r.date!==key)return false;
      const id=String(r.id||`${r.title}-${r.date}`);
      if(shown.includes(id))return false;
      // Si no se indicó hora, el recordatorio puede mostrarse durante ese día.
      // Si hay hora, esperamos hasta que llegue.
      if(r.time){
        const [hours,minutes]=String(r.time).split(":").map(Number);
        if(now.getHours()*60+now.getMinutes()<hours*60+minutes)return false;
      }
      return true;
    })
    .sort((a,b)=>String(a.time||"00:00").localeCompare(String(b.time||"00:00")));

  if(!due.length)return;
  const r=due[0],id=String(r.id||`${r.title}-${r.date}`);
  $("#popupTitle").textContent="No te olvides de felicitar a...";
  $("#popupText").textContent=[reminderDisplayTitle(r.title),r.note].filter(Boolean).join(" · ");
  popup.dataset.reminderId=id;
  popup.showModal();
  // Se marca como mostrado solo cuando la ventana se ha abierto correctamente.
  shown.push(id);
  try{localStorage.setItem(popupKey,JSON.stringify(shown.slice(-100)))}catch(e){}
}
function switchView(view){
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.view===view));
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===view+"View"));
}
window.switchView=switchView;
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>switchView(t.dataset.view));
$("#prevMonth").onclick=()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()-1,1);render()};
$("#nextMonth").onclick=()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()+1,1);render()};
function goToday(){viewDate=new Date(new Date().getFullYear(),new Date().getMonth(),1);switchView("calendar");render();window.scrollTo({top:0,behavior:"smooth"})}
$("#todayBtn").onclick=goToday;$("#monthToday").onclick=goToday;

$("#monthDetailTabs")?.addEventListener("click",e=>{
  if(e.target.closest("#datesTab")){activeMonthDetailTab="dates";renderMonthEvents()}
  if(e.target.closest("#mirolejaTab")&&viewDate.getFullYear()===2027){activeMonthDetailTab="miroleja";renderMonthEvents()}
});
$("#calendarSearch")?.addEventListener("input",e=>renderCalendarSearch(e.target.value));
$("#agendaSearch")?.addEventListener("input",()=>renderContacts());

$("#addReminder")?.addEventListener("click",openReminder);
$("#closeReminder")?.addEventListener("click",()=>$("#reminderDialog").close());
$("#cancelReminder")?.addEventListener("click",()=>$("#reminderDialog").close());
$("#reminderPerson")?.addEventListener("change",updateReminderDate);
$("#reminderPersonSearch")?.addEventListener("input",e=>filterReminderPeople(e.target.value));
$("#reminderType")?.addEventListener("change",updateReminderDate);
$("#reminderForm")?.addEventListener("submit",e=>{
  e.preventDefault();
  if(!REMINDER_USER_UID)return;
  const i=Number($("#reminderPerson").value),p=data.people[i],type=$("#reminderType").value;
  if(!p)return;
  const d=$("#reminderDate").value;
  const rawTime=$("#reminderTime").value.trim();
  // Acepta los separadores que suelen ofrecer los teclados móviles y los normaliza a HH:MM.
  const time=rawTime.replace(/[.,]/g,":");
  if(time&&!/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)){
    alert("Introduce la hora en formato de 24 horas, por ejemplo 11:00 o 11.00.");
    $("#reminderTime").focus();
    return;
  }
  const normalizedTime=time?time.padStart(5,"0"):"";
  const title=`${p.name} ${type==="birthday"?"cumpleaños":"santo"}`;
  if(EDITING_REMINDER_ID){
    const r=data.reminders.find(x=>x.id===EDITING_REMINDER_ID);
    if(r){
      r.title=title; r.date=d; r.time=normalizedTime; r.note=$("#reminderNote").value.trim(); r.type=type;
    }
  }else{
    data.reminders.push({
      id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title,date:d,time:normalizedTime,note:$("#reminderNote").value.trim(),done:false,type
    });
  }
  saveReminders().finally(()=>{ EDITING_REMINDER_ID=""; $("#reminderDialog").close(); render(); });
});

$("#closeBirthdayPopup")?.addEventListener("click",()=>{
  $("#birthdayPopup").close();
  setTimeout(checkDueReminders,250);
});



/* =========================
   AVISO GLOBAL: CALENDARIO FÍSICO 2027
   Respuesta asociada al UID, nunca al dispositivo.
   ========================= */
const PICKUP_NOTICE_ID="calendarPickup2027";
let PICKUP_CURRENT_UID="";
let PICKUP_CHECK_TOKEN=0;
function pickupDb(){return window.CELAM_FIRESTORE_DB||null;}
function pickupIsAdmin(){return !!window.CELAM_IS_ADMIN;}
function pickupMessage(text,isError=false){const el=$("#calendarPickupMessage");if(el){el.textContent=text||"";el.classList.toggle("error",!!isError);el.classList.toggle("success",!isError);}}
function pickupAdminMessage(text,isError=false){const el=$("#calendarPickupAdminMessage");if(el){el.textContent=text||"";el.classList.toggle("error",!!isError);el.classList.toggle("success",!isError);}}
function pickupNoticeRef(){return pickupDb()?.collection("globalNotices").doc(PICKUP_NOTICE_ID)||null;}
function pickupResponsesRef(){return pickupNoticeRef()?.collection("responses")||null;}
function pickupAnswerLabel(answer){
  const defaults={collected:"Ya lo tengo",pending:"Todavía no",busy:"No me da la vida"};
  const notice=window.CELAM_PICKUP_NOTICE_CONFIG||{};
  return ({collected:notice.answer1||defaults.collected,pending:notice.answer2||defaults.pending,busy:notice.answer3||defaults.busy})[answer]||"Sin respuesta";
}
function pickupApplyAnswerLabels(notice={}){
  window.CELAM_PICKUP_NOTICE_CONFIG=notice;
  const labels=[
    ["collected",notice.answer1||"Ya lo tengo"],
    ["pending",notice.answer2||"Todavía no"],
    ["busy",notice.answer3||""]
  ];
  labels.forEach(([key,label])=>{
    const button=document.querySelector(`[data-pickup-answer="${key}"]`);
    if(!button)return;
    button.textContent=label;
    button.hidden=key==="busy"&&!label.trim();
  });
}

async function checkCalendarPickupNotice(userOrUid){
  const uid=typeof userOrUid==="string"?userOrUid:(userOrUid?.uid||"");
  PICKUP_CURRENT_UID=uid;
  const token=++PICKUP_CHECK_TOKEN;
  const dialog=$("#calendarPickupDialog");
  if(!uid||!dialog)return;
  const db=pickupDb();if(!db)return;
  try{
    const [noticeSnap,responseSnap]=await Promise.all([
      pickupNoticeRef().get(),
      pickupResponsesRef().doc(uid).get()
    ]);
    if(token!==PICKUP_CHECK_TOKEN||uid!==PICKUP_CURRENT_UID)return;
    if(!noticeSnap.exists){if(dialog.open)dialog.close();return;}
    const notice=noticeSnap.data()||{};
    const popupTitle=$("#calendarPickupPopupTitle");
    const popupDescription=$("#calendarPickupPopupDescription");
    if(popupTitle)popupTitle.textContent=notice.title||"¿Has recogido ya tu calendario?";
    if(popupDescription)popupDescription.textContent=notice.description||"Recuerda recoger tu calendario físico 2027 en Príncipe de Vergara.";
    pickupApplyAnswerLabels(notice);
    if(notice.enabled!==true){if(dialog.open)dialog.close();return;}
    const start=notice.startsAt?.toDate?notice.startsAt.toDate():new Date(notice.startsAt||0);
    if(!Number.isFinite(start.getTime())||Date.now()<start.getTime()){if(dialog.open)dialog.close();return;}
    const response=responseSnap.exists?(responseSnap.data()||{}):null;
    if(response?.answer==="collected"){if(dialog.open)dialog.close();return;}
    pickupMessage("");
    if(!dialog.open)dialog.showModal();
  }catch(error){
    console.error("CELAM: no se pudo comprobar el aviso de recogida:",error);
  }
}

async function saveCalendarPickupAnswer(answer){
  const uid=PICKUP_CURRENT_UID;
  if(!uid||!["collected","pending","busy"].includes(answer))return;
  const buttons=$("#calendarPickupDialog")?.querySelectorAll("[data-pickup-answer]")||[];
  buttons.forEach(b=>b.disabled=true);
  pickupMessage("Guardando tu respuesta…");
  try{
    const user=window.CELAM_AUTH_CURRENT_USER;
    const db=pickupDb();
    if(!db||!user||user.uid!==uid)throw new Error("No se ha podido verificar tu sesión. Vuelve a entrar.");
    await pickupResponsesRef().doc(uid).set({uid,answer,answeredAt:firebase.firestore.FieldValue.serverTimestamp(),memberName:window.CELAM_CURRENT_MEMBER_NAME||""},{merge:true});
    const dialog=$("#calendarPickupDialog");if(dialog?.open)dialog.close();
    if(pickupIsAdmin())loadCalendarPickupResponses();
  }catch(error){
    console.error("CELAM: no se pudo guardar la respuesta del calendario:",error);
    pickupMessage("No se ha podido guardar tu respuesta. Comprueba la conexión e inténtalo de nuevo.",true);
  }finally{buttons.forEach(b=>b.disabled=false);}
}

document.querySelectorAll("[data-pickup-answer]").forEach(button=>button.addEventListener("click",()=>saveCalendarPickupAnswer(button.dataset.pickupAnswer)));
window.CELAM_CHECK_CALENDAR_PICKUP=checkCalendarPickupNotice;

async function loadCalendarPickupAdmin(){
  if(!pickupIsAdmin())return;
  const form=$("#calendarPickupAdminForm");if(!form)return;
  try{
    const snap=await pickupNoticeRef().get();
    const notice=snap.exists?(snap.data()||{}):{};
    $("#calendarPickupEnabled").checked=notice.enabled===true;
    $("#calendarPickupTitle").value=notice.title||"Recogida del calendario 2027";
    $("#calendarPickupDescription").value=notice.description||"Programa el aviso para todos los usuarios. Solo dejará de aparecer a quienes respondan «Ya lo tengo».";
    $("#calendarPickupAnswer1").value=notice.answer1||"Ya lo tengo";
    $("#calendarPickupAnswer2").value=notice.answer2||"Todavía no";
    $("#calendarPickupAnswer3").value=notice.answer3??"No me da la vida";
    const start=notice.startsAt?.toDate?notice.startsAt.toDate():notice.startsAt?new Date(notice.startsAt):null;
    if(start&&!Number.isNaN(start.getTime())){
      const local=new Date(start.getTime()-start.getTimezoneOffset()*60000);
      $("#calendarPickupStart").value=local.toISOString().slice(0,16);
    }
    await loadCalendarPickupResponses();
  }catch(error){pickupAdminMessage("No se ha podido cargar la configuración. Revisa las reglas de Firestore.",true);console.error(error);}
}

$("#calendarPickupAdminForm")?.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!pickupIsAdmin())return;
  const enabled=$("#calendarPickupEnabled").checked;
  const title=$("#calendarPickupTitle").value.trim();
  const description=$("#calendarPickupDescription").value.trim();
  const answer1=$("#calendarPickupAnswer1").value.trim();
  const answer2=$("#calendarPickupAnswer2").value.trim();
  const answer3=$("#calendarPickupAnswer3").value.trim();
  const raw=$("#calendarPickupStart").value;
  if(!title||!description||!answer1||!answer2){pickupAdminMessage("Completa el título, la descripción y las dos respuestas obligatorias.",true);return;}
  if(enabled&&!raw){pickupAdminMessage("Indica la fecha y hora de inicio.",true);return;}
  try{
    const startsAt=raw?new Date(raw):new Date();
    await pickupNoticeRef().set({title,description,answer1,answer2,answer3,enabled,startsAt:firebase.firestore.Timestamp.fromDate(startsAt),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:window.CELAM_AUTH_CURRENT_USER?.uid||""},{merge:true});
    pickupApplyAnswerLabels({answer1,answer2,answer3});
    pickupAdminMessage("Aviso guardado correctamente.");
    await loadCalendarPickupResponses();
  }catch(error){console.error(error);pickupAdminMessage("No se ha podido guardar. Comprueba las reglas de Firestore.",true);}
});
$("#refreshCalendarPickupResponses")?.addEventListener("click",loadCalendarPickupResponses);

window.CELAM_LOAD_CALENDAR_PICKUP_ADMIN=loadCalendarPickupAdmin;

async function loadCalendarPickupResponses(){
  if(!pickupIsAdmin())return;
  const target=$("#calendarPickupResponses");if(!target)return;
  target.innerHTML='<p class="challenge-note">Cargando respuestas…</p>';
  try{
    const [responsesSnap,usersSnap]=await Promise.all([
      pickupResponsesRef().get(),
      pickupDb().collection("authorizedUsers").get()
    ]);
    const responseByUid=new Map(responsesSnap.docs.map(doc=>[doc.id,doc.data()||{}]));
    const rows=usersSnap.docs.map(doc=>{
      const user=doc.data()||{};const response=responseByUid.get(doc.id);
      return {uid:doc.id,memberName:user.memberName||"Usuario",answer:response?.answer||"unanswered",enabled:user.enabled===true};
    }).filter(row=>row.enabled);
    const adminUid=window.CELAM_AUTH_CURRENT_USER?.uid;
    if(adminUid){const own=responseByUid.get(adminUid);rows.push({uid:adminUid,memberName:"Laura S.",answer:own?.answer||"unanswered"});}
    rows.sort((a,b)=>String(a.memberName).localeCompare(String(b.memberName),"es"));
    if(!rows.length){target.innerHTML='<p class="challenge-note">Todavía no hay usuarios autorizados.</p>';return;}
    target.innerHTML=rows.map(row=>`<article class="admin-user-card"><div><strong>${escHtml(row.memberName)}</strong><small>${row.answer==="unanswered"?"Sin respuesta":escHtml(pickupAnswerLabel(row.answer))}</small></div><span class="admin-user-email">${escHtml(row.uid)}</span></article>`).join("");
  }catch(error){console.error(error);target.innerHTML='<p class="challenge-note error">No se han podido consultar las respuestas. Revisa las reglas de Firestore.</p>';}
}

/* =========================
   NAVEGACIÓN DE ADMINISTRACIÓN
   ========================= */
const _switchView=switchView;
switchView=function(view){
  if(view==="admin" && !window.CELAM_IS_ADMIN){
    _switchView("calendar");
    return;
  }
  _switchView(view);
};

// Actualización automática de la PWA.
// Comprueba al abrir y cada vez que la app vuelve a primer plano.
// El service worker nuevo toma el control y la app se recarga una sola vez.
if("serviceWorker" in navigator){
  let refreshingForUpdate=false;
  let lastUpdateCheck=0;
  let updateRegistration=null;

  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(refreshingForUpdate) return;
    refreshingForUpdate=true;
    window.location.reload();
  });

  async function checkPwaUpdate(force=false){
    const now=Date.now();
    if(!updateRegistration || (!force && now-lastUpdateCheck<60000)) return;
    lastUpdateCheck=now;
    try{
      await updateRegistration.update();
      if(updateRegistration.waiting){
        updateRegistration.waiting.postMessage({type:"SKIP_WAITING"});
      }
    }catch(error){
      console.warn("CELAM: no se pudo comprobar la actualización de la PWA.",error);
    }
  }

  window.addEventListener("load",async()=>{
    try{
      updateRegistration=await navigator.serviceWorker.register("./service-worker.js",{updateViaCache:"none"});
      await checkPwaUpdate(true);
      if(updateRegistration.waiting){
        updateRegistration.waiting.postMessage({type:"SKIP_WAITING"});
      }
    }catch(error){
      console.warn("CELAM: no se pudo registrar la actualización de la PWA.",error);
    }
  });

  window.addEventListener("pageshow",()=>checkPwaUpdate());
  window.addEventListener("focus",()=>checkPwaUpdate());
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible") checkPwaUpdate();
  });
}

render();
// CELAM siempre inicia en Calendario, sin restaurar la última sección visitada.
switchView("calendar");
// Comprueba los recordatorios periódicamente mientras la app está abierta.
setInterval(checkDueReminders,15000);


/* Pestañas internas de Administración: Acceso privado / Aviso global. */
(function initAdminTabs(){
  const accessTab=document.getElementById("adminTabAccess");
  const noticeTab=document.getElementById("adminTabNotice");
  const accessPanel=document.getElementById("adminPanelAccess");
  const noticePanel=document.getElementById("adminPanelNotice");
  if(!accessTab||!noticeTab||!accessPanel||!noticePanel)return;

  function selectAdminTab(which){
    const showAccess=which==="access";
    accessTab.classList.toggle("active",showAccess);
    noticeTab.classList.toggle("active",!showAccess);
    accessTab.setAttribute("aria-selected",String(showAccess));
    noticeTab.setAttribute("aria-selected",String(!showAccess));
    accessPanel.hidden=!showAccess;
    noticePanel.hidden=showAccess;
    if(!showAccess && typeof window.CELAM_LOAD_CALENDAR_PICKUP_ADMIN==="function"){
      window.CELAM_LOAD_CALENDAR_PICKUP_ADMIN();
    }
  }
  accessTab.addEventListener("click",()=>selectAdminTab("access"));
  noticeTab.addEventListener("click",()=>selectAdminTab("notice"));
})();
