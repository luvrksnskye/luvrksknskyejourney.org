export const common = `
float bfH21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
vec3 bfH31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float bfNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(bfH21(i),bfH21(i+vec2(1.,0.)),u.x),mix(bfH21(i+vec2(0.,1.)),bfH21(i+1.),u.x),u.y);}
float bfFbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*bfNoise(p);p=p*2.03+17.1;a*=.5;}return v;}
`;

export const roomVertHead = `
uniform float uTime;
uniform float uSway;
varying vec3 vW;
`;

export const roomVertBody = `
vec3 bfw=(modelMatrix*vec4(transformed,1.)).xyz;
if(uSway>0.){float bfa=max(0.,bfw.y-.86)*.06*uSway;transformed.x+=sin(uTime*1.1+bfw.y*6.+bfw.z*3.)*bfa;transformed.z+=cos(uTime*.8+bfw.y*5.)*bfa*.7;}
#include <project_vertex>
vW=(modelMatrix*vec4(transformed,1.)).xyz;
`;

export const roomFragHead = `
uniform float uTime;
uniform float uDay;
uniform float uFlash;
uniform float uGlow;
uniform float uFairy;
uniform float uHover;
uniform vec3 uGlowPos;
uniform vec3 uLampPos;
uniform float uLamp;
uniform vec3 uFairyA;
uniform vec3 uFairyB;
uniform vec2 uWinMin;
uniform vec2 uWinMax;
uniform float uWinZ;
varying vec3 vW;
${common}
float bfDropShadow(vec2 p,float t){vec2 g=p*vec2(2.,2.6);vec2 id=floor(g);vec2 f=fract(g);vec3 r=bfH31(id.x*17.31+id.y*131.7);vec2 c=vec2(.2+.6*r.x,fract(r.y-t*(.03+.08*r.z)));float d=length((f-c)*vec2(1.,.75));return smoothstep(.2,.12,d)*.9-smoothstep(.11,.04,d)*.9;}
`;

export const roomFragBody = `
vec3 bfBase=outgoingLight;
bfBase=mix(vec3(dot(bfBase,vec3(.299,.587,.114))),bfBase,.78);
#ifdef BF_PLANKS
vec2 bfp=vec2(vW.x*6.5,vW.z*1.4);
float bfrow=floor(bfp.x);
float bfoff=bfH21(vec2(bfrow,3.1));
float bfseg=floor(bfp.y+bfoff);
float bftone=bfH21(vec2(bfrow,bfseg));
bfBase*=bftone<.33?.9:bftone<.66?1.:.95;
float bfseam=max(step(fract(bfp.x),.035),step(fract(bfp.y+bfoff),.01));
bfBase*=1.-.32*bfseam;
#endif
#ifdef BF_STROKES
float bfs=bfFbm(vec2(vW.x*2.5+vW.z*1.5,vW.z*16.+vW.x*2.));
bfBase*=.84+.26*bfs;
#endif
vec3 bfAmb=mix(vec3(.4,.39,.5),vec3(.92,.91,.94),uDay);
float bfAo=.72+.28*smoothstep(0.,1.3,vW.y);
vec3 bfCol=bfBase*bfAmb*bfAo;
vec3 bfL=normalize(vec3(.16,.58,1.));
float bft=(uWinZ-vW.z)/bfL.z;
vec2 bfq=(vW+bfL*bft).xy;
vec2 bfr=(bfq-uWinMin)/(uWinMax-uWinMin);
float bfIn=step(0.,bft)*smoothstep(0.,.03,bfr.x)*smoothstep(1.,.97,bfr.x)*smoothstep(0.,.03,bfr.y)*smoothstep(1.,.97,bfr.y);
vec2 bfm=min(fract(bfr*vec2(3.,2.)),1.-fract(bfr*vec2(3.,2.)));
float bfMull=smoothstep(.02,.05,bfm.x)*smoothstep(.03,.07,bfm.y);
float bfDrop=bfDropShadow(bfr*vec2(3.,2.),uTime)+bfDropShadow(bfr*vec2(5.,3.)+7.3,uTime*1.3)*.6;
float bfSpill=bfIn*bfMull*(.8+bfDrop)*exp(-max(bft,0.)*.45);
vec3 bfWin=mix(vec3(.55,.6,1.),vec3(1.,.96,.9),uDay);
bfCol+=bfBase*bfWin*bfSpill*(.6+uFlash*3.);
vec3 bfpa=vW-uFairyA;
vec3 bfba=uFairyB-uFairyA;
float bfh=clamp(dot(bfpa,bfba)/dot(bfba,bfba),0.,1.);
float bffd=length(bfpa-bfba*bfh);
bfCol+=bfBase*vec3(1.,.72,.5)*(.06/(bffd*bffd*5.+.06))*.55*uFairy;
float bfgd=length(vW-uGlowPos);
bfCol+=bfBase*vec3(1.,.72,.52)*uGlow*1.15/(1.+bfgd*bfgd*7.);
vec3 bfld=vW-uLampPos;
bfCol+=bfBase*vec3(1.,.8,.6)*uLamp/(1.+dot(bfld,bfld)*2.2);
bfCol+=vec3(.7,.76,1.)*uFlash*.08;
#ifdef BF_STARS
float bftw=.5+.5*sin(uTime*2.6+bfH21(floor(vW.xz*80.))*40.);
bfCol=bfBase*(.85+1.1*bftw);
#endif
bfCol=mix(bfCol,bfCol*1.3+vec3(.05,.03,.08),uHover);
outgoingLight=bfCol;
#include <opaque_fragment>
`;

export const glassVert = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;

export const glassFrag = `
uniform float uTime;
uniform float uDay;
uniform float uFlash;
uniform float uFogAmt;
uniform float uAspect;
uniform sampler2D uFog;
varying vec2 vUv;
${common}
vec3 bfSky(vec2 p,float blur){
  float y=p.y;
  vec3 top=mix(vec3(.12,.13,.29),vec3(.66,.74,.9),uDay);
  vec3 mid=mix(vec3(.35,.3,.58),vec3(.84,.82,.93),uDay);
  vec3 hor=mix(vec3(.95,.6,.76),vec3(.98,.9,.9),uDay);
  vec3 c=mix(hor,mid,smoothstep(.25,.55,y));
  c=mix(c,top,smoothstep(.55,.85,y));
  float n=bfFbm(p*vec2(2.2,3.4)+vec2(uTime*.004,0.));
  c+=mix(vec3(.55,.45,.95),vec3(1.,.6,.8),n)*smoothstep(.45,.85,n)*.35*(1.-uDay*.8)*(1.-blur*.5);
  vec2 g=p*vec2(46.,30.);
  vec2 id=floor(g);
  vec2 f=fract(g)-.5;
  vec3 r=bfH31(id.x*3.7+id.y*57.1);
  if(r.z>.84&&y>.4){
    vec2 q=f-(r.xy-.5)*.6;
    float tw=.55+.45*sin(uTime*(1.2+r.x*3.)+r.y*40.);
    float sh=.0025/(abs(q.x*q.y)+.0012)*smoothstep(.3,.0,length(q));
    c+=vec3(1.,.93,.97)*min(sh,1.4)*tw*(1.-blur*.85)*(1.-uDay*.9);
  }
  float bx=floor(p.x*11.);
  float bh=.24+.12*bfH21(vec2(bx,3.));
  float open=step(bh,y);
  float win=step(.72,bfH21(floor(p*vec2(55.,70.))))*step(y,bh-.012)*step(.25,fract(p.x*11.))*step(fract(p.x*11.),.85);
  vec3 bcol=mix(vec3(.18,.16,.32),vec3(.62,.62,.74),uDay);
  vec3 lit=mix(vec3(1.,.8,.56),vec3(.92,.9,.86),uDay);
  c=mix(bcol+lit*win*(1.-uDay*.7)*(.7+.3*sin(uTime*.4+bx)),c,open);
  for(int i=0;i<3;i++){
    float fi=float(i);
    float sx=70.+fi*45.;
    vec2 q=vec2(p.x*sx+p.y*sx*.08,p.y*(1.6+fi)+uTime*(1.7+fi*.7));
    float cid=floor(q.x);
    float rr=bfH21(vec2(cid,fi*9.));
    float sy=fract(q.y+rr*7.);
    float streak=smoothstep(0.,.02,sy)*smoothstep(.14+rr*.1,.02,sy)*smoothstep(.45,0.,abs(fract(q.x)-.5))*step(.55,rr);
    c+=vec3(.78,.8,.98)*streak*(.12+fi*.05)*(1.-blur*.6);
  }
  return c;
}
void main(){
  vec2 uv=vUv;
  vec2 a=vec2(uAspect,1.);
  vec2 off=vec2(0.);
  float clear=0.;
  vec2 g=uv*a*30.;
  vec2 id=floor(g);
  vec2 f=fract(g)-.5;
  vec3 r=bfH31(id.x*91.7+id.y*13.3);
  float life=fract(uTime*.04*(.5+r.z)+r.x);
  float rad=(.12+.25*r.y)*smoothstep(0.,.15,life)*smoothstep(1.,.7,life);
  vec2 dc=f-(r.xy-.5)*.5;
  float dd=length(dc)/max(rad,.001);
  float bead=step(r.z,.6)*smoothstep(1.,.8,dd);
  off+=dc*bead*.4/30.;
  clear=max(clear,bead);
  vec2 s=uv*a;
  for(int k=0;k<2;k++){
    float fk=float(k);
    float cols=11.+fk*7.;
    float cx=s.x*cols+fk*.37;
    float cid=floor(cx);
    vec3 cr=bfH31(cid*7.13+3.1+fk*41.);
    float sp=.05+.09*cr.x;
    float tt=uTime*sp+cr.y*10.;
    float jerk=tt+.08*sin(tt*9.+cr.z*6.);
    float dy=1.2-fract(jerk)*1.4;
    float wob=.16*sin(s.y*8.+cr.z*20.)*cr.y;
    float lx=fract(cx)-.5-wob-(cr.z-.5)*.35;
    float ly=(s.y-dy)*cols*.55;
    vec2 dp=vec2(lx,ly*1.25);
    float on=step(.4,cr.z);
    float drop=smoothstep(.27,.17,length(dp))*on;
    off+=dp*drop*.06/cols;
    float trail=smoothstep(.14,.03,abs(lx))*step(0.,ly)*exp(-ly*.3)*on;
    clear=max(clear,max(drop,trail*.85));
  }
  float mask=texture2D(uFog,uv).r;
  float fog=clamp(mask*uFogAmt-clear,0.,1.);
  vec3 sharp=bfSky(uv+off,fog);
  vec3 veil=mix(vec3(.42,.4,.62),vec3(.9,.9,.95),uDay);
  vec3 c=mix(sharp,mix(sharp,veil,.78)+.04,fog*.92);
  c+=vec3(.06)*clear*(1.-fog);
  c+=vec3(.85,.88,1.)*uFlash*.55;
  gl_FragColor=vec4(c,1.);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const ghostVert = `
uniform float uTime;
varying vec3 vN;
varying vec3 vV;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  vN=normalize(normalMatrix*normal);
  vV=normalize(-mv.xyz);
  gl_Position=projectionMatrix*mv;
}
`;

export const ghostFrag = `
uniform float uTime;
uniform float uHover;
uniform float uPurr;
varying vec3 vN;
varying vec3 vV;
void main(){
  float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);
  vec3 c=mix(vec3(1.,.97,.99),vec3(1.,.6,.82),rim);
  float a=.2+rim*.7+uHover*.15+uPurr*.2;
  gl_FragColor=vec4(c*(1.+uHover*.25+uPurr*.3),min(a,1.));
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const leafVert = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vW;
varying vec3 vN;
void main(){
  vUv=uv;
  vec3 p=position;
  vec3 w=(modelMatrix*vec4(p,1.)).xyz;
  float a=max(0.,w.y-.84)*.07;
  p.x+=sin(uTime*1.1+w.y*6.+w.z*3.)*a;
  p.z+=cos(uTime*.8+w.y*5.)*a*.7;
  p.y+=sin(uTime*1.7+w.x*9.)*a*.25;
  vec4 wp=modelMatrix*vec4(p,1.);
  vW=wp.xyz;
  vN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;

export const leafFrag = `
uniform sampler2D uMap;
uniform float uTime;
uniform float uDay;
uniform float uFlash;
uniform float uHover;
uniform vec3 uDark;
uniform vec3 uMid;
uniform vec3 uLight;
varying vec2 vUv;
varying vec3 vW;
varying vec3 vN;
${common}
void main(){
  vec3 tx=texture2D(uMap,vUv).rgb;
  float lum=dot(tx,vec3(.299,.587,.114));
  if(lum<.42)discard;
  float edge=smoothstep(.42,.75,lum);
  vec2 q=vUv*vec2(90.,90.);
  float vein=bfNoise(q*.5)*.5+bfNoise(q*1.7)*.25;
  float g=clamp(bfFbm(vW.xz*7.+vW.y*3.)*1.2-.1,0.,1.);
  vec3 c=mix(uDark,uMid,g);
  c=mix(c,uLight,smoothstep(.55,1.,g)*.6+vein*.12);
  c*=.72+.28*edge;
  float back=pow(max(0.,dot(normalize(vN),normalize(vec3(-.16,-.58,-1.)))),2.);
  float win=smoothstep(.7,1.6,vW.y);
  c+=vec3(.55,.75,.95)*back*.18*(1.-uDay*.4);
  c+=vec3(.9,1.,.8)*win*.12;
  c+=vec3(1.,.55,.8)*.08;
  vec3 amb=mix(vec3(.62,.58,.85),vec3(1.,.98,1.),uDay);
  c*=amb;
  c+=vec3(.7,.76,1.)*uFlash*.18;
  c=mix(c,c*1.3+vec3(.04,.06,.04),uHover);
  gl_FragColor=vec4(c,1.);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const holoFrag = `
uniform sampler2D uMap;
uniform float uTime;
uniform float uGlow;
uniform float uHover;
varying vec2 vUv;
varying vec3 vW;
varying vec3 vN;
void main(){
  vec3 tx=texture2D(uMap,vUv).rgb;
  float lum=dot(tx,vec3(.299,.587,.114));
  float scan=.75+.25*sin(vW.y*420.-uTime*6.);
  float flick=.9+.1*sin(uTime*23.)*sin(uTime*7.3);
  vec3 c=mix(vec3(.62,.5,1.),vec3(1.,.62,.86),smoothstep(.85,1.05,vW.y+.08*sin(uTime*.6)));
  float a=smoothstep(.25,.9,lum)*scan*flick*(.55+uGlow*.6+uHover*.3);
  gl_FragColor=vec4(c*(1.2+uGlow),clamp(a,0.,1.));
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const skyVert = `
varying vec3 vD;
void main(){
  vD=normalize(position);
  vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position=p.xyww;
}
`;

export const skyFrag = `
uniform float uTime;
uniform float uDay;
uniform float uFlash;
varying vec3 vD;
${common}
void main(){
  vec3 d=normalize(vD);
  float y=d.y;
  vec2 p=vec2(atan(d.x,d.z)*1.2,y*2.2);
  vec3 low=mix(vec3(.36,.24,.46),vec3(.86,.82,.9),uDay);
  vec3 mid=mix(vec3(.16,.15,.33),vec3(.72,.76,.88),uDay);
  vec3 top=mix(vec3(.05,.05,.14),vec3(.6,.66,.82),uDay);
  vec3 c=mix(low,mid,smoothstep(-.15,.2,y));
  c=mix(c,top,smoothstep(.2,.8,y));
  float n=bfFbm(p*1.6+vec2(uTime*.003,0.));
  float m=bfFbm(p*3.1-vec2(uTime*.005,n));
  vec3 neb=mix(vec3(.5,.35,.95),vec3(1.,.5,.75),m);
  c+=neb*smoothstep(.45,.9,n*m*1.6)*.24*(1.-uDay*.85)*smoothstep(-.2,.3,y);
  float cl=bfFbm(p*vec2(2.,5.)+vec2(uTime*.008,0.));
  c=mix(c,mix(vec3(.24,.2,.38),vec3(.8,.8,.86),uDay),smoothstep(.5,.8,cl)*.5*smoothstep(.5,-.1,y));
  vec2 g=p*vec2(60.,60.);
  vec2 id=floor(g);
  vec3 r=bfH31(id.x*3.7+id.y*57.1);
  if(r.z>.9&&y>.05){
    vec2 f=fract(g)-.5-(r.xy-.5)*.6;
    float tw=.5+.5*sin(uTime*(1.+r.x*3.)+r.y*40.);
    c+=vec3(1.,.92,.97)*smoothstep(.09,.0,length(f))*tw*(1.-uDay)*(.6+r.x);
  }
  c+=vec3(.75,.8,1.)*uFlash*(.25+.5*smoothstep(0.,.6,y));
  gl_FragColor=vec4(c,1.);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const rainVert = `
attribute float aSeed;
attribute float aTail;
uniform float uTime;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
varying float vA;
void main(){
  vec3 p=position;
  float fall=4.2+aSeed*2.2;
  float h=8.;
  float y=mod(p.y-uTime*fall,h)-2.5;
  float tail=aTail;
  p.y=y+tail*(.1+aSeed*.08);
  p.x+=tail*.02;
  bool inside=p.x>uBoxMin.x&&p.x<uBoxMax.x&&p.z>uBoxMin.z&&p.z<uBoxMax.z&&p.y>uBoxMin.y&&p.y<uBoxMax.y;
  vA=inside?0.:(.18+.3*aSeed)*(1.-tail*.9)*smoothstep(-2.6,-1.6,y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
`;

export const rainFrag = `
uniform float uDay;
uniform float uFlash;
varying float vA;
void main(){
  vec3 c=mix(vec3(.72,.76,1.),vec3(.9,.92,.98),uDay)+uFlash*.6;
  gl_FragColor=vec4(c,vA*.32);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const waterVert = `
varying vec3 vW;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}
`;

export const waterFrag = `
uniform float uTime;
uniform float uDay;
uniform float uFlash;
uniform float uGlow;
varying vec3 vW;
${common}
float ring(vec2 p,float t){
  vec2 g=p*2.2;
  vec2 id=floor(g);
  float s=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 c=id+vec2(float(i),float(j));
    vec3 r=bfH31(c.x*17.3+c.y*91.1);
    float ph=fract(t*(.5+r.z*.5)+r.x);
    vec2 o=c+r.xy;
    float d=length(g-o);
    float rr=ph*.9;
    s+=sin((d-rr)*40.)*smoothstep(.06,.0,abs(d-rr))*(1.-ph);
  }
  return s;
}
void main(){
  vec2 p=vW.xz;
  float dist=length(p-vec2(0.,.1));
  float rp=ring(p,uTime)+ring(p*1.7+3.1,uTime*1.3)*.6;
  vec2 wv=vec2(bfNoise(p*3.+uTime*.3),bfNoise(p*3.-uTime*.25))-.5;
  float n=bfFbm((p+wv*.3)*1.4+rp*.03);
  vec3 deep=mix(vec3(.08,.08,.2),vec3(.6,.64,.76),uDay);
  vec3 sky=mix(vec3(.3,.24,.5),vec3(.85,.86,.92),uDay);
  vec3 c=mix(deep,sky,.35+.35*n);
  float win=exp(-pow(length((p-vec2(.05,1.6))*vec2(1.6,.8)),2.)*1.2);
  float warm=exp(-dist*dist*.9);
  c+=vec3(1.,.6,.82)*warm*(.22+uGlow*.25)*(1.-uDay*.5);
  c+=vec3(.55,.6,1.)*win*.3*(1.-uDay*.6);
  c+=vec3(.9,.92,1.)*rp*.08;
  c+=vec3(.75,.8,1.)*uFlash*.35;
  float fade=smoothstep(7.5,2.5,dist);
  gl_FragColor=vec4(c,fade);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const finishFrag = `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uAspect;
uniform float uFlash;
varying vec2 vUv;
float h(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
void main(){
  vec2 uv=vUv;
  vec2 d=uv-.5;
  float r2=dot(d*vec2(uAspect,1.),d*vec2(uAspect,1.));
  vec2 ca=d*r2*.006;
  vec3 c;
  c.r=texture2D(tDiffuse,uv+ca).r;
  c.g=texture2D(tDiffuse,uv).g;
  c.b=texture2D(tDiffuse,uv-ca).b;
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(c,c*vec3(1.03,.99,1.02),.6);
  c+=vec3(.03,.02,.04)*(1.-l);
  c=mix(vec3(l),c,.9);
  c*=1.-smoothstep(.25,1.1,r2)*.42;
  c+=(h(uv*vec2(1024.,768.)+fract(uTime*7.))-.5)*.045;
  c+=uFlash*.04;
  gl_FragColor=vec4(c,1.);
}
`;

export const finishVert = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;

export const shaftVert = `
varying vec2 vUv;
varying vec3 vW;
void main(){
  vUv=uv;
  vec4 w=modelMatrix*vec4(position,1.);
  vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}
`;

export const shaftFrag = `
uniform float uTime;
uniform float uDay;
uniform float uFlash;
varying vec2 vUv;
varying vec3 vW;
${common}
void main(){
  float v=vUv.y;
  float len=smoothstep(0.,.08,v)*pow(1.-v,1.6);
  float streak=.55+.45*bfNoise(vec2(vUv.x*26.,v*2.-uTime*.05));
  float drift=.7+.3*bfFbm(vW.xy*3.+vec2(uTime*.04,-uTime*.03));
  vec3 c=mix(vec3(.62,.68,1.),vec3(1.,.95,.86),uDay);
  float a=len*streak*drift*(.05+uDay*.05+uFlash*.25);
  gl_FragColor=vec4(c*a,1.);
  #include <colorspace_fragment>
}
`;

export const moteVert = `
attribute float aSeed;
uniform float uTime;
uniform float uPx;
varying float vA;
void main(){
  vec3 p=position;
  float t=uTime*.06+aSeed*10.;
  p.x+=sin(t*1.3+aSeed*6.)*.09;
  p.y+=sin(t)*.07;
  p.z+=cos(t*1.1)*.09;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(uPx*.006*(1.+aSeed*2.)/-mv.z,1.,14.);
  vA=(.35+.65*fract(aSeed*7.))*(.6+.4*sin(uTime*1.5+aSeed*30.));
}
`;

export const moteFrag = `
uniform vec3 uColor;
varying float vA;
void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(uColor,smoothstep(.5,0.,d)*vA*.6);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;

export const bulbVert = `
attribute float aSeed;
uniform float uTime;
uniform float uPx;
uniform float uOn;
varying float vA;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mv;
  float tw=.7+.3*sin(uTime*(1.+aSeed*2.)+aSeed*20.);
  gl_PointSize=clamp(uPx*.03*tw/-mv.z,2.,40.);
  vA=tw*uOn;
}
`;

export const bulbFrag = `
varying float vA;
void main(){
  float d=length(gl_PointCoord-.5);
  float core=smoothstep(.12,.0,d);
  float halo=smoothstep(.5,.0,d)*.45;
  gl_FragColor=vec4(mix(vec3(1.,.72,.45),vec3(1.,.97,.9),core),(core+halo)*vA);
  gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));
  #include <colorspace_fragment>
}
`;
