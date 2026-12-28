{
'use strict';
const TESTI=/[?&]testi(=|&|$)/.test(location.search); // testitila: omat tiedot erillään, päivää voi siirtää
const AVAIN=TESTI?'kuntopolku_testi':'kuntopolku_v1',OHJ='kuntopolku_ohjelma',PAL=TESTI?'kuntopolku_testi_palaute':'kuntopolku_palaute',VERSIO='demo 17';
const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PV=['Ma','Ti','Ke','To','Pe','La','Su'],PVP=['Maanantai','Tiistai','Keskiviikko','Torstai','Perjantai','Lauantai','Sunnuntai'];
const OSAT=['polvi','lonkka','nilkka','selkä','olkapää','ranne'];
const PAIVAT={2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5]};
const muisti={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
let siirto=TESTI?+muisti.get('kuntopolku_testi_pv')||0:0;
let O=null,S=null,esim=false,nakyma='tanaan',al=null,ui={},ilmo='',treenissa=false;

// ---------- päivämäärät (aina paikallinen aika)
const ds=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
const plus=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const tanaan=()=>siirto?plus(ds(new Date()),siirto):ds(new Date()),vp=s=>(pd(s).getDay()+6)%7,ma=s=>plus(s,-vp(s));
const fi=s=>{const d=pd(s);return d.getDate()+'.'+(d.getMonth()+1)+'.'};
const num=n=>String(Math.round(n*100)/100).replace('.',',');

// ---------- ohjelmatiedosto
const kuvaOk=k=>Array.isArray(k)&&/^kuvat\/[a-z0-9_-]+\.webp$/.test(k[0])&&k[1]>0&&k[2]>0,verrOk=a=>Array.isArray(a)&&a.length>0&&a.every(x=>x.nimi&&x.kesto&&x.ohje&&Array.isArray(x.rasitus)&&(!x.kuva||kuvaOk(x.kuva)));
function tarkistaOhjelma(o){
  if(!o||!Number.isFinite(o.versio)||!o.liikkeet||!o.treenit||!o.ohjelmat?.paluu||!o.ohjelmat?.koko||!o.tyypit)throw Error('rakenne');
  for(const[id,l]of Object.entries(o.liikkeet)){
    if(!l.nimi||!l.ryhma||!l.lihakset||!l.valine||!['kg','keho','aika'].includes(l.tyyppi)||!Array.isArray(l.ohje)||!Array.isArray(l.rasitus)||!(l.xp>0&&l.xp<=50))throw Error('liike '+id);
    if(l.tyyppi==='kg'&&!(Number.isFinite(l.alku)&&l.askel>0))throw Error('paino '+id);
    if(l.kuva&&!kuvaOk(l.kuva))throw Error('kuva '+id);
    if(l.vaikeampi&&!o.liikkeet[l.vaikeampi])throw Error('vaikeampi '+id);
  }
  for(const[id,t]of Object.entries(o.treenit)){if(!t.nimi||!t.liikkeet?.length)throw Error('treeni '+id);for(const x of t.liikkeet)if(!o.liikkeet[x.l]||!(x.s>0)||!(x.t?.[1]>=x.t?.[0])||!(x.lepo>=0)||(x.min!==undefined&&!(x.min>0)))throw Error('treeni '+id+' -> '+x.l)}
  for(const[id,p]of Object.entries(o.ohjelmat)){if(!p.nimi||!(p.min>=2&&p.max<=5&&p.min<=p.max)||p.kunto?.minuutit?.length!==p.viikot||!p.kunto.tavat?.length||!Object.keys(p.treenit).length)throw Error('ohjelma '+id);
    for(const[k,ts]of[...Object.entries(p.treenit),...Object.entries(p.lisat)])for(const t of ts)if(!['sali','koti'].includes(k)||!o.treenit[t])throw Error('ohjelma '+id+' -> '+t)}
  if(!(o.xp?.treeni>=0&&o.xp.minuutti>=0&&o.xp.maxMin>0&&o.xp.viikko>=0))throw Error('xp');
  for(const t of Object.values(o.tyypit))if(!o.ohjelmat[t.suositus])throw Error('tyyppi');
  if(o.lopetus&&!(o.lopetus.min>0&&o.lopetus.xp>=0&&['a','b'].every(k=>verrOk(o.lopetus[k]))))throw Error('lopetus');
  if(o.lammittely&&!['yla','ala','koko'].every(k=>verrOk(o.lammittely[k])))throw Error('lammittely');
  const kp=o.kuntopiiri;if(kp&&!(kp.tyo>0&&kp.lepo>0&&kp.kierroslepo>0&&kp.xpKierros>=0&&kp.kierrokset?.length&&['sali','koti'].every(k=>kp[k]?.length>2&&kp[k].every(x=>x.nimi&&x.ohje&&x.helpompi&&(!x.kuva||kuvaOk(x.kuva))))))throw Error('kuntopiiri');
  return o;
}
async function lataaOhjelma(){
  let vanha=null;try{vanha=tarkistaOhjelma(JSON.parse(muisti.get(OHJ)))}catch{}
  try{
    const r=await fetch('ohjelmat.json',{cache:'no-cache'});if(!r.ok)throw Error(r.status);
    const o=tarkistaOhjelma(await r.json());
    if(vanha&&o.versio>vanha.versio)ilmo='Ohjelmat päivittyivät. '+(o.muutos||'');
    muisti.set(OHJ,JSON.stringify(o));return o;
  }catch(e){if(vanha)return vanha;throw e}
}
const L=id=>O.liikkeet[id],TR=id=>O.treenit[id]&&{id,...O.treenit[id]};
const ohj=()=>O.ohjelmat[S.ohjelma];
const paikassa=(p,k)=>p.treenit[k]?k:Object.keys(p.treenit)[0];
const treenit=()=>ohj().treenit[paikassa(ohj(),S.paikka)].map(TR);
const lisat=()=>(ohj().lisat[paikassa(ohj(),S.paikka)]||[]).map(TR);
const kevytTyyppi=()=>S.ohjelma==='paluu';
const vaihdot=(id,pois=[])=>Object.keys(O.liikkeet).filter(v=>{const l=L(v);return v!==id&&!l.pois&&l.ryhma===L(id).ryhma&&!pois.includes(v)&&(S.paikka==='sali'||!l.sali)&&(!kevytTyyppi()||!l.vaativa)&&!l.rasitus.some(x=>kipeat().includes(x))});

// ---------- tila
// ---------- omat liikkeet: tallessa S.omatL, liitetään ohjelman liikkeisiin. [nimi, kuormittaa, xp]
const OMAR={'työntö':['Rinta',['olkapää','ranne'],15],veto:['Selkä',['olkapää'],15],hartiat:['Olkapäät',['olkapää'],10],'takaolkapää':['Takaolkapäät',['olkapää'],10],hauis:['Hauis',['ranne'],10],ojentajat:['Ojentajat',['ranne'],10],jalat:['Etureidet',['polvi','lonkka'],15],lantio:['Takareidet ja pakarat',['selkä','lonkka'],15],lonkka:['Lonkat',['lonkka'],10],pohkeet:['Pohkeet',['nilkka'],10],keskivartalo:['Keskivartalo',['selkä'],10]};
const OMIA_L=20,LEPO_MIN=15,LEPO_MAX=300;
function liitaOmat(s){for(const k of Object.keys(O.liikkeet))if(/^m\d+$/.test(k))delete O.liikkeet[k];
  for(const[k,v]of Object.entries(s?.omatL||{})){const g=OMAR[v.r];O.liikkeet[k]={nimi:v.nimi,tyyppi:v.ty,ryhma:v.r,rasitus:g[1],xp:g[2],lihakset:g[0],valine:'Oma liike',ohje:v.ohje?[v.ohje]:['Tee liike hallitusti ja lopeta, jos se sattuu.'],oma:true,...(v.sali?{sali:true}:{}),...(v.pois?{pois:true}:{}),...(v.ty==='kg'?{askel:2.5,alku:0}:{})}}}
// ---------- kevyt näkymä: aluksi vain treeni ja seuranta, lisää tulee esiin treenatessa. Täyden näkymän saa asetuksista.
const voimia=()=>S.logit.filter(l=>l.tyyppi==='voima'&&!l.loma).length;
const esilla=k=>S.taysi||({tehtava:voimia()>=2,kirjasto:S.logit.length>0&&erot(S.logit.reduce((a,l)=>l.pvm<a?l.pvm:a,tanaan()),tanaan())>=7,oma:avattu('oma'),ruoka:!!S.ruoka,kuvat:!!S.kuvaPv})[k];
const uusi=()=>({v:2,nahty:1,piilo:false,vari:'kuusi',teema:'vaalea',tausta:'',jousto:{},painop:'',aamut:{},muist:{},varm:'',treenaaja:'aloitteleva',ohjelma:'koko',paikka:'sali',aika:45,paivat:[0,3],kunto:null,tiedot:{ika:null,ikaPvm:null,pituus:null},painot:[],alku:tanaan(),kierros:1,logit:[],viikot:{},siirrot:{},vointi:{},vaihdot:{},valinnat:{},omat:[],piiri:null,aani:true,lomat:[],toip:null,sairasOk:'',lepot:{},omatL:{},varmM:'',ruoka:null,kuvaPv:'',kuvaM:true,taysi:false,tapa:null,vaikeus:'normaali',kysytty:'',saav:{},saavN:[],teht:{},kesken:null});
function tallenna(){if(!esim&&S&&!muisti.set(AVAIN,JSON.stringify(S)))ilmo='Tallennus ei onnistu tässä selaimessa. Kirjaukset katoavat, kun suljet sivun.'}
const PVM=/^\d{4}-\d\d-\d\d$/,obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function avaa(s){ // tarkistaa tallennuksen ja muuntaa version 1 uuteen muotoon
  if(!obj(s))return null;
  if(s.v===1)s={...s,v:2,ohjelma:s.polku==='C'?'paluu':'koko',treenaaja:s.polku==='C'?'palaava':'aloitteleva',valinnat:{},kesken:null};
  if(s.v!==2)return null;delete s.polku;
  s={...uusi(),...s};
  const logOk=l=>obj(l)&&PVM.test(l.pvm)&&PVM.test(l.ws)&&['voima','kunto'].includes(l.tyyppi)&&Number.isFinite(l.min)&&(l.tyyppi==='kunto'||(obj(l.sarjat)&&Object.values(l.sarjat).every(a=>Array.isArray(a)&&a.length&&a.every(x=>obj(x)&&Number.isFinite(x.t)&&(x.kg===undefined||Number.isFinite(x.kg))))));
  if(!['koti','sali'].includes(s.paikka)||![30,45,60].includes(s.aika)||!PVM.test(s.alku)||!Array.isArray(s.paivat)||!s.paivat.every(d=>Number.isInteger(d)&&d>=0&&d<7)||new Set(s.paivat).size!==s.paivat.length)return null;
  if(!Array.isArray(s.logit)||!s.logit.every(logOk)||![s.viikot,s.siirrot,s.vointi,s.vaihdot,s.valinnat,s.tiedot].every(obj))return null;
  if(!Array.isArray(s.painot)||!s.painot.every(x=>obj(x)&&PVM.test(x.pvm)&&Number.isFinite(x.kg)))return null;
  {const t=s.tiedot,ok=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b?Math.round(v):null;s.tiedot={ika:ok(t.ika,1,110),ikaPvm:PVM.test(t.ikaPvm)?t.ikaPvm:tanaan(),pituus:ok(t.pituus,100,250)}}
  if(!O.ohjelmat[s.ohjelma])s.ohjelma='koko';if(!O.tyypit[s.treenaaja])s.treenaaja='aloitteleva';
  if(!Object.hasOwn(VAIK,s.vaikeus))s.vaikeus='normaali';
  s.omatL=Object.fromEntries(Object.entries(obj(s.omatL)?s.omatL:{}).filter(([k,v])=>/^m\d{1,3}$/.test(k)&&obj(v)&&typeof v.nimi==='string'&&v.nimi.trim()&&Object.hasOwn(OMAR,v.r)&&['kg','keho','aika'].includes(v.ty)).map(([k,v])=>[k,{nimi:v.nimi.slice(0,40),r:v.r,ty:v.ty,sali:v.sali===true,ohje:typeof v.ohje==='string'?v.ohje.slice(0,140):'',...(v.pois===true?{pois:true}:{})}]));liitaOmat(s);
  s.lepot=Object.fromEntries(Object.entries(obj(s.lepot)?s.lepot:{}).filter(([k,v])=>Object.hasOwn(O.liikkeet,k)&&Number.isInteger(v)&&v>=LEPO_MIN&&v<=LEPO_MAX));s.varmM=PVM.test(s.varmM)?s.varmM:'';s.ruoka=ruokaOk(s.ruoka);s.kuvaPv=PVM.test(s.kuvaPv)?s.kuvaPv:'';s.kuvaM=s.kuvaM!==false;
  const vanhaH=obj(s.hahmo)?s.hahmo:null;if(vanhaH){s.nahty=Number.isInteger(vanhaH.nahty)?vanhaH.nahty:1;s.piilo=!!vanhaH.pois}for(const k of['hahmo','taidot','tavoite'])delete s[k];
  s.nahty=Number.isInteger(s.nahty)&&s.nahty>0?s.nahty:1;s.piilo=s.piilo===true;s.vari=Object.hasOwn(VARIT,s.vari)?s.vari:'kuusi';s.teema=s.teema==='tumma'?'tumma':'vaalea';s.tausta=Object.hasOwn(MAISEMAT,s.tausta)?s.tausta:'';
  s.jousto=Object.fromEntries(Object.entries(obj(s.jousto)?s.jousto:{}).filter(([k,v])=>PVM.test(k)&&/^v\d$/.test(v)));
  if(!s.logit.every(l=>l.xp===undefined||(Number.isFinite(l.xp)&&l.xp>=0&&l.xp<=500)))return null;
  if(s.ohjelma==='jako2'&&s.paivat.length<O.ohjelmat.jako2.min){s.ohjelma='koko';ilmo+=(ilmo?' ':'')+'2-jakoinen on nyt neljälle päivälle. Vaihdoin sinulle 1-jakoisen, joka sopii '+s.paivat.length+' päivälle paremmin. Kirjaukset säilyvät.'}
  s.logit.forEach(l=>{if(l.aer&&!(obj(l.aer)&&typeof l.aer.nimi==='string'&&l.aer.min>0&&l.aer.min<=60))delete l.aer});
  const p=O.ohjelmat[s.ohjelma];s.paikka=paikassa(p,s.paikka);if(s.paivat.length<p.min||s.paivat.length>p.max){s.paivat=[...PAIVAT[s.paivat.length<p.min?p.min:p.max]];ilmo+=(ilmo?' ':'')+'Ohjelmassasi ('+p.nimi+') on nyt '+s.paivat.length+' treenipäivää viikossa. Jos haluat muun määrän, vaihda ohjelma Omat-sivulla.'}
  s.saav=Object.fromEntries(Object.entries(obj(s.saav)?s.saav:{}).filter(([k,v])=>SAAV.some(x=>x[0]===k)&&PVM.test(v)));s.saavN=(Array.isArray(s.saavN)?s.saavN:[]).filter(k=>s.saav[k]);
  s.painop=Object.hasOwn(PAINOP,s.painop)?s.painop:'';s.varm=PVM.test(s.varm)?s.varm:'';
  s.aamut=Object.fromEntries(Object.entries(obj(s.aamut)?s.aamut:{}).filter(([k,v])=>PVM.test(k)&&v===1));s.muist=Object.fromEntries(Object.entries(obj(s.muist)?s.muist:{}).filter(([k,v])=>O.liikkeet[k]&&typeof v==='string').map(([k,v])=>[k,v.slice(0,80)]));
  s.lomat=(Array.isArray(s.lomat)?s.lomat:[]).filter(x=>obj(x)&&PVM.test(x.a)&&PVM.test(x.l)&&x.a<=x.l&&erot(x.a,x.l)<=LOMA_MAX).map(x=>({a:x.a,l:x.l}));s.toip=obj(s.toip)&&[1,2,3].includes(s.toip.v)&&PVM.test(s.toip.alku)?{v:s.toip.v,alku:s.toip.alku,...(PVM.test(s.toip.teh)?{teh:s.toip.teh}:{})}:null;s.sairasOk=PVM.test(s.sairasOk)?s.sairasOk:'';
  s.aani=s.aani!==false;s.taysi=s.taysi===true;s.piiri=O.kuntopiiri&&obj(s.piiri)&&['sali','koti'].includes(s.piiri.paikka)&&O.kuntopiiri.kierrokset.includes(s.piiri.kier)&&Number.isFinite(s.piiri.k0)&&Math.abs(Date.now()-s.piiri.k0)<6*36e5?s.piiri:null;
  s.omat=(Array.isArray(s.omat)?s.omat:[]).filter(t=>obj(t)&&/^o\d{1,4}$/.test(t.id)&&typeof t.nimi==='string'&&Array.isArray(t.ls)).slice(0,OMIA).map(t=>({id:t.id,nimi:t.nimi.slice(0,30),ls:t.ls.filter((x,i,a)=>obj(x)&&Object.hasOwn(O.liikkeet,x.l)&&a.findIndex(y=>y?.l===x.l)===i).slice(0,OMAN_LIIKKEET).map(x=>({l:x.l,s:Number.isInteger(x.s)&&x.s>=1&&x.s<=6?x.s:3,t:toistoLista(x.l).find(y=>String(y)===String(x.t))||toistoOletus(x.l)}))}));
  s.teht=Object.fromEntries(Object.entries(obj(s.teht)?s.teht:{}).filter(([k,v])=>PVM.test(k)&&obj(v)&&Object.hasOwn(TEHT,v.id)&&v.tav>0&&v.tav<=2000).map(([k,v])=>[k,{id:v.id,tav:+v.tav,ok:v.ok===true}]));
  return s;
}
const ika=()=>{const t=S.tiedot;if(!t.ika)return null;return t.ika+Math.floor((pd(tanaan())-pd(t.ikaPvm))/31557600000)};
const paino=()=>S.painot[S.painot.length-1]?.kg??null;

// ---------- viikko
const teht=(ws,key)=>S.logit.find(l=>l.ws===ws&&l.key===key);
const kuntoKrt=()=>S.kunto??ohj().kunto.kertoja[S.paivat.length]??1;
function paikat(){
  const v=[...S.paivat].sort((a,b)=>a-b),vap=[0,1,2,3,4,5,6].filter(d=>!v.includes(d)),m=Math.min(kuntoKrt(),vap.length);
  return{v,k:Array.from({length:m},(_,i)=>vap[Math.floor((i+.5)*vap.length/m)])};
}
const valittu=(ws,k)=>{const id=S.valinnat[ws+'|'+k];return id&&[...treenit(),...lisat(),...pikat(),...omatT()].find(t=>t.id===id)};
function suunnitelma(ws,w){
  const{v,k}=paikat(),ts=treenit(),a=[];
  v.forEach((d,i)=>a.push({key:'v'+i,tyyppi:'voima',paiva:d,treeni:valittu(ws,'v'+i)||ts[((w-1)*v.length+i)%ts.length]}));
  k.forEach((d,i)=>a.push({key:'k'+i,tyyppi:'kunto',paiva:d,min:ohj().kunto.minuutit[Math.min(w,ohj().viikot)-1]}));
  const eka=ma(S.alku)===ws?vp(S.alku):0;
  return a.filter(x=>x.paiva>=eka||teht(ws,x.key)).map(x=>({...x,ws,jousto:S.jousto[ws]===x.key&&!teht(ws,x.key),paiva:S.siirrot[ws+'|'+x.key]??x.paiva})).filter(x=>!lomalla(plus(ws,x.paiva))||teht(ws,x.key)).sort((x,y)=>x.paiva-y.paiva||(x.tyyppi<y.tyyppi?1:-1));
}
// Ohjelma etenee vain, jos vähintään puolet edellisen viikon voimatreeneistä on tehty.
function vk(ws=ma(tanaan())){
  if(!S.viikot[ws]){
    const e=Object.keys(S.viikot).filter(x=>x<ws).sort().pop();let w=1;
    if(e){const p=S.viikot[e],n=S.logit.filter(l=>l.ws===e&&/^v/.test(l.key)).length;w=p.s>0&&n*2>=p.s?p.w+1:p.w}
    S.viikot[ws]={w,s:0};
  }
  const o=S.viikot[ws];o.s=suunnitelma(ws,o.w).filter(x=>x.tyyppi==='voima'&&!x.jousto).length;return o.w;
}

// ---------- vaikeustasot
const VAIK={helppo:['Helppo','Vähemmän sarjoja. Jätä 3–4 toistoa varaa.','3–4'],normaali:['Normaali','Ohjelma sellaisenaan. Jätä 2–3 toistoa varaa.','2–3'],vaikea:['Vaikea','Lisäsarjoja pääliikkeisiin. Jätä 1–2 toistoa varaa.','1–2'],erittain:['Erittäin vaikea','Lisäsarjoja myös apuliikkeisiin. Jätä 1 toisto varaa.','1']},VT=Object.keys(VAIK);
const sallittu=(v,ohjelma=S.ohjelma,tr=S.treenaaja)=>ohjelma==='paluu'?VT.indexOf(v)<=1:v!=='erittain'||tr==='kokenut';
const vaikeus=()=>{let i=VT.indexOf(S.vaikeus);while(i>0&&!sallittu(VT[i]))i--;return VT[i]};
const aikaHuom=(v,a)=>['vaikea','erittain'].includes(v)&&a<60?'<p class="box small">Lisäsarjat vievät aikaa. '+a+' minuutissa niistä mahtuu mukaan vain osa. 60 minuuttia riittää useimpiin.</p>':'';
const vaikNapit=(nyt,a,o,t)=>`<div class="s2">${VT.map(v=>`<button data-a="${a}" data-v="${v}" aria-pressed="${nyt===v}" ${sallittu(v,o,t)?'':'disabled'}>${VAIK[v][0]}<small>${sallittu(v,o,t)?VAIK[v][1]:o==='paluu'?'Ei paluuohjelmassa':'Vain kokeneelle treenaajalle'}</small></button>`).join('')}</div>`;
// Neljän viikon suositus perustuu tehtyihin treeneihin, toistoihin ja vointiin, ei painoihin.
function vaikSuositus(){
  const r=plus(tanaan(),-28),vv=Object.entries(S.viikot).filter(([k])=>k>=ma(r)&&k<ma(tanaan())),su=vv.reduce((a,[,x])=>a+x.s,0),vo=S.logit.filter(l=>l.tyyppi==='voima'&&l.pvm>=r),te=vv.reduce((a,[k])=>a+S.logit.filter(l=>l.ws===k&&/^x?v/.test(l.key)).length,0),os=vo.map(l=>l.osuma).filter(Number.isFinite),o=os.length?os.reduce((a,b)=>a+b,0)/os.length:null;
  const vi=Object.entries(S.vointi).filter(([k])=>k>=r),ki=vi.filter(([,x])=>x.v==='kipea').length,va=vi.filter(([,x])=>x.v==='vasynyt').length,i=VT.indexOf(vaikeus()),osuus=su?te/su:0;let s=i,syy;
  if(ki>=3)[s,syy]=[i-1,'Kipua oli '+ki+' päivänä. Kevyempi taso antaa aikaa toipua.'];
  else if(osuus<.5)[s,syy]=[i-1,'Yli puolet treeneistä jäi väliin. Kevyempi taso voi sopia arkeen paremmin.'];
  else if(o!==null&&o<.6)[s,syy]=[i-1,'Toistotavoite jäi usein vajaaksi.'];
  else if(osuus>=.8&&(o===null||o>=.9)&&ki<=1&&va<=3)[s,syy]=[i+1,'Teit lähes kaikki treenit, ja toistot täyttyivät.'];
  else syy='Nykyinen taso näyttää sopivan sinulle.';
  s=Math.max(0,Math.min(3,s));while(s>i&&!sallittu(VT[s]))s--;
  if(s===i&&syy.startsWith('Teit'))syy+=' Olet jo tasolla, joka sopii ohjelmaasi.';
  return{v:VT[s],syy,te,su};
}
function vaikKysely(){
  const avain=S.kierros+'|5';if(vk()!==5||S.kysytty===avain)return'';const q=vaikSuositus();
  return`<div class="box"><h2>Neljä viikkoa tehty. Vaihdetaanko tasoa?</h2><p>${esc(q.syy)} Voimatreenejä: ${q.te} / ${q.su}.</p><div class="s2">${VT.filter(v=>sallittu(v)).map(v=>`<button data-a="vaikVast" data-v="${v}">${VAIK[v][0]}${v===vaikeus()?' (nyt)':''}${v===q.v?' (suositus)':''}</button>`).join('')}</div></div>`;
}

// ---------- levelit: jokaisesta saa jotain sovellukseen. [level, tunnus, nimi, mistä löytyy, tulossa]
const LEVELIT=[[1,'alku','Ohjelma, ohjeet ja historia ovat heti auki',''],[2,'vari','Korostusvärin valinta','Valitse väri alta tai Omat-sivun asetuksista.'],[3,'pika','Pikatreenit, noin 15 min','Löydät ne Tänään-sivulta kohdasta "Vaihda treeni".'],[4,'jousto1','Joustokortti','Yksi treeni jää väliin, ja viikko on silti täysi. Käytä se Viikko-sivulla.'],[5,'painop','Painopiste','Lisäliike valitsemallesi lihasryhmälle. Valitse se Omat-sivun asetuksissa.'],[6,'tausta','Tausta: Tunturi','Valitse tausta alta tai Omat-sivun asetuksista.'],[7,'intervallit','Intervallit peruskuntoon','Valitse muoto peruskuntopäivänä.'],[8,'ennatykset','Ennätysseinä','Parhaat tuloksesi ovat Kehitys-sivulla.'],[9,'tumma','Tumma teema ja toinen joustokortti','Valitse teema alta tai Omat-sivun asetuksista.'],[10,'oma','Oma treeni: kokoa treeni itse','Kokoa se Treenit-sivulla kohdassa Oma treeni.'],[11,'aamu','Aamuliikkeet, 5 min','Löydät ne Tänään-sivulta.'],[12,'piiri','Kuntopiiri, erittäin rankka','Löydät sen Tänään-sivulta. Vain terveenä ja levänneenä.'],[13,'tausta2','Tausta: Järvi','Valitse tausta alta tai Omat-sivun asetuksista.'],[14,'haaste','Kuukausihaaste','',1],[15,'leuka','Leuanvetopolku ja erikoisteema','',1],[16,'kartta','Lihaskartta','',1]];
// Väri: [nimi, vaalea teema, tumma teema: nappi, tumma teema: teksti]
const VARIT={kuusi:['Kuusi','#0f5f5c','#1b7a75','#78cdc5'],jarvi:['Järvi','#1d57a6','#2d6cc0','#93bdf5'],puolukka:['Puolukka','#b3261e','#c9372c','#ff9a8c'],kanerva:['Kanerva','#7a3a86','#8f4d9c','#dba3e6'],ruska:['Ruska','#9c430d','#b1500f','#f5ab78']};
// Maisemat ovat väliaikaisia piirroksia. Lopulliset kuvat tehdään kuvageneraattorilla. [nimi, taivas ylä, taivas ala, 4 harjannetta, avaus]
const MAISEMAT={tunturi:['Tunturi','#a9c4cf','#eef1ea',['#9db4b9','#76949a','#4d6f74','#294a4e'],{l:6}],jarvi:['Järvi','#8fb3d1','#f0e9dc',['#8ca5b8','#5f7f98','#3f6078','#22405a'],{l:13,vesi:1}],aamu:['Aamunkoi','#8f86a8','#f8c9a0',['#b58f98','#8a6b80','#5d4a66','#332d47'],{s:'kymppi'}],metsa:['Havumetsä','#b8cdbd','#eef2e4',['#93ad98','#66856d','#3f6049','#1f3a2a'],{s:'rytmi',puut:1}],ruska:['Ruska','#d3bf9f','#f8ecd2',['#cf9e63','#b06f3a','#7f4526','#4a2a1c'],{s:'vk12',puut:1}],yo:['Yöjärvi','#16243d','#4f6f92',['#3e5979','#2a4160','#1b2e48','#0f1c30'],{s:'h20',vesi:1}],talvi:['Talvi','#9fb4cb','#f4f6f8',['#dfe7ee','#bccbd8','#91a7ba','#5b748b'],{s:'vk26',puut:1}],revontulet:['Revontulet','#0f1f35','#2f8f7a',['#24495a','#193646','#112633','#0a1722'],{s:'vk52'}]};
function maisema(id){
  const[,ya,al,h,e]=MAISEMAT[id],g='m_'+id,W=360,H=130;
  const harju=(k,v)=>{const b=46+k*21,a=19-k*2.4;let d='M0 '+H;for(let x=0;x<=W;x+=v){const y=b-a*Math.sin(x/(61-k*7)+k*2.3)-a*.55*Math.sin(x/(23-k*2)+k*4.1);d+='L'+x+' '+y.toFixed(1);if(e.puut&&k>1&&x%8===4)d+='L'+(x+2)+' '+(y-9-(x*7%5)).toFixed(1)+'L'+(x+4)+' '+y.toFixed(1)}return d+'L'+W+' '+H+'Z'};
  return`<svg class="mai" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ya}"/><stop offset=".75" stop-color="${al}"/></linearGradient></defs><path fill="url(#${g})" d="M0 0H${W}V${H}H0Z"/>${h.map((c,k)=>`<path fill="${c}" d="${harju(k,e.puut&&k>1?4:6)}"/>`).join('')}${e.vesi?`<path fill="${al}" opacity=".5" d="M0 116H360V130H0Z"/>`:''}</svg>`;
}
// XP: jokaisella liikkeellä oma arvo + bonus tehdystä treenistä + peruskunnon minuutit + viikkobonus (vähintään 3 treeniä).
// Paino ja vaikeustaso eivät vaikuta. Kevennys ja kipu eivät vie pisteitä. Päivässä lasketaan paras voimatreeni ja paras peruskunto.
const liikeXp=id=>L(id)?.xp??10;
const treeniXp=ls=>ls.length?ls.reduce((a,x)=>a+(x.ex?0:liikeXp(x.id)),0)+O.xp.treeni:0;
const kipuXp=t=>{const k=kipeat();return mukana(t).reduce((a,x)=>a+(L(omaT(t,x.l)).rasitus.some(r=>k.includes(r))?liikeXp(omaT(t,x.l)):0),0)};
const kuntoXp=(m,kevyt)=>Math.round(Math.min(O.xp.maxMin,kevyt?m/.7:m)*O.xp.minuutti);
const logXp=l=>l.xp??(l.tyyppi==='kunto'?kuntoXp(l.min,l.kevyt):Object.keys(l.sarjat||{}).reduce((a,id)=>a+liikeXp(id),0)+O.xp.treeni);
function pisteet(){
  const vo={},ku={},vi={};
  for(const l of S.logit){const j=l.tyyppi==='voima'?vo:ku,m=ma(l.pvm);if(!(l.pvm in j))vi[m]=(vi[m]||0)+1;j[l.pvm]=Math.max(j[l.pvm]||0,logXp(l))}
  for(const w of Object.keys(S.jousto))if(vi[w])vi[w]++; // joustokortti täydentää viikon, jolla on treenattu
  const si=Object.values(vi).filter(n=>n>=3).length,su=o=>Object.values(o).reduce((a,b)=>a+b,0);return{voima:Object.keys(vo).length,kunto:Object.keys(ku).length,sitkeys:si,viikot2:Object.values(vi).filter(n=>n>=2).length,xp:su(vo)+su(ku)+si*O.xp.viikko+Object.values(S.teht).filter(x=>x.ok).length*(O.xp.tehtava??0)};
}
const levelHinta=l=>100+60*(l-1)+16*Math.max(0,l-6)**2; // levelistä l seuraavaan
function level(xp){let l=1;while(xp>=levelHinta(l)){xp-=levelHinta(l);l++}return{l,nyt:xp,raja:levelHinta(l)}}
const nytL=()=>level(pisteet().xp).l;
const avattu=id=>{const x=LEVELIT.find(y=>y[1]===id);return !!x&&!x[4]&&nytL()>=x[0]};
const taustaAuki=id=>{const e=MAISEMAT[id][4];return e.l?nytL()>=e.l:!!S.saav[e.s]};
const kortteja=()=>{const l=nytL();return Math.max(0,(l>=4)+(l>=9)+Math.max(0,Math.floor((l-15)/3))-Object.keys(S.jousto).length)};
const palkinto=l=>{const x=LEVELIT[l-1];return x?x[2]:l>15&&(l-15)%3===0?'Joustokortti':''};
const seuraava=l=>{for(let i=l+1;i<l+7;i++){const x=LEVELIT[i-1];if(palkinto(i)&&!x?.[4])return'Level '+i+': '+palkinto(i)}return''};
const pikat=()=>avattu('pika')?(kevytTyyppi()?['p_kevyt']:['p_koko','p_keski']).map(TR).filter(Boolean):[];
const xpPalkki=t=>`<span class="xp" role="img" aria-label="${t.nyt} / ${t.raja} XP seuraavaan leveliin"><i style="width:${Math.round(t.nyt/t.raja*100)}%"></i></span>`;
function teemaPaalle(){ // valittu väri ja teema koko sovellukseen, esikatselu ei muuta lukittuja
  const v=VARIT[S&&avattu('vari')?S.vari:'kuusi'],tu=!!S&&S.teema==='tumma'&&avattu('tumma'),e=document.documentElement;
  e.dataset.teema=tu?'tumma':'vaalea';e.style.setProperty('--go',tu?v[2]:v[1]);e.style.setProperty('--acc',tu?v[3]:v[1]);$('meta[name=theme-color]').content=tu?'#17191b':'#f2f4f3';
}
// Näkyvin asia etusivulla on oma kehitys: paras nousu viimeisen 8 viikon ajalta, isot liikkeet ensin.
function kasvu(){
  const r=plus(tanaan(),-56),k=[];
  for(const[i,a]of liikeSarjat()){const b=a.filter(x=>x.pvm>=r&&!x.pal),l=L(i);if(b.length<3||erot(b.at(-1).pvm,tanaan())>28||l.tyyppi==='aika')continue;
    const m=l.tyyppi==='kg'?y=>y.kg||0:y=>y.t,f=x=>Math.max(...x.s.map(m)),v0=f(b[0]),v1=f(b.at(-1));if(v0>0&&v1>v0)k.push({n:l.nimi,v0,v1,y:l.tyyppi==='kg'?'kg':'toistoa',pv:erot(b[0].pvm,b.at(-1).pvm),p:(l.tyyppi==='kg'?100:0)+l.xp+Math.min(9,v1/v0)})}
  return k.sort((a,b)=>b.p-a.p)[0]||null;
}
function etuKortti(n,te){
  const p=pisteet(),t=level(p.xp),q=seuraava(t.l),k=kasvu(),ta=S.tausta&&taustaAuki(S.tausta)?S.tausta:'';
  const kv=k?`<span class="kas"><small>${esc(k.n)}</small><b>${num(k.v0)} → ${num(k.v1)} ${k.y}</b><small>${k.pv>=14?Math.round(k.pv/7)+' viikossa':k.pv+' päivässä'}</small></span>`:'';
  const vi=n?`<span>${palat(n,te)}<small>${te} / ${n} voimatreeniä tällä viikolla</small></span>`:'';
  if(S.piilo)return kv||vi||ta?`<div class="etu">${ta?maisema(ta):''}<div class="ti">${kv}${vi}</div></div>`:'';
  return`<button class="etu" data-a="levelSivu" aria-label="Level ${t.l}, ${t.nyt} / ${t.raja} XP. Avaa levelit ja palkinnot">${ta?maisema(ta):''}<span class="ti">${kv}<span class="rv"><b>Level ${t.l}</b><small>${t.nyt} / ${t.raja} XP</small></span>${xpPalkki(t)}${q?`<small>${esc(q)}</small>`:''}${vi}</span></button>`;
}
function levelNousu(){ // näytetään kerran jokaisesta uudesta levelistä
  const l=nytL();if(S.piilo||l<=S.nahty)return'';
  const u=[];for(let i=S.nahty+1;i<=l;i++)if(palkinto(i))u.push([i,palkinto(i),LEVELIT[i-1]?.[3]||'',LEVELIT[i-1]?.[4]]);const v=u.filter(x=>!x[3]);
  return`<div class="pad"><h1 class="lvn">Level ${l}</h1>${v.length?`<h2>Uutta sinulle</h2><ul class="l">${v.map(([,n,m])=>`<li><span><b>${esc(n)}</b><small>${esc(m)}</small></span></li>`).join('')}</ul>`:`<p>Hyvää työtä. ${seuraava(l)?'Seuraava palkinto on '+esc(seuraava(l).replace('Level ','levelillä '))+'.':''}</p>`}<button class="go" data-a="levelOk">Jatka</button></div>`;
}
const valinta=(a,k,n,on,auki,miten='')=>`<button class="valin" data-a="${a}" data-v="${k}" aria-pressed="${on}" ${auki?'':'disabled'}>${n}${auki?'':`<small>${miten}</small>`}</button>`;
const ulkoasu=()=>`<div><h3>Väri</h3><div class="row fit">${Object.entries(VARIT).map(([k,v])=>`<button class="vari" data-a="vari" data-v="${k}" aria-pressed="${S.vari===k}" aria-label="${v[0]}" ${avattu('vari')?'':'disabled'}><i style="background:${v[1]}"></i>${v[0]}</button>`).join('')}</div>${avattu('vari')?'':'<p class="small mut">Avautuu levelillä 2.</p>'}</div><div><h3>Teema</h3><div class="row t">${valinta('teema','vaalea','Vaalea',S.teema==='vaalea'||!avattu('tumma'),true)}${valinta('teema','tumma','Tumma',S.teema==='tumma'&&avattu('tumma'),avattu('tumma'),'Level 9')}</div></div><div><h3>Etusivun tausta</h3><div class="taust">${valinta('tausta','','Ei taustaa',!S.tausta,true)}${Object.entries(MAISEMAT).map(([k,m])=>{const on=taustaAuki(k);return`<button data-a="tausta" data-v="${k}" aria-pressed="${S.tausta===k&&on}" ${on?'':'disabled'}>${maisema(k)}<span>${m[0]}${on?'':`<small>${m[4].l?'Level '+m[4].l:esc(saavNimi(m[4].s))}</small>`}</span></button>`}).join('')}</div></div>`;
function levelSivu(){
  const p=pisteet(),t=level(p.xp),q=seuraava(t.l);
  return`<div class="pad"><button class="text" data-a="levelPois" style="justify-self:start">Takaisin</button><h1 class="lvn">Level ${t.l}</h1><div>${xpPalkki(t)}<p class="small mut" style="margin-top:6px">${t.nyt} / ${t.raja} XP. ${q?esc(q)+'.':''}</p></div>
  <h2>Mitä leveleistä saa</h2><ul class="l">${LEVELIT.map(([l,,n,m,tul])=>`<li class="${l>t.l?'mut':''}"><b style="width:68px;flex:none">Level ${l}</b><span style="flex:1">${esc(n)}${m&&l<=t.l&&!tul?`<small>${esc(m)}</small>`:''}</span>${tul?'<span class="mut small" style="flex:none">Tulossa</span>':l<=t.l?'<span class="tag" style="flex:none">Avattu</span>':''}</li>`).join('')}</ul><p class="small mut">Levelistä 18 alkaen saat joustokortin joka kolmannesta levelistä.</p>
  <h2>Ulkoasu</h2>${ulkoasu()}
  <details><summary>Mistä XP:tä saa?</summary><ul class="l small"><li><span>Isot liikkeet, esimerkiksi kyykky, punnerrus ja soutu</span><b style="flex:none">20 XP</b></li><li><span>Keskikokoiset, esimerkiksi hartiaprässi ja reiden koukistus</span><b style="flex:none">15 XP</b></li><li><span>Pienet, esimerkiksi hauiskääntö ja lankku</span><b style="flex:none">10 XP</b></li><li><span>Tehty voimatreeni</span><b style="flex:none">+${O.xp.treeni} XP</b></li><li><span>Peruskunto, enintään ${O.xp.maxMin} min päivässä</span><b style="flex:none">${O.xp.minuutti} XP / min</b></li><li><span>Viikossa vähintään kolme treeniä</span><b style="flex:none">+${O.xp.viikko} XP</b></li>${O.lopetus?`<li><span>Loppuverryttely</span><b style="flex:none">+${O.lopetus.xp} XP</b></li>`:''}<li><span>Viikkotehtävä valmis</span><b style="flex:none">+${O.xp.tehtava??0} XP</b></li></ul><p class="small mut">Liikkeestä saa XP:n, kun vähintään puolet sen sarjoista on tehty. Painot ja vaikeustaso eivät vaikuta. Kevennys ja kipeän kohdan säästäminen eivät vie pisteitä. Päivässä lasketaan yksi voimatreeni ja yksi peruskunto. Saavutuksista ei saa XP:tä. Tauko ei vie leveleitä.</p></details></div>`;
}
const PAINOP={rinta:['Rinta',['ristitalja','kpenkki','poytapunnerrus','seinapunnerrus']],selka:['Yläselkä',['ylatalja','alasoutu','kuminaylaveto','kuminauhaveto','reppusoutu']],hartiat:['Hartiat',['vipunosto','kvipu','hartiaprassi']],kadet:['Kädet',['hauiskaanto','ojentajatalja','ojentajakp','vasarakaanto']],jalat:['Reidet',['polvenojennus','porrasnousu','maljakyykky','tuoliltanousu']],pakarat:['Pakarat',['lantionnosto1','lantionnosto']],vatsa:['Keskivartalo',['vatsarutistus','kuollutotokka','lintukoira']]};
const painopValinta=()=>`<h2>Painopiste</h2>${avattu('painop')?`<p class="small mut">Saat yhden lisäliikkeen valitulle lihasryhmälle, kun aikaa riittää.</p><div class="row fit">${[['','Ei painopistettä'],...Object.entries(PAINOP).map(([k,v])=>[k,v[0]])].map(([k,n])=>`<button data-a="painop" data-v="${k}" aria-pressed="${S.painop===k}">${n}</button>`).join('')}</div>`:'<p class="small mut">Avautuu levelillä 5.</p>'}`;
const aamuSivu=()=>`<div class="pad"><button class="text" data-a="levelPois" style="justify-self:start">Takaisin</button><div><h1>Aamuliikkeet</h1><p class="mut" style="margin-top:6px">Noin 5 min. Tehty ${Object.keys(S.aamut).length} kertaa.</p></div>${liikeLista((O.aamu||[]).filter(x=>!x.rasitus.some(r=>kipeat().includes(r))))}<button class="go" data-a="aamuTehty">Tein liikkeet</button><p class="small mut">Lopeta liike, jos se sattuu.</p></div>`;
const liikeLista=a=>`<ul class="l">${a.map(x=>`<li><span><b>${esc(x.nimi)}</b><small>${esc(x.kesto)}</small><span class="small">${esc(x.ohje)}</span></span></li>`).join('')}</ul>`;
// Intervallit avautuvat levelillä 7. Paluuohjelmassa lyhyemmät ja kevyemmät.
const kuntoMuoto=perus=>({t:{nimi:'Tavallinen',min:perus},...(avattu('intervallit')?{i:kevytTyyppi()?{nimi:'Reippaat minuutit',min:18,ohje:['5 min rauhallista kävelyä','4 kertaa: 1 min reippaammin, 1 min rauhallisesti','5 min rauhallista kävelyä']}:{nimi:'Intervallit',min:28,ohje:['5 min rauhallista lämmittelyä','6 kertaa: 1 min reippaasti, 2 min rauhallisesti','5 min rauhallista loppuun','Reipas tarkoittaa, että pystyt sanomaan vain lyhyen lauseen.']}}:{})});
// Ennätysseinä: paras paino kussakin liikkeessä vähintään viidellä toistolla.
function ennatysseina(){
  const a=liikeSarjat().filter(([i])=>L(i).tyyppi==='kg').map(([i,x])=>{let b=null;for(const l of x)for(const y of l.s)if(y.t>=5&&y.kg>0&&(!b||y.kg>b.kg||(y.kg===b.kg&&y.t>b.t)))b={...y,pvm:l.pvm};return b&&{i,...b}}).filter(Boolean).sort((p,q)=>q.kg-p.kg);
  return a.length?`<h2>Ennätysseinä</h2><p class="small mut">Paras paino, jolla teit vähintään viisi toistoa.</p><ul class="l">${(ui.kaikkiE?a:a.slice(0,6)).map(x=>`<li><span>${esc(L(x.i).nimi)}<small>${fi(x.pvm)}${erot(x.pvm,tanaan())<14?', uusi':''}</small></span><b style="flex:none">${num(x.kg)} kg × ${x.t}</b></li>`).join('')}</ul>${a.length>6&&!ui.kaikkiE?'<button data-a="kaikkiE">Näytä kaikki ennätykset</button>':''}`:'';
}
function katsaus(){
  const t=tanaan(),v=(a,b)=>S.logit.filter(l=>l.pvm>plus(t,-a)&&l.pvm<=plus(t,-b)),n=v(28,0),e=v(56,28),mi=a=>a.reduce((s,l)=>s+l.min,0),sa=a=>a.reduce((s,l)=>s+Object.values(l.sarjat||{}).reduce((q,y)=>q+y.length,0),0);
  const pa=a=>{const m={};for(const l of a)for(const[i,y]of Object.entries(l.sarjat||{}))if(y[0].kg!==undefined)m[i]=Math.max(m[i]||0,...y.map(q=>q.kg||0));return m},mn=pa(n),me=pa(S.logit.filter(l=>l.pvm<=plus(t,-28))),no=Object.keys(mn).filter(i=>L(i)&&me[i]!==undefined&&mn[i]>me[i]);
  return`<div class="box"><h2>Neljän viikon katsaus</h2><table><thead><tr><th></th><th>Nyt</th><th>Edelliset 4 vk</th></tr></thead><tbody>${[['Treenit',n.length,e.length],['Minuutit',mi(n),mi(e)],['Sarjat',sa(n),sa(e)]].map(([a,b,c])=>`<tr><td>${a}</td><td><b>${b}</b></td><td class="mut">${c}</td></tr>`).join('')}</tbody></table>${no.length?`<p class="small">Paino nousi: ${no.slice(0,5).map(i=>esc(L(i).nimi)+' '+num(me[i])+' → '+num(mn[i])+' kg').join(', ')}${no.length>5?' ja '+(no.length-5)+' muuta':''}.</p>`:''}</div>`;
}
// ---------- saavutukset: ensimmäinen kuukausi. Kerran saatu merkki säilyy, vaikka kirjauksia poistaisi.
const SAAV=[['ensiaskel','Ensiaskel','Tee ensimmäinen treeni'],['toinen','Toinen kerta','Tee toinen treeni 7 päivän sisällä'],['viikko','Koko viikko','Tee kaikki viikon voimatreenit, vähintään kaksi'],['tuntuma','Tuntuma löytyi','Kokeile 10 eri liikettä, myös verryttelyliikkeet lasketaan'],['ilma','Raitista ilmaa','Tee ensimmäinen peruskunto'],['viisas','Viisas valinta','Kevennä treeni, kun olet väsynyt'],['keho','Kuuntele kehoa','Säästä kipeää kohtaa tai pidä lepopäivä sairaana'],['oma','Oma tapa','Vaihda liike itsellesi sopivaan'],['kymppi','Kymppi','Tee 10 treeniä','tausta Aamunkoi'],['rytmi','Rytmi löytyi','Neljä viikkoa, joissa vähintään kaksi treeniä. Viikkojen ei tarvitse olla peräkkäin','tausta Havumetsä'],
['vk12','Kaksitoista viikkoa','12 viikkoa, joissa vähintään kaksi treeniä','tausta Ruska'],['vk26','Puoli vuotta','26 tällaista viikkoa','tausta Talvi'],['vk52','Vuosi polulla','52 tällaista viikkoa','tausta Revontulet'],['t25','25 treeniä','Tee 25 treeniä'],['t50','50 treeniä','Tee 50 treeniä'],['t100','100 treeniä','Tee 100 treeniä'],['jakso','Jakso valmis','Vie 8 viikon ohjelma loppuun'],
['vahva','Vahvempi kuin alussa','Tee samalla painolla kolme toistoa enemmän kuin ensimmäisellä kerralla'],['ennatys','Oma ennätys','Nosta paras painosi, kun liike on tuttu vähintään neljästä treenistä'],['vaihe','Uusi vaihe','Siirry liikkeestä sen vaikeampaan versioon'],['polku','Polku kuljettu','Tee vaikeinta versiota viidessä treenissä'],['tasa','Tasapainossa','Harjoita jalat, lantio, työntö ja veto neljänä viikkona'],
['min150','150 minuuttia','Liiku peruskuntoa 150 minuuttia yhdessä viikossa'],['h20','Kaksikymmentä tuntia','Liiku peruskuntoa yhteensä 20 tuntia','tausta Yöjärvi'],['lajit','Monipuolinen','Kokeile neljää peruskuntolajia'],['notkea','Notkeampi','Tee 10 loppuverryttelyä'],['vakaa','Vakaa','Tee 25 loppuverryttelyä'],
['takaisin','Tervetuloa takaisin','Palaa treeniin yli 14 päivän tauon jälkeen'],['alku2','Uusi alku','Tee tauon jälkeen kolme treeniä kahdessa viikossa'],['helmi','Helmikuun pysyjä','Neljä treeniä helmikuussa',,1],['juhannus','Juhannuskunto','Treeni juhannusviikolla',,1],['t42','Maratoonari','42 treeniä',,1]];
const saavNimi=id=>SAAV.find(x=>x[0]===id)[1];
const aerMin=l=>l.tyyppi==='kunto'?l.min:l.aer?.min||0; // peruskunnon minuutit, myös loppuverryttelystä
const erot=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const viikonVoima=ws=>S.logit.filter(l=>l.ws===ws&&/^v/.test(l.key)).length;
const lopLiikkeet=l=>l.lop&&O.lopetus?.[l.lop]||[];
const maara=()=>{const p=pisteet();return p.voima+p.kunto},kuntoLogit=()=>S.logit.filter(l=>l.tyyppi==='kunto');
const tauot=()=>{const d=[...new Set(S.logit.map(l=>l.pvm))].sort();return d.map((_,i)=>[i,d]).filter(([i])=>i&&erot(d[i-1],d[i])>14)};
const liikeSarjat=()=>{const m={};for(const l of [...S.logit].sort((a,b)=>a.pvm<b.pvm?-1:a.pvm>b.pvm?1:0))for(const[i,s]of Object.entries(l.sarjat||{}))if(L(i))(m[i]=m[i]||[]).push({pvm:l.pvm,s,pal:l.paluu===true});return Object.entries(m)};
const SEHTO={
  ensiaskel:()=>S.logit.length>0,
  toinen:()=>{const d=[...new Set(S.logit.map(l=>l.pvm))].sort();return d.some((x,i)=>i&&erot(d[i-1],x)<=7)},
  viikko:()=>Object.entries(S.viikot).some(([ws,x])=>x.s>=2&&viikonVoima(ws)>=x.s),
  tuntuma:()=>new Set(S.logit.flatMap(l=>[...Object.keys(l.sarjat||{}),...lopLiikkeet(l).map(x=>x.nimi)])).size>=10,
  ilma:()=>S.logit.some(l=>l.tyyppi==='kunto'),
  viisas:()=>S.logit.some(l=>l.kevyt&&S.vointi[l.pvm]?.v==='vasynyt'),
  keho:()=>S.logit.some(l=>l.saasto===true)||Object.entries(S.vointi).some(([p,x])=>p<tanaan()&&(x.v==='sairas'||x.v==='kipea'&&x.o?.includes('muu'))&&!S.logit.some(l=>l.pvm===p)),
  oma:()=>Object.entries(S.vaihdot).some(([a,b])=>L(a)&&L(b)),
  kymppi:()=>{const p=pisteet();return p.voima+p.kunto>=10},
  rytmi:()=>pisteet().viikot2>=4,vk12:()=>pisteet().viikot2>=12,vk26:()=>pisteet().viikot2>=26,vk52:()=>pisteet().viikot2>=52,
  t25:()=>maara()>=25,t42:()=>maara()>=42,t50:()=>maara()>=50,t100:()=>maara()>=100,jakso:()=>vk()>ohj().viikot,
  vahva:()=>liikeSarjat().some(([i,a])=>L(i).tyyppi!=='aika'&&a.slice(1).some(l=>l.s.some(y=>(y.kg||0)>=(a[0].s[0].kg||0)&&y.t>=a[0].s[0].t+3))),
  ennatys:()=>liikeSarjat().some(([i,a])=>L(i).tyyppi==='kg'&&a.some((l,j)=>j>=4&&l.s.some(y=>y.t>=5&&y.kg>Math.max(...a.slice(0,j).flatMap(q=>q.s.map(z=>z.kg||0)))))),
  vaihe:()=>{const m=Object.fromEntries(liikeSarjat());return Object.keys(m).some(i=>{const v=m[L(i).vaikeampi];return v&&v.at(-1).pvm>m[i][0].pvm})},
  polku:()=>{const m=Object.fromEntries(liikeSarjat());return Object.keys(O.liikkeet).some(i=>{const v=L(i).vaikeampi;return v&&!L(v).vaikeampi&&m[v]?.length>=5})},
  tasa:()=>{const m={};for(const l of S.logit)for(const i of Object.keys(l.sarjat||{}))if(L(i))(m[ma(l.pvm)]=m[ma(l.pvm)]||new Set()).add(L(i).ryhma);return Object.values(m).filter(x=>['jalat','lantio','työntö','veto'].every(g=>x.has(g))).length>=4},
  min150:()=>{const m={};return S.logit.some(l=>(m[ma(l.pvm)]=(m[ma(l.pvm)]||0)+aerMin(l))>=150)},h20:()=>S.logit.reduce((a,l)=>a+aerMin(l),0)>=1200,lajit:()=>new Set(kuntoLogit().map(l=>l.nimi)).size>=4,
  notkea:()=>S.logit.filter(l=>l.lop).length>=10,vakaa:()=>S.logit.filter(l=>l.lop).length>=25,
  takaisin:()=>tauot().length>0,alku2:()=>tauot().some(([i,d])=>d[i+2]&&erot(d[i],d[i+2])<14),
  helmi:()=>{const m={};return S.logit.some(l=>l.pvm.slice(5,7)==='02'&&(m[l.pvm.slice(0,4)]=(m[l.pvm.slice(0,4)]||0)+1)>=4)},
  juhannus:()=>S.logit.some(l=>{const v=l.pvm.slice(0,4);let d=v+'-06-20';while(vp(d)!==5)d=plus(d,1);return ma(d)===ma(l.pvm)})
};
function paivitaPalkinnot(){
  vk();for(const[id]of SAAV)if(!S.saav[id]&&SEHTO[id]()){S.saav[id]=tanaan();S.saavN.push(id)}
  for(const[ws,x]of Object.entries(S.teht))if(!x.ok&&tehtNyt(ws,x)>=tehtTav(ws,x))x.ok=true;
}
const merkki=on=>`<svg class="merkki" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l16 9v22l-16 9-16-9V11Z" fill="${on?'var(--go)':'none'}" stroke="${on?'var(--go)':'var(--line)'}" stroke-width="2.5"/>${on?'<path d="M12 22l6 6 11-12" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>':''}</svg>`;
function saavIlmo(){const u=S.saavN.map(id=>SAAV.find(x=>x[0]===id)),p=u.filter(x=>x[3]);
  return u.length?`<div class="saav" role="status">${merkki(true)}<p><b>${u.length>1?'Uudet saavutukset':'Uusi saavutus'}: ${u.map(x=>x[1]).join(', ')}</b>${p.length?`<small>Sait: ${p.map(x=>x[3]).join(', ')}.</small>`:''}</p><button data-a="saavOk">Selvä</button></div>`:''}
const saavRivi=([id,n,e,p,pii])=>`<li style="justify-content:start">${merkki(S.saav[id])}<span><b>${pii&&!S.saav[id]?'Piilotettu':n}</b><small>${S.saav[id]?'Saatu '+fi(S.saav[id]):pii?'Löytyy treenaamalla.':e+'.'}${p?' Palkinto: '+p+'.':''}</small></span></li>`;
const saavLista=()=>{const avoin=SAAV.filter(x=>!S.saav[x[0]]&&!x[4]),saatu=SAAV.filter(x=>S.saav[x[0]]);return`<h2>Saavutukset ${saatu.length} / ${SAAV.length}</h2>${ui.kaikkiS?`<ul class="l">${[...saatu,...avoin,...SAAV.filter(x=>!S.saav[x[0]]&&x[4])].map(saavRivi).join('')}</ul>`:`<p class="mut">Seuraavaksi tarjolla:</p><ul class="l">${avoin.slice(0,S.taysi?3:1).map(saavRivi).join('')}</ul><button data-a="kaikkiS">Näytä kaikki saavutukset</button>`}`};
const varmAlku=()=>S.varm||S.logit.map(l=>l.pvm).sort()[0],varmUusia=()=>S.logit.filter(l=>!S.varm||l.pvm>S.varm).length;
const varmMuistutus=()=>!esim&&S.logit.length&&varmUusia()>=4&&erot(varmAlku(),tanaan())>=28&&(!S.varmM||erot(S.varmM,tanaan())>=7)?`<div class="box"><h3>Ota varmuuskopio</h3><p>${varmUusia()} treeniä on vain tässä puhelimessa.</p><button data-a="vieTiedosto">Tallenna varmuuskopio</button><button class="text" data-a="varmEi">Muistuta viikon päästä</button></div>`:'';

// ---------- viikkotehtävä: yksi kolmesta. Tehtävät mahtuvat omaan ohjelmaan, joten ne eivät houkuttele ylimääräisiin treeneihin.
const TEHT={
  kaikki:{nimi:()=>'Tee kaikki viikon voimatreenit',yks:'',tav:ws=>S.viikot[ws]?.s||0,nyt:viikonVoima},
  kunto:{nimi:t=>'Liiku peruskuntoa '+t+' minuuttia',yks:' min',tav:ws=>suunnitelma(ws,vk()).filter(x=>x.tyyppi==='kunto').reduce((a,x)=>a+x.min,0),nyt:ws=>Math.round(S.logit.filter(l=>l.ws===ws).reduce((a,l)=>a+(l.kevyt&&l.tyyppi==='kunto'?l.min/.7:aerMin(l)),0))},
  lopetus:{nimi:t=>'Tee loppuverryttely '+(t>1?t+' kertaa':'kerran'),yks:'',tav:ws=>O.lopetus?Math.min(2,S.viikot[ws]?.s||0):0,nyt:ws=>S.logit.filter(l=>l.ws===ws&&l.lop).length},
  uusi:{nimi:()=>'Kokeile yhtä uutta liikettä',yks:'',tav:ws=>S.logit.some(l=>l.sarjat&&l.ws<ws)&&S.viikot[ws]?.s?1:0,nyt:ws=>{const v=new Set(S.logit.filter(l=>l.ws<ws).flatMap(l=>Object.keys(l.sarjat||{})));return S.logit.some(l=>l.ws===ws&&Object.keys(l.sarjat||{}).some(i=>!v.has(i)))?1:0}}
};
const tehtNyt=(ws,x)=>TEHT[x.id].nyt(ws),tehtTav=(ws,x)=>x.id==='kaikki'?Math.max(1,TEHT.kaikki.tav(ws)):x.tav;
function tehtVaihtoehdot(ws){const pari=Math.round(pd(ws)/6048e5)%2;return['kaikki','kunto',...(pari?['uusi','lopetus']:['lopetus','uusi'])].map(id=>({id,tav:TEHT[id].tav(ws)})).filter(x=>x.tav>0&&tehtNyt(ws,x)<x.tav).slice(0,3)}
function tehtKortti(ws){
  const x=S.teht[ws];
  if(x&&!ui.tehtV){const t=tehtTav(ws,x),n=Math.min(t,tehtNyt(ws,x)),y=TEHT[x.id].yks;return`<div class="box"><p class="mut small">Viikkotehtävä</p><h3>${TEHT[x.id].nimi(t)}</h3>${x.ok?`<p class="xpt">Valmis, +${O.xp.tehtava??0} XP</p>`:`<span class="xp" role="img" aria-label="${n} / ${t}"><i style="width:${Math.round(n/t*100)}%"></i></span><p class="small mut">${n} / ${t}${y}</p><button class="text" data-a="tehtVaihda" style="justify-self:start">Vaihda tehtävä</button>`}</div>`}
  const v=tehtVaihtoehdot(ws);if(!v.length||!S.viikot[ws]?.s||viikonVoima(ws)>=S.viikot[ws].s&&!x)return'';
  return`<div class="box"><h3>Valitse viikkotehtävä</h3><p class="small mut">Vapaaehtoinen. Valmiista tehtävästä saat ${O.xp.tehtava??0} XP.</p><div class="s2">${v.map(a=>`<button data-a="tehtValitse" data-v="${a.id}" aria-pressed="${x?.id===a.id}">${TEHT[a.id].nimi(a.tav)}</button>`).join('')}</div></div>`;
}

// ---------- loma: ohjelma pysähtyy, eikä viikko näy väliin jääneenä
const LOMA_MAX=120,lomalla=pv=>S.lomat.find(x=>x.a<=pv&&pv<=x.l)||null;
// ---------- paluu tauolta: kevennys riippuu tauon pituudesta. [tauko yli pv, kesto pv, painokertoimet viikoittain]
const PALUU=[[56,14,[.6,.75]],[28,14,[.8,.9]],[14,7,[.9]],[7,0,[1]]];
function tauko(){
  const nyt=tanaan(),d=[...new Set(S.logit.filter(l=>l.tyyppi==='voima'&&!l.loma&&l.pvm<=nyt).map(l=>l.pvm))].sort(),n=d.length-1;if(n<0)return null;
  // Lomatreenit keventävät paluuta yhden portaan, jos niitä on vähintään yksi viikkoa kohti.
  const porras=(a,b)=>{const pv=erot(a,b),i=PALUU.findIndex(x=>pv>x[0]);if(i<0)return null;const lo=S.logit.filter(l=>l.loma&&l.pvm>a&&l.pvm<=b).length;return PALUU[lo>=Math.floor(pv/7)?i+1:i]||null};
  let kesk=null;for(let i=n;i>0&&erot(d[i],nyt)<14;i--){const q=porras(d[i-1],d[i]),e=erot(d[i],nyt);if(q&&e<q[1]){const u={pv:erot(d[i-1],d[i]),alku:d[i],p:q,k:q[2][Math.floor(e/7)]};if(!kesk||u.k<kesk.k)kesk=u}}
  const p=porras(d[n],nyt),uusiT=p&&{pv:erot(d[n],nyt),alku:null,p,k:p[2][0]};
  return kesk&&(!uusiT||kesk.k<=uusiT.k)?kesk:uusiT; // kesken oleva isompi kevennys voittaa lyhyen uuden tauon
}
// ---------- paluu sairauden jälkeen: 1 kevyt peruskunto, 2 puolikas voimatreeni, 3 sarja vähemmän ja painot -10 %
const TOIP={1:['Kevyt peruskunto','15–20 minuuttia rauhallisesti. Pystyt puhumaan koko ajan.'],2:['Puolikas voimatreeni','Puolet sarjoista ja noin 30 % pienemmät painot.'],3:['Kevennetty voimatreeni','Yksi sarja vähemmän ja noin 10 % pienemmät painot.']};
const sairasPv=()=>Object.entries(S.vointi).filter(([p,x])=>x.v==='sairas'&&p<tanaan()).map(([p])=>p).sort().pop()||'';
const kysySairaus=()=>{const p=sairasPv();return p&&p>S.sairasOk&&erot(p,tanaan())<=21&&!S.logit.some(l=>l.pvm>p&&l.pvm<=tanaan())?p:''};
const toip=()=>S.toip&&erot(S.toip.alku,tanaan())<=28?S.toip:null;
const STOP='Lopeta ja ota yhteyttä lääkäriin, jos saat rytmihäiriöitä, poikkeavaa hengenahdistusta tai uuden kuumeen. Rintakivussa soita 112.';
function paluu(){ // yhteinen kevennys: {k: painokerroin, puoli, alku}
  const a=toip(),t=tauko(),v=a;if(!v&&!t)return null;const ka=v?(v.v<3?.7:.9):1;
  return{k:Math.min(ka,t?.k??1),puoli:v?.v<3,toip:!!v,t,alku:[v?.alku,t?.alku].filter(Boolean).sort()[0]||null};
}
function paluuTxt(){
  const a=toip(),p=paluu();if(!p)return'';
  if(p.toip)return`<div class="box"><h3>Paluu sairauden jälkeen</h3><p><b>${TOIP[Math.max(2,a.v)][0]}.</b> ${TOIP[Math.max(2,a.v)][1]}</p><p class="small">${STOP}</p><button class="text" data-a="toipLoppu" style="justify-self:start">${ui.varmaT?'Vahvista: palaan suoraan normaaliin':'Lopeta kevennys'}</button></div>`;
  const t=p.t;
  if(t.p[1]===0)return`<div class="box"><h3>Tervetuloa takaisin</h3><p>Ensimmäisessä treenissä on yksi sarja vähemmän. Painot pysyvät samoina.</p></div>`;
  const iso=t.p[1]>7,kes=t.alku?(iso&&erot(t.alku,tanaan())<7?'vielä tämän ja ensi viikon':'vielä tämän viikon'):(iso?'kahden viikon ajan':'viikon ajan');
  return`<div class="box"><h3>${t.alku?'Paluuviikko':'Tervetuloa takaisin'}</h3><p>Teet ${kes} yhden sarjan vähemmän. ${iso?'Tällä viikolla painot ovat ':'Käytä '}${iso?'noin '+Math.round((1-t.k)*100)+' % pienemmät.':'noin 10 % pienempiä painoja.'} Voima palautuu tauon jälkeen yleensä nopeammin kuin se alun perin kasvoi.</p><p class="small">${t.pv>56?'Tauko oli pitkä, joten hae painot rauhassa uudelleen. ':''}Jos tauko johtui sairaudesta tai vammasta, kysy ensin ammattilaiselta.</p>${t.pv>56&&!t.alku&&S.viikot[ma(tanaan())]?.w>1?`<button data-a="uusiKierros" data-v="${S.ohjelma}">Aloita ohjelma viikosta 1</button>`:''}</div>`;
}
function kysySivu(){ // kysely sairauden jälkeen
  const la=ui.sair;let h='<h1>Miten voit nyt?</h1>';
  if(!la)h+=`<p>Merkitsit olevasi sairas ${fi(sairasPv())} Millainen sairaus oli?</p><div class="s2"><button data-a="sairLaji" data-v="nuha">Nuha tai lievä kurkkukipu<small>Ei kuumetta</small></button><button data-a="sairLaji" data-v="kuume">Kuumetta, lihassärkyä tai vatsatauti</button><button data-a="sairLaji" data-v="vakava">Vakavampi sairaus<small>Esimerkiksi keuhkokuume, sydänlihastulehdus tai yli viikon kuume</small></button></div><button data-a="sairYha">Olen vielä sairas</button><button class="text" data-a="sairVirhe">Merkitsin vahingossa</button>`;
  else if(la==='vakava')h+=`<p>Kysy lääkäriltä, milloin voit aloittaa liikunnan. Oletko saanut luvan?</p><button data-a="sairOk" data-v="1">Kyllä, olen saanut luvan</button><button class="go" data-a="sairYha">En vielä</button>`;
  else h+=`<p>${la==='kuume'?'Onko kuume ollut poissa vähintään vuorokauden ilman kuumelääkettä, ja ovatko oireet selvästi helpottaneet?':'Ovatko oireet selvästi helpottaneet, eikä sinulla ole yskää, kuumetta tai huonoa oloa?'}</p><button class="go" data-a="sairOk" data-v="${la==='kuume'?1:2}">Kyllä</button><button data-a="sairYha">Ei vielä</button>`;
  return h+(la?'<button class="text" data-a="sairLaji" data-v="">Takaisin</button>':'');
}
const tuntuSivu=()=>ui.toipHuono?`<h1>Pysytään vielä tässä</h1><p>Toista edellinen vaihe, kun olo on hyvä. ${STOP}</p><button class="go" data-a="toipSama">Selvä</button>`:`<h1>Miltä treeni tuntui?</h1><p>Olitko hyvässä kunnossa treenin jälkeen ja nyt?</p><div class="row t"><button data-a="toipHyva">Kyllä</button><button data-a="toipHuono">En</button></div><p class="small mut">Jos vastaat kyllä, ${S.toip.v<3?'seuraavaksi on '+TOIP[S.toip.v+1][0].toLowerCase():'palaat normaaliin ohjelmaan'}.</p>`;
const toipKunto=()=>`<div><h1>${TOIP[1][0]}</h1><p class="mut" style="margin-top:6px">Paluu sairauden jälkeen. ${TOIP[1][1]}</p></div>${vointiRivi()}<div class="row fit" role="group" aria-label="Laji">${ohj().kunto.tavat.map((t,i)=>`<button data-a="tapa" data-v="${i}" aria-pressed="${t===tapa()}">${esc(t)}</button>`).join('')}</div><label class="n" for="kmin">Tein minuutteja<span class="step"><button data-a="askel" data-t="kmin" data-v="-5" aria-label="Vähennä 5 minuuttia">−</button><input id="kmin" inputmode="numeric" value="${ui.kmin??15}"><button data-a="askel" data-t="kmin" data-v="5" aria-label="Lisää 5 minuuttia">+</button></span></label><button class="go" data-a="toipKuntoOk">Merkitse tehdyksi</button><p class="small">${STOP}</p><button class="text" data-a="toipLoppu">${ui.varmaT?'Vahvista: palaan suoraan normaaliin':'Lopeta kevennys'}</button>`;
const lomaTr=()=>TR(kevytTyyppi()?'loma_kevyt':'loma');
function lomaSivu(x){
  const t=lomaTr(),te=S.logit.some(l=>l.loma&&l.pvm===tanaan());
  return`<h1>Loma</h1><p>Ohjelma on pysähdyksissä ${fi(x.l)} asti. Mitään ei jää väliin.</p>${t?(te?'<p class="tag">Lomatreeni on tehty tänään.</p>':`<button class="go" data-a="lomaTreeni">Lomatreeni, 10–15 min</button><p class="small mut">Vapaaehtoinen, ei välineitä. Yksi treeni viikossa riittää keventämään paluuta.</p>`):''}<button data-a="lomaOhi">Lopeta loma ja palaa ohjelmaan</button>`;
}
function lomaKortti(){
  const t=tanaan(),a=S.lomat.map((x,i)=>[x,i]).filter(([x])=>x.l>=t).sort((x,y)=>x[0].a<y[0].a?-1:1);
  const l=a.map(([x,i])=>`<li><span>Loma ${fi(x.a)}–${fi(x.l)}</span><button data-a="lomaPois" data-v="${i}" style="flex:none">Poista</button></li>`).join('');
  return`${l?`<ul class="l">${l}</ul>`:''}${ui.loma?`<div class="box"><h3>Merkitse loma</h3><label class="n" for="f_la">Ensimmäinen päivä<input type="date" id="f_la" min="${t}" value="${ui.la||t}"></label><label class="n" for="f_ll">Viimeinen päivä<input type="date" id="f_ll" min="${t}" value="${ui.ll||plus(t,7)}"></label>${ui.lomaV?`<p class="tag" role="alert">${ui.lomaV}</p>`:''}<p class="small mut">Ohjelma pysähtyy loman ajaksi ja jatkuu samasta kohdasta. Paluu kevenee tauon pituuden mukaan.</p><button class="go" data-a="lomaTall">Tallenna loma</button><button data-a="lomaAuki">Peru</button></div>`:'<button data-a="lomaAuki">Merkitse loma</button>'}`;
}

// ---------- vointi
const sairas=()=>{const v=S.vointi[tanaan()];return v?.v==='sairas'||v?.v==='kipea'&&!!v.o?.includes('muu')};
const kipeat=()=>{const v=S.vointi[tanaan()];return v?.v==='kipea'?(v.o||[]):[]};
const kevytOn=()=>ui.kevyt??S.vointi[tanaan()]?.v==='vasynyt',kuntoKev=()=>kevytOn()||!!toip();
const jalkaKipu=()=>kipeat().some(x=>['polvi','lonkka','nilkka','selkä'].includes(x));

// ---------- päivän treenin koostaminen
const oma=id=>{const v=S.vaihdot[id];return L(v)&&(S.paikka==='sali'||!L(v).sali)&&(!kevytTyyppi()||!L(v).vaativa||L(id).vaikeampi===v)?v:id};
// Arvio: lämmittely 5 min, liikkeen vaihto 1 min, raskaan liikkeen lämmittelysarjat 2 min, sarja 40 s (molemmat puolet 70 s) ja lepo.
const kesto=ls=>Math.round(5+ls.reduce((a,x)=>a+x.s*((L(x.id).puolet?70:40)+x.lepo)+60+(x.lepo>=120?120:0),0)/60);
const omaT=(t,id)=>t.oma?id:oma(id); // omassa treenissä on juuri ne liikkeet, jotka käyttäjä valitsi
const mukana=(t,aika=S.aika)=>t.liikkeet.filter(x=>(!x.min||aika>=x.min)&&!(t.oma&&kevytTyyppi()&&L(x.l).vaativa));
function koosta(t,w,kevyt,aika=S.aika,pal=paluu()){
  const k=kipeat(),ul=[],alku=t.oma?null:ohj().alku;
  for(const x of mukana(t,aika)){
    let id=omaT(t,x.l);if(ul.some(y=>y.id===id))id=x.l;
    if(ul.some(y=>y.id===id)||L(id).rasitus.some(r=>k.includes(r)))continue;
    let s=x.s,[lo,hi]=x.t;
    if((L(id).tyyppi==='aika')!==(L(x.l).tyyppi==='aika'))[lo,hi]=L(id).tyyppi==='aika'?[20,45]:[8,12];
    if(alku&&w<=alku.viikot){s=Math.min(s,alku.max);if(alku.t&&L(id).tyyppi!=='aika')[lo,hi]=alku.t}
    ul.push({a:x.l,id,s,lo,hi,lepo:S.lepot[id]??x.lepo,lp0:x.lepo,lisa:!!x.lisa});
  }
  const taso=t.oma||pal?.toip?'normaali':vaikeus(),alkuvk=alku&&w<=alku.viikot;
  // Sovitetaan valittuun aikaan: ensin apuliikkeet pois, sitten sarjoja vähemmän, lopuksi liikkeitä.
  while(!t.oma&&kesto(ul)>aika+5){
    const i=ul.findLastIndex(x=>x.lisa);if(i>=0){ul.splice(i,1);continue}
    const m=Math.max(...ul.map(x=>x.s)),j=ul.findLastIndex(x=>x.s===m);if(m>2)ul[j].s--;else if(ul.length>3)ul.pop();else break;
  }
  if(taso==='helppo'&&!alkuvk)ul.forEach(x=>x.s=Math.max(1,x.s-1));
  // Vaikea ja erittäin vaikea: lisäsarja kerrallaan niin kauan kuin aikaa riittää (ei aloitusviikoilla).
  if(['vaikea','erittain'].includes(taso)&&!alkuvk)for(const lisa of taso==='erittain'?[false,true]:[false])for(const x of ul)if(x.lisa===lisa&&x.s<5){x.s++;if(kesto(ul)>aika+5){x.s--;break}}
  // Painopiste (level 5): yksi lisäliike valitulle lihasryhmälle, jos aikaa on. Ei XP:tä eikä kevennettyinä päivinä.
  if(!t.oma&&avattu('painop')&&S.painop&&!kevyt&&!pal&&!alkuvk&&ul.length){const id=PAINOP[S.painop][1].find(i=>L(i)&&!ul.some(y=>y.id===i)&&(S.paikka==='sali'||!L(i).sali)&&(!kevytTyyppi()||!L(i).vaativa)&&!L(i).rasitus.some(r=>k.includes(r)));
    if(id){const y={a:id,id,s:2,lo:10,hi:15,lepo:60,lisa:true,ex:true};if(kesto([...ul,y])<=aika+5)ul.push(y)}}
  if(kevyt)ul.forEach(x=>x.s=Math.max(1,x.s-1));
  if(pal)ul.forEach(x=>x.s=pal.puoli?Math.ceil(x.s/2):Math.max(1,x.s-1));
  return ul;
}
const kuntoMin=(m,kevyt)=>kevyt?Math.max(10,Math.round(m*.7)):m;
const tapa=()=>ohj().kunto.tavat.includes(S.tapa)?S.tapa:ohj().kunto.tavat[0];
const viimeksi=(id,ehto=()=>true)=>{for(let i=S.logit.length-1;i>=0;i--){const l=S.logit[i],a=l.sarjat?.[id];if(a?.length&&ehto(l))return{pvm:l.pvm,kevyt:l.kevyt,paluu:l.paluu===true,pk:l.pk??.9,sarjat:a}}return null};
function sarjaTxt(id,a){ // sama paino: "40 kg × 10, 9", muuten "40 kg × 10, 42,5 kg × 8"
  const l=L(id),kg=a.some(x=>x.kg!==undefined);
  if(!kg)return a.map(x=>x.t).join(', ')+(l?.tyyppi==='aika'?' s':' toistoa');
  return a.every(x=>x.kg===a[0].kg)?num(a[0].kg)+'\u00a0kg\u00a0× '+a.map(x=>x.t).join(', '):a.map(x=>num(x.kg||0)+'\u00a0kg\u00a0×\u00a0'+x.t).join(' / ');
}
function ehdotus(x){
  const l=L(x.id),e=viimeksi(x.id),raj=v=>Math.min(x.hi,Math.max(x.lo,v));
  if(!e)return{kg:l.alku?(S.paikka==='koti'?Math.round(l.alku/2):l.alku):0,t:x.lo,txt:l.tyyppi==='kg'?'Ensimmäinen kerta: valitse kevyt paino, jolla jaksaisit vielä 3–4 toistoa lisää.':'Ensimmäinen kerta: jätä vähän varaa.'};
  if(S.kesken?.paluu){ // viikon kevennys lasketaan taukoa edeltäneestä painosta, eikä se kasva kesken viikon
    const p=paluu(),k=p?.k??1,v0=e.sarjat[e.sarjat.length-1].kg||0;
    if(k===1)return{kg:v0,t:raj(e.sarjat[0].t),txt:'Paluu tauolta: sama paino, sarja vähemmän.'};
    if(e.paluu&&e.pk===k&&p.alku&&e.pvm>=p.alku)return{kg:v0,t:raj(e.sarjat[0].t),txt:(p.toip?'Kevennys':'Paluuviikko')+': sama kuin viimeksi.'};
    const u=viimeksi(x.id,y=>!y.paluu)||e,v=u.sarjat[u.sarjat.length-1].kg||0,al=p.toip?'Sairauden jälkeen':'Paluu tauolta';
    if(l.tyyppi==='kg')return{kg:v?Math.max(0,Math.min(v-l.askel,Math.round(v*k/l.askel)*l.askel)):0,t:x.lo,txt:al+': aloita kevyemmin.'};
    return{kg:0,t:l.tyyppi==='aika'?raj(Math.round(u.sarjat[0].t*k/5)*5):x.lo,txt:al+': aloita rauhassa.'};
  }
  const haettu=viimeksi(x.id,y=>y.pk===.6||y.pk===.75),ennenT=viimeksi(x.id,y=>!y.paluu); // yli 56 päivän tauon jälkeen paino haetaan uudelleen, ei hypätä vanhaan
  if(e.paluu&&!(haettu&&(!ennenT||haettu.pvm>ennenT.pvm))&&l.tyyppi==='kg'&&e.sarjat.every(y=>y.t>=x.lo)){const p=viimeksi(x.id,y=>!y.paluu),v=p?.sarjat[p.sarjat.length-1].kg||0;if(v>(e.sarjat[e.sarjat.length-1].kg||0))return{kg:v,t:x.lo,txt:'Paluuviikko on ohi. Kokeile kevennystä edeltänyttä painoa.'}}
  const kg=e.sarjat[e.sarjat.length-1].kg||0,taysi=!e.kevyt&&e.sarjat.length>=x.s&&e.sarjat.every(y=>y.t>=x.hi);
  if(l.tyyppi==='kg')return taysi?{kg:kg+l.askel,t:x.lo,txt:'Kaikki sarjat täynnä viimeksi. Kokeile '+num(kg+l.askel)+' kg.'}:{kg,t:raj(e.sarjat[0].t),txt:''};
  if(l.tyyppi==='aika')return{kg:0,t:raj(e.sarjat[0].t+(e.kevyt?0:5)),txt:''};
  const vaik=taysi&&x.hi>=12&&l.vaikeampi;
  return{kg:0,t:raj(e.sarjat[0].t),vaik,txt:vaik?'Kaikki sarjat täynnä viimeksi. Voit kokeilla vaikeampaa liikettä.':''};
}

// ---------- kuvat: viikon eteneminen ja kehityskäyrä
function palat(n,k){return`<span class="palat" role="img" aria-label="Viikon voimatreeneistä tehty ${k} / ${n}">${Array.from({length:n},(_,i)=>`<i class="${i<k?'on':''}"></i>`).join('')}</span>`}
function kayra(p,yks){ // p=[{pvm,v}]
  if(p.length<2)return'';p=p.slice(-40);
  const mn=Math.min(...p.map(a=>a.v)),mx=Math.max(...p.map(a=>a.v)),r=mx-mn||1,X=i=>14+i*332/(p.length-1),Y=v=>112-(v-mn)/r*76,e=p[p.length-1];
  return`<svg class="tanko" viewBox="0 0 360 146" role="img" aria-label="${fi(p[0].pvm)} ${num(p[0].v)} ${yks}, ${fi(e.pvm)} ${num(e.v)} ${yks}"><path d="M14 122H346" stroke="var(--line)"/><path d="${p.map((a,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(a.v).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>${p.map((a,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(a.v).toFixed(1)}" r="${i===p.length-1?5:3}" fill="${i===p.length-1?'var(--ink)':'var(--acc)'}"/>`).join('')}<g fill="var(--ink)" font-size="15" font-weight="700"><text x="14" y="${Y(p[0].v)-12}">${num(p[0].v)} ${yks}</text><text x="346" y="${Y(e.v)-12}" text-anchor="end">${num(e.v)} ${yks}</text></g><g fill="var(--mut)" font-size="14"><text x="14" y="140">${fi(p[0].pvm)}</text><text x="346" y="140" text-anchor="end">${fi(e.pvm)}</text></g></svg>`;
}

// ---------- aloitus
const VAIHEET=['alku','tiedot','treenaaja','ohjelma','aika','vaikeus','valmis'];
const taajuus=(p,n)=>n*p.osumat/p.jako;
const taajTxt=(p,n)=>{const f=taajuus(p,n);return`Jokainen lihasryhmä noin ${num(Math.round(f*10)/10)} ${f===1?'kerran':'kertaa'} viikossa.`+(f<2?' Suositus on vähintään 2. '+(n<=3?'Näille päiville sopii paremmin 1-jakoinen ohjelma.':'Valitse enemmän päiviä tai ohjelma, jossa on vähemmän jakoja.'):'')};
const paivaNapit=(v,a,koko)=>`<div class="row t">${PV.map((d,i)=>`<button data-a="${a}" data-v="${i}" aria-pressed="${v.includes(i)}">${d}</button>`).join('')}</div>${koko&&v.some(d=>v.includes((d+1)%7))?'<p class="box small">Koko kehon treenien väliin kannattaa jättää lepopäivä.</p>':''}`;
const krtNapit=(p,n,a)=>p.min===p.max?`<p>${p.min} voimatreeniä viikossa.</p>`:`<div class="row t">${Array.from({length:p.max-p.min+1},(_,i)=>p.min+i).map(i=>`<button data-a="${a}" data-v="${i}" aria-pressed="${i===n}">${i} krt</button>`).join('')}</div>`;
const aikaNapit=(v,a)=>`<div class="row t">${[30,45,60].map(m=>`<button data-a="${a}" data-v="${m}" aria-pressed="${v===m}">${m} min</button>`).join('')}</div>`;
const suos=(t,i)=>i>=65&&['jako3','jako4','jako5'].includes(O.tyypit[t].suositus)?'jako2':O.tyypit[t].suositus;
function ohjelmaKortit(nyt,suositus,a,paikka){
  return Object.entries(O.ohjelmat).map(([k,p])=>{const on=k==='paluu'||p.treenit[paikka];return`<button data-a="${a}" data-v="${k}" aria-pressed="${k===nyt}">${esc(p.nimi)}${k===suositus?' (suositus)':''}<small>${esc(p.kuvaus)}. ${p.min===p.max?p.min:p.min+'–'+p.max} kertaa viikossa.${on?'':' Vain salilla.'}</small></button>`}).join('');
}
function aloitus(){
  $('#nav').hidden=true;const a=al,i=a.vaihe==='lupa'?1:VAIHEET.indexOf(a.vaihe);
  const yla=i>0?`<div class="dots" role="img" aria-label="Vaihe ${i} / 6">${[1,2,3,4,5,6].map(x=>`<i class="${x<=i?'on':''}"></i>`).join('')}</div>`:'';
  const jatko=(ok,t='Jatka')=>`<button class="go" data-a="alSeur" ${ok?'':'disabled'}>${t}</button><button class="text" data-a="alTak">Takaisin</button>`;
  let h='';
  if(a.vaihe==='alku')h=`<div class="pad"><div class="alkukuva">${maisema('tunturi')}</div><h1 style="font-size:46px">Kuntopolku</h1><p style="font-size:20px">Valmis treeniohjelma, joka kertoo seuraavan painon ja näyttää, miten kehityt.</p><button class="go" data-a="alSeur">Aloita</button><button data-a="esim">Katso esimerkkitiedoilla</button><p class="small mut">Demo. Kirjaukset jäävät vain tähän laitteeseen. Sovellus ei korvaa lääkäriä eikä fysioterapeuttia.</p></div>`;
  if(a.vaihe==='tiedot')h=`<div class="pad">${yla}<h2>Omat tiedot</h2><label class="n" for="f_ika">Ikä<input id="f_ika" inputmode="numeric" value="${a.ika??''}"></label><label class="n" for="f_pituus">Pituus, cm (vapaaehtoinen)<input id="f_pituus" inputmode="numeric" value="${a.pituus??''}"></label><label class="n" for="f_paino">Paino, kg (vapaaehtoinen)<input id="f_paino" inputmode="decimal" value="${a.paino==null?'':num(a.paino)}"></label><p class="small mut">Ikä vaikuttaa suositukseen. Painoa voit seurata Kehitys-sivulla. Pituus on vain omaksi tiedoksesi. Tiedot pysyvät tässä laitteessa.</p><label class="ra"><input type="checkbox" data-al="sair" ${a.sair?'checked':''}><span><b>Minulla on sairaus, oire tai vamma, joka vaikuttaa liikkumiseen</b><small>Esimerkiksi sydänsairaus, rintakipu, huimaus, tuore leikkaus tai raskaus. Valintaa ei tallenneta.</small></span></label>${a.virhe?`<p class="tag" role="alert">${a.virhe}</p>`:''}${jatko(true)}</div>`;
  if(a.vaihe==='alaikainen')h=`<div class="pad"><h2>Tämä demo on aikuisille</h2><p>Kysy sopivaa ohjelmaa esimerkiksi liikunnanopettajalta tai omasta seurasta.</p><button data-a="alAlkuun">Palaa alkuun</button></div>`;
  if(a.vaihe==='lupa')h=`<div class="pad">${yla}<h2>Oletko saanut luvan liikkua?</h2><p>Luvan pitää olla lääkäriltä tai fysioterapeutilta ja koskea nykyistä tilannettasi. Jos oireesi ovat uusia tai pahentuneet, valitse "En vielä".</p><button data-a="lupa" data-v="1">Kyllä, olen saanut luvan</button><button class="go" data-a="lupa" data-v="0">En vielä</button><button class="text" data-a="alTak">Takaisin</button></div>`;
  if(a.vaihe==='stop')h=`<div class="pad"><h2>Kysy ensin ammattilaiselta</h2><p>Sovellus ei voi arvioida tilannettasi, joten se ei anna sinulle ohjelmaa. Kysy lääkäriltä tai fysioterapeutilta, millainen liikunta sopii sinulle nyt.</p><div class="box"><h3>Soita 112 heti,</h3><p>jos sinulla on nyt rintakipua, hengenahdistusta tai muita äkillisiä voimakkaita oireita.</p></div><button data-a="alAlkuun">Palaa alkuun</button></div>`;
  if(a.vaihe==='treenaaja')h=`<div class="pad">${yla}<h2>Millainen treenaaja olet?</h2><div class="s2">${Object.entries(O.tyypit).map(([k,t])=>`<button data-a="alTyyppi" data-v="${k}" aria-pressed="${a.treenaaja===k}">${esc(t.nimi)}<small>${esc(t.kuvaus)}</small></button>`).join('')}</div>${jatko(a.treenaaja)}</div>`;
  if(a.vaihe==='ohjelma'){const s=suos(a.treenaaja,a.ika);h=`<div class="pad">${yla}<h2>Valitse ohjelma</h2><div class="row t"><button data-a="alPaikka" data-v="sali" aria-pressed="${a.paikka==='sali'}">Kuntosali</button><button data-a="alPaikka" data-v="koti" aria-pressed="${a.paikka==='koti'}">Koti</button></div><div class="s2">${ohjelmaKortit(a.ohjelma,s,'alOhj',a.paikka)}</div>${varoitus(a.treenaaja,a.ohjelma)}${a.ohjelma&&a.ohjelma!=='paluu'&&!O.ohjelmat[a.ohjelma].treenit[a.paikka]?'<p class="box">Tämä ohjelma vaatii kuntosalin. Paikaksi vaihtuu kuntosali.</p>':''}${jatko(a.ohjelma)}</div>`}
  if(a.vaihe==='aika'){const p=O.ohjelmat[a.ohjelma];h=`<div class="pad">${yla}<h2>Milloin treenaat?</h2>${krtNapit(p,a.paivat.length,'alKrt')}${paivaNapit(a.paivat,'alPv',p.jako===1)}<p class="small mut">${taajTxt(p,a.paivat.length)}</p>${a.ohjelma==='paluu'?'':`<h2>Paljonko aikaa kerralla?</h2>${aikaNapit(a.aika,'alAika')}`}${jatko(true)}</div>`}
  if(a.vaihe==='vaikeus')h=`<div class="pad">${yla}<h2>Valitse vaikeustaso</h2>${vaikNapit(a.vaikeus,'alVaik',a.ohjelma,a.treenaaja)}${aikaHuom(a.vaikeus,a.aika)}<p class="small mut">Neljän viikon kuluttua kysymme, haluatko vaihtaa tasoa.</p>${jatko(true)}</div>`;
  if(a.vaihe==='valmis'){const ed=S;S=alTila();const s=suunnitelma('2000-01-03',1);h=`<div class="pad">${yla}<h2>Viikkosi näyttää tältä</h2><ul class="l">${PV.map((d,j)=>{const x=s.find(y=>y.paiva===j);return`<li><b style="width:44px;flex:none">${d}</b><span style="flex:1">${!x?'<span class="mut">Lepo</span>':x.tyyppi==='voima'?esc(x.treeni.nimi)+`<small>${esc(x.treeni.kuvaus)}, noin ${kesto(koosta(x.treeni,1,false))} min</small>`:'Peruskunto, '+x.min+' min'}</span></li>`}).join('')}</ul><p>${esc(ohj().nimi)}, ${S.paikka==='sali'?'kuntosalilla':'kotona'}. Vaikeustaso: ${VAIK[vaikeus()][0].toLowerCase()}.</p><p class="mut">Voit vaihtaa ohjelmaa, päiviä ja liikkeitä milloin vain.</p>${a.lupa?'<p class="box">Sait kevyen ohjelman. Noudata ensisijaisesti ammattilaiselta saamiasi ohjeita.</p>':''}${a.ika>=65?'<p class="box">Yli 65-vuotiaalle suositellaan myös tasapainoharjoittelua. Siksi jokaisen voimatreenin lopussa on lyhyt tasapaino-osuus.</p>':''}${jatko(true,'Aloita ohjelma')}</div>`;S=ed}
  app.innerHTML=h;
}
const varoitus=(t,o)=>['palaava','aloitteleva'].includes(t)&&['jako3','jako4','jako5'].includes(o)?'<p class="box">Aloittelijalle koko kehon ohjelma on helpompi: treenejä on vähemmän, ja jokainen lihas saa harjoitusta useammin.</p>':t==='palaava'&&o&&o!=='paluu'?'<p class="box">Pitkän tauon jälkeen kevyempi alku on turvallisempi.</p>':'';

// ---------- Tänään
function vointiRivi(){
  const v=S.vointi[tanaan()];
  let h=`<div><p class="mut" style="margin-bottom:7px">Miltä tänään tuntuu?</p><div class="row t">${[['hyva','Hyvä'],['vasynyt','Väsynyt'],['kipea','Kipuja'],['sairas','Sairas']].map(([k,t])=>`<button data-a="vointi" data-v="${k}" aria-pressed="${v?.v===k}">${t}</button>`).join('')}</div>${v?.v==='hyva'?'<p class="small mut" style="margin-top:7px">Treeni pysyy ennallaan.</p>':v?.v==='vasynyt'&&kevytOn()?'<p class="small mut" style="margin-top:7px">Treeni on kevennetty tänään. XP pysyy samana.</p>':''}</div>`;
  if(v?.v==='sairas')return h+'<p class="box small">Lepää, kunnes olet terve. Aloita sen jälkeen kevyesti. Jos vointi huononee tai kuume jatkuu, ota yhteyttä terveydenhuoltoon.</p>';
  if(v?.v==='kipea'){
    const n=Object.entries(S.vointi).filter(([p,x])=>x.v==='kipea'&&p>plus(tanaan(),-14)).length;
    h+=`<div class="box"><p>Mihin sattuu?</p><div class="row fit">${OSAT.map(o=>`<button data-a="osa" data-v="${o}" aria-pressed="${!!v.o?.includes(o)}">${o[0].toUpperCase()+o.slice(1)}</button>`).join('')}<button data-a="osa" data-v="muu" aria-pressed="${!!v.o?.includes('muu')}">Muualle</button></div>${!v.o?.length?'<p class="small mut">Valitse kohta, niin treeni muuttuu sen mukaan.</p>':v.o.includes('muu')?'<p>En osaa muokata treeniä tälle kivulle, joten tänään on lepopäivä.</p>':''}${v.o?.length&&!v.o.includes('muu')?'<p>Kipeää kohtaa kuormittavat liikkeet jäävät pois.</p>':''}<p class="small">${n>=3?'<b>Kipua on ollut usein viime päivinä.</b> Ota yhteyttä lääkäriin tai fysioterapeuttiin.':'Jos kipu on kova tai jatkuu, ota yhteyttä lääkäriin tai fysioterapeuttiin.'} Rintakivussa soita 112.</p></div>`;
  }
  return h;
}
// Lopetus vuorottelee: joka toinen kerta a, joka toinen b. Kipeää kohtaa kuormittavat liikkeet jäävät pois.
const lopVuoro=()=>{const v=['a','b'];return v[S.logit.filter(l=>l.lop).length%v.length]},lopetus=(v=lopVuoro())=>(O.lopetus?.[v]||[]).filter(x=>!x.rasitus.some(r=>kipeat().includes(r)));
const kevNappi=k=>`<button data-a="kevyt" aria-pressed="${k}">${k?'Kevennetty. Palauta täysi treeni':'Kevennä tämä treeni'}</button>`;
const tNimi=x=>x.tyyppi==='voima'?x.treeni.nimi:'Peruskunto '+x.min+' min';
function voimaKortti(x,siirtyi){
  const kev=kevytOn(),mt=S.taysi||ui.mt||kev,ls=koosta(x.treeni,vk(),kev),muut=[...omatT(),...treenit(),...lisat(),...pikat()].filter(t=>t.id!==x.treeni.id),kp=kipeat(),pois=mukana(x.treeni).filter(y=>L(omaT(x.treeni,y.l)).rasitus.some(r=>kp.includes(r))).length;
  return`<div><h1>${esc(x.treeni.nimi)}</h1><p class="mut" style="margin-top:6px">${x.treeni.oma?'Oma treeni':VAIK[vaikeus()][0]}. ${ls.length} liikettä, noin ${kesto(ls)-5} min + lämmittely 5 min${siirtyi}</p><p class="xpt">+${treeniXp(ls)+(ls.length?kipuXp(x.treeni):0)} XP</p></div>${vointiRivi()}
  ${ls.length?`<button class="go" data-a="aloitaTreeni" data-key="${x.key}">Aloita treeni</button>`:'<p>Tälle päivälle ei jäänyt sopivia liikkeitä. Lepää.</p>'}
  ${paluuTxt()}
  ${mt?'':`<button data-a="mtAuki">Muokkaa treeniä</button>`}${mt?`<div class="row t"><button data-a="tvAuki" aria-expanded="${!!ui.tv}">Vaihda treeni</button><button data-a="kevyt" aria-pressed="${kev}">${kev?'Kevennetty':'Kevennä'}</button></div>`:''}
  ${ui.tv?`<div class="s2 box">${muut.map(t=>`<button data-a="tv" data-key="${x.key}" data-v="${t.id}">${esc(t.nimi)}<small>${esc(t.kuvaus)}, noin ${kesto(koosta(t,vk(),false))} min, ${treeniXp(koosta(t,vk(),false))} XP</small></button>`).join('')}</div>`:''}
  ${pois?`<p class="tag">${pois} ${pois===1?'liike':'liikettä'} jätetty pois kivun takia.</p>`:''}
  <ul class="l">${ls.map(y=>{const e=viimeksi(y.id);return`<li><span><button class="nimi" data-a="liike" data-v="${y.id}">${esc(L(y.id).nimi)}</button><small>${y.s} × ${y.lo}–${y.hi}${L(y.id).tyyppi==='aika'?' s':''}${e?'. Viimeksi '+sarjaTxt(y.id,e.sarjat):''}. ${y.ex?'Painopiste':liikeXp(y.id)+' XP'}</small></span>${x.treeni.oma||!mt?'':`<button data-a="lvAuki" data-v="${y.a}" aria-expanded="${ui.lv===y.a}" aria-label="Vaihda ${esc(L(y.id).nimi)}" style="flex:none">Vaihda</button>`}</li>${ui.lv===y.a&&!x.treeni.oma?`<li style="border:0;padding-top:0"><div class="s2" style="flex:1">${vaihtoNapit(vaihdot(y.id,ls.map(z=>z.id)),'lv','')||'<p>Tälle liikkeelle ei ole nyt muuta vaihtoehtoa.</p>'}</div></li>`:''}`}).join('')}${ls.length&&lopetus().length?`<li><span><b>Loppuverryttely</b><small>5–15 min lisäksi, vapaaehtoinen. ${O.lopetus.xp} XP</small></span></li>`:''}</ul>${x.treeni.oma?`<button data-a="omaMuokkaa" data-v="${x.treeni.id}">Muokkaa treeniä</button>`:''}`;
}
// Vaihtoehtoja voi olla paljon, joten ensin näkyy kuusi.
const vaihtoNapit=(a,act,alku)=>(ui.kaikkiV?a:a.slice(0,6)).map(v=>`<button data-a="${act}" data-v="${v}">${alku}${esc(L(v).nimi)}</button>`).join('')+(a.length>6&&!ui.kaikkiV?`<button class="text" data-a="kaikkiV">Näytä kaikki ${a.length} vaihtoehtoa</button>`:'');
function kuntoKortti(x,siirtyi){
  const kev=kuntoKev(),mu=kev||jalkaKipu()?{t:{nimi:'Tavallinen',min:x.min}}:kuntoMuoto(x.min),va=mu[ui.muoto]?ui.muoto:'t',m=kuntoMin(mu[va].min,kev),p=ohj().kunto;
  return`<div><h1>Peruskunto</h1><p class="mut" style="margin-top:6px">${m} min${siirtyi}. ${mu[va].ohje?'':esc(p.tapa)+' Sopiva teho: pystyt puhumaan, mutta et laulamaan.'}</p><p class="xpt" id="kxp">+${kuntoXp(ui.kmin??m,kev)} XP</p></div>${vointiRivi()}
  ${jalkaKipu()?'<p class="box">Kipeä kohta voi kuormittua kävellessä ja juostessa. Vaihda kivuttomaan tapaan, esimerkiksi pyörään, tai lepää.</p>':''}
  ${Object.keys(mu).length>1?`<div class="row t" role="group" aria-label="Muoto">${Object.entries(mu).map(([k,v])=>`<button class="small" data-a="muoto" data-v="${k}" aria-pressed="${k===va}">${v.nimi}</button>`).join('')}</div>`:''}${mu[va].ohje?`<ol class="box" style="padding-left:34px">${mu[va].ohje.map(o=>`<li>${o}</li>`).join('')}</ol>`:''}
  ${S.taysi||ui.laji||jalkaKipu()?'':`<button data-a="lajiAuki">Laji: ${esc(tapa())}. Vaihda</button>`}<div class="row fit" role="group" aria-label="Laji" ${S.taysi||ui.laji||jalkaKipu()?'':'hidden'}>${p.tavat.map((t,i)=>`<button data-a="tapa" data-v="${i}" aria-pressed="${t===tapa()}">${esc(t)}</button>`).join('')}</div>
  <label class="n" for="kmin">Tein minuutteja<span class="step"><button data-a="askel" data-t="kmin" data-v="-5" aria-label="Vähennä 5 minuuttia">−</button><input id="kmin" inputmode="numeric" value="${ui.kmin??m}"><button data-a="askel" data-t="kmin" data-v="5" aria-label="Lisää 5 minuuttia">+</button></span></label>
  <button class="go" data-a="kuntoTehty" data-key="${x.key}">Merkitse tehdyksi</button>${kevNappi(kev)}`;
}
const loppuVaik=()=>{const q=vaikSuositus();return`<div class="box"><h3>Vaikeustaso seuraavalle jaksolle</h3><p>${esc(q.syy)}</p><div class="s2">${VT.filter(v=>sallittu(v)).map(v=>`<button data-a="vaik" data-v="${v}" aria-pressed="${v===vaikeus()}">${VAIK[v][0]}${v===q.v?' (suositus)':''}</button>`).join('')}</div></div>`};
function nTanaan(){
  if(ui.liike)return liikeSivu(ui.liike);
  const w=vk(),ws=ma(tanaan()),n=ohj().viikot,t=vp(tanaan()),s=w>n?[]:suunnitelma(ws,w),vo=s.filter(x=>x.tyyppi==='voima'&&!x.jousto),te=vo.filter(x=>teht(ws,x.key)).length;
  const yla=`<div class="yla"><span>${PVP[t]} ${fi(tanaan())}</span><span>${w>n?'':'Viikko '+w+' / '+n}</span></div>`;
  if(w>n&&!ui.levelit&&!levelNousu())return`<div class="pad">${yla}${etuKortti(0,0)}<h1>Kahdeksan viikkoa tehty</h1><p>Teit ${S.logit.length} treeniä. Mitä seuraavaksi?</p>${loppuVaik()}${S.ohjelma==='paluu'?`<button class="go" data-a="uusiKierros" data-v="koko">Siirry: ${esc(O.ohjelmat.koko.nimi)}</button>`:''}<button ${S.ohjelma==='paluu'?'':'class="go"'} data-a="uusiKierros" data-v="${S.ohjelma}">Aloita sama ohjelma uudelleen</button><button data-go="omat">Valitse toinen ohjelma</button><p class="small mut">Kirjaukset ja painot säilyvät.</p></div>`;
  if(ui.piiri)return piiriSivu();if(ui.aamu)return aamuSivu();if(ui.levelit)return levelSivu();
  const lv=levelNousu();if(lv&&!S.kesken)return lv;
  const palk=etuKortti(vo.length,te);
  if(S.kesken)return`<div class="pad">${yla}${palk}<h1>${esc(S.kesken.nimi)}</h1><p class="mut">Treeni on kesken. Treeniaika ${kelloTxt(treeniS(S.kesken))}${S.kesken.seis?', kello on pysäytetty':''}.</p><button class="go" data-a="jatka">Jatka treeniä</button><button data-a="hylkaa">${ui.varmaH?'Vahvista: poista keskeneräinen':'Lopeta tallentamatta'}</button></div>`;
  const av=s.filter(x=>!teht(ws,x.key)&&!x.jousto),nyt=av.filter(x=>x.paiva<=t),tt=S.logit.map((l,i)=>[l,i]).filter(([l])=>l.pvm===tanaan());
  const er=sairas()?'':lomalla(tanaan())?lomaSivu(lomalla(tanaan())):kysySairaus()?kysySivu():toip()?.teh&&toip().teh<tanaan()?tuntuSivu():toip()?.v===1&&!toip().teh?toipKunto():'';
  const x=er?null:ui.silti?av.find(y=>y.key===ui.silti):(tt.length?null:nyt[0]);let h='';
  if(sairas())h=`<h1>Lepopäivä</h1>${vointiRivi()}<p>Viikon treenejä ei tarvitse kiriä kiinni.</p>`;
  else if(er)h=er;
  else if(x){const si=x.paiva<t&&!ui.silti?'. Siirtyi: '+PV[x.paiva]:'';h=(x.tyyppi==='voima'?voimaKortti(x,si):kuntoKortti(x,si))+(nyt.length>1&&!ui.silti?`<p class="small mut">Odottaa myös: ${nyt.slice(1).map(tNimi).map(esc).join(', ')}. Tee yksi kerrallaan.</p>`:'')}
  else h=(tt.length?`<h1>Päivän treeni on tehty</h1><div>${tt.map(([l,i])=>lokiRivi(l,i)).join('')}</div>`:`<h1>Lepopäivä</h1><p>${av[0]?'Seuraavana '+PV[av[0].paiva]+': '+esc(tNimi(av[0]))+'.':s.length?'Viikon treenit on tehty. Uusi viikko alkaa maanantaina.':'Valitsemasi päivät ovat jo menneet tältä viikolta. Ohjelma alkaa maanantaina.'}</p>`)+vointiRivi()+(av[0]?`<button data-a="silti" data-v="${av[0].key}">Tee silti nyt: ${esc(tNimi(av[0]))}</button>`:'');
  return`<div class="pad">${yla}${palk}${x&&!sairas()?'':saavIlmo()}${vaikKysely()}${h}${x&&!sairas()?saavIlmo():''}${sairas()||er&&!lomalla(tanaan())?'':(avattu('aamu')&&!S.aamut[tanaan()]?'<button data-a="aamuAuki">Aamuliikkeet, 5 min</button>':'')+(avattu('piiri')&&O.kuntopiiri&&!kevytTyyppi()?'<button data-a="piiriAuki">Kuntopiiri, erittäin rankka</button>':'')+(lomalla(tanaan())||!esilla('tehtava')?'':tehtKortti(ws))}${ruTanaan()}${kuvaMuist()}${varmMuistutus()}</div>`;
}

// ---------- Viikko
const RYHMAT={jalat:'reidet',lantio:'pakarat ja takareidet','työntö':'rinta',veto:'selkä'};
function palautuminen(s){ // samat isot lihasryhmät peräkkäisinä päivinä
  const g=x=>new Set(mukana(x.treeni).map(y=>L(omaT(x.treeni,y.l)).ryhma).filter(r=>RYHMAT[r])),v=s.filter(x=>x.tyyppi==='voima'&&!x.jousto),h=[];
  for(const a of v)for(const b of v)if(a!==b&&(b.paiva===a.paiva+1||(b.paiva===a.paiva&&a.key<b.key))){const y=[...g(a)].filter(r=>g(b).has(r));if(y.length)h.push(`${PV[a.paiva]} ja ${PV[b.paiva]}: ${y.map(r=>RYHMAT[r]).join(', ')}`)}
  return h.length?`<div class="box" role="status"><p><b>Sama lihasryhmä lähekkäin.</b> ${esc(h.join('. '))}. Jätä väliin mieluiten yksi päivä, niin lihakset ehtivät palautua.</p></div>`:'';
}
function joustoRivi(ws,s){
  if(S.jousto[ws])return`<div class="box"><p>Joustokortti käytetty tällä viikolla. Viikko on täysi ilman yhtä treeniä.</p>${S.logit.some(l=>l.ws===ws&&l.key===S.jousto[ws])?'':'<button data-a="joustoPeru">Peru joustokortti</button>'}</div>`;
  const k=kortteja(),x=s.filter(y=>y.tyyppi==='voima'&&!teht(ws,y.key)).at(-1);if(!k||!x||s.filter(y=>y.tyyppi==='voima').length<2)return'';
  return`<div class="box"><p><b>Joustokortteja: ${k}</b><br>Jätä yksi treeni väliin, niin viikko lasketaan silti täydeksi. Lepäät aina ilman korttiakin.</p><button data-a="jousto" data-v="${x.key}">Jätä väliin: ${esc(tNimi(x))}, ${PV[x.paiva]}</button></div>`;
}
function nViikko(){
  if(ui.ru)return ruokaSivu();
  const w=vk(),ws=ma(tanaan()),s=w>ohj().viikot?[]:suunnitelma(ws,w),m=s.filter(x=>!x.jousto),n=m.filter(x=>teht(ws,x.key)).length;
  return`<div class="pad"><h1>Viikko ${Math.min(w,ohj().viikot)}</h1><p>${esc(ohj().nimi)}. ${n} / ${m.length} tehty. Siirrä treeni napauttamalla sitä.</p><ul class="l">${PV.map((d,i)=>{const a=s.filter(x=>x.paiva===i);return`<li style="align-items:start"><b style="width:82px;flex:none;padding-top:11px;${i===vp(tanaan())?'color:var(--acc)':''}">${d} ${fi(plus(ws,i))}</b><div class="s2" style="flex:1">${a.length?a.map(x=>{const l=teht(ws,x.key);if(x.jousto)return`<div style="padding:11px 0" class="mut">${esc(tNimi(x))}: joustokortti</div>`;return l?`<div style="padding:11px 0">✓ ${esc(l.nimi)}, ${l.min} min</div>`:`<button data-a="siirraAuki" data-v="${x.key}" aria-expanded="${ui.siirra===x.key}">${esc(tNimi(x))}</button>${ui.siirra===x.key?`<div class="siir">${PV.map((p,j)=>`<button data-a="siirra" data-v="${j}" aria-pressed="${j===i}" ${j<vp(tanaan())||lomalla(plus(ws,j))?'disabled':''}>${p}</button>`).join('')}</div>`:''}`}).join(''):'<span class="mut" style="padding:11px 0">'+(lomalla(plus(ws,i))?'Loma':'Lepo')+'</span>'}</div></li>`}).join('')}</ul>${palautuminen(s)}${joustoRivi(ws,s)}${lomaKortti()}${ruRivi()}<p class="small mut">Ohjelma etenee seuraavaan viikkoon, kun vähintään puolet voimatreeneistä on tehty. Muuten sama viikko toistuu.</p></div>`;
}

// ---------- Treenit: historia painoineen
const parhain=a=>a.reduce((m,x)=>(x.kg??0)>(m.kg??0)||((x.kg??0)===(m.kg??0)&&x.t>m.t)?x:m);
function lokiRivi(l,i){const k=l.sarjat?Object.entries(l.sarjat):[];return`<button class="rivi" data-a="loki" data-v="${i}"><span>${fi(l.pvm)} ${esc(l.nimi)}<small>${l.min} min${k.length?', '+k.length+' liikettä, '+k.reduce((a,[,b])=>a+b.length,0)+' sarjaa':''}, ${logXp(l)} XP${l.kevyt?', kevennetty':''}</small></span></button>`}
function nTreenit(){
  if(ui.loki!=null&&S.logit[ui.loki]){const l=S.logit[ui.loki],m=ui.muokkaa;
    return`<div class="pad"><button class="text" data-a="takaisin" style="justify-self:start">Takaisin</button><h1>${esc(l.nimi)}</h1><p class="mut">${PVP[vp(l.pvm)]} ${fi(l.pvm)}${pd(l.pvm).getFullYear()}, ${l.min} min${l.kevyt?', kevennetty':''}${l.paluu===true?', paluuviikko':''}${l.loma?', lomalla':''}${l.piiri?', '+l.piiri+' kierrosta':''}${l.aer?', aerobista '+l.aer.min+' min':''}${lopLiikkeet(l).length?', loppuverryttely tehty':''}</p>
    ${Object.entries(l.sarjat||{}).map(([id,a])=>`<div><h3>${esc(L(id)?.nimi||id)}</h3><table><thead><tr><th>Sarja</th>${a[0].kg!==undefined?'<th>Paino, kg</th>':''}<th>${L(id)?.tyyppi==='aika'?'Sekuntia':'Toistoja'}</th></tr></thead><tbody>${a.map((x,i)=>`<tr><td>${i+1}</td>${a[0].kg!==undefined?`<td>${m?`<input inputmode="decimal" aria-label="Paino, sarja ${i+1}" data-m="${esc(id)}|${i}|kg" value="${num(x.kg||0)}">`:num(x.kg||0)}</td>`:''}<td>${m?`<input inputmode="numeric" aria-label="Toistot, sarja ${i+1}" data-m="${esc(id)}|${i}|t" value="${x.t}">`:x.t}</td></tr>`).join('')}</tbody></table>${L(id)?`<button class="text small" data-a="liike" data-v="${id}">Liikkeen historia</button>`:''}</div>`).join('')}
    <div class="row t">${l.sarjat?`<button data-a="muokkaa">${m?'Valmis':'Muokkaa'}</button>`:''}<button data-a="poista" data-v="${ui.loki}">${ui.poista?'Vahvista poisto':'Poista treeni'}</button></div></div>`}
  if(ui.omaL)return omaLSivu();
  if(ui.liike)return liikeSivu(ui.liike);
  if(ui.osa==='kirjasto')return kirjasto();if(ui.osa==='omat')return omatSivu();
  if(!S.logit.length)return`<div class="pad"><h1>Treenit</h1>${osat()}<p>Täällä näet kaikki tehdyt treenit, painot ja toistot. Tee ensin yksi treeni.</p><button class="go" data-go="tanaan">Katso päivän treeni</button></div>`;
  const r=S.logit.map((l,i)=>[l,i]).filter(([l])=>!ui.suod||l.tyyppi===ui.suod).sort((a,b)=>a[0].pvm<b[0].pvm?1:a[0].pvm>b[0].pvm?-1:b[1]-a[1]),n=ui.kpl||30;
  return`<div class="pad"><h1>Treenit</h1>${osat()}<div class="row t">${[['','Kaikki'],['voima','Voima'],['kunto','Peruskunto']].map(([k,t])=>`<button data-a="suod" data-v="${k}" aria-pressed="${(ui.suod||'')===k}">${t}</button>`).join('')}</div><div>${r.slice(0,n).map(([l,i])=>lokiRivi(l,i)).join('')||'<p>Ei kirjauksia.</p>'}</div>${r.length>n?'<button data-a="lisaa">Näytä vanhempia</button>':''}</div>`;
}
function liikeSivu(id){
  const tak='<button class="text" data-a="takaisin" style="justify-self:start">Takaisin</button>',l=L(id),a=S.logit.map((x,i)=>[x,i]).filter(([x])=>x.sarjat?.[id]?.length).sort((x,y)=>x[0].pvm<y[0].pvm?-1:x[0].pvm>y[0].pvm?1:x[1]-y[1]).map(([x])=>x);
  if(!l)return`<div class="pad">${tak}<p>Liikettä ei enää ole.</p></div>`;
  const kg=l.tyyppi==='kg',b=a.length&&parhain(a.flatMap(x=>x.sarjat[id])),v=l.vaikeampi,h=Object.keys(O.liikkeet).find(i=>L(i).vaikeampi===id);
  return`<div class="pad">${tak}<div><h1>${esc(l.nimi)}</h1><p class="mut" style="margin-top:6px">${esc(l.lihakset)}</p>${l.muut?`<p class="mut small">Myös: ${esc(l.muut)}</p>`:''}</div>
  ${a.length?`<div><div class="big">${kg?num(b.kg||0)+' kg':b.t+(l.tyyppi==='aika'?' s':'')}</div><p class="mut">Paras sarja${kg?', '+b.t+' toistoa':''}</p></div>${kayra(a.map(x=>{const p=parhain(x.sarjat[id]);return{pvm:x.pvm,v:kg?p.kg||0:p.t}}),kg?'kg':l.tyyppi==='aika'?'s':'toistoa')}`:''}
  <div>${l.kuva?kuva(l.kuva,l.nimi):''}<ol>${l.ohje.map(o=>`<li>${esc(o)}</li>`).join('')}</ol></div>
  <ul class="l"><li><span class="mut">Välineet</span><span style="text-align:right">${esc(l.valine)}</span></li><li><span class="mut">Paikka</span><span style="text-align:right">${l.sali?'Kuntosali':'Koti tai kuntosali'}</span></li>${l.rasitus.length?`<li><span class="mut">Kuormittaa</span><span style="text-align:right">${esc(l.rasitus.join(', '))}</span></li>`:''}<li><span class="mut">XP treenissä</span><span>${liikeXp(id)}</span></li></ul>
  ${l.vaativa?'<p class="box small">Vaativa liike. Aloita kevyesti ja opettele tekniikka ensin.</p>':''}
  ${h?`<button data-a="liikeToinen" data-v="${h}">Helpompi: ${esc(L(h).nimi)}</button>`:''}${v?`<button data-a="liikeToinen" data-v="${v}">Vaikeampi: ${esc(L(v).nimi)}</button>`:''}
  ${l.oma&&nakyma==='treenit'?`<button data-a="omaLAuki" data-v="${id}">Muokkaa liikettä</button>`:''}
  <details ${ui.lepoAuki?'open':''}><summary>${S.lepot[id]?'Oma lepoaika '+lepoTxt(S.lepot[id]):'Aseta oma lepoaika'}</summary>${lepoSaato(id,S.lepot[id]??90,S.lepot[id]!==undefined)}</details>
  <label class="n small" for="f_muist">Oma muistiinpano<input id="f_muist" data-mu="${id}" maxlength="80" autocomplete="off" value="${esc(S.muist[id]||'')}"></label>
  <h2>Omat tulokset</h2>${a.length?`<ul class="l">${[...a].reverse().slice(0,60).map(x=>`<li><span>${fi(x.pvm)}${x.kevyt?'<small>Kevennetty</small>':''}</span><span style="text-align:right">${sarjaTxt(id,x.sarjat[id])}</span></li>`).join('')}</ul>`:'<p class="mut">Et ole vielä tehnyt tätä liikettä.</p>'}</div>`;
}

// ---------- liikekirjasto: kaikille auki
const osat=()=>{const a=[['','Tehdyt'],['kirjasto','Liikkeet'],['omat','Oma treeni','oma']].filter(([k,,e])=>!k||esilla(e||k));return a.length<2?'':`<div class="row t">${a.map(([k,t])=>`<button data-a="treeniOsa" data-v="${k}" aria-pressed="${(ui.osa||'')===k}">${t}</button>`).join('')}</div>`};
const LIHAS={rinta:['Rinta',['työntö']],selka:['Selkä',['veto']],hartiat:['Olkapäät',['hartiat','takaolkapää']],kadet:['Kädet',['hauis','ojentajat']],reidet:['Etureidet',['jalat']],pakarat:['Takareidet ja pakarat',['lantio','lonkka']],pohkeet:['Pohkeet',['pohkeet']],vatsa:['Keskivartalo',['keskivartalo']]};
function haeLiikkeet(){
  const h=(ui.haku||'').trim().toLocaleLowerCase('fi').split(/\s+/).filter(Boolean),g=LIHAS[ui.lihas]?.[1];
  const ki=ui.lisaaL?kipeat():[],ol=ui.lisaaL?S.kesken.ls.map(x=>x.id):[];
  return Object.keys(O.liikkeet).filter(i=>!L(i).pois&&!ol.includes(i)&&!L(i).rasitus.some(x=>ki.includes(x))).filter(i=>{const l=L(i),t=(l.nimi+' '+l.lihakset+' '+l.valine+' '+(l.muut||'')).toLocaleLowerCase('fi'),tt=t+' '+t.replace(/-/g,' ')+' '+t.replace(/-/g,'');return(!g||g.includes(l.ryhma))&&(!ui.kotona||!l.sali)&&!((ui.poimi||ui.lisaaL)&&kevytTyyppi()&&l.vaativa)&&h.every(x=>tt.includes(x))}).sort((a,b)=>L(a).nimi.localeCompare(L(b).nimi,'fi'));
}
function kirjLista(){
  const a=haeLiikkeet(),t=ui.poimi&&omaTr(ui.poimi);
  return`<p class="small mut" role="status">${a.length} ${a.length===1?'liike':'liikettä'}</p>${a.map(i=>{const l=L(i),on=t&&t.ls.some(x=>x.l===i),e=!t&&viimeksi(i);return`<button class="rivi kr${t?' valitse':''}" data-a="${ui.lisaaL?'lisaaKesken':t?'poimi':'liike'}" data-v="${i}" ${t?`aria-pressed="${on}" ${!on&&t.ls.length>=OMAN_LIIKKEET?'disabled':''}`:''}>${l.kuva?`<img src="${l.kuva[0]}" width="64" height="64" loading="lazy" alt="">`:'<i class="tyhja"></i>'}<span>${esc(l.nimi)}<small>${esc(l.lihakset)}</small>${e?`<small class="tag">Viimeksi ${sarjaTxt(i,e.sarjat)}</small>`:''}</span>${t?`<b class="merk">${on?'Lisätty':'Lisää'}</b>`:''}</button>`}).join('')||'<p>Ei liikkeitä näillä valinnoilla. Kokeile toista sanaa tai lihasryhmää.</p>'}${Object.values(S.omatL).filter(x=>!x.pois).length<OMIA_L?'<button data-a="omaLAuki" data-v="uusi" style="margin-top:14px">Lisää oma liike</button>':''}`;
}
const kirjHaku=()=>`<label class="n" for="f_haku">Hae liikettä, lihasta tai välinettä<input id="f_haku" type="search" autocomplete="off" value="${esc(ui.haku||'')}"></label><div class="row fit" role="group" aria-label="Lihasryhmä">${[['','Kaikki'],...Object.entries(LIHAS).map(([k,v])=>[k,v[0]])].map(([k,n])=>`<button class="pieni" data-a="lihas" data-v="${k}" aria-pressed="${(ui.lihas||'')===k}">${n}</button>`).join('')}</div><label class="ra"><input type="checkbox" data-ko="1" ${ui.kotona?'checked':''}><span><b>Vain liikkeet, jotka onnistuvat kotona</b></span></label>`;
function omaLSivu(){
  const f=ui.lom,on=ui.omaL!=='uusi',lk=on&&S.logit.some(l=>l.sarjat?.[ui.omaL]);
  return`<div class="pad"><div id="lepo"></div><button class="text" data-a="omaLPeru" style="justify-self:start">Takaisin</button><h1>${on?'Muokkaa liikettä':'Oma liike'}</h1>
  <label class="n" for="f_ln">Liikkeen nimi<input id="f_ln" data-lo="nimi" maxlength="40" autocomplete="off" value="${esc(f.nimi)}"></label>
  <label class="n" for="f_lr">Lihasryhmä<select id="f_lr" data-lo="r">${Object.entries(OMAR).map(([k,v])=>`<option value="${k}" ${f.r===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>
  <div><h3>Mitä kirjataan?</h3><div class="row t">${[['kg','Paino'],['keho','Toistot'],['aika','Sekunnit']].map(([k,t])=>`<button data-a="omaLTy" data-v="${k}" aria-pressed="${f.ty===k}" ${lk&&f.ty!==k?'disabled':''}>${t}</button>`).join('')}</div></div>
  <label class="ra"><input type="checkbox" data-los="1" ${f.sali?'checked':''}><span><b>Vaatii kuntosalin</b></span></label>
  <label class="n" for="f_lo">Ohje itselle, vapaaehtoinen<input id="f_lo" data-lo="ohje" maxlength="140" autocomplete="off" value="${esc(f.ohje)}"></label>
  ${ui.lomV?`<p class="tag" role="alert">${ui.lomV}</p>`:''}<button class="go" data-a="omaLTall">Tallenna liike</button>${on?`<button data-a="omaLPoista">${ui.varmaL?'Vahvista: poista liike':'Poista liike'}</button>${lk?'<p class="small mut">Vanhat kirjaukset säilyvät, vaikka poistat liikkeen.</p>':''}`:''}</div>`;
}
const LISAA_MAX=12;
const lisaaSivu=()=>`<div class="pad"><div id="lepo"></div><button class="text" data-a="lisaaKiinni" style="justify-self:start">Takaisin treeniin</button><div><h1>Lisää liike</h1><p class="mut" style="margin-top:6px">Liike tulee seuraavaksi, ${S.kesken.kevyt||S.kesken.paluu?2:3} sarjaa.</p></div>${kirjHaku()}<div id="kirj">${kirjLista()}</div></div>`;
const kirjasto=()=>`<div class="pad"><h1>Treenit</h1>${osat()}${kirjHaku()}<div id="kirj">${kirjLista()}</div></div>`;

// ---------- omat treenit (level 10)
const OMIA=6,OMAN_LIIKKEET=10,TOISTOT=[[5,8],[6,10],[8,12],[10,15],[12,20]],AJAT=[[15,30],[20,45],[30,60]];
const toistoLista=id=>L(id).tyyppi==='aika'?AJAT:TOISTOT,toistoOletus=id=>L(id).tyyppi==='aika'?AJAT[1]:liikeXp(id)<=10?TOISTOT[3]:TOISTOT[2];
const omaTr=id=>S.omat.find(t=>t.id===id);
const omaTreeni=t=>({id:t.id,nimi:t.nimi.trim()||'Oma treeni',kuvaus:'Oma treeni',oma:true,liikkeet:t.ls.map(x=>{const y=liikeXp(x.l);return{l:x.l,s:x.s,t:x.t,lepo:y>=20?(x.t[1]<=10?120:90):y>=15?75:60}})});
const omatT=()=>S.omat.length&&avattu('oma')?S.omat.filter(t=>t.ls.length).map(omaTreeni):[];
const omaKesto=t=>kesto(omaTreeni(t).liikkeet.map(x=>({id:x.l,s:x.s,lepo:x.lepo})));
function omatSivu(){
  const t=ui.oma&&omaTr(ui.oma);
  if(!avattu('oma'))return`<div class="pad"><h1>Treenit</h1>${osat()}<h2>Kokoa oma treeni</h2><p>Avautuu levelillä 10. Olet nyt levelillä ${nytL()}. Silloin valitset itse liikkeet, sarjat ja toistot, ja voit käyttää treeniä ohjelman päivinä.</p><button data-a="treeniOsa" data-v="kirjasto">Tutustu liikkeisiin</button></div>`;
  if(t&&ui.poimi)return`<div class="pad"><h1>Lisää liikkeitä</h1><p class="mut">${esc(t.nimi)}: <span id="poimittu">${t.ls.length}</span> / ${OMAN_LIIKKEET} liikettä</p>${kirjHaku()}<div id="kirj">${kirjLista()}</div><div class="alas"><button class="go" data-a="poimiOk">Valmis</button></div></div>`;
  if(t){const m=t.ls.length?omaKesto(t):0,g=new Set(t.ls.map(x=>L(x.l).ryhma)),puu=[['jalat','reidet'],['työntö','rinta'],['veto','selkä']].filter(([k])=>!g.has(k)).map(x=>x[1]),sal=S.paikka==='koti'&&t.ls.some(x=>L(x.l).sali),vaa=kevytTyyppi()&&t.ls.some(x=>L(x.l).vaativa);
    return`<div class="pad"><button class="text" data-a="omaKiinni" style="justify-self:start">Takaisin</button><h1>Muokkaa treeniä</h1><label class="n" for="f_omanimi">Nimi<input id="f_omanimi" maxlength="30" autocomplete="off" value="${esc(t.nimi)}"></label>
    ${t.ls.length?`<p>${t.ls.length} ${t.ls.length===1?'liike':'liikettä'}, noin ${m-5} min + lämmittely 5 min</p>`:'<p>Lisää ensin liikkeitä.</p>'}
    <ul class="l">${t.ls.map((x,i)=>`<li class="omar"><div class="on"><b>${esc(L(x.l).nimi)}</b><button class="text" data-a="omaPois" data-v="${i}" aria-label="Poista ${esc(L(x.l).nimi)}">Poista</button></div><div class="os"><button data-a="omaS" data-i="${i}" data-v="-1" aria-label="Vähennä sarja" ${x.s<=1?'disabled':''}>−</button><span>${x.s} ${x.s===1?'sarja':'sarjaa'}</span><button data-a="omaS" data-i="${i}" data-v="1" aria-label="Lisää sarja" ${x.s>=6?'disabled':''}>+</button><button data-a="omaT" data-i="${i}" aria-label="Vaihda toistot, nyt ${x.t[0]}–${x.t[1]}">${x.t[0]}–${x.t[1]} ${L(x.l).tyyppi==='aika'?'s':'toistoa'}</button><button data-a="omaYlos" data-i="${i}" aria-label="Siirrä ylemmäs" ${i?'':'disabled'}>↑</button></div></li>`).join('')}</ul>
    <button data-a="poimiAuki" ${t.ls.length?'':'class="go"'}>Lisää liikkeitä</button>
    ${t.ls.length>=3&&m>75?'<p class="box small">Treeni kestää yli 70 minuuttia. Harva jaksaa tehdä loppuliikkeet kunnolla.</p>':''}${t.ls.length>=3&&puu.length?`<p class="box small">Tästä treenistä puuttuu: ${puu.join(', ')}. Se sopii, jos harjoitat ne toisena päivänä.</p>`:''}${sal?'<p class="box small">Osa liikkeistä vaatii kuntosalin, mutta treenaat nyt kotona.</p>':''}${vaa?'<p class="box small">Paluuohjelmassa vaativat liikkeet jäävät pois.</p>':''}
    ${t.ls.length?'<button class="go" data-a="omaKayta">Käytä seuraavassa treenissä</button>':''}<button data-a="omaPoista">${ui.varmaO?'Vahvista: poista tämä treeni':'Poista treeni'}</button></div>`}
  const pohjat=[...treenit(),...lisat()];
  return`<div class="pad"><h1>Treenit</h1>${osat()}${S.omat.length?`<div>${S.omat.map(t=>`<button class="rivi" data-a="omaMuokkaa" data-v="${t.id}"><span>${esc(t.nimi.trim()||'Oma treeni')}<small>${t.ls.length?t.ls.length+(t.ls.length===1?' liike':' liikettä')+', noin '+(omaKesto(t)-5)+' min':'Ei vielä liikkeitä'}</small></span></button>`).join('')}</div>`:'<h2>Kokoa oma treeni</h2><p>Aloita tyhjästä tai ota valmis treeni pohjaksi ja muuta sitä.</p>'}
  ${S.omat.length>=OMIA?`<p class="mut">Omia treenejä voi olla ${OMIA}. Poista jokin, jos haluat tehdä uuden.</p>`:`${S.omat.length?'<h2>Uusi treeni</h2>':''}<div class="s2"><button data-a="omaUusi" data-v="">Aloita tyhjästä</button>${pohjat.map(t=>`<button data-a="omaUusi" data-v="${t.id}">Pohjaksi: ${esc(t.nimi)}<small>${esc(t.kuvaus)}</small></button>`).join('')}</div>`}<p class="small mut">Oman treenin saat käyttöön myös Tänään-sivulta kohdasta "Vaihda treeni". Ohjelma etenee sillä samalla tavalla.</p></div>`;
}

// ---------- Kehitys
function nKehitys(){
  if(ui.kuvat)return kuvaSivu();
  if(ui.liike)return liikeSivu(ui.liike);
  const ws=ma(tanaan()),eka=S.logit.reduce((a,l)=>l.pvm<a?l.pvm:a,tanaan()),vv=Array.from({length:8},(_,i)=>plus(ws,-7*(7-i))).filter(x=>x>=ma(eka));
  const vo=x=>S.logit.filter(l=>ma(l.pvm)===x&&l.tyyppi==='voima').length,ku=x=>S.logit.filter(l=>ma(l.pvm)===x).reduce((a,l)=>a+aerMin(l),0),mv=Math.max(3,...vv.map(vo)),mk=Math.max(60,...vv.map(ku));
  const ids=[...new Set(S.logit.flatMap(l=>Object.keys(l.sarjat||{})))].filter(L).sort((a,b)=>L(a).nimi.localeCompare(L(b).nimi,'fi'));
  const bars=(f,m,y)=>`<div class="s2">${vv.map(x=>`<div class="bar"><span>${fi(x)}</span><span><b style="width:${Math.round(f(x)/m*100)}%"></b></span><span>${f(x)} ${y}</span></div>`).join('')}</div>`;
  return`<div class="pad"><h1>Kehitys</h1>${S.logit.length?`<h2>Voimatreenit viikossa</h2>${bars(vo,mv,'krt')}<h2>Peruskunto viikossa</h2>${bars(ku,mk,'min')}<p class="small mut">Aikuisille suositellaan 150 min reipasta liikkumista viikossa (UKK-instituutti). Myös arjen kävely lasketaan, joten sinulla voi olla enemmän kuin tässä näkyy.</p>`:'<p>Ensimmäisen treenin jälkeen näet täällä viikot ja liikkeiden kehityksen.</p>'}
  ${S.logit.some(l=>l.pvm<=plus(tanaan(),-28))?katsaus():''}
  ${avattu('ennatykset')?ennatysseina():''}
  ${saavLista()}
  ${ids.length?`<h2>Liikkeet</h2><div>${ids.map(id=>{const e=viimeksi(id);return`<button class="rivi" data-a="liike" data-v="${id}"><span>${esc(L(id).nimi)}<small>${fi(e.pvm)} ${sarjaTxt(id,e.sarjat)}</small></span></button>`}).join('')}</div>`:''}
  ${ikaOk()&&esilla('kuvat')?'<button class="rivi" data-a="kAuki"><span>Kehityskuvat<small>Vain tässä puhelimessa</small></span></button>':''}
  <h2>Oma paino</h2>${kayra(S.painot.map(x=>({pvm:x.pvm,v:x.kg})),'kg')||(paino()?`<p><b>${num(paino())} kg</b>, ${fi(S.painot[S.painot.length-1].pvm)}</p>`:'<p class="mut">Vapaaehtoinen. Kirjaa paino, jos haluat seurata sitä.</p>')}<div class="row t"><input id="f_paino" inputmode="decimal" aria-label="Paino kiloina" placeholder="kg"><button data-a="painoLisaa">Kirjaa paino</button></div>${ui.painoV?`<p class="tag" role="alert">${ui.painoV}</p>`:''}</div>`;
}

// ---------- palaute: käyttäjä lähettää itse puhelimen jakovalikosta, sovellus ei lähetä mitään
const PALL={hyva:'Toimi hyvin',vika:'Jokin ei toiminut',idea:'Idea'},palSivut=[];let palM=null;
const palLue=()=>{if(palM)return palM;let o=null;try{o=JSON.parse(muisti.get(PAL))}catch{}return palM={l:Object.hasOwn(PALL,o?.l)?o.l:'',t:typeof o?.t==='string'?o.t.slice(0,1000):''}};
const palTalla=()=>muisti.set(PAL,JSON.stringify(palM));
const sivunNimi=()=>S.piiri?'Kuntopiiri':S.kesken&&treenissa?'Treeni':ui.ru?'Ruokaviikko':ui.kuvat?'Kehityskuvat':ui.liike?'Liikkeen sivu':ui.levelit?'Levelit':{tanaan:'Tänään',viikko:'Viikko',treenit:'Treenit',kehitys:'Kehitys',omat:'Omat'}[nakyma];
const palLaite=()=>{const u=navigator.userAgent,i=/(iPhone|iPad).*? OS (\d+)/.exec(u),a=/Android (\d+)/.exec(u);return(i?i[1]+', iOS '+i[2]:a?'Android '+a[1]:'Tietokone tai muu laite')+(matchMedia('(display-mode: standalone)').matches||navigator.standalone?', kotinäytöltä':', selaimessa')};
const palTieto=()=>`Kuntopolku ${VERSIO}, ${palLaite()}. Viimeksi avatut sivut: ${palSivut.join(', ')||'ei tietoa'}.`;
const palViesti=()=>{const p=palLue();return`Palaute Kuntopolusta${p.l?': '+PALL[p.l]:''}\n\n${p.t.trim()}${p.t.trim()?'\n\n':''}(${palTieto()})`};
function palSivu(){const p=palLue(),v=ui.palV;
  return`<div class="pad"><button class="text" data-a="palKiinni" style="width:auto;justify-self:start">Takaisin</button><h1>Anna palautetta</h1>${v==='kysy'?`<p>Kiitos! Lähtikö viesti?</p><button class="go" data-a="palLahti">Lähti</button><button data-a="palEi">Ei vielä</button>`:`
  <div class="s2">${Object.entries(PALL).map(([k,t])=>`<button data-a="palL" data-v="${k}" aria-pressed="${p.l===k}">${t}</button>`).join('')}</div>
  <label class="n" for="f_palaute">Kerro omin sanoin<textarea id="f_palaute" maxlength="1000" placeholder="Mitä teit ja mitä tapahtui?">${esc(p.t)}</textarea></label>
  ${v==='tyhja'?'<p class="tag" role="alert">Valitse jokin vaihtoehto tai kirjoita muutama sana.</p>':''}
  <button class="go" data-a="palLaheta">${navigator.share?'Lähetä':'Kopioi viesti'}</button>
  ${v==='kopioitu'?'<p role="status"><b>Viesti on kopioitu.</b> Liitä se WhatsAppiin tai tekstiviestiin ja lähetä sille, jolta sait linkin.</p>':v==='kasin'?`<label class="n" for="palk">Kopioi viesti tästä<textarea id="palk" readonly>${esc(palViesti())}</textarea></label>`:`<p class="small">${navigator.share?'Valitse WhatsApp tai tekstiviesti':'Liitä viesti WhatsAppiin tai tekstiviestiin'} ja lähetä se sille, jolta sait linkin.</p>`}
  <p class="small mut">Viestin loppuun lisätään: ${esc(palTieto())} Treenejä, terveystietoja tai kuvia ei lisätä.</p>`}</div>`}

// ---------- Omat
function nOmat(){
  const p=ohj(),v=ui.ohj,q=v&&O.ohjelmat[v];
  const tiedot=()=>`<div class="row t">${[['Ikä',ika()??'–'],['Pituus',S.tiedot.pituus?S.tiedot.pituus+' cm':'–'],['Paino',paino()?num(paino())+' kg':'–']].map(([a,b])=>`<div><p class="mut small">${a}</p><p style="font-size:24px;font-weight:700">${b}</p></div>`).join('')}</div>
  ${ui.tied?`<div class="box"><label class="n" for="f_ika">Ikä<input id="f_ika" inputmode="numeric" value="${ika()??''}"></label><label class="n" for="f_pituus">Pituus, cm<input id="f_pituus" inputmode="numeric" value="${S.tiedot.pituus??''}"></label><label class="n" for="f_paino">Paino, kg<input id="f_paino" inputmode="decimal" value="${paino()==null?'':num(paino())}"></label>${ui.tiedV?`<p class="tag" role="alert">${ui.tiedV}</p>`:''}<button class="go" data-a="tiedTall">Tallenna</button></div>`:'<button data-a="tiedAuki">Muokkaa tietoja</button>'}`,
  ohjelma=()=>`<h2>Millainen treenaaja olet?</h2><div class="s2">${Object.entries(O.tyypit).map(([k,t])=>`<button data-a="tyyppi" data-v="${k}" aria-pressed="${S.treenaaja===k}">${esc(t.nimi)}<small>${esc(t.kuvaus)}</small></button>`).join('')}</div>
  <h2>Ohjelma</h2><div class="row t">${[['sali','Kuntosali'],['koti','Koti']].map(([k,t])=>`<button data-a="paikka" data-v="${k}" aria-pressed="${S.paikka===k}" ${p.treenit[k]?'':'disabled'}>${t}</button>`).join('')}</div>
  <div class="s2">${ohjelmaKortit(S.ohjelma,suos(S.treenaaja,ika()),'ohjAuki',S.paikka)}</div>
  ${q?`<div class="box" id="ohjbox"><h3>${esc(q.nimi)}</h3><p>${esc(q.sopii)}.</p><ul class="l">${q.treenit[paikassa(q,S.paikka)].map(TR).map(t=>`<li><span>${esc(t.nimi)}<small>${t.liikkeet.map(x=>esc(L(x.l).nimi)).join(', ')}</small></span></li>`).join('')}</ul>${varoitus(S.treenaaja,v)}${v===S.ohjelma?'<p>Tämä on nykyinen ohjelmasi.</p>':`<p>Uusi ohjelma alkaa viikosta 1. Kirjaukset säilyvät. ${S.ohjelma==='paluu'?'Jos sairaus tai vamma rajoittaa liikkumistasi, kysy ensin ammattilaiselta.':''}</p><button class="go" data-a="uusiKierros" data-v="${v}">Ota käyttöön</button>`}<button data-a="ohjKiinni">Sulje</button></div>`:''}`,
  tyyli=()=>`<h2>Vaikeustaso</h2>${vaikNapit(vaikeus(),'vaik',S.ohjelma,S.treenaaja)}${aikaHuom(vaikeus(),S.aika)}
  ${painopValinta()}
  <h2>Ulkoasu</h2>${ulkoasu()}
  <div class="row t"><button data-a="levelSivu">Levelit ja palkinnot</button><button data-a="piilo" aria-pressed="${S.piilo}">${S.piilo?'Levelit piilotettu':'Piilota levelit'}</button></div>`,
  viikko=()=>`<h2>Viikko</h2>${krtNapit(p,S.paivat.length,'krt')}${paivaNapit(S.paivat,'asPv',p.jako===1)}<p class="small mut">${taajTxt(p,S.paivat.length)}</p>
  ${S.ohjelma==='paluu'?'':`<h3>Aikaa kerralla enintään</h3>${aikaNapit(S.aika,'aika')}`}
  <h3>Peruskunto viikossa</h3><div class="row t">${[0,1,2,3].map(i=>`<button data-a="kuntoKrt" data-v="${i}" aria-pressed="${kuntoKrt()===i}">${i}</button>`).join('')}</div>
  ${Object.entries(S.vaihdot).filter(([a,c])=>L(a)&&L(c)).length?`<h3>Vaihtamasi liikkeet</h3><ul class="l">${Object.entries(S.vaihdot).filter(([a,c])=>L(a)&&L(c)).map(([a,c])=>`<li><span>${esc(L(a).nimi)} → ${esc(L(c).nimi)}</span><button data-a="peruVaihto" data-v="${esc(a)}" style="flex:none">Palauta</button></li>`).join('')}</ul>`:''}`,
  aani=()=>`<h2>Ajastimen ääni</h2><div class="row t"><button data-a="aani" aria-pressed="${S.aani}">${S.aani?'Ääni päällä':'Ääni pois'}</button></div><p class="small mut">Merkkiääni kuuluu, kun lepo loppuu. Näyttö pysyy päällä treenin ajan, jos puhelin sallii sen.</p>`,
  kopio=()=>`${asennus()}
  <h2>Varmuuskopio</h2><p class="small">Kirjaukset ovat vain tässä laitteessa. Kopioi ne talteen ennen puhelimen vaihtoa. ${esilla('kuvat')?'Kehityskuville on oma kopio Kehitys-sivulla. ':''}${S.varm?'Viimeisin kopio: '+fi(S.varm):'Kopiota ei ole vielä tehty.'}</p><button data-a="vieTiedosto">Tallenna tiedostoon</button><button data-a="kopioi">Kopioi varmuuskopio</button><details ${ui.palAuki?'open':''}><summary>Palauta varmuuskopio</summary><label class="n" for="palf">Valitse tiedosto<input type="file" id="palf" accept=".json,application/json,text/plain" style="padding:10px"></label><label class="n" for="pal">tai liitä kopio tähän<textarea id="pal"></textarea></label><button data-a="palauta" style="margin-top:8px">Palauta ja korvaa nykyiset</button></details>${ui.vk?`<p class="tag" role="status">${esc(ui.vk)}</p>${ennen&&ui.vk==='Kirjaukset palautettu.'?'<button data-a="palPeru">Peru palautus</button>':''}`:''}${ui.vkTxt?`<label class="n" for="vkt">Kopioi teksti käsin<textarea id="vkt" readonly>${esc(ui.vkTxt)}</textarea></label>`:''}
  <h2>Palaute</h2><p class="small">Kerro, mikä toimi ja mikä ei. Palaute lähtee tavallisena viestinä.</p><button data-a="palAuki2">Anna palautetta</button>`,
  tietoa=()=>`<h2>Tietoa</h2><p class="small">Sovelluksen versio ${VERSIO}. Ohjelmien versio ${esc(O.versio)}, päivitetty ${esc(fi(O.paivitetty)+pd(O.paivitetty).getFullYear())}. Runko perustuu ACSM:n voimaharjoittelun suositukseen (2026), UKK-instituutin liikkumissuositukseen, jako-ohjelmia vertaavaan meta-analyysiin (Ramos-Campo ym. 2024) ja kiireisten voimaharjoittelun katsaukseen (Iversen ym. 2021). Ohjelmat ovat niistä tehty oma kooste, jota ammattilainen ei ole tarkistanut.</p><p class="small">Liikekuvat: <a href="https://repdb.co" target="_blank" rel="noopener">Exercise data by RepDB (repdb.co)</a></p>
  <button data-a="nollaa">${ui.nollaa?'Vahvista: poista kaikki tiedot':'Poista kaikki tietoni'}</button>`,
  nakyma2=()=>`<h2>Näkymä</h2><div class="row t"><button data-a="taysi" data-v="" aria-pressed="${!S.taysi}">Kevyt</button><button data-a="taysi" data-v="1" aria-pressed="${S.taysi}">Täysi</button></div><p class="small mut">Täydessä näkymässä ovat heti esillä myös ruokaviikko, kehityskuvat, viikkotehtävä ja liikekirjasto.</p>`;
  if(S.taysi)return`<div class="pad"><h1>Omat tiedot</h1>${tiedot()}${ohjelma()}${tyyli()}${viikko()}${aani()}${nakyma2()}${kopio()}${tietoa()}</div>`;
  const tak='<button class="text" data-a="omatOsa" data-v="" style="justify-self:start">Takaisin</button>';
  if(ui.os==='ohjelma')return`<div class="pad">${tak}<h1>Ohjelma ja viikko</h1>${ohjelma()}${viikko()}</div>`;
  if(ui.os==='asetukset')return`<div class="pad">${tak}<h1>Asetukset</h1>${tyyli()}${aani()}${nakyma2()}${tietoa()}</div>`;
  const rivi=(k,t,m)=>`<button class="rivi" data-a="omatOsa" data-v="${k}"><span>${t}<small>${esc(m)}</small></span></button>`;
  return`<div class="pad"><h1>Omat tiedot</h1>${tiedot()}<div>${rivi('ohjelma','Ohjelma ja viikko',p.nimi+', '+S.paivat.map(d=>PV[d]).join(', '))}${rivi('asetukset','Asetukset','Vaikeustaso, ulkoasu, ääni ja tietoa sovelluksesta')}</div>${kopio()}</div>`;
}

// ---------- treenin aikana
const kuva=(k,n)=>`<img class="lkuva${k[1]===k[2]?' yksi':''}" src="${k[0]}" width="${k[1]}" height="${k[2]}" alt="${esc(n)}${k[1]>k[2]?', alku- ja loppuasento':''}">`;
const rasti=(id,html)=>`<label class="ra"><input type="checkbox" data-ra="${id}" ${S.kesken?.rasti?.[id]?'checked':''}>${html}</label>`;
const verrRivi=(id,x)=>rasti(id,`<span><b>${esc(x.nimi)}</b><small>${esc(x.kesto)}</small><span class="small">${esc(x.ohje)}</span></span>${x.kuva?kuva(x.kuva,x.nimi):''}`);
const EI_VERR=['Uinti','Hiihto']; // ei tarjota loppuverryttelyksi
const rastit=e=>Object.keys(S.kesken.rasti||{}).filter(k=>k.startsWith(e)&&S.kesken.rasti[k]).length;
// Lämmittelyn liikkeet valitaan päivän lihasryhmien mukaan.
function lammittely(){
  if(!O.lammittely||!S.kesken.ls.length)return[];const g=S.kesken.ls.map(x=>L(x.id).ryhma),a=g.some(x=>['jalat','lantio','lonkka','pohkeet'].includes(x)),y=g.some(x=>['työntö','veto','hartiat','takaolkapää','hauis','ojentajat'].includes(x));
  return O.lammittely[a&&y?'koko':a?'ala':'yla'].filter(x=>!x.rasitus.some(r=>kipeat().includes(r)));
}
// Treeniaika: alkaa lämmittelystä, seisoo kun treeni on tauolla ja pysähtyy yhteenvetoon.
const treeniS=k=>Math.max(0,Math.floor(((k.loppu||k.seis||Date.now())-k.t0)/1000)),kelloTxt=x=>{const h=Math.floor(x/3600),m=Math.floor(x/60)%60,q=String(x%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+q:m+':'+q};
const aikaRivi=()=>`<span class="tkello">Treeniaika <b id="tAika" role="timer">${kelloTxt(treeniS(S.kesken))}</b></span>`;
setInterval(()=>{const e=$('#tAika');if(e&&S?.kesken)e.textContent=kelloTxt(treeniS(S.kesken))},1000);
const kestoMin=k=>Math.min(180,Math.max(5,Math.round(treeniS(k)/60)));
function lammittelySivu(){
  return`<div class="pad">${aikaRivi()}<div><h1>Lämmittely</h1><p class="mut" style="margin-top:6px">Noin 5 min ennen treeniä: ${esc(S.kesken.nimi)}</p></div><div>${rasti('l_aer','<span><b>Kevyt aerobinen</b><small>3–5 min</small><span class="small">Pyörä, soutu, crosstrainer tai kävely. Hengästy vain vähän.</span></span>')}${lammittely().map((x,i)=>verrRivi('l_'+i,x)).join('')}</div><button class="go" data-a="lamOk">Siirry treeniin</button><button class="text" data-a="tauko">Jatka myöhemmin</button></div>`;
}
// Lämmittelysarjat: ensimmäinen painoliike ja raskaat liikkeet (lepo vähintään 2 min). Noin puolet ja kolme neljäsosaa työpainosta.
function lamSarjat(x,kg){
  const l=L(x.id),k=S.kesken,eka=k.ls.findIndex(y=>L(y.id).tyyppi==='kg');if(l.tyyppi!=='kg'||kg<15||!(k.ls[eka]===x||(x.lp0??x.lepo)>=120))return[];
  const al=l.tanko?20:l.askel,py=p=>Math.max(al,Math.round(kg*p/l.askel)*l.askel),a=[[py(.5),8],[py(.75),4]].filter(([p])=>p<kg);
  return a.length===2&&a[0][0]===a[1][0]?[a[0]]:a;
}
const keskenXp=k=>k.ls.reduce((a,x)=>a+((k.sarjat[x.id]?.length||0)*2>=x.s&&!x.ex?liikeXp(x.id):0),0)+O.xp.treeni+(k.kipuXp||0)+(k.lop||k.lop===0&&k.aer?.min>=5&&!k.lopOhi?O.lopetus?.xp||0:0);
function nTreeni(){
  const k=S.kesken;$('#nav').hidden=true;
  if(ui.omaL)return omaLSivu();if(ui.lisaaL&&k.i<k.ls.length)return lisaaSivu();
  if(k.i===0&&!k.lamOk&&!Object.keys(k.sarjat).length&&O.lammittely&&k.ls.length)return lammittelySivu();
  if(k.i>=k.ls.length){const n=Object.values(k.sarjat).reduce((a,x)=>a+x.length,0),lo=lopetus();
    if(n&&k.lop===undefined&&lo.length){const tv=ohj().kunto.tavat,am=k.aer?.min||0,an=k.aer?.nimi;return`<div class="pad">${aikaRivi()}<div><h1>Loppuverryttely</h1><p class="mut" style="margin-top:6px">Vapaaehtoinen, 5–15 min. Merkitse, mitä teit.</p></div>
      <div class="box"><h3>Kevyt aerobinen</h3><div class="row t">${[0,5,10,15].map(m=>`<button data-a="aerMin" data-v="${m}" aria-pressed="${am===m}">${m?m+' min':'Ei'}</button>`).join('')}</div>${am?`<div class="row fit">${tv.map((t,i)=>EI_VERR.includes(t)?'':`<button data-a="aerLaji" data-v="${i}" aria-pressed="${t===an}">${esc(t)}</button>`).join('')}</div><p class="small mut">Minuutit lasketaan viikon peruskuntoon.</p>`:''}</div>
      <div><h3>Tasapaino ja liikkuvuus</h3>${lo.map((x,i)=>verrRivi('c_'+i,x)).join('')}</div><button class="go" data-a="lop" data-v="1">Valmis</button><button data-a="lop" data-v="0">Ohita tällä kertaa</button><button class="text" data-a="edel">Takaisin viimeiseen liikkeeseen</button><p class="small mut">Valmiista verryttelystä saat ${O.lopetus.xp} XP. Riittää, että teet kaksi liikettä tai 5 minuuttia aerobista. Lopeta liike, jos se sattuu.</p></div>`}
    if(!k.loppu)k.loppu=Date.now();
    return`<div class="pad"><h1>${n?'Hyvin tehty':'Ei tallennettavaa'}</h1>${n?`<p class="xpt" style="font-size:32px">+${keskenXp(k)} XP</p><ul class="l">${Object.entries(k.sarjat).filter(([,a])=>a.length).map(([id,a])=>`<li><span>${esc(L(id)?.nimi||id)}</span><span style="text-align:right">${sarjaTxt(id,a)}</span></li>`).join('')}</ul><label class="n" for="tmin">Treenin kesto minuutteina<small class="mut">Mitattu lämmittelyn alusta loppuun. Korjaa tarvittaessa.</small><span class="step"><button data-a="askel" data-t="tmin" data-v="-5" aria-label="Vähennä 5 minuuttia">−</button><input id="tmin" inputmode="numeric" value="${ui.tmin??kestoMin(k)}"><button data-a="askel" data-t="tmin" data-v="5" aria-label="Lisää 5 minuuttia">+</button></span></label><button class="go" data-a="tallennaTreeni">Tallenna treeni</button>`:'<button class="go" data-a="hylkaaHeti">Palaa alkuun</button>'}<button class="text" data-a="edel">Takaisin</button></div>`}
  const x=k.ls[k.i],l=L(x.id),teh=k.sarjat[x.id]||[],e=ehdotus(x),ed=viimeksi(x.id),valmis=teh.length>=x.s,ai=l.tyyppi==='aika',sm=ed?.sarjat[teh.length];
  const kg=k.syote?.kg??teh[teh.length-1]?.kg??e.kg,t=k.syote?.t??(e.txt||teh.length?teh[teh.length-1]?.t??e.t:sm?Math.min(x.hi,Math.max(x.lo,sm.t)):e.t);
  const st=(i,lab,v,a)=>`<label class="n" for="${i}">${lab}<span class="step"><button data-a="askel" data-t="${i}" data-v="${-a}" aria-label="Vähennä">−</button><input id="${i}" inputmode="decimal" value="${num(v)}"><button data-a="askel" data-t="${i}" data-v="${a}" aria-label="Lisää">+</button></span></label>`;
  return`<div class="pad"><div id="lepo"></div><div class="dots" role="img" aria-label="Liike ${k.i+1} / ${k.ls.length}">${k.ls.map((_,i)=>`<i class="${i<=k.i?'on':''}"></i>`).join('')}</div>
  <div><h1>${esc(l.nimi)}</h1><p class="xpt xpr"><span>${x.ex?'Painopisteen lisäliike':liikeXp(x.id)+' XP'}</span>${aikaRivi()}</p>${S.muist[x.id]?`<p class="muis">${esc(S.muist[x.id])}</p>`:''}</div>${!teh.length&&lamSarjat(x,ui.kgV?.id===x.id?ui.kgV.v:kg).length?`<div class="box"><h3>Lämmittelysarjat</h3>${lamSarjat(x,ui.kgV?.id===x.id?ui.kgV.v:kg).map(([p,t],i)=>rasti('s_'+x.id+'_'+i,`<span><b>${num(p)} kg × ${t}</b></span>`)).join('')}</div>`:''}
  <p><b>Sarja ${Math.min(teh.length+1,x.s)} / ${x.s}</b>, tavoite ${x.lo}–${x.hi} ${ai?'s':'toistoa'}${l.puolet?' kummallekin puolelle':''}${k.kevyt?' (kevennetty)':''}. ${e.txt} ${ed&&!ai?'Jätä '+(k.kevyt||k.paluu?'3–4':VAIK[k.taso]?.[2]||'2–3')+(k.taso==='erittain'&&!k.kevyt&&!k.paluu?' toisto varaa.':' toistoa varaa.'):''}</p>
  ${ed||teh.length?`<table><thead><tr><th>Sarja</th><th>Viimeksi${ed?' '+fi(ed.pvm):''}</th><th>Nyt</th></tr></thead><tbody>${Array.from({length:Math.max(x.s,teh.length)},(_,i)=>{const f=y=>y?(l.tyyppi==='kg'?num(y.kg||0)+' kg × '+y.t:y.t+(ai?' s':'')):'–';return`<tr><td>${i+1}</td><td class="mut">${f(ed?.sarjat[i])}</td><td><b>${f(teh[i])}</b></td></tr>`}).join('')}</tbody></table>`:''}
  ${valmis?'':(l.tyyppi==='kg'?st('kg','Paino, kg',kg,l.askel):'')+st('t',ai?'Sekuntia':'Toistoja',t,ai?5:1)}
  ${valmis?`<button class="go" data-a="seur">${k.i+1<k.ls.length?'Seuraava: '+esc(L(k.ls[k.i+1].id).nimi):'Lopeta treeni'}</button>`:ui.kgV?.id===x.id?`<div class="box" role="alert"><h3>Onko paino oikein?</h3><p>Viimeksi ${num(ui.kgV.v)} kg, nyt ${num(ui.kgV.kg)} kg.</p><button class="go" data-a="kgKorjaa">Korjaa paino</button><button data-a="kgOk">Kyllä, ${num(ui.kgV.kg)} kg on oikein</button></div>`:`${ui.kgYli?`<p class="tag" role="alert">Paino voi olla enintään ${RAJA.kg[1]} kg. Tarkista paino.</p>`:''}<button class="go" data-a="sarja">Sarja tehty</button>`}
  ${teh.length?'<button data-a="peruSarja">Peru viimeisin sarja</button>':''}
  ${e.vaik&&!teh.length?`<button data-a="vaihda" data-v="${e.vaik}">Kokeile vaikeampaa: ${esc(L(e.vaik).nimi)}</button>`:''}
  <details ${ed?'':'open'}><summary>Näin teet liikkeen</summary>${l.kuva?kuva(l.kuva,l.nimi):''}<ol>${l.ohje.map(o=>`<li>${esc(o)}</li>`).join('')}</ol></details>
  <details><summary>Oma muistiinpano</summary><label class="n small" for="f_muist">Esimerkiksi penkin säätö tai ote<input id="f_muist" data-mu="${x.id}" maxlength="80" autocomplete="off" value="${esc(S.muist[x.id]||'')}"></label></details>
  <details ${ui.lepoAuki?'open':''}><summary>Lepoaika ${lepoTxt(x.lepo)}</summary>${lepoSaato(x.id,x.lepo,S.lepot[x.id]!==undefined)}</details>
  <details ${ui.kaikkiV?'open':''}><summary>Vaihda, lisää tai ohita liike</summary><div class="s2">${k.ls.length<LISAA_MAX?'<button data-a="lisaaAuki">Lisää liike treeniin</button>':''}${teh.length?'':vaihtoNapit(vaihdot(x.id,k.ls.map(y=>y.id)),'vaihda','Vaihda: ')}<button data-a="seur">Ohita liike</button></div></details>
  <div class="row fit" style="justify-content:space-between">${k.i?'<button class="text" data-a="edel">Edellinen liike</button>':'<span></span>'}<button class="text" data-a="tauko">Jatka myöhemmin</button></div>
  <p class="small mut">Lopeta liike, jos se sattuu.</p></div>`;
}
// ---------- kuntopiiri (level 12): ajastin lasketaan aloitusajasta, joten se pysyy oikeassa myös taustalla
const piiriVaiheet=p=>{const k=O.kuntopiiri,n=k[p.paikka].length,a=[{t:'alku',r:0,i:0,s:10}];for(let r=0;r<p.kier;r++){for(let i=0;i<n;i++){a.push({t:'tyo',r,i,s:k.tyo});if(i<n-1)a.push({t:'lepo',r,i:i+1,s:k.lepo})}if(r<p.kier-1)a.push({t:'kierros',r:r+1,i:0,s:k.kierroslepo})}return a};
function piiriNyt(p){let e=((p.tauko||Date.now())-p.k0)/1000;const a=piiriVaiheet(p);for(let j=0;j<a.length;j++){if(e<a[j].s)return{...a[j],j,jaa:Math.ceil(a[j].s-e)};e-=a[j].s}return null}
const piiriMin=(paikka,kier)=>{const k=O.kuntopiiri,n=k[paikka].length;return kier?Math.round((kier*(n*k.tyo+(n-1)*k.lepo)+(kier-1)*k.kierroslepo)/60):0};
const piirit=()=>S.logit.filter(l=>l.piiri),piiriXp=(paikka,n)=>n?kuntoXp(piiriMin(paikka,n))+(piirit().some(l=>ma(l.pvm)===ma(tanaan()))?0:n*O.kuntopiiri.xpKierros):0;
function piiriEste(){
  const v=S.vointi[tanaan()]?.v,e=piirit().map(l=>l.pvm).sort().pop();
  if(kevytTyyppi())return'Kuntopiiri ei kuulu paluuohjelmaan.';if(v==='sairas')return'Merkitsit olevasi sairas. Lepää, kunnes olet terve.';if(v==='kipea')return'Merkitsit, että sinulla on kipuja. Tee kuntopiiri vasta terveenä.';if(v==='vasynyt')return'Merkitsit olosi väsyneeksi. Lepää tai tee kevyt treeni.';
  if(toip()||kysySairaus())return'Paluu sairauden jälkeen on vielä kesken. Kuntopiiri aukeaa sen jälkeen.';if(tauko())return'Olet palaamassa tauolta. Tee ensin kevyempi jakso loppuun.';if(e&&erot(e,tanaan())<2)return'Edellisestä kuntopiiristä on alle kaksi vuorokautta. Seuraavan voit tehdä '+fi(plus(e,2));return'';
}
function piiriSivu(){
  const k=O.kuntopiiri,pa=ui.pPaikka||S.paikka,eka=!piirit().length,ki=ui.pKier||(eka?k.kierrokset[0]:Math.min(4,k.kierrokset.at(-1))),es=piiriEste(),vo=S.logit.some(l=>l.tyyppi==='voima'&&l.pvm===tanaan());
  return`<div class="pad"><button class="text" data-a="levelPois" style="justify-self:start">Takaisin</button><div><h1>Kuntopiiri</h1><p class="mut" style="margin-top:6px">Erittäin rankka. ${k[pa].length} liikettä, ${k.tyo} s työtä ja ${k.lepo} s lepoa.</p><p class="xpt">+${piiriXp(pa,ki)} XP</p></div>
  ${es?`<p class="box" role="status">${es}</p>`:''}
  <div class="row t">${[['sali','Kuntosali'],['koti','Koti, ei välineitä']].map(([v,n])=>`<button data-a="pPaikka" data-v="${v}" aria-pressed="${pa===v}">${n}</button>`).join('')}</div>
  <div><h3>Kierroksia</h3><div class="row t">${k.kierrokset.map(n=>`<button data-a="pKier" data-v="${n}" aria-pressed="${ki===n}">${n}<small>${piiriMin(pa,n)} min</small></button>`).join('')}</div><p class="small mut" style="margin-top:8px">${eka?'Ensimmäisellä kerralla kolme riittää. ':''}Kierrosten välissä on ${k.kierroslepo} s taukoa.</p></div>
  <div class="box"><p><b>Lämmittele ensin 5 minuuttia.</b> Tee liikkeet puhtaasti. Vaihda helpompaan versioon, kun tekniikka pettää.</p><p class="small">Lopeta heti ja soita 112, jos saat rintakipua tai voimakasta hengenahdistusta tai olet pyörtymässä. Pidä väliä vähintään kaksi vuorokautta, enintään kaksi piiriä viikossa.${vo?' Teit tänään jo voimatreenin. Piiri sopii paremmin toiselle päivälle.':''}</p></div>
  ${es?'':`<label class="ra"><input type="checkbox" data-pi="1" ${ui.pOk?'checked':''}><span><b>Olen terve ja levännyt, eikä minulla ole kipuja</b></span></label><button class="go" data-a="piiriAlku" ${ui.pOk?'':'disabled'}>Aloita kuntopiiri</button>`}
  <h2>Liikkeet</h2><ul class="l pl">${k[pa].map((x,i)=>`<li>${x.kuva?`<img src="${x.kuva[0]}" width="64" height="64" loading="lazy" alt="">`:''}<span style="flex:1"><b>${i+1}. ${esc(x.nimi)}</b><small>${esc(x.ohje)}</small><small>Helpompi: ${esc(x.helpompi)}</small></span></li>`).join('')}</ul></div>`;
}
const PV_NIMI={alku:'Valmistaudu',tyo:'Työ',lepo:'Lepo',kierros:'Kierrostauko'};
function nPiiri(){
  $('#nav').hidden=true;const p=S.piiri,k=O.kuntopiiri,ls=k[p.paikka],v=p.loppu?null:piiriNyt(p);
  if(!v){const n=ui.pTehty??p.loppu?.n??p.kier;return`<div class="pad"><h1>${n?'Kuntopiiri tehty':'Kuntopiiri keskeytyi'}</h1><p>Kävele rauhassa muutama minuutti ja juo vettä.</p><div class="n"><b>Montako täyttä kierrosta teit?</b><div class="step" style="margin-top:6px"><button data-a="pTehty" data-v="-1" aria-label="Vähennä kierros" ${n<1?'disabled':''}>−</button><b class="big" style="text-align:center" aria-live="polite">${n}</b><button data-a="pTehty" data-v="1" aria-label="Lisää kierros" ${n>=p.kier?'disabled':''}>+</button></div></div>${n?`<p class="xpt" style="font-size:32px">+${piiriXp(p.paikka,n)} XP</p><button class="go" data-a="piiriTallenna">Tallenna</button>`:''}<button data-a="piiriPois">${n?'Älä tallenna':'Palaa alkuun'}</button></div>`}
  const x=ls[v.i],ty=v.t==='tyo',se=ty&&v.i<ls.length-1?ls[v.i+1].nimi:ty&&v.r<p.kier-1?'kierrostauko':ty?'valmis':'';
  return`<div class="pad"><div class="yla"><span>Kierros ${v.r+1} / ${p.kier}</span><span>Liike ${v.i+1} / ${ls.length}</span></div>
  <div class="kello ${ty?'tyo':''}"><span id="pVaihe">${p.tauko?'Tauolla':PV_NIMI[v.t]}</span><b id="pAika" role="timer">${v.jaa}</b></div>
  <div><h1>${ty?'':'<small class="seur">Seuraavaksi</small>'}${esc(x.nimi)}</h1><p style="margin-top:8px">${esc(x.ohje)}</p><p class="mut small">Helpompi: ${esc(x.helpompi)}</p></div>${x.kuva?kuva(x.kuva,x.nimi):''}
  ${se?`<p class="mut">Sen jälkeen: ${esc(se)}</p>`:''}
  <button class="go" data-a="piiriTauko">${p.tauko?'Jatka':'Tauko'}</button><div class="row t"><button data-a="piiriOhita">Ohita</button><button data-a="piiriLoppu">${ui.varmaP?'Vahvista lopetus':'Lopeta'}</button></div><button class="text" data-a="aani">${S.aani?'Laita ääni pois':'Laita ääni päälle'}</button></div>`;
}
let piiriAjastin=null;
function piiriKello(){
  clearInterval(piiriAjastin);const p=S?.piiri;if(!p||p.loppu||p.tauko)return;let e=piiriNyt(p),ed=e?.jaa;
  piiriAjastin=setInterval(()=>{const q=S?.piiri;if(!q||q.tauko||q.loppu)return clearInterval(piiriAjastin);const v=piiriNyt(q);
    if(!v||v.j!==e?.j){piippaus(v&&v.t==='tyo'?2:1);return piirra(1)}
    if(v.jaa!==ed){ed=v.jaa;const t=$('#pAika');if(t)t.textContent=v.jaa;if(v.jaa<=3)piippaus(0)}},200);
}
// ---------- ääni ja näytön pitäminen päällä treenin aikana
let aaniC=null,lukko=null;
const aaniAuki=()=>{if(!S?.aani)return;try{aaniC=aaniC||new(window.AudioContext||window.webkitAudioContext)();if(aaniC.state!=='running')aaniC.resume?.().catch(()=>{})}catch{}};
function piippaus(n){ // 0 = laskenta, 1 = lepo alkaa, 2 = työ alkaa
  try{if(n)navigator.vibrate?.(n===2?[200,80,200]:200)}catch{}
  if(!S?.aani||aaniC?.state!=='running')return;
  try{const t=aaniC.currentTime,o=aaniC.createOscillator(),g=aaniC.createGain(),d=n?.35:.09;o.frequency.value=[660,520,990][n];g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(aaniC.destination);o.start(t);o.stop(t+d)}catch{}
}
async function valvo(){const pitaa=!document.hidden&&!!S&&((S.kesken&&treenissa)||(S.piiri&&!S.piiri.loppu));
  try{if(pitaa&&!lukko&&navigator.wakeLock){lukko='haku';const l=await navigator.wakeLock.request('screen');lukko=l;l.addEventListener('release',()=>{if(lukko===l)lukko=null})}else if(!pitaa&&lukko&&lukko!=='haku'){const l=lukko;lukko=null;await l.release()}}catch{lukko=null}}
let lepoAjastin=null;
const lepoTxt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const lepoSaato=(id,nyt,muu)=>`<div class="step lsaato"><button data-a="lepoS" data-i="${id}" data-v="-15" aria-label="Lyhennä lepoa 15 sekuntia" ${nyt<=LEPO_MIN?'disabled':''}>−</button><b aria-live="polite">${lepoTxt(nyt)}</b><button data-a="lepoS" data-i="${id}" data-v="15" aria-label="Pidennä lepoa 15 sekuntia" ${nyt>=LEPO_MAX?'disabled':''}>+</button></div><p class="small mut">Sovellus muistaa tämän liikkeen lepoajan.</p>${muu?`<button class="text" data-a="lepoNol" data-i="${id}">Palauta ohjelman lepoaika</button>`:''}`;
function lepo(){ // laskuri perustuu loppuaikaan, joten se pysyy oikeassa myös taustalla
  clearInterval(lepoAjastin);const e=$('#lepo');if(!e||!S?.kesken?.lepo)return;
  const j=()=>Math.ceil((S.kesken.lepo-Date.now())/1000);
  if(j()<=0){S.kesken.lepo=null;return}
  const m=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  e.className='lepo';e.innerHTML=`<span>Lepo</span><b id="lepoT">${m(j())}</b><button data-a="lepoP">+30 s</button><button data-a="lepoO">Ohita</button>`;
  lepoAjastin=setInterval(()=>{if(!S?.kesken?.lepo){clearInterval(lepoAjastin);return}const s=j(),t=$('#lepoT');if(!t){clearInterval(lepoAjastin);return}if(s>0)t.textContent=m(s);else{clearInterval(lepoAjastin);S.kesken.lepo=null;e.innerHTML='<b style="font-size:20px">Lepo ohi, seuraava sarja</b>';piippaus(2)}},250);
}

// ---------- ruokaviikko: ruoat.json. Ei kaloreita, ohjaus lautasmallilla.
let R=null;
const RT={arki:['Syö monipuolisesti','Täytä puolet lautasesta kasviksilla, neljännes perunalla tai viljalla ja neljännes proteiinilla.'],lihas:['Kasvata lihasta','Ota pääaterialla iso annos proteiinia ja lisää perunaa tai viljaa. Syö jotain myös parin tunnin sisällä treenistä.'],kevyt:['Syö kevyemmin','Täytä puolet lautasesta kasviksilla ja ota lisää, jos on yhä nälkä. Älä jätä aterioita väliin.']};
const RR={kasvis:'Kasvisruoka',vegaani:'Vegaaninen',gluteeni:'Gluteeniton',laktoosi:'Laktoositon',maito:'Maidoton',muna:'Munaton',kala:'Kalaton','pähkinä':'Pähkinätön',soija:'Soijaton'};
const RS={aamu:'Aamupala',lounas:'Lounas',vali:'Välipala',paiva:'Päivällinen',ilta:'Iltapala'},RATE={3:['aamu','lounas','paiva'],4:['aamu','lounas','vali','paiva'],5:['aamu','lounas','vali','paiva','ilta']};
function ruokaOk(x){
  if(!obj(x)||!Object.hasOwn(RT,x.tav)||!RATE[x.ate]||![15,30,45].includes(x.aika))return null;
  const v={};for(const[k,w]of Object.entries(obj(x.v)?x.v:{}))if(PVM.test(k)&&obj(w)&&Number.isInteger(w.s))v[k]={s:w.s,v:Object.fromEntries(Object.entries(obj(w.v)?w.v:{}).filter(([a,b])=>/^[0-6]\|(aamu|lounas|vali|paiva|ilta)$/.test(a)&&typeof b==='string'&&b.length<20)),k:Object.fromEntries(Object.entries(obj(w.k)?w.k:{}).filter(([a,b])=>a.length<20&&b===1))};
  return{tav:x.tav,ate:+x.ate,aika:x.aika,raj:(Array.isArray(x.raj)?x.raj:[]).filter((k,i,a)=>Object.hasOwn(RR,k)&&a.indexOf(k)===i),hlo:Number.isInteger(x.hlo)&&x.hlo>=1&&x.hlo<=6?x.hlo:1,tupla:x.tupla!==false,v};
}
const ikaOk=()=>ika()===null||ika()>=18;
const kevytOk=()=>{const p=S.tiedot.pituus,k=paino();return!p||!k||k/(p/100)**2>=20};
function ateriaOk(a,raj){
  return a.aines.every(([k])=>{const x=R.ainekset[k],ko=x.korv||{};
    if((raj.includes('kasvis')||raj.includes('vegaani'))&&['L','S','K'].includes(x.el))return false;
    if(raj.includes('vegaani')&&x.el&&!ko.maito)return false;
    return!(x.al||[]).some(y=>raj.includes(y)&&!ko[y])});
}
function ainesNimi(k,raj){
  const x=R.ainekset[k];let n=x.n;for(const[a,b]of Object.entries(x.korv||{}))if(raj.includes(a)||(a==='maito'&&raj.includes('vegaani')))n=b+(a==='maito'&&raj.includes('soija')?' (soijaton)':'');
  return n===x.n&&x.al?.includes('maito')&&raj.includes('laktoosi')?'laktoositonta '+n:n;
}
const ruAllerg=(a,raj)=>[...new Set(a.aines.flatMap(([k])=>{const x=R.ainekset[k];return(x.al||[]).filter(y=>!(x.korv?.[y]&&(raj.includes(y)||y==='maito'&&raj.includes('vegaani'))))}))];
function ruRnd(t){let h=2166136261;for(const c of t){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return()=>{h=h+0x6D2B79F5|0;let x=Math.imul(h^h>>>15,1|h);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}}
const ruV=ws=>S.ruoka.v[ws]||(S.ruoka.v[ws]={s:1,v:{},k:{}});
function ruokaViikko(ws){
  const q=S.ruoka,o=ruV(ws),rnd=ruRnd(ws+'|'+o.s),kay=new Set(),sall=(ty,ma)=>Object.keys(R.ateriat).filter(i=>R.ateriat[i].tyyppi===ty&&R.ateriat[i].min<=ma&&ateriaOk(R.ateriat[i],q.raj));
  const ota=a=>a[Math.floor(rnd()*a.length)],yksi=(pool,lk)=>{const u=pool.filter(i=>!kay.has(i)),l=lk?u.filter(i=>R.ateriat[i].luokka===lk):u,i=ota(l.length?l:u.length?u:pool);kay.add(i);return i};
  const pa=sall('ateria',q.aika),no=sall('ateria',15),aa=sall('aamu',15),va=sall('vali',15),sekoita=(a,n)=>{const b=[...a],c=[];while(b.length&&c.length<n)c.push(b.splice(Math.floor(rnd()*b.length),1)[0]);return c};
  const am=sekoita(aa,3),vl=sekoita(va,5),PL=['kala','palko','siipi','palko','kala','puna','muu'],LL=['palko','muu','siipi','palko','muu','palko','siipi'],si=Math.floor(rnd()*7);
  const paiv=PL.map((_,d)=>yksi(pa,PL[(d+si)%7])),lou=LL.map((_,d)=>q.tupla&&d?null:yksi(q.tupla?no:pa,LL[(d+si)%7]));
  const id=(d,sl,i)=>{const v=o.v[d+'|'+sl];return v&&R.ateriat[v]&&ateriaOk(R.ateriat[v],q.raj)?v:i};
  const dd=paiv.map((p,d)=>id(d,'paiva',p));
  return dd.map((p,d)=>{const c={aamu:{id:id(d,'aamu',am[d%am.length])},lounas:{id:id(d,'lounas',lou[d]||dd[d-1])}};
    if(q.tupla&&d&&!o.v[d+'|lounas'])c.lounas.tahde=true;c.vali={id:id(d,'vali',vl[d%Math.min(3,vl.length)])};c.paiva={id:p};if(q.tupla&&d<6&&!o.v[(d+1)+'|lounas'])c.paiva.tupla=true;c.ilta={id:id(d,'ilta',vl[(3+d%2)%vl.length])};
    return Object.fromEntries(RATE[q.ate].map(k=>[k,c[k]]))});
}
const ruMaara=(n,y,kauppa)=>{const v=y==='g'?Math.ceil(n/10)*10:kauppa&&(y==='kpl'||y==='ruukku')?Math.ceil(n-.01):Math.round(n*4)/4;return num(v)+' '+y};
const iso=t=>t.charAt(0).toUpperCase()+t.slice(1);
function ruAset(){
  const f=ui.ruF,b=(a,k,on,t,la)=>`<button data-a="${a}" data-v="${k}" aria-pressed="${on}">${t}${la?`<small>${la}</small>`:''}</button>`;
  return`<div class="pad"><button class="text" data-a="ruTak" style="justify-self:start">Takaisin</button><div><h1>Ruokaviikko</h1><p class="mut" style="margin-top:6px">Saat viikon ateriat ja kauppalistan. Kaloreita ei lasketa.</p></div>
  <div><h3>Tavoite</h3><div class="s2">${Object.entries(RT).filter(([k])=>k!=='kevyt'||kevytOk()).map(([k,v])=>b('ruTav',k,f.tav===k,v[0],v[1])).join('')}</div></div>
  <div><h3>Aterioita päivässä</h3><div class="row t">${[3,4,5].map(n=>b('ruAte',n,f.ate===n,n)).join('')}</div></div>
  <div><h3>Rajoitukset</h3><div class="row fit">${Object.entries(RR).map(([k,t])=>`<button class="pieni" data-a="ruRaj" data-v="${k}" aria-pressed="${f.raj.includes(k)}">${t}</button>`).join('')}</div></div>
  <div><h3>Kokkausaikaa enintään</h3><div class="row t">${[15,30,45].map(n=>b('ruAika',n,f.aika===n,n+' min')).join('')}</div></div>
  <div class="n"><h3>Syöjiä</h3><div class="step"><button data-a="ruHlo" data-v="-1" aria-label="Vähennä syöjä" ${f.hlo<2?'disabled':''}>−</button><b style="text-align:center;font-size:26px" aria-live="polite">${f.hlo}</b><button data-a="ruHlo" data-v="1" aria-label="Lisää syöjä" ${f.hlo>5?'disabled':''}>+</button></div></div>
  <label class="ra"><input type="checkbox" data-ruf="tupla" ${f.tupla?'checked':''}><span><b>Kokkaa kerran, syö kahdesti</b><small style="display:block">Päivällinen on myös seuraavan päivän lounas.</small></span></label>
  <label class="ra"><input type="checkbox" data-ruf="ok" ${f.ok?'checked':''}><span><b>Olen täysi-ikäinen, enkä tarvitse erityisruokavaliota</b><small style="display:block">En ole raskaana enkä imetä. Minulla ei ole sairautta, joka vaikuttaa ruokavalioon, eikä syömisen ongelmia.</small></span></label>
  <button class="go" data-a="ruTall" ${f.ok?'':'disabled'}>Tee ruokaviikko</button><p class="small mut">Jos kohta ei päde sinuun, kysy ruokavaliosta lääkäriltä tai ravitsemusterapeutilta. Älä käytä tätä suunnitelmaa ennen sitä.</p></div>`;
}
const RUHUOM=()=>'<p class="small mut">Ateriat ovat yleisiä ehdotuksia, joita ravitsemusterapeutti ei ole tarkistanut. Pohjana ovat <a href="https://www.ruokavirasto.fi/globalassets/teemat/terveytta-edistava-ruokavalio/kuluttaja-ja-ammattilaismateriaali/kestavaa-terveytta-ruoasta-esite_web.pdf" target="_blank" rel="noopener">kansalliset ravitsemussuositukset 2024</a>. Jos sinulla on allergia, tarkista aina pakkausten tiedot.</p>';
function ruLista(ws){
  const q=S.ruoka,v=ruokaViikko(ws),t=ws===ma(tanaan())?vp(tanaan()):0,al=ui.ruKoko?0:t,m={};
  v.slice(al).forEach(p=>Object.values(p).forEach(c=>{if(!c.tahde)for(const[k,n]of R.ateriat[c.id].aines)m[k]=(m[k]||0)+n*q.hlo*(c.tupla?2:1)}));
  const os={};for(const k of Object.keys(m))(os[R.ainekset[k].o]=os[R.ainekset[k].o]||[]).push(k);
  return{os:Object.entries(os).sort((a,b)=>(a[0]==='Kaapista')-(b[0]==='Kaapista')||a[0].localeCompare(b[0],'fi')).map(([o,a])=>[o,a.sort((x,y)=>ainesNimi(x,q.raj).localeCompare(ainesNimi(y,q.raj),'fi')).map(k=>[k,iso(ainesNimi(k,q.raj)),o==='Kaapista'?'':ruMaara(m[k],R.ainekset[k].y,true)])]),t};
}
function ruokaSivu(){
  if(!R)return`<div class="pad"><button class="text" data-a="ruTak" style="justify-self:start">Takaisin</button><h1>Ruokaviikko</h1><p>Aterioita ei saatu ladattua. Tarkista verkkoyhteys ja yritä uudelleen.</p><button data-a="ruLataa">Yritä uudelleen</button></div>`;
  if(!S.ruoka||ui.ru==='aset'){ui.ruF=ui.ruF||(S.ruoka?{...S.ruoka,raj:[...S.ruoka.raj],ok:false}:{tav:'arki',ate:4,aika:30,raj:[],hlo:1,tupla:true,ok:false});return ruAset()}
  const nyt=ma(tanaan()),ws=ui.ruW?plus(nyt,7):nyt,q=S.ruoka,o=ruV(ws),v=ruokaViikko(ws),d=ui.ruD??(ui.ruW?0:vp(tanaan()));
  if(ui.ru==='ateria'&&v[d][ui.ruS]){const c=v[d][ui.ruS],a=R.ateriat[c.id],k=q.hlo*(c.tupla?2:1),al=ruAllerg(a,q.raj);
    const pool=Object.keys(R.ateriat).filter(i=>{const b=R.ateriat[i];return i!==c.id&&b.tyyppi===a.tyyppi&&b.min<=(a.tyyppi==='ateria'?q.aika:15)&&ateriaOk(b,q.raj)}).sort((x,y)=>(R.ateriat[y].luokka===a.luokka)-(R.ateriat[x].luokka===a.luokka)||R.ateriat[x].nimi.localeCompare(R.ateriat[y].nimi,'fi'));
    return`<div class="pad"><button class="text" data-a="ruOsa" data-v="viikko" style="justify-self:start">Takaisin</button><div><h1>${esc(a.nimi)}</h1><p class="mut" style="margin-top:6px">${PVP[d]}, ${RS[ui.ruS].toLowerCase()}. ${c.tahde?'Eilisen päivällisen toinen annos.':a.min+' min'}</p></div>
    ${c.tahde?'<p class="box">Lämmitä ruoka kunnolla kuumaksi ennen syömistä.</p>':''}${c.tupla?'<p class="box">Tee kaksinkertainen annos, niin huomisen lounas on valmis. Jäähdytä ruoka nopeasti ja säilytä jääkaapissa.</p>':''}
    ${c.tahde?'':`<div><h2>Ainekset${k>1?', '+k+' annosta':''}</h2><ul class="l">${a.aines.map(([i,n])=>`<li><span>${esc(iso(ainesNimi(i,q.raj)))}</span><span style="white-space:nowrap">${ruMaara(n*k,R.ainekset[i].y)}</span></li>`).join('')}</ul></div><div><h2>Ohje</h2><ol>${a.ohje.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>`}
    ${a.tyyppi==='ateria'?`<div class="box"><h3>Lautasmalli</h3><p>${RT[q.tav][1]}</p></div>`:''}<p class="small mut">Sisältää: ${al.length?al.join(', '):'ei yleisimpiä allergeeneja'}. Tarkista aina pakkausten tiedot.</p>
    <details ${ui.ruKaikki?'open':''}><summary>Vaihda ateria</summary><div class="s2">${pool.slice(0,ui.ruKaikki?99:5).map(i=>`<button data-a="ruVaihda" data-v="${i}">${esc(R.ateriat[i].nimi)}<small>${R.ateriat[i].min} min</small></button>`).join('')}${pool.length>5&&!ui.ruKaikki?`<button class="text" data-a="ruKaikki">Näytä kaikki ${pool.length}</button>`:''}</div></details></div>`}
  const tab=`<div class="row t">${[['viikko','Ateriat'],['lista','Kauppalista']].map(([k,t])=>`<button data-a="ruOsa" data-v="${k}" aria-pressed="${ui.ru===k}">${t}</button>`).join('')}</div>`,yla=`<button class="text" data-a="ruTak" style="justify-self:start">Takaisin</button><h1>Ruokaviikko</h1>${tab}<div class="row t">${[[0,'Tämä viikko'],[1,'Ensi viikko']].map(([k,t])=>`<button data-a="ruW" data-v="${k}" aria-pressed="${(ui.ruW?1:0)===k}">${t}</button>`).join('')}</div>`;
  if(ui.ru==='lista'){const l=ruLista(ws),n=l.os.flatMap(x=>x[1]).length,te=l.os.flatMap(x=>x[1]).filter(x=>o.k[x[0]]).length;
    return`<div class="pad">${yla}<p>${te} / ${n} kerätty. ${q.hlo===1?'Yhdelle':q.hlo+' hengelle'}${l.t&&!ui.ruKoko?', tästä päivästä sunnuntaihin':', koko viikko'}.</p>${l.t?`<button class="text" data-a="ruKoko" style="justify-self:start">${ui.ruKoko?'Näytä vain loppuviikko':'Näytä koko viikko'}</button>`:''}
    ${l.os.map(([os,a])=>`<div><h3>${os==='Kaapista'?'Tarkista kaapista':esc(os)}</h3>${a.map(([k,n,m])=>`<label class="ra osto"><input type="checkbox" data-ruk="${k}" ${o.k[k]?'checked':''}><span style="flex:1"><b>${esc(n)}</b></span><span class="mut" style="white-space:nowrap">${m}</span></label>`).join('')}</div>`).join('')}
    <button data-a="ruKopioi">Kopioi lista</button>${ui.ruTxt?`<label class="n" for="rut">Kopioi teksti käsin<textarea id="rut" readonly>${esc(ui.ruTxt)}</textarea></label>`:''}</div>`}
  return`<div class="pad">${yla}<div class="row t" role="group" aria-label="Päivä">${PV.map((p,i)=>`<button data-a="ruD" data-v="${i}" aria-pressed="${i===d}">${p}</button>`).join('')}</div><h2>${PVP[d]} ${fi(plus(ws,d))}</h2><div>${Object.entries(v[d]).map(([sl,c])=>`<button class="rivi" data-a="ruAteria" data-v="${sl}"><span><small>${RS[sl]}</small>${esc(R.ateriat[c.id].nimi)}<small>${c.tahde?'Eilisen päivällisestä':R.ateriat[c.id].min+' min'+(c.tupla?', tee kaksi annosta':'')}</small></span></button>`).join('')}</div>
  <div class="box"><h3>${RT[q.tav][0]}</h3><p>${RT[q.tav][1]}</p><p class="small">Syö kasviksia, marjoja ja hedelmiä 500–800 g päivässä. Aterioihin voi aina lisätä salaattia tai hedelmän.</p></div>
  <button data-a="ruUusi">${ui.ruVarma?'Vahvista: vaihtamasi ateriat poistuvat':'Tee uudet ateriat tälle viikolle'}</button><button data-a="ruOsa" data-v="aset">Muuta asetuksia</button><button class="text" data-a="ruPois">${ui.ruPois?'Vahvista: poista ruokaviikko':'Poista ruokaviikko käytöstä'}</button>${RUHUOM()}</div>`;
}
const ruRivi=()=>!ikaOk()||!R||!esilla('ruoka')?'':`<button class="rivi" data-a="ruAuki"><span>Ruokaviikko<small>${S.ruoka?'Ateriat ja kauppalista':'Tee viikon ateriat ja kauppalista'}</small></span></button>`;
const ruTanaan=()=>{if(!S.ruoka||!R||!ikaOk())return'';const p=ruokaViikko(ma(tanaan()))[vp(tanaan())];return`<button class="rivi" data-a="ruAuki"><span>Päivän ruoat<small>${['lounas','paiva'].filter(k=>p[k]).map(k=>RS[k]+': '+esc(R.ateriat[p[k].id].nimi)).join('<br>')}</small></span></button>`};
async function lataaRuoat(){try{const r=await fetch('ruoat.json',{cache:'no-cache'});if(!r.ok)throw 0;const o=await r.json();if(!Object.values(o.ateriat).every(a=>a.nimi&&a.min>0&&a.ohje?.length&&a.aines?.length&&a.aines.every(([k,n])=>o.ainekset[k]&&n>0)))throw 0;R=o}catch{R=R||null}}

// ---------- kehityskuvat: vain tämän laitteen IndexedDB:ssä, ei koskaan verkkoon eikä kirjausten varmuuskopioon
const KS={edesta:'Edestä',sivulta:'Sivulta',takaa:'Takaa'};let kValinta=false,kk=null,kVirta=null,kLaskuri=null,kOtos=null;
const kDb=()=>new Promise((ok,ei)=>{try{const r=indexedDB.open(TESTI?'kuntopolku_testi':'kuntopolku',1);r.onupgradeneeded=()=>r.result.createObjectStore('kuvat',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>ei(r.error)}catch(e){ei(e)}});
const kTee=async(m,f)=>{const d=await kDb();try{return await new Promise((ok,ei)=>{const t=d.transaction('kuvat',m),q=f(t.objectStore('kuvat'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>ei(t.error)})}finally{d.close()}};
const kSulje=()=>{kk?.forEach(x=>URL.revokeObjectURL(x.url));kk=null;if(kOtos){URL.revokeObjectURL(kOtos.url);kOtos=null}};
async function kLataa(){try{const a=await kTee('readonly',s=>s.getAll());kk?.forEach(x=>URL.revokeObjectURL(x.url));kk=a.filter(x=>x.blob instanceof Blob&&PVM.test(x.pvm)&&KS[x.s]).sort((x,y)=>x.pvm<y.pvm?-1:x.pvm>y.pvm?1:x.id-y.id).map(x=>({...x,url:URL.createObjectURL(x.blob)}));ui.kVika=''}catch{kk=[];ui.kVika='Tämä selain ei salli kuvien tallennusta. Kokeile sovelluksen omaa osoitetta tai toista selainta.'}}
const kViimPv=()=>{S.kuvaPv=kk?.length?kk[kk.length-1].pvm:''};
async function kPienenna(src,w,h){const k=Math.min(1,1280/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext('2d').drawImage(src,0,0,c.width,c.height);return new Promise((ok,ei)=>c.toBlob(b=>b?ok(b):ei(Error('kuva')),'image/jpeg',.82))}
function kTiedot(pvm){ // saman ajan paino ja kolmen eniten tehdyn liikkeen paras sarja edeltäviltä 28 päivältä
  const p=S.painot.filter(x=>Math.abs(erot(x.pvm,pvm))<=14).sort((a,b)=>Math.abs(erot(a.pvm,pvm))-Math.abs(erot(b.pvm,pvm)))[0],n={};
  for(const l of S.logit)for(const i of Object.keys(l.sarjat||{}))if(L(i)?.tyyppi==='kg')n[i]=(n[i]||0)+1;
  return[...(p?[['Oma paino',num(p.kg)+' kg']]:[]),...Object.keys(n).sort((a,b)=>n[b]-n[a]).slice(0,3).map(i=>{const m=S.logit.filter(l=>l.pvm<=pvm&&erot(l.pvm,pvm)<=28&&l.sarjat?.[i]).flatMap(l=>l.sarjat[i].map(x=>x.kg||0));return[L(i).nimi,m.length?num(Math.max(...m))+' kg':'–']})];
}
function kuvaSivu(){
  const tak='<button class="text" data-a="kTak" style="justify-self:start">Takaisin</button>';
  if(esim)return`<div class="pad">${tak}<h1>Kehityskuvat</h1><p>Kuvat eivät ole käytössä esimerkkitiedoissa.</p></div>`;
  if(!kk)return`<div class="pad">${tak}<div><h1>Kehityskuvat</h1></div><p>Kuvat pysyvät vain tässä puhelimessa. Ne eivät lähde verkkoon, eikä sovellus arvioi niitä.</p><button class="go" data-a="kNayta">Avaa kuvat</button><p class="small mut">Muutos näkyy hitaasti, usein vasta kuukausien päästä. Jos kuvat tuntuvat pahalta, jätä ne väliin ja seuraa painoja ja jaksamista.</p></div>`;
  const s=ui.kS||'edesta',a=kk.filter(x=>x.s===s);
  if(kOtos)return`<div class="pad"><h1>Tallennetaanko kuva?</h1><img class="kiso" src="${kOtos.url}" alt="Uusi kuva"><div class="row t">${Object.entries(KS).map(([k,t])=>`<button data-a="kS" data-v="${k}" aria-pressed="${s===k}">${t}</button>`).join('')}</div><label class="n" for="f_kpv">Kuvan päivä<input type="date" id="f_kpv" max="${tanaan()}" value="${ui.kPv||tanaan()}"></label>${ui.kVika?`<p class="tag" role="alert">${esc(ui.kVika)}</p>`:''}<button class="go" data-a="kTall">Tallenna kuva</button><button data-a="kHylk">Hylkää</button></div>`;
  if(ui.kam){$('#nav').hidden=true;const e=a[a.length-1];return`<div class="pad"><h1>Ota kuva: ${KS[s].toLowerCase()}</h1><div class="kam ${ui.kam==='user'?'peili':''}"><video id="kam" playsinline muted autoplay></video>${e&&ui.kHaamu!==0?`<img src="${e.url}" alt="">`:''}<i class="kpaa"></i><i class="kjalat"></i><b id="kLask" aria-live="assertive"></b></div><p class="small mut">Pää ylempään ja jalat alempaan viivaan. Sama paikka, valo ja asento joka kerta.${e?' Edellinen kuva näkyy haaleana.':''}</p><p id="kVirhe" class="tag" role="alert"></p><button class="go" data-a="kOta" data-v="10">Ota kuva 10 s kuluttua</button><div class="row t"><button data-a="kOta" data-v="3">3 s</button><button data-a="kKaanna">Vaihda kamera</button>${e?`<button data-a="kHaamu">${ui.kHaamu===0?'Näytä edellinen':'Piilota edellinen'}</button>`:''}</div><button data-a="kKamPois">Peru</button></div>`}
  const A=a.find(x=>x.id===+ui.kA)||a[0],B=a.find(x=>x.id===+ui.kB)||a[a.length-1],ta=A&&kTiedot(A.pvm),tb=B&&kTiedot(B.pvm),pv=x=>fi(x)+pd(x).getFullYear();
  return`<div class="pad">${tak}<h1>Kehityskuvat</h1><div class="row t">${Object.entries(KS).map(([k,t])=>`<button data-a="kS" data-v="${k}" aria-pressed="${s===k}">${t}</button>`).join('')}</div>
  ${ui.kVika?`<p class="tag" role="alert">${esc(ui.kVika)}</p>`:''}
  <button class="go" data-a="kKam">Ota kuva</button><label class="nappi" for="kf">Valitse kuva puhelimesta<input type="file" id="kf" accept="image/*"></label>
  ${a.length>1?`<h2>Vertaa</h2><div class="row t">${[['kA',A,'Ensimmäinen kuva'],['kB',B,'Toinen kuva']].map(([k,x,la])=>`<select id="${k}" data-kv="${k}" aria-label="${la}">${a.map(y=>`<option value="${y.id}" ${y.id===x.id?'selected':''}>${pv(y.pvm)}</option>`).join('')}</select>`).join('')}</div>
  <div class="kvert" style="--x:50%"><img src="${A.url}" alt="Kuva ${pv(A.pvm)}"><img class="kpaalla" src="${B.url}" alt="Kuva ${pv(B.pvm)}"><i></i></div><input type="range" id="f_liuku" min="0" max="100" value="50" aria-label="Siirrä vertailun rajaa">
  <table><thead><tr><th></th><th>${pv(A.pvm)}</th><th>${pv(B.pvm)}</th></tr></thead><tbody>${[...new Set([...ta,...tb].map(x=>x[0]))].map(n=>`<tr><td>${esc(n)}</td>${[ta,tb].map(t=>`<td><b>${t.find(x=>x[0]===n)?.[1]||'–'}</b></td>`).join('')}</tr>`).join('')}</tbody></table>`:a.length?'<p class="mut">Vertailu avautuu, kun samasta suunnasta on kaksi kuvaa.</p>':'<p class="mut">Tästä suunnasta ei ole vielä kuvia.</p>'}
  ${a.length?`<h2>Kuvat</h2><div class="kruutu">${[...a].reverse().map(x=>`<div><img src="${x.url}" alt="Kuva ${pv(x.pvm)}" loading="lazy"><span class="small">${pv(x.pvm)}</span><button class="text" data-a="kPoista" data-v="${x.id}">${ui.kP===x.id?'Vahvista':'Poista'}</button></div>`).join('')}</div>`:''}
  <h2>Muistutus</h2><div class="row t"><button data-a="kMuist" aria-pressed="${S.kuvaM}">${S.kuvaM?'Muistuta neljän viikon välein':'Ei muistutuksia'}</button></div>
  <h2>Kuvien varmuuskopio</h2><p class="small">Kuvat eivät ole kirjausten varmuuskopiossa. Kuvatiedostoa ei ole suojattu salasanalla, joten säilytä se turvallisessa paikassa.</p>${kk.length?'<button data-a="kVie">Tallenna kuvat tiedostoon</button>':''}<label class="nappi" for="kpal">Palauta kuvat tiedostosta<input type="file" id="kpal" accept=".json,application/json"></label>${kk.length?`<button data-a="kKaikki">${ui.kKaikki?'Vahvista: poista kaikki '+kk.length+' kuvaa':'Poista kaikki kuvat'}</button>`:''}${ui.kIlmo?`<p class="tag" role="status">${esc(ui.kIlmo)}</p>`:''}</div>`;
}
const kuvaMuist=()=>S.kuvaM&&S.kuvaPv&&!esim&&ikaOk()&&erot(S.kuvaPv,tanaan())>=28?'<div class="box"><h3>Uusi kehityskuva?</h3><p>Edellisestä kuvasta on neljä viikkoa.</p><button data-a="kAuki">Avaa kehityskuvat</button><button class="text" data-a="kMuist">Älä muistuta enää</button></div>':'';
const kSammuta=()=>{clearInterval(kLaskuri);kLaskuri=null;kVirta?.getTracks().forEach(t=>t.stop());kVirta=null};
async function kameraHoito(){
  const v=$('#kam');if(!v)return kSammuta();const p=ui.kam;
  try{if(kVirta&&kVirta.suunta!==p)kSammuta();if(!kVirta){const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:p,width:{ideal:1280},height:{ideal:1280}}});if(!$('#kam')||ui.kam!==p){s.getTracks().forEach(t=>t.stop());return}s.suunta=p;kVirta=s}$('#kam').srcObject=kVirta;await $('#kam').play()}
  catch{kSammuta();const e=$('#kVirhe');if(e){e.textContent='Kameraa ei saatu käyttöön. Salli kamera selaimessa tai paina Peru ja valitse kuva puhelimesta.';document.querySelectorAll('[data-a=kOta]').forEach(b=>b.disabled=true)}}
}

const viimePaino=(k,id)=>{const a=k.sarjat[id]?.length?k.sarjat[id]:viimeksi(id)?.sarjat;return a?.length?Math.max(...a.map(y=>y.kg||0)):0};
function avaaTreeni(x){const ws=ma(tanaan()),w=vk();S.kesken={ws,key:x.key,nimi:x.treeni.nimi,ls:koosta(x.treeni,w,kevytOn()),sarjat:{},i:0,t0:Date.now(),kevyt:kevytOn(),taso:vaikeus(),kipuXp:kipuXp(x.treeni),paluu:!!paluu(),...(paluu()?{pk:paluu().k}:{}),...(x.treeni.oma?{oma:true}:{})};}
function talletaTreeni(m){const k=S.kesken;
    const yht=k.ls.reduce((a,x)=>a+x.s,0),osuma=Math.min(1,k.ls.reduce((a,x)=>a+Math.min(x.s,(k.sarjat[x.id]||[]).filter(y=>y.t>=x.lo).length),0)/yht);
    S.logit.push({pvm:tanaan(),ws:k.ws,key:teht(k.ws,k.key)?'x'+k.key:k.key,tyyppi:'voima',nimi:k.nimi,min:m,kevyt:k.kevyt,osuma,taso:k.taso,xp:keskenXp(k),...(k.lop?{lop:k.lop}:{}),...(k.aer?.min?{aer:{nimi:k.aer.nimi,min:k.aer.min}}:{}),...(k.paluu?{paluu:true,pk:k.pk??.9}:{}),...(k.loma?{loma:true}:{}),...(k.kipuXp?{saasto:true}:{}),sarjat:Object.fromEntries(Object.entries(k.sarjat).filter(([,a])=>a.length))});if(S.toip?.v>1&&!k.loma)S.toip.teh=tanaan();S.kesken=null;treenissa=false;}

// ---------- testitila (osoitteen loppuun ?testi). Käyttää samoja laskuja kuin oikea sovellus.
let testiV=false;
const testiPaiva=()=>{siirto++;muisti.set('kuntopolku_testi_pv',siirto)};
const testiPalkki=()=>`<div class="ilmo testi"><span><b>Testitila</b> ${PV[vp(tanaan())]} ${fi(tanaan())}${S?', '+voimia()+' voimatreeniä':''}</span><button data-a="testiAuki" aria-expanded="${testiV}">${testiV?'Sulje':'Valinnat'}</button>${S&&!S.kesken&&!S.piiri?'<button class="pari" data-a="testiTreeni">Tee treeni valmiiksi</button><button class="pari" data-a="testiPv">Seuraava päivä</button>':''}${testiV?'<span class="lev">Aloita alusta. Montako voimatreeniä on takana?</span>'+[0,10,30].map(n=>`<button data-a="testiAloita" data-v="${n}">${n}</button>`).join('')+'<span class="lev">Omat oikeat kirjauksesi eivät muutu.</span>':''}</div>`;
function testiTee(eraantynyt){ // tekee seuraavan treenin. eraantynyt: vain jos se on tälle päivälle tai myöhässä
  if(vk()>ohj().viikot){kierrosAlkaa(S.ohjelma);S.kesken=null}
  const ws=ma(tanaan()),av=suunnitelma(ws,vk()).filter(x=>!teht(ws,x.key)&&!x.jousto),x=av.find(y=>y.paiva<=vp(tanaan()))||(eraantynyt?null:av[0]);if(!x)return false;
  if(x.tyyppi==='kunto'){S.logit.push({pvm:tanaan(),ws,key:x.key,tyyppi:'kunto',nimi:tapa(),min:kuntoMin(x.min,kuntoKev()),kevyt:kuntoKev()});return true}
  avaaTreeni(x);const k=S.kesken;for(const y of k.ls){const e=ehdotus(y),t=Math.min(y.hi,e.t+(L(y.id).tyyppi==='aika'?0:1));k.sarjat[y.id]=Array.from({length:y.s},()=>L(y.id).tyyppi==='kg'?{kg:e.kg,t}:{t})}
  talletaTreeni(kesto(k.ls));return true}
function testiAloita(n){
  siirto=0;muisti.set('kuntopolku_testi_pv',0);muisti.del(AVAIN);testiV=false;treenissa=false;tyhjaUi();nakyma='tanaan';ilmo='';kTee('readwrite',s=>s.clear()).catch(()=>{});
  if(!n){S=null;return T.alAlkuun()}
  const v=Math.ceil(n/3)+1;siirto=-7*v-vp(tanaan()); // alkaa maanantaista menneisyydessä, jotta päivä osuu lähelle tätä päivää
  S={...uusi(),paivat:[0,2,4],tiedot:{ika:36,ikaPvm:tanaan(),pituus:null}};
  for(let i=0;i<400&&voimia()<n;i++){liitaOmat(S);testiTee(true);paivitaPalkinnot();if(voimia()<n)siirto++}
  muisti.set('kuntopolku_testi_pv',siirto);S.nahty=nytL();S.saavN=[];treenissa=false;tyhjaUi();piirra(1)}

// ---------- piirto
function piirra(ylos){
  const ae=document.activeElement,av=!ylos&&ae&&ae!==document.body?(ae.id?'#'+CSS.escape(ae.id):ae.dataset?.a?'[data-a="'+CSS.escape(ae.dataset.a)+'"]'+['v','i','key','t'].map(k=>ae.dataset[k]!==undefined?'[data-'+k+'="'+CSS.escape(ae.dataset[k])+'"]':'').join(''):''):'';
  if(S)liitaOmat(S);
  $('#demo').innerHTML=(TESTI?testiPalkki():'')+(esim?'<div class="ilmo"><span>Esimerkkitiedot, mitään ei tallenneta.</span><button data-a="esimPois">Lopeta</button></div>':'')+(ilmo?`<div class="ilmo" role="status"><span>${esc(ilmo)}</span><button data-a="ilmoOk">Selvä</button></div>`:'');
  teemaPaalle();
  if(!S)aloitus();else{
    $('#nav').hidden=false;paivitaPalkinnot();
    if(ui.pal&&!S.piiri&&!(S.kesken&&treenissa))app.innerHTML=palSivu();else{const n=sivunNimi();if(palSivut.at(-1)!==n){palSivut.push(n);if(palSivut.length>3)palSivut.shift()}
    app.innerHTML=S.piiri?nPiiri():S.kesken&&treenissa?nTreeni():({tanaan:nTanaan,viikko:nViikko,treenit:nTreenit,kehitys:nKehitys,omat:nOmat}[nakyma])();
    if(nakyma==='tanaan'&&!S.piiri&&!(S.kesken&&treenissa))app.querySelector('.pad')?.insertAdjacentHTML('beforeend','<p style="text-align:center;margin-top:22px"><button class="text" data-a="palAuki2">Anna palautetta</button></p>')}
    document.querySelectorAll('nav button').forEach(b=>b.dataset.go===nakyma?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
    lepo();piiriKello();tallenna();
  }
  valvo();kameraHoito();if(kk&&!ui.kuvat)kSulje();
  if(ylos)scrollTo(0,0);else if(av)$(av)?.focus({preventScroll:true});
}
const kentta=id=>{const s=($('#'+id)?.value||'').trim().replace(',','.');return s===''?null:/^\d+(\.\d+)?$/.test(s)?+s:NaN};
const RAJA={kg:[0,500],t:[0,600],kmin:[1,600],tmin:[1,300]};
const saadaan=id=>{const v=kentta(id);if(v===null||Number.isNaN(v))return null;const[a,b]=RAJA[id],w=Math.min(b,Math.max(a,v));return id==='kg'?w:Math.round(w)};
function muistaSyote(id){const v=saadaan(id);if(v===null||id==='kg'&&kentta(id)>RAJA.kg[1])return;if(id==='kmin'||id==='tmin'){ui[id]=v;const x=$('#kxp');if(id==='kmin'&&x)x.textContent='+'+kuntoXp(v,kuntoKev())+' XP'}else if(S?.kesken){S.kesken.syote={...S.kesken.syote,[id]:v};tallenna()}}
function lueTiedot(){ // {ika,pituus,paino} tai {virhe}
  const i=kentta('f_ika'),p=kentta('f_pituus'),k=kentta('f_paino');
  if(i===null||!Number.isInteger(i)||i<1||i>110)return{virhe:'Kirjoita ikä vuosina, esimerkiksi 36.'};
  if(p!==null&&!(p>=100&&p<=250))return{virhe:'Tarkista pituus. Anna se senttimetreinä.'};
  if(k!==null&&!(k>=30&&k<=350))return{virhe:'Tarkista paino. Anna se kiloina.'};
  return{ika:i,pituus:p===null?null:Math.round(p),paino:k};
}
const lisaaPaino=(s,kg)=>{const t=tanaan(),e=s.painot.find(x=>x.pvm===t);if(e)e.kg=kg;else s.painot.push({pvm:t,kg})};
const tyhjaUi=()=>{ui={}};
const siivoa=()=>{const ws=ma(tanaan());delete S.jousto[ws];for(const m of[S.siirrot,S.valinnat])for(const k of Object.keys(m))if(k.startsWith(ws))delete m[k]};
function kierrosAlkaa(o){const ws=ma(tanaan());for(const k of Object.keys(S.viikot))if(k>=ws)delete S.viikot[k];
  S.ohjelma=o;const p=ohj();S.paikka=paikassa(p,S.paikka);S.kunto=null;const n=Math.min(p.max,Math.max(p.min,S.paivat.length));if(n!==S.paivat.length)S.paivat=[...PAIVAT[n]];
  S.logit.forEach(l=>{if(l.ws===ws)l.key='x'+l.key}); // jo tehdyt eivät kuittaa uuden ohjelman treenejä
  siivoa();S.alku=tanaan();S.kierros++;S.viikot[ws]={w:1,s:0}}
const uusiAl=()=>({vaihe:'alku',paivat:[0,3],paikka:'sali',aika:45,vaikeus:'normaali'});
const alTila=()=>{const s={...uusi(),vaikeus:al.vaikeus,treenaaja:al.treenaaja,ohjelma:al.ohjelma,paikka:paikassa(O.ohjelmat[al.ohjelma],al.paikka),aika:al.aika,paivat:[...al.paivat].sort((a,b)=>a-b),tiedot:{ika:al.ika,ikaPvm:tanaan(),pituus:al.pituus??null}};if(al.paino)lisaaPaino(s,al.paino);return s};
const alOletus=o=>{const p=O.ohjelmat[o];al.ohjelma=o;al.paivat=[...PAIVAT[o==='koko'&&al.treenaaja!=='palaava'?3:o==='jako2'?4:p.min]]};
const vaihdaPaiva=(a,i,n)=>a.includes(i)?a:[...a.slice(a.length>=n?1:0),i];

let ennen=null,asenna=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();asenna=e;if(S&&nakyma==='omat'&&!treenissa)piirra()});
const omaOsoite=/\.github\.io$|^localhost$/.test(location.hostname),asennettu=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const asennus=()=>!omaOsoite||asennettu()?'':`<h2>Lisää kotinäytölle</h2><p class="small">Silloin sovellus avautuu kuvakkeesta, toimii ilman verkkoa ja kirjaukset säilyvät varmemmin.</p>${asenna?'<button data-a="asenna">Lisää kotinäytölle</button>':/iPhone|iPad/.test(navigator.userAgent)?'<p>Avaa sivu Safarissa, paina Jaa-kuvaketta ja valitse "Lisää Koti-valikkoon". Tee tämä ennen ensimmäistä treeniä, koska kotinäytön sovelluksella voi olla omat tietonsa.</p>':'<p>Avaa selaimen valikko ja valitse "Lisää aloitusnäyttöön" tai "Asenna sovellus".</p>'}`;
const T={
  alSeur(){
    if(al.vaihe==='tiedot'){const t=lueTiedot();if(t.virhe){al.virhe=t.virhe;for(const k of['ika','pituus','paino']){const v=kentta('f_'+k);al[k]=Number.isNaN(v)?null:v}return piirra()}Object.assign(al,t,{virhe:null});if(t.ika<18){al.vaihe='alaikainen';return piirra(1)}if(al.sair){al.vaihe='lupa';return piirra(1)}if(al.lupa){al.lupa=false;al.treenaaja=al.ohjelma=null}}
    if(al.vaihe==='treenaaja'){if(al.treenaaja==='palaava'){alOletus('paluu');al.vaihe='aika';return piirra(1)}if(!al.ohjelma||al.ohjelma==='paluu')alOletus(suos(al.treenaaja,al.ika))}
    if(al.vaihe==='aika'&&!sallittu(al.vaikeus,al.ohjelma,al.treenaaja))al.vaikeus='normaali';
    if(al.vaihe==='ohjelma')al.paikka=paikassa(O.ohjelmat[al.ohjelma],al.paikka);
    if(al.vaihe==='valmis'){S=alTila();al=null;nakyma='tanaan';return piirra(1)}
    al.vaihe=VAIHEET[VAIHEET.indexOf(al.vaihe)+1];piirra(1)},
  alTak(){let v=al.vaihe==='lupa'?'tiedot':VAIHEET[VAIHEET.indexOf(al.vaihe)-1];if(v==='ohjelma'&&al.treenaaja==='palaava')v=al.lupa?'lupa':'treenaaja';al.vaihe=v;piirra(1)},
  testiAuki(){testiV=!testiV;piirra()},
  testiPv(){ilmo='';testiPaiva();tyhjaUi();nakyma='tanaan';piirra(1)},
  testiTreeni(){ilmo=testiTee()?'Testitila teki päivän treenin.':'Tällä viikolla ei ole enää treenejä. Paina Seuraava päivä.';tyhjaUi();nakyma='tanaan';piirra(1)},
  testiAloita(d){testiAloita(+d.v)},
  alAlkuun(){al=uusiAl();piirra(1)},
  lupa(d){if(d.v==='0'){al.vaihe='stop';return piirra(1)}al.lupa=true;al.treenaaja='palaava';alOletus('paluu');al.vaihe='aika';piirra(1)},
  alTyyppi(d){if(al.treenaaja!==d.v){al.treenaaja=d.v;al.ohjelma=null}piirra()},
  alPaikka(d){al.paikka=d.v;if(!O.ohjelmat[al.ohjelma]?.treenit[d.v]&&d.v==='koti')alOletus('jako2');piirra()},
  alOhj(d){alOletus(d.v);piirra()},
  alKrt(d){al.paivat=[...PAIVAT[d.v]];piirra()},
  alPv(d){al.paivat=vaihdaPaiva(al.paivat,+d.v,al.paivat.length);piirra()},
  alAika(d){al.aika=+d.v;piirra()},
  alVaik(d){al.vaikeus=d.v;piirra()},
  vaik(d){S.vaikeus=d.v;piirra()},
  vaikVast(d){S.vaikeus=d.v;S.kysytty=S.kierros+'|5';ilmo='Vaikeustaso: '+VAIK[d.v][0].toLowerCase()+'.';piirra(1)},
  levelSivu(){nakyma='tanaan';ui={levelit:true};piirra(1)},
  levelPois(){tyhjaUi();piirra(1)},
  levelOk(){S.nahty=nytL();piirra(1)},
  piilo(){S.piilo=!S.piilo;if(!S.piilo)S.nahty=nytL();piirra()},
  vari(d){if(avattu('vari')&&VARIT[d.v])S.vari=d.v;piirra()},
  teema(d){if(d.v==='vaalea'||avattu('tumma'))S.teema=d.v==='tumma'?'tumma':'vaalea';piirra()},
  tausta(d){if(!d.v||(Object.hasOwn(MAISEMAT,d.v)&&taustaAuki(d.v)))S.tausta=d.v;piirra()},
  jousto(d){const ws=ma(tanaan());if(kortteja()&&!S.jousto[ws]&&/^v\d$/.test(d.v))S.jousto[ws]=d.v;piirra()},
  joustoPeru(){delete S.jousto[ma(tanaan())];piirra()},
  kaikkiE(){ui.kaikkiE=true;piirra()},
  esim(){esim=true;S=esimerkki();nakyma='tanaan';piirra(1)},
  esimPois(){esim=false;treenissa=false;S=null;tyhjaUi();T.alAlkuun()},
  painop(d){if(avattu('painop')&&(!d.v||PAINOP[d.v]))S.painop=d.v;piirra()},
  piiriAuki(){ui={piiri:true};piirra(1)},
  pPaikka(d){ui.pPaikka=d.v;piirra()},
  pKier(d){ui.pKier=+d.v;piirra()},
  piiriAlku(){if(!avattu('piiri')||!ui.pOk||piiriEste())return piirra();const k=O.kuntopiiri,pa=ui.pPaikka||S.paikka,ki=ui.pKier||(piirit().length?Math.min(4,k.kierrokset.at(-1)):k.kierrokset[0]);S.piiri={paikka:pa,kier:ki,k0:Date.now()};tyhjaUi();piirra(1)},
  piiriTauko(){const p=S.piiri;if(p.tauko){p.k0+=Date.now()-p.tauko;delete p.tauko}else p.tauko=Date.now();piirra()},
  piiriOhita(){const p=S.piiri,v=piiriNyt(p),a=v&&piiriVaiheet(p).slice(0,v.j+1).reduce((x,y)=>x+y.s,0);if(v)p.k0=(p.tauko||Date.now())-a*1000;piirra(1)},
  piiriLoppu(){if(!ui.varmaP){ui.varmaP=1;return piirra()}const p=S.piiri,v=piiriNyt(p);p.loppu={n:v?v.r:p.kier};tyhjaUi();piirra(1)},
  pTehty(d){const p=S.piiri;ui.pTehty=Math.max(0,Math.min(p.kier,(ui.pTehty??p.loppu?.n??p.kier)+ +d.v));piirra()},
  piiriPois(){S.piiri=null;tyhjaUi();nakyma='tanaan';piirra(1)},
  piiriTallenna(){const p=S.piiri,n=ui.pTehty??p.loppu?.n??p.kier,ws=ma(tanaan()),w=vk();if(!n)return;const x=w>ohj().viikot?null:suunnitelma(ws,w).find(y=>y.tyyppi==='kunto'&&!teht(ws,y.key));
    S.logit.push({pvm:tanaan(),ws,key:x?x.key:'xk'+S.logit.length,tyyppi:'kunto',nimi:'Kuntopiiri',min:piiriMin(p.paikka,n),kevyt:false,piiri:n,xp:piiriXp(p.paikka,n)});T.piiriPois()},
  aani(){S.aani=!S.aani;piirra()},
  lomaAuki(){ui.loma=!ui.loma;ui.lomaV='';piirra()},
  lomaTall(){const a=$('#f_la').value,l=$('#f_ll').value;ui.la=a;ui.ll=l;ui.lomaV=!PVM.test(a)||!PVM.test(l)?'Valitse molemmat päivät.':a<tanaan()?'Loma voi alkaa aikaisintaan tänään.':l<a?'Viimeinen päivä on ennen ensimmäistä.':erot(a,l)>LOMA_MAX?'Loma voi olla enintään '+LOMA_MAX+' päivää.':S.lomat.some(x=>x.a<=l&&a<=x.l)?'Näille päiville on jo merkitty loma.':'';if(!ui.lomaV){S.lomat.push({a,l});ui.loma=false;ilmo='Loma '+fi(a)+'–'+fi(l)+' merkitty. Hyvää lomaa!'}piirra()},
  lomaPois(d){const x=S.lomat[+d.v];if(x){if(x.a<tanaan())x.l=plus(tanaan(),-1);else S.lomat.splice(+d.v,1)}piirra()},
  lomaOhi(){const x=lomalla(tanaan());if(x)T.lomaPois({v:S.lomat.indexOf(x)})},
  lomaTreeni(){const t=lomaTr();if(!t||!lomalla(tanaan()))return piirra();const ls=koosta({...t,oma:true},vk(),kevytOn(),S.aika,null);if(!ls.length){ilmo='Kipeälle kohdalle ei jäänyt sopivia liikkeitä. Lepää.';return piirra()}
    S.kesken={ws:ma(tanaan()),key:'xl'+S.logit.length,nimi:t.nimi,ls,sarjat:{},i:0,t0:Date.now(),kevyt:kevytOn(),taso:'normaali',kipuXp:0,paluu:false,oma:true,loma:true};treenissa=true;tyhjaUi();piirra(1)},
  sairLaji(d){ui.sair=d.v;piirra(1)},
  sairYha(){S.vointi[tanaan()]={v:'sairas'};tyhjaUi();piirra(1)},
  sairVirhe(){S.sairasOk=sairasPv();tyhjaUi();piirra(1)},
  sairOk(d){S.sairasOk=sairasPv();S.toip={v:+d.v===2?2:1,alku:tanaan()};tyhjaUi();piirra(1)},
  toipKuntoOk(){const m=saadaan('kmin');if(!m||toip()?.v!==1)return;const ws=ma(tanaan()),w=vk(),x=w>ohj().viikot?null:suunnitelma(ws,w).find(y=>y.tyyppi==='kunto'&&!teht(ws,y.key));
    S.logit.push({pvm:tanaan(),ws,key:x?x.key:'xk'+S.logit.length,tyyppi:'kunto',nimi:tapa(),min:m,kevyt:true});S.toip.teh=tanaan();tyhjaUi();piirra(1)},
  toipHyva(){const a=S.toip;if(a.v>=3){S.toip=null;ilmo='Kevennys on ohi. Palaat normaaliin ohjelmaan.'}else{a.v++;delete a.teh}tyhjaUi();piirra(1)},
  toipHuono(){ui.toipHuono=1;piirra(1)},
  toipSama(){delete S.toip.teh;tyhjaUi();piirra(1)},
  toipLoppu(){if(!ui.varmaT){ui.varmaT=1;return piirra()}S.toip=null;tyhjaUi();piirra(1)},
  aamuAuki(){ui={aamu:true};piirra(1)},
  aamuTehty(){S.aamut[tanaan()]=1;tyhjaUi();ilmo='Hyvä aloitus päivään.';piirra(1)},
  muoto(d){ui.muoto=d.v;ui.kmin=undefined;piirra()},
  kaikkiS(){ui.kaikkiS=true;piirra()},
  vieTiedosto(){const u=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='kuntopolku_'+tanaan()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4);S.varm=tanaan();ui.vk='Varmuuskopio lähti latauksiin. Jos tiedostoa ei näy, käytä kopiointia.';ilmo=nakyma==='omat'?ilmo:ui.vk;piirra()},
  saavOk(){S.saavN=[];piirra()},
  tehtVaihda(){ui.tehtV=true;piirra()},
  tehtValitse(d){const ws=ma(tanaan()),x=tehtVaihtoehdot(ws).find(y=>y.id===d.v);if(x&&!S.teht[ws]?.ok)S.teht[ws]={...x,ok:false};ui.tehtV=false;piirra()},
  palAuki2(){const y=scrollY;tyhjaUi();ui.pal=1;ui.palY=y;piirra(1)},
  palKiinni(){const y=ui.palY||0;tyhjaUi();piirra();scrollTo(0,y)},
  palL(d){const p=palLue();p.l=p.l===d.v?'':d.v;ui.palV='';palTalla();piirra()},
  async palLaheta(){const p=palLue();if(!p.l&&!p.t.trim()){ui.palV='tyhja';return piirra()}const t=palViesti();
    if(navigator.share)try{await navigator.share({text:t});if(ui.pal){ui.palV='kysy';piirra(1)}return}catch(e){if(e?.name==='AbortError')return}
    try{await navigator.clipboard.writeText(t);if(ui.pal)ui.palV='kopioitu'}catch{if(ui.pal)ui.palV='kasin'}piirra()},
  palLahti(){palM={l:'',t:''};muisti.del(PAL);tyhjaUi();ilmo='Kiitos palautteesta!';piirra(1)},
  palEi(){ui.palV='';piirra()},
  ilmoOk(){ilmo='';piirra()},
  vointi(d){const t=tanaan(),v=S.vointi[t];if(v?.v===d.v)delete S.vointi[t];else S.vointi[t]={v:d.v};ui.kevyt=undefined;ui.kmin=undefined;piirra()},
  osa(d){const v=S.vointi[tanaan()];if(v?.v!=='kipea')return;v.o=v.o||[];v.o=v.o.includes(d.v)?v.o.filter(x=>x!==d.v):[...v.o,d.v];piirra()},
  kevyt(){ui.kevyt=!kevytOn();ui.kmin=undefined;piirra()},
  lvAuki(d){ui.kaikkiV=false;ui.lv=ui.lv===d.v?null:d.v;piirra()},
  lv(d){if(d.v===ui.lv)delete S.vaihdot[ui.lv];else S.vaihdot[ui.lv]=d.v;ui.lv=null;piirra()},
  omatOsa(d){ui={os:d.v};piirra(1)},
  taysi(d){S.taysi=d.v==='1';ui=S.taysi?{}:{os:'asetukset'};piirra(1)},
  mtAuki(){ui.mt=1;piirra()},
  lajiAuki(){ui.laji=1;piirra()},
  tvAuki(){ui.tv=!ui.tv;piirra()},
  tv(d){S.valinnat[ma(tanaan())+'|'+d.key]=d.v;ui.tv=false;ui.lv=null;piirra(1)},
  tapa(d){S.tapa=ohj().kunto.tavat[+d.v];piirra()},
  silti(d){ui.silti=d.v;ui.kmin=undefined;piirra(1)},
  askel(d){const e=$('#'+d.t),[a,b]=RAJA[d.t],v=(saadaan(d.t)??0)+ +d.v;e.value=num(Math.min(b,Math.max(a,v)));muistaSyote(d.t)},
  kuntoTehty(d){const m=saadaan('kmin');if(!m)return;const ws=ma(tanaan());if(teht(ws,d.key))return piirra();
    S.logit.push({pvm:tanaan(),ws,key:d.key,tyyppi:'kunto',nimi:tapa(),min:m,kevyt:kuntoKev(),...(ui.muoto==='i'&&avattu('intervallit')&&!kevytOn()&&!jalkaKipu()?{muoto:ui.muoto}:{})});tyhjaUi();piirra(1)},
  aloitaTreeni(d){const ws=ma(tanaan()),x=suunnitelma(ws,vk()).find(y=>y.key===d.key);if(!x)return piirra();avaaTreeni(x);treenissa=true;tyhjaUi();piirra(1)},
  jatka(){const k=S.kesken;if(k.seis){k.t0+=Date.now()-k.seis;delete k.seis}treenissa=true;piirra(1)},
  tauko(){if(S.kesken&&!S.kesken.loppu)S.kesken.seis=Date.now();treenissa=false;nakyma='tanaan';piirra(1)},
  hylkaa(){if(!ui.varmaH){ui.varmaH=1;return piirra()}T.hylkaaHeti()},
  hylkaaHeti(){S.kesken=null;treenissa=false;tyhjaUi();piirra(1)},
  sarja(){const k=S.kesken,x=k.ls[k.i],t=saadaan('t'),onKg=L(x.id).tyyppi==='kg',kg=onKg?saadaan('kg'):0;if(!t)return $('#t').focus();if(kg===null)return $('#kg').focus();
    if(onKg&&ui.kgOk!==kg){ // näppäilyvirhe: kysytään kerran, jos paino on yli kaksinkertainen ja vähintään 10 kg enemmän
      if(kentta('kg')>RAJA.kg[1]){if(k.syote)delete k.syote.kg;ui.kgV=null;ui.kgYli=1;return piirra()}
      const v=viimePaino(k,x.id);if(v&&kg>v*2&&kg-v>=10){ui.kgV={kg,v,id:x.id};ui.kgYli=0;piirra();return $('[data-a=kgOk]')?.scrollIntoView({block:'center'})}}
    ui.kgV=null;ui.kgOk=undefined;ui.kgYli=0;
    (k.sarjat[x.id]=k.sarjat[x.id]||[]).push(onKg?{kg,t}:{t});k.syote=null;k.lepo=k.i===k.ls.length-1&&k.sarjat[x.id].length>=x.s?null:Date.now()+x.lepo*1000;piirra()},
  kgOk(){ui.kgOk=ui.kgV?.kg;ui.kgV=null;T.sarja()},
  kgKorjaa(){const v=ui.kgV?.v;ui.kgV=null;if(v)S.kesken.syote={...S.kesken.syote,kg:v};piirra();$('#kg')?.focus()},
  ruAuki(){nakyma='viikko';ui={ru:'viikko'};piirra(1)},
  ruTak(){ui=S.ruoka&&ui.ru==='aset'?{ru:'viikko'}:{};piirra(1)},
  async ruLataa(){await lataaRuoat();piirra()},
  ruOsa(d){ui={ru:d.v,ruW:ui.ruW,ruD:ui.ruD};piirra(1)},
  ruW(d){ui.ruW=+d.v;ui.ruD=undefined;ui.ruVarma=0;piirra()},
  ruD(d){ui.ruD=+d.v;piirra()},
  ruAteria(d){ui.ruD=ui.ruD??(ui.ruW?0:vp(tanaan()));ui.ruS=d.v;ui.ru='ateria';ui.ruKaikki=0;piirra(1)},
  ruKaikki(){ui.ruKaikki=1;piirra()},
  ruVaihda(d){const ws=ui.ruW?plus(ma(tanaan()),7):ma(tanaan());ruV(ws).v[ui.ruD+'|'+ui.ruS]=d.v;ui.ruKaikki=0;piirra(1)},
  ruUusi(){const o=ruV(ui.ruW?plus(ma(tanaan()),7):ma(tanaan()));if(Object.keys(o.v).length&&!ui.ruVarma){ui.ruVarma=1;return piirra()}o.s++;o.v={};o.k={};ui.ruVarma=0;piirra()},
  ruPois(){if(!ui.ruPois){ui.ruPois=1;return piirra()}S.ruoka=null;ui={};piirra(1)},
  ruTav(d){ui.ruF.tav=d.v;piirra()},ruAte(d){ui.ruF.ate=+d.v;piirra()},ruAika(d){ui.ruF.aika=+d.v;piirra()},ruHlo(d){ui.ruF.hlo=Math.min(6,Math.max(1,ui.ruF.hlo+ +d.v));piirra()},
  ruRaj(d){const a=ui.ruF.raj,i=a.indexOf(d.v);i<0?a.push(d.v):a.splice(i,1);piirra()},
  ruTall(){const f=ui.ruF;if(!f.ok)return;const v=S.ruoka?.v||{};S.ruoka=ruokaOk({...f,v:Object.fromEntries(Object.entries(v).filter(([k])=>k>=ma(tanaan())))});ui={ru:'viikko'};piirra(1)},
  ruKoko(){ui.ruKoko=!ui.ruKoko;piirra()},
  async ruKopioi(){const ws=ui.ruW?plus(ma(tanaan()),7):ma(tanaan()),o=ruV(ws),t=ruLista(ws).os.map(([a,b])=>[a,b.filter(x=>!o.k[x[0]])]).filter(x=>x[1].length).map(([a,b])=>(a==='Kaapista'?'Tarkista kaapista':a)+'\n'+b.map(x=>'- '+x[1]+(x[2]?' '+x[2]:'')).join('\n')).join('\n\n');try{await navigator.clipboard.writeText(t);ilmo='Kauppalista on kopioitu.'}catch{ui.ruTxt=t}piirra()},
  kAuki(){nakyma='kehitys';ui={kuvat:1};piirra(1)},
  kTak(){ui={};piirra(1)},
  async kNayta(){await kLataa();if(!ui.kuvat)return kSulje();kViimPv();piirra(1)},
  kS(d){ui.kS=d.v;ui.kA=ui.kB=ui.kP=undefined;const p=$('#f_kpv');if(p)ui.kPv=p.value;piirra()},
  kKam(){if(!navigator.mediaDevices?.getUserMedia){ui.kVika='Kamera ei ole käytössä tässä selaimessa. Valitse kuva puhelimesta.';return piirra()}ui.kam='environment';piirra(1)},
  kKaanna(){ui.kam=ui.kam==='user'?'environment':'user';piirra()},
  kHaamu(){ui.kHaamu=ui.kHaamu===0?1:0;piirra()},
  kKamPois(){ui.kam='';piirra(1)},
  kOta(d){if(!kVirta||kLaskuri)return;let n=+d.v;const e=()=>{const x=$('#kLask');if(x)x.textContent=n||''};e();kLaskuri=setInterval(async()=>{n--;e();if(n>0)return piippaus(0);clearInterval(kLaskuri);kLaskuri=null;const v=$('#kam');if(!v||!v.videoWidth)return;piippaus(2);const b=await kPienenna(v,v.videoWidth,v.videoHeight);if(!ui.kuvat)return;kOtos={blob:b,url:URL.createObjectURL(b)};ui.kam='';ui.kPv=tanaan();piirra(1)},1000)},
  kHylk(){URL.revokeObjectURL(kOtos.url);kOtos=null;piirra(1)},
  async kTall(){const p=$('#f_kpv').value;if(!PVM.test(p)||p>tanaan()){ui.kVika='Valitse päivä, joka ei ole tulevaisuudessa.';return piirra()}const id=Math.max(Date.now(),...kk.map(x=>x.id+1));try{await kTee('readwrite',s=>s.put({id,pvm:p,s:ui.kS||'edesta',blob:kOtos.blob}))}catch{ui.kVika='Kuvaa ei voitu tallentaa. Puhelimen muisti voi olla täynnä.';return piirra()}navigator.storage?.persist?.().catch(()=>{});URL.revokeObjectURL(kOtos.url);kOtos=null;await kLataa();kViimPv();ui.kA=ui.kB=undefined;piirra(1)},
  async kPoista(d){if(ui.kP!==+d.v){ui.kP=+d.v;return piirra()}await kTee('readwrite',s=>s.delete(+d.v)).catch(()=>{});ui.kP=undefined;await kLataa();kViimPv();piirra()},
  async kKaikki(){if(!ui.kKaikki){ui.kKaikki=1;return piirra()}await kTee('readwrite',s=>s.clear()).catch(()=>{});ui.kKaikki=0;await kLataa();kViimPv();ui.kIlmo='Kuvat on poistettu.';piirra(1)},
  kMuist(){S.kuvaM=!S.kuvaM;piirra()},
  async kVie(){const a=await Promise.all(kk.map(x=>new Promise((ok,ei)=>{const f=new FileReader();f.onload=()=>ok({id:x.id,pvm:x.pvm,s:x.s,data:f.result});f.onerror=ei;f.readAsDataURL(x.blob)}))),u=URL.createObjectURL(new Blob([JSON.stringify({tyyppi:'kuntopolku-kuvat',v:1,kuvat:a})],{type:'application/json'})),e=document.createElement('a');e.href=u;e.download='kuntopolku_kuvat_'+tanaan()+'.json';document.body.append(e);e.click();e.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4);ui.kIlmo='Kuvatiedosto lähti latauksiin.';piirra()},
  lepoS(d){const id=d.i,k=treenissa&&S.kesken,x=k&&k.ls.find(y=>y.id===id),v0=x?x.lepo:S.lepot[id]??90,v=Math.min(LEPO_MAX,Math.max(LEPO_MIN,v0+ +d.v));if(!L(id))return;S.lepot[id]=v;ui.lepoAuki=1;if(x){if(k.lepo&&k.ls[k.i]===x)k.lepo=Math.max(Date.now()+1000,k.lepo+(v-v0)*1000);x.lepo=v}piirra()},
  async asenna(){const a=asenna;asenna=null;try{await a.prompt()}catch{}piirra()},
  lepoNol(d){ui.lepoAuki=1;delete S.lepot[d.i];const x=treenissa&&S.kesken?.ls.find(y=>y.id===d.i);if(x)x.lepo=x.lp0??x.lepo;piirra()},
  lisaaAuki(){ui={lisaaL:1,kotona:S.paikka==='koti'};piirra(1)},
  lisaaKiinni(){ui={};piirra(1)},
  lisaaKesken(d){const k=S.kesken,id=d.v,l=L(id);if(!k||!l||k.ls.some(x=>x.id===id)||k.ls.length>=LISAA_MAX)return;const t=toistoOletus(id),le=liikeXp(id)>=20?90:liikeXp(id)>=15?75:60;
    k.ls.splice(k.i+1,0,{a:id,id,s:k.kevyt||k.paluu?2:3,lo:t[0],hi:t[1],lepo:S.lepot[id]??le,lp0:le,lisa:false,lis:1});ui={};ilmo=l.nimi+' on seuraavana.';piirra(1)},
  omaLAuki(d){if(d.v==='uusi'&&Object.values(S.omatL).filter(x=>!x.pois).length>=OMIA_L)return;const x=S.omatL[d.v];ui.omaL=d.v;ui.y2=scrollY;ui.lom=x?{...x}:{nimi:(ui.haku||'').trim().slice(0,40),r:Object.hasOwn(LIHAS,ui.lihas||'')?LIHAS[ui.lihas][1][0]:'työntö',ty:'kg',sali:S.paikka==='sali',ohje:''};ui.lomV='';piirra(1)},
  omaLPeru(){ui.omaL=null;ui.varmaL=0;piirra(1)},
  omaLTy(d){ui.lom.ty=d.v;piirra()},
  omaLTall(){const f=ui.lom,n=f.nimi.trim();if(!n){ui.lomV='Kirjoita liikkeelle nimi.';return piirra()}const id0=ui.omaL;
    if(Object.keys(O.liikkeet).some(i=>i!==id0&&!L(i).pois&&L(i).nimi.toLocaleLowerCase('fi')===n.toLocaleLowerCase('fi'))){ui.lomV='Tämän niminen liike on jo kirjastossa.';return piirra()}
    const id=id0==='uusi'?'m'+(Math.max(0,...Object.keys(S.omatL).map(k=>+k.slice(1)))+1):id0;S.omatL[id]={nimi:n,r:f.r,ty:f.ty,sali:!!f.sali,ohje:(f.ohje||'').trim()};liitaOmat(S);ui.omaL=null;ui.haku='';ui.lihas='';
    if(ui.lisaaL)return T.lisaaKesken({v:id});if(ui.poimi){if(!omaTr(ui.poimi).ls.some(x=>x.l===id))T.poimi({v:id});return piirra(1)}ui.liike=id;ui.edLoki=null;ui.y=0;piirra(1)},
  omaLPoista(){const id=ui.omaL;if(!ui.varmaL){ui.varmaL=1;return piirra()}
    S.omat.forEach(t=>t.ls=t.ls.filter(x=>x.l!==id));for(const k of Object.keys(S.vaihdot))if(S.vaihdot[k]===id)delete S.vaihdot[k];delete S.lepot[id];
    if(S.logit.some(l=>l.sarjat?.[id])||S.kesken?.ls.some(x=>x.id===id))S.omatL[id].pois=true;else{delete S.omatL[id];delete S.muist[id]}ui={osa:'kirjasto'};piirra(1)},
  lepoP(){if(S.kesken?.lepo)S.kesken.lepo+=30000;lepo();tallenna()},
  lepoO(){if(S.kesken)S.kesken.lepo=null;piirra()},
  peruSarja(){const k=S.kesken;ui.kgV=null;ui.kgYli=0;k.sarjat[k.ls[k.i].id].pop();k.syote=null;k.lepo=null;piirra()},
  kaikkiV(){ui.kaikkiV=true;piirra()},
  seur(){const k=S.kesken;ui.kaikkiV=false;ui.lepoAuki=0;k.i++;k.syote=null;piirra(1)},
  lamOk(){S.kesken.lamOk=1;piirra(1)},
  aerMin(d){const k=S.kesken;k.aer=+d.v?{nimi:k.aer?.nimi||(EI_VERR.includes(tapa())?ohj().kunto.tavat[0]:tapa()),min:+d.v}:null;piirra()},
  aerLaji(d){const k=S.kesken;if(k.aer)k.aer.nimi=ohj().kunto.tavat[+d.v];piirra()},
  lop(d){const k=S.kesken;k.lopOhi=d.v!=='1';k.lop=d.v==='1'&&rastit('c_')>=Math.min(2,lopetus().length)?lopVuoro():0;if(k.lopOhi)k.aer=null;piirra(1)},
  edel(){const k=S.kesken;if(k.loppu){k.t0+=Date.now()-k.loppu;delete k.loppu;ui.tmin=undefined}if(k.i>=k.ls.length&&k.lop!==undefined){delete k.lop;return piirra(1)}k.i--;k.syote=null;piirra(1)},
  vaihda(d){const k=S.kesken,x=k.ls[k.i],a=x.a;ui.kaikkiV=false;if(k.oma);else if(d.v===a)delete S.vaihdot[a];else S.vaihdot[a]=d.v;
    if((L(d.v).tyyppi==='aika')!==(L(x.id).tyyppi==='aika'))[x.lo,x.hi]=L(d.v).tyyppi==='aika'?[20,45]:[8,12];x.id=d.v;x.lepo=S.lepot[d.v]??x.lp0??x.lepo;k.syote=null;piirra(1)},
  tallennaTreeni(){const m=saadaan('tmin');if(!m)return;if(!esim&&omaOsoite)navigator.storage?.persist?.().catch(()=>{});
    talletaTreeni(m);tyhjaUi();nakyma='tanaan';piirra(1)},
  siirraAuki(d){ui.siirra=ui.siirra===d.v?null:d.v;piirra()},
  siirra(d){S.siirrot[ma(tanaan())+'|'+ui.siirra]=+d.v;ui.siirra=null;piirra()},
  loki(d){nakyma='treenit';ui={suod:ui.suod,kpl:ui.kpl,loki:+d.v};piirra(1)},
  liike(d){if(!L(d.v))return;ui={...ui,liike:d.v,edLoki:ui.loki,loki:null,muokkaa:false,y:scrollY};piirra(1)},
  liikeToinen(d){if(L(d.v))ui.liike=d.v;piirra(1)},
  takaisin(){if(!ui.liike){ui={suod:ui.suod,kpl:ui.kpl};return piirra(1)}const y=ui.y||0;ui={...ui,loki:ui.edLoki,liike:null,edLoki:null};piirra();scrollTo(0,y)},
  treeniOsa(d){ui={osa:d.v};piirra(1)},
  lihas(d){ui.lihas=d.v;piirra()},
  omaUusi(d){if(!avattu('oma')||S.omat.length>=OMIA)return;const id='o'+(Math.max(0,...S.omat.map(t=>+t.id.slice(1)))+1),p=[...treenit(),...lisat()].find(t=>t.id===d.v);
    S.omat.push({id,nimi:p?(p.nimi+', oma').slice(0,30):'Oma treeni '+(S.omat.length+1),ls:p?p.liikkeet.slice(0,OMAN_LIIKKEET).map(x=>({l:x.l,s:x.s,t:toistoLista(x.l).find(y=>String(y)===String(x.t))||toistoOletus(x.l)})):[]});ui={osa:'omat',oma:id};piirra(1)},
  omaMuokkaa(d){nakyma='treenit';ui={osa:'omat',oma:d.v};piirra(1)},
  omaKiinni(){ui={osa:'omat'};piirra(1)},
  omaS(d){const x=omaTr(ui.oma).ls[+d.i];x.s=Math.min(6,Math.max(1,x.s+ +d.v));piirra()},
  omaT(d){const x=omaTr(ui.oma).ls[+d.i],a=toistoLista(x.l);x.t=a[(a.findIndex(y=>String(y)===String(x.t))+1)%a.length];piirra()},
  omaYlos(d){const a=omaTr(ui.oma).ls,i=+d.i;if(i>0)[a[i-1],a[i]]=[a[i],a[i-1]];piirra()},
  omaPois(d){omaTr(ui.oma).ls.splice(+d.v,1);piirra()},
  omaPoista(){if(!ui.varmaO){ui.varmaO=1;return piirra()}S.omat=S.omat.filter(t=>t.id!==ui.oma);for(const k of Object.keys(S.valinnat))if(S.valinnat[k]===ui.oma)delete S.valinnat[k];ilmo='';ui={osa:'omat'};piirra(1)},
  omaKayta(){const ws=ma(tanaan()),w=vk(),x=w>ohj().viikot?null:suunnitelma(ws,w).find(y=>y.tyyppi==='voima'&&!y.jousto&&!teht(ws,y.key));if(!x){ilmo='Tämän viikon voimatreenit on jo tehty. Valitse treeni ensi viikolla.';return piirra(1)}
    S.valinnat[ws+'|'+x.key]=ui.oma;ilmo='Seuraava treeni on nyt '+(omaTr(ui.oma).nimi.trim()||'Oma treeni')+'.';tyhjaUi();nakyma='tanaan';piirra(1)},
  poimiAuki(){ui={osa:'omat',oma:ui.oma,poimi:ui.oma,kotona:S.paikka==='koti'};piirra(1)},
  poimi(d){const a=omaTr(ui.poimi)?.ls;if(!a||!L(d.v))return;const i=a.findIndex(x=>x.l===d.v);if(i>=0)a.splice(i,1);else if(a.length<OMAN_LIIKKEET)a.push({l:d.v,s:3,t:toistoOletus(d.v)});piirra()},
  poimiOk(){ui={osa:'omat',oma:ui.oma};piirra(1)},
  suod(d){ui={suod:d.v};piirra()},
  lisaa(){ui.kpl=(ui.kpl||30)+30;piirra()},
  muokkaa(){ui.muokkaa=!ui.muokkaa;piirra()},
  poista(d){if(!ui.poista){ui.poista=true;return piirra()}S.logit.splice(+d.v,1);ui={suod:ui.suod};piirra(1)},
  painoLisaa(){const k=kentta('f_paino');if(!(k>=30&&k<=350)){ui.painoV='Kirjoita paino kiloina, esimerkiksi 82,5.';return piirra()}lisaaPaino(S,k);ui.painoV='';piirra()},
  tiedAuki(){ui.tied=1;piirra()},
  tiedTall(){const t=lueTiedot();if(t.virhe||t.ika<18){ui.tiedV=t.virhe||'Demo on tarkoitettu aikuisille.';return piirra()}S.tiedot={ika:t.ika,ikaPvm:tanaan(),pituus:t.pituus};if(t.paino&&t.paino!==paino())lisaaPaino(S,t.paino);ui.tied=0;ui.tiedV='';piirra()},
  tyyppi(d){S.treenaaja=d.v;piirra()},
  paikka(d){S.paikka=d.v;siivoa();piirra()},
  ohjAuki(d){ui.ohj=d.v;piirra();$('#ohjbox').scrollIntoView({block:'nearest'})},
  ohjKiinni(){ui.ohj=null;piirra()},
  uusiKierros(d){kierrosAlkaa(d.v);S.kesken=null;tyhjaUi();nakyma='tanaan';piirra(1)},
  krt(d){S.paivat=[...PAIVAT[d.v]];S.kunto=null;siivoa();piirra()},
  asPv(d){S.paivat=vaihdaPaiva(S.paivat,+d.v,S.paivat.length);siivoa();piirra()},
  aika(d){S.aika=+d.v;piirra()},
  kuntoKrt(d){S.kunto=+d.v;siivoa();piirra()},
  peruVaihto(d){delete S.vaihdot[d.v];piirra()},
  varmEi(){S.varmM=tanaan();piirra()},
  async kopioi(){const t=JSON.stringify(S);try{await navigator.clipboard.writeText(t);S.varm=tanaan();ui.vk='Kopioitu. Liitä se esimerkiksi muistiinpanoihin.';ui.vkTxt=null}catch{ui.vk=null;ui.vkTxt=t}piirra()},
  palauta(){let s=null;try{s=avaa(JSON.parse($('#pal').value))}catch{}if(!s){ui.vk='Kopio ei kelpaa. Mitään ei muutettu.';ui.palAuki=1;return piirra()}ennen=S;S={...s,kesken:null,piiri:null};tyhjaUi();ui.vk='Kirjaukset palautettu.';piirra()},
  palPeru(){if(ennen){S=ennen;ennen=null}tyhjaUi();ui.vk='Palautus peruttu.';piirra()},
  nollaa(){if(!ui.nollaa){ui.nollaa=1;return piirra()}muisti.del(PAL);palM=null;if(!esim){muisti.del(AVAIN);kTee('readwrite',s=>s.clear()).catch(()=>{})}S=null;esim=false;treenissa=false;tyhjaUi();T.alAlkuun()}
};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;aaniAuki();
  if(b.dataset.go){nakyma=b.dataset.go;ennen=null;tyhjaUi();return piirra(1)}
  const a=b.dataset.a;if(a&&Object.hasOwn(T,a))T[a](b.dataset)});
document.addEventListener('change',async e=>{
  const ra=e.target.dataset?.ra;if(ra&&S?.kesken){(S.kesken.rasti=S.kesken.rasti||{})[ra]=e.target.checked;return tallenna()}
  if(e.target.dataset?.pi){ui.pOk=e.target.checked;const b=$('[data-a=piiriAlku]');if(b)b.disabled=!ui.pOk;return}
  if(e.target.dataset?.ko){ui.kotona=e.target.checked;return piirra()}
  if(e.target.dataset?.al==='sair'&&al){al.sair=e.target.checked;return}
  const tg=e.target;
  if(tg.id==='kf'&&tg.files[0]){const u=URL.createObjectURL(tg.files[0]),im=new Image();im.src=u;try{await im.decode();const b=await kPienenna(im,im.naturalWidth,im.naturalHeight);if(ui.kuvat){kOtos={blob:b,url:URL.createObjectURL(b)};ui.kVika='';ui.kPv=tanaan()}}catch{ui.kVika='Kuvaa ei voitu avata. Kokeile toista kuvaa.'}URL.revokeObjectURL(u);return piirra(1)}
  if(tg.id==='kpal'&&tg.files[0]){let n=0;try{const o=JSON.parse(await tg.files[0].text());if(o.tyyppi!=='kuntopolku-kuvat')throw 0;for(const x of o.kuvat){if(!Number.isSafeInteger(x.id)||!PVM.test(x.pvm)||!KS[x.s]||typeof x.data!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.data)||x.data.length>6e6)continue;const b=Uint8Array.from(atob(x.data.slice(23)),c=>c.charCodeAt(0));await kTee('readwrite',s=>s.put({id:x.id,pvm:x.pvm,s:x.s,blob:new Blob([b],{type:'image/jpeg'})}));n++}ui.kIlmo=n+(n===1?' kuva palautettu.':' kuvaa palautettu.')}catch{ui.kIlmo=n?'Palautus keskeytyi. '+n+' kuvaa ehti mukaan.':'Tiedosto ei kelpaa. Mitään ei muutettu.'}await kLataa();kViimPv();return piirra()}
  if(tg.id!=='palf')return;const f=e.target.files[0];if(f&&f.size<2e7){const t=await f.text();if($('#pal')){$('#pal').value=t;T.palauta()}}});
document.addEventListener('input',e=>{
  if(e.target.id==='f_liuku'){$('.kvert').style.setProperty('--x',e.target.value+'%');return}
  if(e.target.dataset?.kv){ui[e.target.dataset.kv]=e.target.value;return piirra()}
  if(e.target.dataset?.ruf){const b=e.target;ui.ruF[b.dataset.ruf]=b.checked;if(b.dataset.ruf==='ok')$('[data-a=ruTall]').disabled=!b.checked;return}
  if(e.target.dataset?.ruk){const o=ruV(ui.ruW?plus(ma(tanaan()),7):ma(tanaan()));if(e.target.checked)o.k[e.target.dataset.ruk]=1;else delete o.k[e.target.dataset.ruk];return piirra()}
  if(e.target.dataset?.lo){ui.lom[e.target.dataset.lo]=e.target.value;return}
  if(e.target.dataset?.los){ui.lom.sali=e.target.checked;return}
  if(e.target.id==='f_palaute'){palLue().t=e.target.value.slice(0,1000);palTalla();return}
  if(e.target.id==='f_haku'){ui.haku=e.target.value.slice(0,40);$('#kirj').innerHTML=kirjLista();return}
  if(e.target.id==='f_omanimi'){const t=omaTr(ui.oma);if(t)t.nimi=e.target.value.slice(0,30);return tallenna()}
  if(Object.hasOwn(RAJA,e.target.id))return muistaSyote(e.target.id);
  const mu=e.target.dataset.mu;if(mu&&L(mu)){const v=e.target.value.slice(0,80);if(v.trim())S.muist[mu]=v;else delete S.muist[mu];return tallenna()}
  const m=e.target.dataset.m;if(m){const[id,i,k]=m.split('|'),v=parseFloat(e.target.value.replace(',','.')),x=S.logit[ui.loki]?.sarjat[id]?.[+i];if(x&&Number.isFinite(v)&&v>=(k==='t'?1:0)&&v<=600){x[k]=k==='t'?Math.round(v):v;tallenna()}}
});

// ---------- esimerkki: kokenut, 4-jakoinen, viikko 4
function esimerkki(){
  const ws=ma(tanaan()),t=vp(tanaan()),s={...uusi(),treenaaja:'kokenut',ohjelma:'jako4',aika:60,vaikeus:'vaikea',paivat:[0,1,3,4],alku:plus(ws,-21),tiedot:{ika:36,ikaPvm:tanaan(),pituus:180}},ed=S;S=s;
  s.painot=[-21,-14,-7,0].map((d,i)=>({pvm:plus(ws,d),kg:84-i*.4}));
  for(let j=-7;j<5;j++){const m=plus(ws,-7*(4-j)),w=j>0?j:j+8;s.viikot[m]={w,s:4}; // edellinen kierros mukana, jotta Oma treeni (level 10) ja kuntopiiri (level 12) ovat auki
    for(const x of suunnitelma(m,w)){if(j===4&&x.paiva>=t)continue;const l={pvm:plus(m,x.paiva),ws:m,key:x.key,tyyppi:x.tyyppi,nimi:x.tyyppi==='voima'?x.treeni.nimi:'Reipas kävely',min:x.tyyppi==='voima'?56+w%4:28+w,kevyt:false};
      if(x.tyyppi==='voima')l.sarjat=Object.fromEntries(koosta(x.treeni,w,false,60,false).map(y=>{const z=L(y.id);return[y.id,Array.from({length:y.s},(_,i)=>z.tyyppi==='kg'?{kg:Math.max(z.alku,z.alku*2+Math.floor((j-1)/2)*z.askel),t:Math.max(y.lo,y.hi-1-i)}:{t:y.hi-8+w})]}));
      s.logit.push(l)}}
  paivitaPalkinnot();s.nahty=nytL();s.tausta='tunturi';s.saavN=[];s.painop='vatsa';S=ed;return s;
}

(async()=>{
  try{O=await lataaOhjelma()}catch(e){app.innerHTML='<div class="pad"><h1>Kuntopolku</h1><p>Ohjelmia ei saatu ladattua. Tarkista verkkoyhteys ja avaa sivu uudelleen.</p></div>';return}
  try{const s=JSON.parse(muisti.get(AVAIN));if(s){S=avaa(s);if(!S){muisti.set(AVAIN+'_rikki',JSON.stringify(s));ilmo='Vanhoja tietoja ei voitu avata. Ne on säilytetty laitteessa.'}}}catch{}
  if(S?.kesken&&!(Array.isArray(S.kesken.ls)&&S.kesken.ls.every(x=>L(x.id)&&L(x.a)))){S.kesken=null;ilmo='Ohjelma muuttui, joten keskeneräinen treeni suljettiin.'}
  treenissa=!!S?.kesken&&!S.kesken.seis; // tauolla oleva treeni jatkuu napista, jotta kello lähtee oikein
  if(!S)al=uusiAl();
  piirra();
  lataaRuoat().then(()=>{if(S&&!treenissa&&!S.piiri&&['tanaan','viikko'].includes(nakyma)&&!document.activeElement?.matches('input,select,textarea'))piirra()});
  let pv=tanaan();document.addEventListener('visibilitychange',()=>{valvo();if(document.hidden)return;if(S?.piiri)return piirra();if(tanaan()!==pv){pv=tanaan();if(!treenissa){tyhjaUi();return piirra()}}if(treenissa)lepo()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(ui.kuvat&&!kValinta){kSammuta();ui={};piirra(1)}}else if(kValinta)setTimeout(()=>{kValinta=false},3000)});
  document.addEventListener('click',e=>{if(e.target.matches?.('#kf,#kpal'))kValinta=true},true); // puhelimen kuvanvalitsin piilottaa sivun hetkeksi // kuvat piiloon, kun sovelluksesta poistutaan
  if('serviceWorker'in navigator&&/\.github\.io$|^localhost$/.test(location.hostname))navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(r=>r.active.postMessage('tayta')).catch(()=>{});
})();
}
