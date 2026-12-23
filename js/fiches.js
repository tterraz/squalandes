// Fiches et dessins schematiques des especes du Miocene.
// Dessins schématiques paramétriques des dents (SVG, hors ligne)
export const DRAW = (function(){
  var EN = "#C98C4E", EN2 = "#A86A33", RO = "#E8D3AE", ST = "#3E2A18";
  function f(n){ return Math.round(n*10)/10; }
  function q(p0,c,p1,t){ var a=1-t; return [a*a*p0[0]+2*a*t*c[0]+t*t*p1[0], a*a*p0[1]+2*a*t*c[1]+t*t*p1[1]]; }
  // échantillonne une courbe quadratique ; amp>0 => crénelures en zigzag vers l'extérieur
  function edge(p0,c,p1,amp,n,sign,from,to){
    var pts=[], N=n||28; from=from||0; to=to===undefined?1:to;
    for(var i=0;i<=N;i++){
      var t=i/N, p=q(p0,c,p1,t);
      if(amp && i%2===1 && t>=from && t<=to){
        var p2=q(p0,c,p1,Math.min(1,t+0.01)), dx=p2[0]-p[0], dy=p2[1]-p[1], L=Math.hypot(dx,dy)||1;
        p=[p[0]+sign*(-dy/L)*amp, p[1]+sign*(dx/L)*amp];
      }
      pts.push(p);
    }
    return pts;
  }
  function poly(pts){ return pts.map(function(p,i){return (i?"L":"M")+f(p[0])+" "+f(p[1]);}).join(" "); }
  function path(d,fill,extra){ return '<path d="'+d+'" fill="'+fill+'" stroke="'+ST+'" stroke-width="1.4" stroke-linejoin="round" '+(extra||'')+'/>'; }
  function line(x1,y1,x2,y2,w,c){ return '<line x1="'+f(x1)+'" y1="'+f(y1)+'" x2="'+f(x2)+'" y2="'+f(y2)+'" stroke="'+(c||ST)+'" stroke-width="'+(w||0.8)+'" stroke-linecap="round"/>'; }
  function label(x,y,t){ return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="10" fill="#5A4C3E" font-family="sans-serif">'+t+'</text>'; }

  // denticules : largeur occupee de chaque cote de la couronne ; dessous, la racine descend en pente douce (PENTE)
  var PENTE=0.2;
  function portee(n,s){ return n?0.5+s*1.25*(n>1?1.65:1):0; }
  function root(cx,by,w,type,cs,den){
    var R={U:{ext:w*0.22+4+cs,depth:44,notch:24,flare:7},V:{ext:w*0.3+6+cs,depth:40,notch:26,flare:14},
           plat:{ext:w*0.1+3,depth:14,notch:5,flare:1},massif:{ext:w*0.16+4+cs,depth:36,notch:13,flare:3},
           large:{ext:w*0.07+3+cs,depth:30,notch:12,flare:2}}[type||"U"];
    if(den) R.ext=Math.max(R.ext,den+8);
    var x0=cx-w/2-R.ext, tipx=x0-R.flare, ins=cx-Math.max(5,w*0.14);
    var X=function(x){return 2*cx-x;};
    var xd=cx-w/2-den, yd=by+den*PENTE, xq=den?Math.min(xd-1,x0+R.flare):cx-w/2-R.ext*0.7, yq=den?yd+(xd-xq)*PENTE:by+1;   // x0+flare : flanc de la racine sans angle
    var d="M"+f(cx-w/2+3)+" "+by+(den?" L"+f(cx-w/2)+" "+by+" L"+f(xd)+" "+f(yd):"")+
      " Q"+f(xq)+" "+f(yq)+" "+f(x0)+" "+f(by+R.depth*0.4)+
      " Q"+f(tipx)+" "+f(by+R.depth*0.75)+" "+f(tipx+3)+" "+f(by+R.depth)+
      " Q"+f(tipx+9)+" "+f(by+R.depth+5)+" "+f(tipx+14)+" "+f(by+R.depth-3)+
      " Q"+f(ins)+" "+f(by+R.notch+8)+" "+f(cx)+" "+f(by+R.notch)+
      " Q"+f(X(ins))+" "+f(by+R.notch+8)+" "+f(X(tipx+14))+" "+f(by+R.depth-3)+
      " Q"+f(X(tipx+9))+" "+f(by+R.depth+5)+" "+f(X(tipx+3))+" "+f(by+R.depth)+
      " Q"+f(X(tipx))+" "+f(by+R.depth*0.75)+" "+f(X(x0))+" "+f(by+R.depth*0.4)+
      " Q"+f(X(xq))+" "+f(yq)+" "+(den?f(X(xd))+" "+f(yd)+" L"+f(cx+w/2)+" "+by+" L":"")+f(cx+w/2-3)+" "+by+" Z";
    return path(d,RO);
  }
  function cusplets(cx,by,w,n,s,serr){
    var o="", side;
    for(side=-1;side<=1;side+=2){
      var bx=cx+side*(w/2);
      for(var k=0;k<n;k++){
        var sz=s*(k?0.65:1), x1=bx+side*(k?s*1.25:0)+side*0.5, x2=x1+side*sz*1.25;
        var y1=by+Math.abs(x1-bx)*PENTE, y2=by+Math.abs(x2-bx)*PENTE;
        var ap=[ (x1+x2)/2+side*sz*0.15, y1-sz*1.7 ];
        var pts=[[x1,y1]].concat(edge([x1,y1],[(x1+ap[0])/2,y1-sz],ap,serr?0.7:0,8,-side)).concat(edge(ap,[(x2+ap[0])/2,y2-sz*0.5],[x2,y2],serr?0.7:0,8,-side));
        o+=path(poly(pts)+" Z",EN);
      }
    }
    return o;
  }
  // vue linguale d'une dent « classique »
  function face(d,cx,by){
    var h=d.h, w=d.w, tilt=d.tilt||0, amp=[0,0.9,1.9][d.serr||0];
    var L=[cx-w/2,by], R=[cx+w/2,by], T=[cx+tilt,by-h];
    var conc=d.conc!==undefined?d.conc:(w<36?0.12:0.05);
    var cL=[ (L[0]+T[0])/2 + w*conc, (L[1]+T[1])/2 + h*0.1 ];
    var cR=[ (R[0]+T[0])/2 - w*conc, (R[1]+T[1])/2 + h*0.1 ];
    var o=root(cx,by,w,d.root,(d.cus?d.cs||6:0)*1.4,portee(d.cus,d.cs||6));
    if(d.cus) o+=cusplets(cx,by,w,d.cus,d.cs||6,d.serr);
    var left=edge(L,cL,T,amp,34,1,0,d.tipSmooth?0.7:1), right=edge(T,cR,R,amp,34,1,d.tipSmooth?0.3:0,1);
    o+=path(poly(left.concat(right))+" Z",EN);
    if(d.collet) o+=path("M"+f(L[0]+3)+" "+by+" L"+f(cx)+" "+f(by-h*0.13)+" L"+f(R[0]-3)+" "+by+" Z",EN2,'stroke-width="0.8"');
    if(d.stri){
      var n=d.stri>1?9:7, fr=d.stri>1?0.55:0.3;
      for(var i=1;i<n;i++){
        var t=i/n, x=L[0]+(R[0]-L[0])*t, inset=Math.abs(t-0.5)*2;
        var y2=by-h*fr*(1-inset*0.6);
        o+=line(x+(T[0]-x)*0.08, by-2, x+(T[0]-x)*(fr*0.9), y2, 0.7);
      }
    }
    o+=line(cx,by+4,cx,by+(d.root==="plat"?8:16),0.8,"#8A6A45");
    return o;
  }
  function profile(d,px,by){
    var h=d.h, t=Math.max(9,Math.min(22,d.w*(d.thick||0.32))), s=d.sig||0, b=d.bend||0;
    // racine renflee a gauche (face linguale) : la couronne penche du meme cote, face labiale bombee
    var tip=[px-s*13-b*5, by-h];
    var dd="M"+f(px+t/2)+" "+by+
      " C"+f(px+t/2+s)+" "+f(by-h*0.35)+" "+f(px+t/2-s*3-b*2)+" "+f(by-h*0.68)+" "+f(tip[0])+" "+f(tip[1])+
      " C"+f(tip[0]+t*0.1+s*2)+" "+f(by-h*0.72)+" "+f(px-t*0.12)+" "+f(by-h*0.3)+" "+f(px-t/2)+" "+by+" Z";
    var pr=d.root==="plat"?0.3:(d.root==="massif"?1.3:1), dep=d.root==="plat"?14:34;
    var r="M"+f(px+t/2)+" "+by+" L"+f(px+t/2+1)+" "+f(by+dep)+" Q"+f(px)+" "+f(by+dep+6)+" "+f(px-t/2-9*pr)+" "+f(by+dep*0.6)+
      " Q"+f(px-t/2-13*pr)+" "+f(by+6)+" "+f(px-t/2)+" "+by+" Z";
    return path(r,RO)+path(dd,EN);
  }
  function lame(d,cx,by){
    var h=d.h,w=d.w,amp=[0,0.9,1.9][d.serr||0];
    var L=[cx-w/2,by], T=[cx+w*0.12,by-h], N=[cx+w*0.2,by-h*0.3], R=[cx+w/2,by];
    var o=root(cx,by,w,"plat",0,0);
    var p=edge(L,[cx-w*0.2,by-h*0.85],T,amp,30,1,0,d.tipSmooth?0.75:1)
      .concat(edge(T,[cx+w*0.14,by-h*0.6],N,d.hemi?amp:amp*0.8,14,1,d.tipSmooth?0.45:0,1))
      .concat(edge(N,[cx+w*0.36,by-h*0.24],R,amp*(d.hemi?1:1.3),14,1));
    o+=path(poly(p)+" Z",EN);
    return o;
  }
  function lameProfile(d,px,by){
    var h=d.h;
    return path("M"+(px+5)+" "+by+" L"+(px+6)+" "+(by+12)+" Q"+px+" "+(by+16)+" "+(px-9)+" "+(by+9)+" L"+(px-6)+" "+by+" Z",RO)+
      path("M"+(px+5)+" "+by+" C"+(px+4)+" "+(by-h*0.5)+" "+(px+2)+" "+(by-h*0.8)+" "+(px+1)+" "+(by-h)+" C"+(px-2)+" "+(by-h*0.7)+" "+(px-6)+" "+(by-h*0.3)+" "+(px-6)+" "+by+" Z",EN);
  }
  function peigne(d){
    var by=92, x0=22, o=path("M"+x0+" "+by+" L216 "+by+" L214 "+(by+24)+" Q120 "+(by+30)+" "+(x0+2)+" "+(by+24)+" Z",RO);
    var hs=[44,34,27,21,15,10], x=x0+8, p=[[x0,by]];
    hs.forEach(function(hh,i){
      var bw=i?28:40, tip=[x+bw*0.62,by-hh];
      p=p.concat(edge([x,by],[x+bw*0.25,by-hh*0.6],tip,i?0:0.9,i?6:18,1)).concat(edge(tip,[x+bw*0.8,by-hh*0.4],[x+bw,by-2],0,6,1));
      x+=bw;
    });
    p.push([216,by]);
    return path(poly(p)+" Z",EN)+label(120,152,"Vue de face (dent inférieure)");
  }
  function hybo(){
    var cx=120, by=100, o=path("M60 "+by+" L180 "+by+" L176 "+(by+20)+" Q120 "+(by+26)+" 64 "+(by+20)+" Z",RO);
    for(var k=0;k<14;k++) o+='<circle cx="'+(70+k*7.5)+'" cy="'+(by+11+(k%2)*4)+'" r="1.1" fill="#8A6A45"/>';
    var cusps=[[120,58,26],[91,20,15],[149,20,15],[71,12,11],[169,12,11]];
    cusps.forEach(function(c){
      var p=[[c[0]-c[2]/2,by],[c[0],by-c[1]],[c[0]+c[2]/2,by]];
      o+=path("M"+p[0][0]+" "+by+" Q"+(c[0]-c[2]*0.15)+" "+(by-c[1]*0.5)+" "+c[0]+" "+(by-c[1])+" Q"+(c[0]+c[2]*0.15)+" "+(by-c[1]*0.5)+" "+p[2][0]+" "+by+" Z",EN);
      for(var i=1;i<4;i++){ var xx=c[0]-c[2]/2+c[2]*i/4; o+=line(xx,by-1,c[0]+(xx-c[0])*0.25,by-c[1]*0.75,0.7); }
    });
    return o+label(120,152,"Vue de face : stries sur toutes les pointes");
  }
  function pave(){
    var o='<rect x="62" y="36" width="116" height="80" rx="16" fill="'+EN+'" stroke="'+ST+'" stroke-width="1.4"/>';
    o+='<ellipse cx="120" cy="76" rx="40" ry="28" fill="'+EN2+'" stroke="'+ST+'" stroke-width="1"/>';
    for(var i=0;i<6;i++){ var y=56+i*8; o+='<path d="M86 '+y+' Q120 '+(y-6)+' 154 '+y+'" fill="none" stroke="'+ST+'" stroke-width="1.1"/>'; }
    for(var k=0;k<22;k++){ var a=k/22*Math.PI*2; o+='<circle cx="'+f(120+Math.cos(a)*50)+'" cy="'+f(76+Math.sin(a)*34)+'" r="1.2" fill="'+ST+'"/>'; }
    return o+label(120,140,"Vue du dessus : crêtes transversales");
  }
  function raie(){
    var o="";
    for(var r=0;r<6;r++){ var y=30+r*16;
      o+=path("M72 "+(y+7)+" L80 "+y+" L160 "+y+" L168 "+(y+7)+" L160 "+(y+14)+" L80 "+(y+14)+" Z",EN);
      [52,188].forEach(function(xc){ o+=path("M"+(xc-9)+" "+(y+7)+" L"+(xc-5)+" "+y+" L"+(xc+5)+" "+y+" L"+(xc+9)+" "+(y+7)+" L"+(xc+5)+" "+(y+14)+" L"+(xc-5)+" "+(y+14)+" Z",EN); });
    }
    return o+label(120,140,"Plaque dentaire, vue du dessus");
  }
  function squatina(){
    var cx=70, by=88, o="";
    o+=path("M"+(cx-36)+" "+by+" Q"+(cx-40)+" "+(by+14)+" "+(cx-20)+" "+(by+16)+" L"+(cx+20)+" "+(by+16)+" Q"+(cx+40)+" "+(by+14)+" "+(cx+36)+" "+by+" Z",RO);
    o+=path("M"+(cx-30)+" "+by+" Q"+(cx-8)+" "+(by-6)+" "+cx+" "+(by-34)+" Q"+(cx+8)+" "+(by-6)+" "+(cx+30)+" "+by+" Q"+(cx+8)+" "+(by+4)+" "+(cx+6)+" "+(by+22)+" L"+(cx-6)+" "+(by+22)+" Q"+(cx-8)+" "+(by+4)+" "+(cx-30)+" "+by+" Z",EN);
    o+=label(cx,150,"Face labiale (tablier)");
    o+=path("M190 "+by+" L214 "+by+" L212 "+(by+12)+" L186 "+(by+12)+" Z",RO)+path("M188 "+by+" Q196 "+(by-10)+" 200 "+(by-32)+" Q204 "+(by-12)+" 216 "+by+" Z",EN);
    return o+label(200,150,"Profil");
  }
  // requin-nourrice : pointe centrale, petites pointes de chaque cote, tablier labial
  function nourrice(){
    var cx=70, by=92, o=path("M"+(cx-44)+" "+by+" Q"+(cx-48)+" "+(by+16)+" "+(cx-26)+" "+(by+20)+" L"+(cx+26)+" "+(by+20)+" Q"+(cx+48)+" "+(by+16)+" "+(cx+44)+" "+by+" Z",RO);
    var P=[[-48,0],[-43,-14],[-37,-6],[-31,-24],[-25,-13],[-19,-34],[-13,-22],[0,-52],[13,-22],[19,-34],[25,-13],[31,-24],[37,-6],[43,-14],[48,0]].map(function(p){return [cx+p[0],by+p[1]];});
    o+=path(poly(P)+" Q"+(cx+20)+" "+(by+6)+" "+(cx+10)+" "+(by+25)+" L"+(cx-10)+" "+(by+25)+" Q"+(cx-20)+" "+(by+6)+" "+(cx-48)+" "+by+" Z",EN)+label(cx,150,"Face labiale (tablier)");
    o+=path("M186 "+by+" L212 "+by+" L208 "+(by+18)+" L182 "+(by+18)+" Z",RO)+path("M184 "+by+" Q190 "+(by-24)+" 192 "+(by-48)+" Q202 "+(by-22)+" 216 "+(by+20)+" Q206 "+(by+12)+" 206 "+by+" Z",EN);
    return o+label(200,150,"Profil");
  }
  // poisson-scie : dent du rostre, sans couronne ni racine ; coupe avec le sillon du bord arriere
  function rostre(){
    var o=path("M44 128 Q48 66 74 18 Q94 66 92 128 Q68 136 44 128 Z",RO), k;
    o+=path("M84 126 Q86 76 77 34",'none','stroke-width="0.9"');
    for(k=0;k<3;k++) o+=line(54+k*9,124,63+k*5,74-k*6,0.7,"#8A6A45");
    o+=label(70,152,"Vue de dessus")+path("M170 84 Q176 70 198 72 L216 77 Q206 84 216 91 L198 96 Q176 98 170 84 Z",RO);
    return o+label(194,152,"Coupe");
  }
  function svg(inner,lbl){
    return '<svg viewBox="0 0 240 176" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+lbl+'">'+inner+'</svg>';
  }
  return function(sp){
    var d=sp.d, inner;
    if(d.type==="peigne") inner=peigne(d);
    else if(d.type==="hybo") inner=hybo(d);
    else if(d.type==="pave") inner=pave(d);
    else if(d.type==="raie") inner=raie(d);
    else if(d.type==="squatina") inner=squatina(d);
    else if(d.type==="nourrice") inner=nourrice();
    else if(d.type==="rostre") inner=rostre();
    else if(d.type==="lame") inner=lame(d,70,110)+lameProfile(d,196,110)+label(70,172,"Face")+label(196,172,"Profil");
    else inner=face(d,70,108)+profile(d,196,108)+label(70,172,"Face linguale")+label(196,172,"Profil");
    return svg(inner,"Dessin schématique de "+sp.nom);
  };
})();

const DP = {
 acutissima:{h:82,w:24,cus:1,cs:6,stri:1,root:"U",sig:1},
 araloselachus:{h:74,w:34,cus:1,cs:8,root:"U",sig:0.6,thick:0.4,conc:0.16},
 odontaspis:{h:72,w:27,cus:2,cs:6,root:"U",sig:0.7},
 mitsukurina:{h:84,w:19,cus:0,stri:2,root:"U",sig:1.6,bend:1},
 striatolamia:{h:82,w:24,cus:1,cs:6,stri:2,root:"U",sig:1},
 scapanorhynchus:{h:88,w:19,cus:0,stri:2,root:"U",sig:1.3,bend:0.6},
 isurus:{h:78,w:30,cus:0,root:"U",sig:0.9,conc:0.18},
 hastalis:{h:70,w:56,cus:0,root:"large",sig:0.2,thick:0.2},
 carcharodon:{h:64,w:60,serr:2,root:"large",sig:0.1,thick:0.22},
 megalodon:{h:72,w:68,serr:1,collet:1,root:"large",sig:0,thick:0.26},
 chubutensis:{h:70,w:60,serr:1,collet:1,cus:1,cs:7,root:"large",sig:0,thick:0.26},
 obliquus:{h:70,w:50,cus:1,cs:11,root:"massif",sig:0.2,thick:0.36},
 cretolamna:{h:56,w:46,cus:1,cs:10,root:"U",sig:0.2,thick:0.3},
 cretoxyrhina:{h:68,w:50,root:"large",sig:0.3,thick:0.3},
 parotodus:{h:62,w:52,root:"massif",sig:0.4,thick:0.45},
 hemipristis:{type:"lame",h:62,w:56,serr:2,tipSmooth:1,hemi:1},
 galeocerdo:{type:"lame",h:50,w:66,serr:1},
 carcharhinus:{h:52,w:58,serr:1,root:"plat",sig:0,thick:0.2,tilt:5},
 squalicorax:{type:"lame",h:48,w:62,serr:1},
 alopias:{h:44,w:40,tilt:10,root:"V",sig:0.2,thick:0.3},
 hexanchides:{type:"peigne"},
 hybodus:{type:"hybo"},
 sphenodus:{h:86,w:22,root:"massif",sig:0.5,thick:0.5},
 squatina:{type:"squatina"},
 ginglymostoma:{type:"nourrice"},
 pristis:{type:"rostre"},
 ptychodus:{type:"pave"},
 raies:{type:"raie"}
};

// auteur : celui de l'espece, entre parentheses si elle a change de genre depuis ; genre : auteur du ou des genres, pour les entrees sans nom d'espece.
// preuve : [niveau, lieux, source] ; landes, aquitaine (Gironde, Pyrenees-Atlantiques) ou non (pas citee en Aquitaine dans les articles consultes) ; detail dans ESPECES_LANDES.md (hors depot).
// Ginglymostoma et Pristis : absents du classement par photo (TAXONS de donnees.js).
// Dates d'Agassiz : celles des planches quand elles ont paru avant le texte de 1843 (Cahuzac et al. 2007).
export const SP = [
 {id:"acutissima", nom:"Carcharias acutissima", com:"Requin-taureau fossile", auteur:"(Agassiz, 1843)", forme:["aiguille"], bords:["lisse"], den:["une"], ling:["striee"], taille:["s","m"],
  crit:["Couronne fine et élancée, profil en S","Une paire de petits denticules pointus","Fines stries sur la base de la face linguale","Racine haute en U, protubérance linguale"],
  conf:["Araloselachus cuspidatus : face linguale lisse, couronne plus robuste","Mitsukurina lineata : pas de denticules, stries plus hautes"],
  ou:"Très courante dans les faluns miocènes d'Aquitaine, de Touraine et d'Anjou.", taille_txt:"1 à 3,5 cm",
  preuve:["landes","Villeneuve-de-Marsan, Dax, Clermont, Bastennes, Mimbaste, Saugnac","Priem 1912, 1914, sous le nom Odontaspis contortidens"]},
 {id:"araloselachus", nom:"Araloselachus cuspidatus", com:"Grand requin-taureau", auteur:"(Agassiz, 1843)", forme:["aiguille","triangle"], bords:["lisse"], den:["une"], ling:["lisse"], taille:["s","m"],
  crit:["Couronne robuste, plus large que chez C. acutissima","Faces lisses, sans stries","Une paire de denticules trapus","Grande taille pour un requin-taureau"],
  conf:["Carcharias acutissima : face linguale striée","Cosmopolitodus hastalis : pas de denticules, couronne plate"],
  ou:"Oligocène et Miocène, surtout dans le Bassin aquitain.", taille_txt:"2 à 5 cm",
  preuve:["landes","Villeneuve-de-Marsan, Mont-de-Marsan, Narrosse, Sort, Clermont","Priem 1912, 1914, sous le nom Odontaspis cuspidata"]},
 {id:"odontaspis", nom:"Odontaspis sp.", com:"Requin féroce", genre:"Agassiz, 1838", forme:["aiguille"], bords:["lisse"], den:["plusieurs"], ling:["lisse"], taille:["s","m"],
  crit:["Couronne fine et pointue","Deux paires de denticules ou plus","Faces lisses"],
  conf:["Requins-taureaux (Carcharias) : en général une seule paire de denticules"],
  ou:"Oligocène à Pliocène, moins courant que les Carcharias.", taille_txt:"1 à 3 cm",
  preuve:["aquitaine","Mérignac (Gironde), Orthez (Pyrénées-Atlantiques)","Priem 1914"]},
 {id:"mitsukurina", nom:"Mitsukurina lineata", com:"Requin-lutin fossile", auteur:"(Probst, 1879)", forme:["aiguille"], bords:["lisse"], den:["aucun"], ling:["striee"], taille:["s"],
  crit:["Couronne très fine, en crochet de profil","Aucun denticule (ou minuscules)","Plis linguaux forts, montant haut sur la couronne"],
  conf:["Carcharias acutissima : denticules présents, stries basses","Scapanorhynchus (Crétacé) : très proche, autre époque"],
  ou:"Miocène européen ; rare dans les gisements.", taille_txt:"1 à 2,5 cm",
  preuve:["non","Citée dans le Vaucluse (Mazan), dans des dépôts de mer profonde","Vialle et al. 2011"]},
 {id:"isurus", nom:"Isurus sp.", com:"Mako", genre:"Rafinesque, 1810", forme:["aiguille","triangle"], bords:["lisse"], den:["aucun"], ling:["lisse"], taille:["s","m"],
  crit:["Pas de denticules latéraux","Faces lisses, face labiale plate","Pointe légèrement retournée vers l'extérieur (antérieures)","Racine en U plus massive que chez les requins-taureaux"],
  conf:["Requins-taureaux : denticules (parfois cassés : regarder les coins de la base)","Cosmopolitodus hastalis : couronne plus large et plate"],
  ou:"Oligocène à actuel ; fréquent au Miocène.", taille_txt:"1 à 5 cm",
  preuve:["landes","Villeneuve-de-Marsan, Mont-de-Marsan, Mimbaste, Saugnac, Sort","Priem 1912, 1914, sous le nom Oxyrhina desori"]},
 {id:"hastalis", nom:"Cosmopolitodus hastalis", com:"Mako géant (aussi Carcharodon hastalis)", auteur:"(Agassiz, 1838)", forme:["triangle"], bords:["lisse"], den:["aucun"], ling:["lisse"], taille:["s","m","l"],
  crit:["Couronne large, triangulaire et plate","Bords lisses, sans denticules","Face labiale très plate"],
  conf:["Isurus : couronne plus étroite","Carcharodon carcharias : bords crénelés"],
  ou:"Miocène et Pliocène, assez courant dans les faluns.", taille_txt:"2 à 7 cm",
  preuve:["landes","Castelnau-Chalosse, Clermont, Bastennes, Mimbaste, Sort","Cahuzac et al. 2007 ; Priem 1912, 1914"]},
 {id:"megalodon", nom:"Otodus megalodon", com:"Mégalodon", auteur:"(Agassiz, 1835)", forme:["triangle"], bords:["fin"], den:["aucun"], ling:["lisse"], taille:["m","l"],
  crit:["Très grand triangle épais","Crénelures fines et régulières","Collet (bande en chevron) entre couronne et racine côté lingual","Adultes sans denticules"],
  conf:["Otodus chubutensis : denticules latéraux crénelés","Carcharodon carcharias : crénelures grossières, pas de collet"],
  ou:"Miocène moyen à Pliocène ; rare et recherché.", taille_txt:"5 à 18 cm",
  preuve:["landes","Gaillères, Narrosse, Sort, Clermont, Bastennes","Cahuzac et al. 2007 ; Priem 1912, 1914"]},
 {id:"chubutensis", nom:"Otodus chubutensis", com:"Ancêtre du mégalodon", auteur:"(Ameghino, 1901)", forme:["triangle"], bords:["fin"], den:["une"], ling:["lisse"], taille:["m","l"],
  crit:["Grand triangle à crénelures fines","Petits denticules latéraux, souvent crénelés eux aussi","Collet lingual comme le mégalodon"],
  conf:["Otodus megalodon : pas de denticules chez l'adulte"],
  ou:"Miocène inférieur et moyen.", taille_txt:"4 à 10 cm",
  preuve:["non","Peut-être sous un nom ancien : grandes dents à denticules citées à Dax, La Réole et Saint-Médard-en-Jalles","Priem 1912, 1914, sous les noms Carcharodon angustidens et C. polygyrus"]},
 {id:"parotodus", nom:"Parotodus benedenii", com:"Requin à fausse dent de mako", auteur:"(Le Hon, 1871)", forme:["triangle"], bords:["lisse"], den:["aucun"], ling:["lisse"], taille:["m","l"],
  crit:["Couronne triangulaire et lisse","Racine très épaisse et bombée côté lingual"],
  conf:["Cosmopolitodus hastalis : racine plus fine"],
  ou:"Miocène et Pliocène ; rare.", taille_txt:"3 à 7 cm",
  preuve:["non","Absente des articles consultés","Priem 1912, 1914 ; Cahuzac et al. 2007 ; Vialle et al. 2011"]},
 {id:"hemipristis", nom:"Hemipristis serra", com:"Requin à dents en scie", auteur:"Agassiz, 1835", forme:["lame","aiguille"], bords:["gros","lisse"], den:["aucun","plusieurs"], ling:["lisse"], taille:["s","m"],
  crit:["Dents supérieures courbées, à grosses dents de scie","Pointe souvent lisse","Dents inférieures fines, à bords lisses et petites pointes à la base"],
  conf:["Galeocerdo : crénelures plus fines, encoche nette"],
  ou:"Miocène, courant dans les faluns.", taille_txt:"1 à 4 cm",
  preuve:["landes","Saint-Jean-de-Marsacq ; aussi en Gironde","Priem 1914 ; Cahuzac et al. 2007"]},
 {id:"galeocerdo", nom:"Galeocerdo aduncus", com:"Requin-tigre fossile", auteur:"Agassiz, 1843", forme:["lame"], bords:["fin","gros"], den:["aucun"], ling:["lisse"], taille:["s"],
  crit:["Dent large, oblique, avec une encoche marquée","Talon arrière crénelé plus grossièrement","Racine basse et large"],
  conf:["Hemipristis serra : pointe lisse, dentelure plus irrégulière","Squalicorax (Crétacé) : forme voisine"],
  ou:"Oligocène et Miocène (à l'Éocène, formes voisines : Galeocerdo latidens, Physogaleus).", taille_txt:"1 à 2,5 cm",
  preuve:["landes","Villeneuve-de-Marsan, Dax, Heugas, Clermont","Priem 1912"]},
 {id:"carcharhinus", nom:"Carcharhinus sp.", com:"Requin gris, requin-bouledogue", genre:"Blainville, 1816", forme:["triangle","aiguille"], bords:["fin","lisse"], den:["aucun"], ling:["lisse"], taille:["s"],
  crit:["Supérieures : triangle large, finement crénelé","Inférieures : pointe étroite, souvent lisse","Racine basse, sillon central"],
  conf:["Negaprion (requin citron) : dents du bas presque identiques, présence dans les Landes non confirmée","Galeocerdo : encoche marquée","Carcharodon : plus grand et plus épais"],
  ou:"Miocène et Pliocène.", taille_txt:"1 à 2,5 cm",
  preuve:["landes","Clermont, Baudignan, Saint-Paul-lès-Dax","Priem 1914, sous le nom Carcharias (Aprionodon)"]},
 {id:"alopias", nom:"Alopias sp.", com:"Requin-renard", genre:"Rafinesque, 1810", forme:["triangle","lame"], bords:["lisse"], den:["aucun"], ling:["lisse"], taille:["xs","s"],
  crit:["Petite dent triangulaire, souvent inclinée","Bords lisses","Racine à échancrure profonde"],
  conf:["Isurus juvéniles : couronne plus élancée"],
  ou:"Miocène et Pliocène.", taille_txt:"0,5 à 1,5 cm",
  preuve:["non","Citée dans le Vaucluse (Mazan, Cabrières-d'Aigues)","Vialle et al. 2011"]},
 {id:"hexanchides", nom:"Notorynchus, Hexanchus", com:"Requins-vaches (Hexanchidés)", genre:"Notorynchus : Ayres, 1855 ; Hexanchus : Rafinesque, 1810", forme:["peigne"], bords:["lisse","fin"], den:["plusieurs"], ling:["lisse"], taille:["xs","s"],
  crit:["Dents en peigne : plusieurs pointes alignées","Bord avant parfois finement crénelé","Racine longue et plate"],
  conf:["Hybodontes : pointes striées, époque plus ancienne"],
  ou:"Paléogène à actuel ; Notorynchus primigenius est courant au Miocène.", taille_txt:"0,5 à 2,5 cm",
  preuve:["landes","Notorynchus primigenius : Saugnac, Saint-Paul-lès-Dax","Priem 1912, 1914, sous le nom Notidanus primigenius"]},
 {id:"squatina", nom:"Squatina sp.", com:"Ange de mer", genre:"Duméril, 1806", forme:["aiguille"], bords:["lisse"], den:["aucun"], ling:["lisse"], taille:["xs"],
  crit:["Très petite pointe sur une base large","Prolongement en « tablier » côté labial","Racine plate"],
  conf:["Petites dents de requins-taureaux : racine en U, sans tablier"],
  ou:"Du Crétacé à l'actuel ; à chercher au tamis.", taille_txt:"moins de 1 cm",
  preuve:["aquitaine","Salles (Gironde), Orthez (Pyrénées-Atlantiques)","Priem 1914"]},
 {id:"ginglymostoma", nom:"Ginglymostoma delfortriei", com:"Requin-nourrice fossile", auteur:"Daimeries, 1889", forme:["peigne","triangle"], bords:["lisse"], den:["plusieurs"], ling:["lisse"], taille:["xs","s"],
  crit:["Petite dent large, de contour triangulaire","Pointe centrale et plusieurs petites pointes de chaque côté","Large « tablier » côté labial, qui dépasse sur la racine","Racine en V vue de dessous"],
  conf:["Squatina : une seule pointe, base sans petites pointes","Hemipristis serra : dent plus haute, courbée, sans tablier"],
  ou:"Miocène d'Aquitaine, de l'Hérault et du bassin du Rhône.", taille_txt:"0,5 à 1,5 cm",
  preuve:["aquitaine","Décrite de Léognan ; Saucats, Cestas (Gironde)","Cahuzac et al. 2007 ; Priem 1914"]},
 {id:"pristis", nom:"Pristis aquitanicus", com:"Poisson-scie (dents du rostre)", auteur:"Delfortrie, 1872", forme:["aiguille"], bords:["lisse"], den:["aucun"], ling:[], taille:["s","m","l"],
  crit:["Longue pointe aplatie, un peu arquée vers l'arrière","Bord arrière plus large, creusé d'un sillon","Faces souvent striées dans la longueur","Ni racine distincte, ni couronne émaillée"],
  conf:["Aiguillons de raies : bords à petites dents de scie","Dents de requins : couronne brillante et racine mate"],
  ou:"Miocène d'Aquitaine ; le genre est aussi cité dans le Vaucluse. C'est une raie, pas un requin.", taille_txt:"1 à 9 cm (genre)",
  preuve:["aquitaine","Décrite de Léognan ; Pessac (Gironde)","Cahuzac et al. 2007 ; Priem 1912"]},
 {id:"raies", nom:"Myliobatis, Aetobatus", com:"Raies-aigles (plaques dentaires)", genre:"Myliobatis : Cuvier, 1816 ; Aetobatus : Blainville, 1816", forme:["pave"], bords:[], den:[], ling:[], taille:["s","m","l"],
  crit:["Dents plates juxtaposées en plaque","Souvent isolées en petits pavés hexagonaux","Face inférieure à fines lamelles"],
  conf:["Ptychodus : crêtes transversales, Crétacé"],
  ou:"Éocène à actuel, courant dans les faluns.", taille_txt:"quelques mm à plusieurs cm",
  preuve:["landes","Rimbez, Clermont, Sort, Saint-Avit","Priem 1912, 1914"]}
];
SP.forEach(sp => { sp.d = DP[sp.id] || {}; });
