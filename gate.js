/* Honigbrot intern: Vorschaltseite. Ohne Vorname und PIN ist nichts zu sehen.
   Die PIN wird gegen die Datenbank geprüft (ein_list) und dann im Gerät gemerkt (hb-pin), der Name ebenso (hb-who).
   Beides gilt für die ganze App, auch für Bestellen und Rezepte. */
(function(){
  var SB_URL="https://gplfhfsgzgiiloovxhxt.supabase.co",SB_KEY="sb_publishable_PwagJflxVbbEJJjmGmO0hg_2yoF4VP9";
  function lies(k){try{return localStorage.getItem(k)||"";}catch(e){return "";}}
  if(lies("hb-pin")&&lies("hb-who"))return;

  var css=document.createElement("style");
  css.textContent=".hb-gate{position:fixed;inset:0;z-index:99999;background:#2e4c25;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;font-family:Quicksand,system-ui,-apple-system,'Segoe UI',sans-serif}"+
    ".hb-gate form{width:100%;max-width:380px;background:#fffdf8;color:#24301f;border-radius:20px;padding:24px 22px;box-shadow:0 10px 40px rgba(0,0,0,.3)}"+
    ".hb-gate h1{margin:0 0 4px;font-size:1.5rem;letter-spacing:.14em;text-transform:uppercase;color:#2e4c25;font-family:'Cormorant Garamond',Georgia,serif}"+
    ".hb-gate p{margin:0 0 14px;color:#6a6f5f;font-size:.95rem}"+
    ".hb-gate label{display:block;font-weight:700;margin:12px 0 4px;font-size:.92rem}"+
    ".hb-gate input{width:100%;font:inherit;font-size:1.1rem;padding:12px 14px;border:1.5px solid #e4dccb;border-radius:12px;background:#fff;color:#24301f;box-sizing:border-box}"+
    ".hb-gate input:focus{outline:3px solid #cca168;outline-offset:1px}"+
    ".hb-gate button{margin-top:18px;width:100%;font:inherit;font-weight:700;font-size:1.05rem;background:#2e4c25;color:#f7f1e1;border:0;border-radius:14px;padding:14px;cursor:pointer}"+
    ".hb-gate button[disabled]{opacity:.6}"+
    ".hb-gate .meld{min-height:1.3em;margin:10px 0 0;color:#a63d09;font-size:.92rem}"+
    ".hb-gate .notruf{display:block;margin-top:14px;text-align:center;font-weight:700;color:#a63d09;text-decoration:none}";
  document.head.appendChild(css);

  var g=document.createElement("div");
  g.className="hb-gate";g.setAttribute("role","dialog");g.setAttribute("aria-modal","true");g.setAttribute("aria-label","Anmeldung");
  g.innerHTML='<form id="hb-gate-form" autocomplete="off"><h1>Honigbrot</h1><p>Intern · fürs Team. Bitte einmal anmelden, dann bleibt das Handy angemeldet.</p>'+
    '<label for="hb-gate-name">Dein Vorname</label><input id="hb-gate-name" autocomplete="given-name" maxlength="40" required>'+
    '<label for="hb-gate-pin">PIN (von Miriam)</label><input id="hb-gate-pin" inputmode="numeric" autocomplete="off" type="password" maxlength="20" required>'+
    '<p class="meld" id="hb-gate-meld" role="status" aria-live="polite"></p>'+
    '<button type="submit" id="hb-gate-knopf">Weiter</button>'+
    '<a class="notruf" href="tel:112">Notfall? 112 anrufen</a></form>';

  function einhaengen(){
    document.body.appendChild(g);
    document.documentElement.style.overflow="hidden";
    var n=document.getElementById("hb-gate-name");n.value=lies("hb-who");
    (n.value?document.getElementById("hb-gate-pin"):n).focus();
    document.getElementById("hb-gate-form").addEventListener("submit",senden);
  }
  function senden(ev){
    ev.preventDefault();
    var name=document.getElementById("hb-gate-name").value.trim(),pin=document.getElementById("hb-gate-pin").value.trim();
    var m=document.getElementById("hb-gate-meld"),k=document.getElementById("hb-gate-knopf");
    if(name.length<2){m.textContent="Bitte deinen Vornamen eintragen.";return;}
    if(!pin){m.textContent="Bitte die PIN eintragen.";return;}
    k.disabled=true;m.style.color="#6a6f5f";m.textContent="Wird geprüft …";
    var heute=new Date().toISOString().slice(0,10);
    fetch(SB_URL+"/rest/v1/rpc/ein_list",{method:"POST",headers:{apikey:SB_KEY,"Content-Type":"application/json"},body:JSON.stringify({p_pin:pin,p_von:heute,p_bis:heute,p_typ:"ruhetag"})})
      .then(function(r){return r.json();}).then(function(res){
        k.disabled=false;m.style.color="#a63d09";
        if(res&&res.ok){
          try{localStorage.setItem("hb-pin",pin);localStorage.setItem("hb-who",name);}catch(e){}
          document.documentElement.style.overflow="";
          g.remove();
          if(window.hbGateFertig)window.hbGateFertig();
          location.reload();
        }else if(res&&res.err==="gesperrt"){m.textContent="Zu viele Fehlversuche. Bitte ein paar Minuten warten.";}
        else if(res&&res.err==="pin"){m.textContent="Die PIN stimmt nicht.";}
        else{m.textContent="Das hat gerade nicht geklappt. Bitte noch einmal versuchen.";}
      }).catch(function(){k.disabled=false;m.style.color="#a63d09";m.textContent="Kein Netz. Zum ersten Anmelden wird Internet gebraucht.";});
  }
  if(document.body)einhaengen();else document.addEventListener("DOMContentLoaded",einhaengen);
})();
