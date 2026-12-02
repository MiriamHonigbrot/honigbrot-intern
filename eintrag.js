/* Gemeinsamer Speicher für Eintragungen (Temperaturen, Reinigung, Unterweisung, Einarbeitung).
   Live: Funktionen ein_add / ein_list in der Datenbank (nur Einfügen, Serverzeit, PIN). Siehe sql/eintragungen.sql.
   Probebetrieb: solange es die Funktionen noch nicht gibt oder keine PIN da ist, bleiben die Eintragungen nur im Browser
   dieses Geräts (localStorage) und zählen nicht. Das steht als Hinweis oben auf jeder Seite. */
(function(){
  var SB_URL="https://gplfhfsgzgiiloovxhxt.supabase.co",SB_KEY="sb_publishable_PwagJflxVbbEJJjmGmO0hg_2yoF4VP9";
  var PROBE_KEY="hb-ein-probe";
  var HB=window.HB=window.HB||{};
  function pin(){try{return localStorage.getItem("hb-pin")||"";}catch(e){return "";}}
  function wer(){try{return (localStorage.getItem("hb-who")||"").trim();}catch(e){return "";}}
  function rpc(fn,body){
    return fetch(SB_URL+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:SB_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)})
      .then(function(r){return r.json().then(function(j){return {status:r.status,json:j};});});
  }
  function isoTag(d){d=d||new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
  function probeLaden(){try{return JSON.parse(localStorage.getItem(PROBE_KEY)||"[]");}catch(e){return [];}}
  function probeSpeichern(l){try{localStorage.setItem(PROBE_KEY,JSON.stringify(l));}catch(e){}}

  var S=HB.store={modus:"probe",grund:"",bereit:null};
  /* Prüft einmal, ob Live möglich ist. Ohne PIN wird die Datenbank gar nicht erst angefragt. */
  S.init=function(){
    if(S.bereit)return S.bereit;
    S.bereit=new Promise(function(ok){
      if(!pin()){S.grund="Keine PIN: bitte auf der Startseite eingeben. Probebetrieb.";return ok(S.modus);}
      var heute=isoTag();
      rpc("ein_list",{p_pin:pin(),p_von:heute,p_bis:heute,p_typ:null}).then(function(r){
        if(r.json&&r.json.ok){S.modus="live";S.grund="";}
        else if(r.json&&(r.json.err==="pin"||r.json.err==="gesperrt")){S.grund=r.json.err==="gesperrt"?"Zu viele Fehlversuche. Probebetrieb.":"Die PIN stimmt nicht. Probebetrieb.";}
        else{S.grund="Die Datenbank-Funktionen fehlen noch. Probebetrieb.";}
        ok(S.modus);
      }).catch(function(){S.grund="Kein Netz. Probebetrieb.";ok(S.modus);});
    });
    return S.bereit;
  };
  S.add=function(typ,ref,daten){
    var w=wer();
    if(w.length<2)return Promise.reject(new Error("Bitte oben deinen Namen eintragen."));
    daten=daten||{};
    if(S.modus==="live"){
      return rpc("ein_add",{p_pin:pin(),p_typ:typ,p_ref:ref,p_wer:w,p_daten:daten}).then(function(r){
        if(r.json&&r.json.ok)return {id:r.json.id,zeit:r.json.zeit,tag:r.json.tag,typ:typ,ref:ref,wer:w,daten:daten};
        throw new Error("Nicht gespeichert ("+((r.json&&r.json.err)||r.status)+")");
      });
    }
    var l=probeLaden(),e={id:Date.now()+Math.random(),zeit:new Date().toISOString(),tag:isoTag(),typ:typ,ref:ref,wer:w,daten:daten};
    l.push(e);probeSpeichern(l);return Promise.resolve(e);
  };
  S.list=function(von,bis,typ){
    if(S.modus==="live"){
      return rpc("ein_list",{p_pin:pin(),p_von:von,p_bis:bis,p_typ:typ||null}).then(function(r){
        if(r.json&&r.json.ok)return r.json.docs;throw new Error("Nicht lesbar");
      });
    }
    return Promise.resolve(probeLaden().filter(function(e){return e.tag>=von&&e.tag<=bis&&(!typ||e.typ===typ);}));
  };
  S.probeLeeren=function(){probeSpeichern([]);};

  /* Hilfen */
  HB.iso=isoTag;
  HB.plus=function(iso,n){var t=iso.split("-"),d=new Date(+t[0],+t[1]-1,+t[2]+n);return isoTag(d);};
  HB.datum=function(iso){var t=iso.split("-"),d=new Date(+t[0],+t[1]-1,+t[2]);return d.toLocaleDateString("de-DE",{weekday:"short",day:"numeric",month:"numeric"});};
  HB.uhr=function(z){var d=new Date(z);return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");};
  HB.esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});};
  HB.wer=wer;
  HB.kw=function(iso){var t=iso.split("-"),d=new Date(Date.UTC(+t[0],+t[1]-1,+t[2]));var n=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-n);var j=new Date(Date.UTC(d.getUTCFullYear(),0,1));return d.getUTCFullYear()+"-W"+String(Math.ceil(((d-j)/864e5+1)/7)).padStart(2,"0");};
  HB.monat=function(iso){return iso.slice(0,7);};
  HB.periode=function(rhythmus,iso){return rhythmus==="taeglich"?iso:rhythmus==="woechentlich"?HB.kw(iso):HB.monat(iso);};
  /* Name-Feld oben: dieselbe Ablage wie auf der Startseite */
  HB.namensfeld=function(id){
    var f=document.getElementById(id);if(!f)return;
    try{f.value=localStorage.getItem("hb-who")||"";}catch(e){}
    f.addEventListener("change",function(){try{localStorage.setItem("hb-who",f.value.trim());}catch(e){}});
  };
})();
