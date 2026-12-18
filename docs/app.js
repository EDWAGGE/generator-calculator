(function(){
"use strict";
// ---- assumptions (all shown on the page under "Where the numbers come from") ----
var A={
  litresPerKwh:0.7,       // small generator, partial load
  sunHours:4, losses:0.22,// Lagos, cable/heat/inverter losses
  nightShare:0.6,         // share of daily energy used after dark
  batteryUsable:0.9,      // lithium depth of discharge
  panelPerW:280,          // naira per watt
  batteryPerKwh:50000,    // 9.6kWh lithium = 480,000
  inverterPerKva:150000,  // 5kVA ~ 750,000
  inverterMin:200000, batteryMinKwh:2.4,
  installShare:0.15, installMin:100000,
  generatorShareKept:0.10 // generator still covers 10%
};
// sizes: [small, standard, big] as [description, watts]. Standard values follow SolarDecide (Nigeria, 2026);
// small and big are our own typical ranges. People can type their own watts too.
var APPLIANCES=[
 {id:"fan",name:"Fan",n:2,sz:[["Table fan",40],["Standing fan",60],["Ceiling fan",75]]},
 {id:"tv",name:"TV",n:1,sz:[["Small LED TV",60],["Medium LED TV",100],["Big LED TV",150]]},
 {id:"fridge",name:"Fridge",n:1,sz:[["Single door",100],["Standard",150],["Double door",250]]},
 {id:"freezer",name:"Deep freezer",n:0,sz:[["Small chest",100],["200 litre chest",150],["Big or upright",250]]},
 {id:"lights",name:"Light bulbs",n:6,sz:[["5 W LED",5],["9 W LED",9],["18 W or old bulb",18]]},
 {id:"charge",name:"Phones and laptop charging",n:1,sz:[["Phones only",20],["Phone and laptop",40],["Laptop and more",65]]},
 {id:"pump",name:"Water pump",n:0,sz:[["0.5 HP",400],["1 HP",750],["1.5 HP",1100]]},
 {id:"ac",name:"Air conditioner",n:0,sz:[["0.75 HP",700],["1 HP",900],["1.5 HP",1200]]},
 {id:"heavy",name:"Iron, kettle or microwave",n:0,sz:[["Small iron",1000],["Kettle or iron",1500],["Microwave oven",1200]]}
];
var PLACEMENTS=[
 {id:"far",name:"Outside, far from the house",desc:"6 m or more from any window, door or vent",lv:"ok"},
 {id:"near",name:"Outside, but close to a window or door",desc:"Less than 6 m away",lv:"warn"},
 {id:"covered",name:"Under a porch, in a passage or on a balcony",desc:"Covered or half-open space",lv:"bad"},
 {id:"inside",name:"Inside a room, kitchen, store or garage",desc:"Indoors, even with the door open",lv:"bad"}
];
var state={placement:"far",counts:{},size:{},watts:{}};
APPLIANCES.forEach(function(a){state.counts[a.id]=a.n;state.size[a.id]=1;state.watts[a.id]=a.sz[1][1];});
var $=function(id){return document.getElementById(id);};
var N=new Intl.NumberFormat("en-NG");
function naira(x){return "₦"+N.format(Math.round(x));}
function nairaShort(x){
  if(x>=1e6)return "₦"+(x/1e6).toFixed(x>=1e7?0:2).replace(/\.?0+$/,"")+"m";
  return naira(x);
}
function num(s){return parseFloat(String(s).replace(/[^0-9.]/g,""))||0;}
function fmtInput(el){var v=num(el.value);el.value=v?N.format(v):"";}

// ---- build UI ----
var ul=$("appliances");
var SIZES=["Small","Standard","Big"];
APPLIANCES.forEach(function(a){
  var li=document.createElement("li");li.id="li-"+a.id;
  li.innerHTML='<div class="row1"><span class="name">'+a.name+'<small id="d-'+a.id+'"></small></span>'+
    '<span class="stepper"><button type="button" aria-label="Fewer '+a.name+'" data-d="-1" data-id="'+a.id+'">−</button>'+
    '<output id="n-'+a.id+'">'+a.n+'</output>'+
    '<button type="button" aria-label="More '+a.name+'" data-d="1" data-id="'+a.id+'">+</button></span></div>'+
    '<div class="spec"><span class="sizes" role="radiogroup" aria-label="'+a.name+' size">'+
    SIZES.map(function(z,i){return '<button type="button" role="radio" class="size" data-id="'+a.id+'" data-i="'+i+'" aria-checked="'+(i===1)+'">'+z+'</button>';}).join("")+
    '</span><label class="watt"><input inputmode="numeric" id="w-'+a.id+'" data-id="'+a.id+'" value="'+a.sz[1][1]+'" aria-label="Watts for '+a.name+'"><span>W</span></label></div>';
  ul.appendChild(li);
  $("d-"+a.id).textContent=a.sz[1][0];
});
var tip=document.createElement("p");tip.className="fine";
tip.textContent="Not sure? Pick a size. Know the exact watts? Tap the number and type it. It is on the sticker at the back of the appliance.";
ul.parentNode.insertBefore(tip,ul.nextSibling);
ul.addEventListener("click",function(e){
  var z=e.target.closest(".size");
  if(z){var id=z.dataset.id,i=+z.dataset.i,a=APPLIANCES.filter(function(x){return x.id===id;})[0];
    state.size[id]=i;state.watts[id]=a.sz[i][1];$("w-"+id).value=a.sz[i][1];$("d-"+id).textContent=a.sz[i][0];
    [].forEach.call(z.parentNode.children,function(c){c.setAttribute("aria-checked",c===z);});calc();return;}
  var b=e.target.closest(".stepper button");if(!b)return;
  var id=b.dataset.id,d=+b.dataset.d,max=id==="lights"?30:10;
  state.counts[id]=Math.max(0,Math.min(max,state.counts[id]+d));
  $("n-"+id).textContent=state.counts[id];calc();
});
ul.addEventListener("input",function(e){
  var w=e.target.closest(".watt input");if(!w)return;
  var id=w.dataset.id,v=Math.max(0,Math.min(5000,num(w.value)));state.watts[id]=v;
  [].forEach.call(w.closest(".spec").querySelectorAll(".size"),function(c){c.setAttribute("aria-checked","false");});
  $("d-"+id).textContent="Your own number";calc();
});
var pl=$("placement");
PLACEMENTS.forEach(function(p){
  var b=document.createElement("button");b.type="button";b.className="choice";b.setAttribute("role","radio");
  b.dataset.id=p.id;b.setAttribute("aria-checked",p.id===state.placement);
  b.innerHTML="<b>"+p.name+"</b><span>"+p.desc+"</span>";pl.appendChild(b);
});
pl.addEventListener("click",function(e){
  var b=e.target.closest(".choice");if(!b)return;state.placement=b.dataset.id;
  [].forEach.call(pl.children,function(c){c.setAttribute("aria-checked",c===b);});calc();
});
// ---- petrol price by state, from prices.json (refreshed daily by a GitHub Action) ----
var STATES=["Abia","Abuja","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
var PRICES=null,priceEdited=false;
var st=$("state");
STATES.forEach(function(n){var o=document.createElement("option");o.value=o.textContent=n;if(n==="Lagos")o.selected=true;st.appendChild(o);});
function fmtDate(iso){var d=new Date(iso+"T12:00:00");return isNaN(d)?iso:d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});}
function applyState(){
  priceEdited=false;if(!PRICES)return;
  var name=st.value,v=PRICES.states[name],vals=Object.keys(PRICES.states).map(function(k){return PRICES.states[k];}),h;
  if(!v){v=Math.round(vals.reduce(function(a,b){return a+b;},0)/vals.length/5)*5;
    h="No NNPC price reported for "+name+" yet. Showing the average of "+vals.length+" states, as of "+fmtDate(PRICES.price_date)+". Change it to what you pay.";}
  else h="NNPC pump price for "+name+", reported "+fmtDate(PRICES.price_date)+" (checked "+fmtDate(PRICES.checked)+"). Not a live station price. Change it to what you pay.";
  $("price").value=N.format(v);$("price-hint").textContent=h;calc();
}
st.addEventListener("change",applyState);
fetch("prices.json",{cache:"no-cache"}).then(function(r){return r.json();}).then(function(j){PRICES=j;if(!priceEdited)applyState();}).catch(function(){});
["spend","price"].forEach(function(id){
  $(id).addEventListener("input",function(){if(id==="price"){priceEdited=true;$("price-hint").textContent="You set this price.";}});
  $(id).addEventListener("input",calc);
  $(id).addEventListener("blur",function(){fmtInput(this);});
});
$("period").addEventListener("change",calc);
$("sleeping").addEventListener("change",calc);

// ---- smooth number changes ----
var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function tween(el,to,fmt){
  var from=el._v||0;el._v=to;cancelAnimationFrame(el._raf);
  if(reduce||from===to){el.textContent=fmt(to);return;}
  var t0=performance.now(),d=380;
  (function step(t){var k=Math.min(1,(t-t0)/d);k=1-Math.pow(1-k,3);
    el.textContent=fmt(from+(to-from)*k);if(k<1)el._raf=requestAnimationFrame(step);})(t0);
}
// ---- light / dark switch ----
(function(){
  var b=$("theme"),root=document.documentElement;
  function sync(){var d=root.dataset.theme==="dark";b.setAttribute("aria-label",d?"Switch to light mode":"Switch to dark mode");}
  b.addEventListener("click",function(){
    var n=root.dataset.theme==="dark"?"light":"dark";root.dataset.theme=n;
    try{localStorage.setItem("theme",n);}catch(e){}sync();
  });
  sync();
})();

// ---- calculation ----
var R={};
function calc(){
  var spend=num($("spend").value),price=num($("price").value)||1149,per=$("period").value;
  var perMonth=per==="week"?spend*52/12:per==="day"?spend*365/12:spend;
  var litresMonth=perMonth/price,kwhDay=litresMonth*12/365/A.litresPerKwh;
  var peakW=APPLIANCES.reduce(function(s,a){return s+state.watts[a.id]*state.counts[a.id];},0);
  // solar sizing
  var kwp=kwhDay/(A.sunHours*(1-A.losses));
  var panels=Math.max(kwhDay>0?1:0,Math.ceil(kwp*1000/400));
  var panelCost=panels*400*A.panelPerW;
  var battKwh=Math.max(A.batteryMinKwh,kwhDay*A.nightShare/A.batteryUsable);
  var battCost=battKwh*A.batteryPerKwh;
  var kvaNeeded=Math.max(peakW,500)/800,sizes=[1,1.5,2.5,3.5,5,7.5,10,15];
  var kva=sizes.find(function(s){return s>=kvaNeeded;})||sizes[sizes.length-1];
  var invCost=Math.max(A.inverterMin,kva*A.inverterPerKva);
  var equip=panelCost+battCost+invCost;
  var install=Math.max(A.installMin,equip*A.installShare);
  var total=perMonth>0?equip+install:0;
  var monthlySave=perMonth*(1-A.generatorShareKept);
  var payback=monthlySave>0?total/monthlySave:0;
  var save5=monthlySave*60-total;
  R={perMonth:perMonth,year:perMonth*12,five:perMonth*60,litres:litresMonth,
     perKwh:kwhDay>0?perMonth/(kwhDay*365/12):0,kwhDay:kwhDay,
     total:total,panels:panels,kwp:panels*0.4,battKwh:battKwh,kva:kva,
     panelCost:panelCost,battCost:battCost,invCost:invCost,install:install,payback:payback,save5:save5};
  tween($("r-month"),R.perMonth,naira);
  $("st-month").textContent=naira(R.perMonth);
  $("r-year").textContent=naira(R.year);
  $("r-five").textContent=nairaShort(R.five);
  $("r-litres").textContent=N.format(Math.round(R.litres))+" litres";
  $("r-kwh").textContent=naira(R.perKwh)+" per kWh";
  tween($("s-cost"),total,function(v){return v?nairaShort(v):"₦0";});
  $("s-panels").textContent=panels+" × 400 W · "+naira(panelCost);
  $("s-battery").textContent=battKwh.toFixed(1)+" kWh · "+naira(battCost);
  $("s-inverter").textContent=kva+" kVA · "+naira(invCost);
  $("s-install").textContent=naira(install);
  $("s-save5").textContent=total?naira(Math.max(0,R.save5)):"₦0";
  $("s-payback").innerHTML=total?(payback<=60?"It pays for itself in about <b>"+Math.max(1,Math.round(payback))+" months</b>.":"It would take over five years to pay for itself."):"Enter your petrol spend to see this.";
  risk();
}
function risk(){
  var p=PLACEMENTS.filter(function(x){return x.id===state.placement;})[0];
  var sleep=$("sleeping").checked,bad=p.lv==="bad";
  var el=$("risk"),lv=$("risk-level"),tx=$("risk-text"),tips=$("risk-tips");
  var level=p.lv;if(p.lv==="warn"&&sleep)level="bad";
  el.className="card risk lv-"+level;
  var title={far:"Lower risk",near:sleep?"Dangerous":"Risky",covered:"Dangerous",inside:"This can kill"}[p.id];
  lv.textContent=title;
  tx.textContent={
   far:"Distance is the best protection you have. Fumes can still drift in if the wind blows towards the house, so keep the exhaust pointing away.",
   near:"Fumes enter through windows and doors, even ones that look closed. Move the generator at least 6 m away from every opening.",
   covered:"A porch, passage or balcony traps exhaust. The gas builds up and drifts into the rooms. Move it out into the open.",
   inside:"Running a generator indoors fills the room with carbon monoxide within minutes. Do not do this, even for a short time."}[p.id];
  var t=[];
  if(sleep)t.push("Never leave it running while people sleep. Carbon monoxide gives no smell and no warning, and sleeping people do not wake up.");
  if(p.lv!=="ok")t.push("Place it in the open, at least 6 m (20 ft) from windows, doors and vents.");
  t.push("Buy a battery-powered carbon monoxide alarm and put it in the room where people sleep.");
  t.push("Headache, dizziness, nausea or confusion while it runs: get everyone into fresh air and call for help.");
  tips.innerHTML=t.map(function(x){return "<li>"+x+"</li>";}).join("");
  R.riskTitle=title;R.riskLevel=level;
}

// ---- chart from the death list ----
(function(){
  var d=window.FUME_DEATHS;if(!d)return;
  var max=d.by_state[0].deaths,total=d.by_state.reduce(function(s,r){return s+r.deaths;},0);
  $("chart").innerHTML=d.by_state.map(function(r){
    var nd=r.state==="Place not given";
    return '<div class="bar"><span>'+r.state+'</span><i class="'+(nd?"nd":"")+'" style="width:'+(r.deaths/max*100)+'%"></i><b>'+r.deaths+'</b></div>';
  }).join("");
  $("chart-note").textContent=total+" deaths in "+d.incidents+" incidents. This is only what we found in news reports, so it is a minimum.";
})();

// ---- share card ----
function card(){
  var c=document.createElement("canvas");c.width=1080;c.height=1350;var x=c.getContext("2d");
  x.fillStyle="#eaf4ff";x.fillRect(0,0,1080,1350);
  x.fillStyle="#0b1f4b";x.font="600 34px system-ui,sans-serif";x.fillText("Generator check",70,110);
  x.fillStyle="#51618a";x.font="500 44px Inter,system-ui,sans-serif";x.fillText("My generator costs me about",70,260);
  x.fillStyle="#0b1f4b";x.font="600 150px Inter,system-ui,sans-serif";x.fillText(naira(R.perMonth),70,420);
  x.fillStyle="#51618a";x.font="500 44px system-ui,sans-serif";x.fillText("a month, "+naira(R.year)+" a year",70,490);
  x.fillStyle="#0a7a58";x.fillRect(70,580,940,6);
  x.fillStyle="#0b1f4b";x.font="600 46px Inter,system-ui,sans-serif";x.fillText("Solar could replace it for",70,690);
  x.fillStyle="#0a7a58";x.font="600 120px Inter,system-ui,sans-serif";x.fillText(nairaShort(R.total),70,820);
  x.fillStyle="#0b1f4b";x.font="500 44px system-ui,sans-serif";
  x.fillText(R.payback&&R.payback<=60?"and pays for itself in about "+Math.max(1,Math.round(R.payback))+" months":"",70,890);
  var bad=R.riskLevel==="bad";
  x.fillStyle=bad?"#ffe1e4":R.riskLevel==="warn"?"#fff0c9":"#d9f7ec";x.fillRect(70,970,940,190);
  x.fillStyle=bad?"#d11f33":R.riskLevel==="warn"?"#8a5a00":"#0a7a58";x.font="600 54px Inter,system-ui,sans-serif";
  x.fillText("Generator placement: "+R.riskTitle,100,1060);
  x.fillStyle="#0b1f4b";x.font="500 34px system-ui,sans-serif";
  x.fillText(bad?"Fumes can kill. Keep it 6 m outside.":"Keep it 6 m from windows and doors.",100,1115);
  x.fillStyle="#51618a";x.font="500 30px system-ui,sans-serif";
  x.fillText("Check yours: "+location.host+location.pathname.replace(/index\.html$/,""),70,1270);
  return c;
}
$("share").addEventListener("click",function(){
  var url=location.href.split("#")[0];
  var text="My generator costs me about "+naira(R.perMonth)+" a month. Check yours: "+url;
  card().toBlob(function(b){
    var f=new File([b],"generator-check.png",{type:"image/png"});
    if(navigator.canShare&&navigator.canShare({files:[f]})){
      navigator.share({files:[f],text:text}).catch(function(){});
    }else{
      var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="generator-check.png";a.click();
      window.open("https://wa.me/?text="+encodeURIComponent(text),"_blank");
    }
  });
});

// ---- lead ----
var dlg=$("lead");
$("quote").addEventListener("click",function(){
  $("lead-note").textContent=window.LEAD_WHATSAPP?"":"Demo mode: no WhatsApp number is connected yet, so nothing is sent.";
  dlg.showModal();
});
$("lead-form").addEventListener("submit",function(e){
  var v=e.submitter&&e.submitter.value;if(v==="cancel")return;
  e.preventDefault();
  if(!window.LEAD_WHATSAPP||!this.reportValidity())return;
  var f=new FormData(this);
  var msg="Solar quote request\nName: "+f.get("name")+"\nPhone: "+f.get("phone")+"\nArea: "+f.get("area")+
   "\nGenerator spend: "+naira(R.perMonth)+" a month\nSystem: "+R.panels+" x 400W panels, "+R.battKwh.toFixed(1)+" kWh battery, "+R.kva+" kVA inverter (est. "+naira(R.total)+")";
  window.open("https://wa.me/"+window.LEAD_WHATSAPP+"?text="+encodeURIComponent(msg),"_blank");
  dlg.close();
});

fmtInput($("spend"));fmtInput($("price"));calc();
})();
(function(){var s=document.getElementById("sticky"),r=document.getElementById("r-top");
 if(!("IntersectionObserver" in window))return;
 new IntersectionObserver(function(e){s.classList.toggle("hide",e[0].isIntersecting);}).observe(r);})();
