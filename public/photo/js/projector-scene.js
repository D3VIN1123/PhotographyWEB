/* ============================================================
   放映室 "Projection room", the picture (Dec 30 2026): plain WebGL2, no libraries.
   A 35 mm projector stands in a dark room. The film carries one frame per album; the frame in the gate is thrown on the
   wall by a lens that is out of focus until somebody chooses the album. home-projector.js decides what happens (scroll,
   focus, camera); this file only draws the state it is given.

   One frame, in order:
     gate   what the film shows through the aperture now (with the smear of a moving film)      → tG
     lens   the same through a defocused lens: a disc, not a haze, a little warm at its rim     → tB (with mips)
     room   wall + floor per pixel, then the machine, the film and the dust as geometry, 4 × MSAA → tC, tZ
     beam   the light between lens and wall, marched through drifting smoke at half size; every ray has the
            colour of the part of the photograph it carries                                      → tV
     glow   bright parts, small and blurred · then the finish (film curve, grain, vignette)
   Colours are linear; anything up to 0.8 leaves the finish unchanged, so a photograph in focus has its own colours.
   Units: about a metre. The wall is at z = WZ, the machine near z = 0, the camera at z ≈ 4, looking towards -z.
   ============================================================ */
window.ProjectorScene = (() => {
  'use strict';
  const WZ = -7, FLOOR = -1.62, M = 0.14;            // wall, floor, margin of the lens picture round the frame
  const MM = 640 / 35, LW = 640, LH = 347;           // a layer = one pitch (19 mm) of 35 mm film
  const FILM_W = 0.42, PITCH = FILM_W * 19 / 35, FAR = 40, NEAR = 0.05;
  const ROLL = 0.62, REEL_Y = 1.02, REEL_Z = 0.31, REEL_R = 0.46;

  // ---------- shaders ----------
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n';
  const VS_TRI = HEAD + 'out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,1.,1.);}';

  // what every shader that looks at the wall needs: the lens picture and its place on the wall
  const WALL = `
  uniform sampler2D tB; uniform vec4 uW; uniform float uLamp; uniform float uHalo; uniform vec2 uFit;   // uW = centre xy, size xy of the frame on the wall
  const float WZ=${WZ.toFixed(1)}, FLOOR=${FLOOR.toFixed(2)}, M=${M};
  vec2 toF(vec2 h){return (h-uW.xy)/uW.zw+.5;}
  vec2 toB(vec2 f){return (f-.5)/(1.+2.*M)+.5;}
  vec3 lens(vec2 f,float l){vec2 b=toB(f);if(any(lessThan(b,vec2(0)))||any(greaterThan(b,vec2(1))))return vec3(0);return textureLod(tB,b,l).rgb;}
  // light that the plaster scatters past the picture's edge, in the colour of the part next to it
  vec3 halo(vec2 h){vec2 f=toF(h),c=clamp(f,.5-uFit*.44,.5+uFit*.44);float d=length((f-c)*uW.zw);
    return (textureLod(tB,toB(c),6.5).rgb*.085*exp(-d*1.35)+textureLod(tB,vec2(.5),9.).rgb*.016*exp(-d*.5))*uHalo;}
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  `;

  const FS_GATE = HEAD + `in vec2 q;out vec4 o;uniform sampler2DArray tS;uniform float uPos,uSmear,uFirst,uCount;uniform vec2 uWeave;
  vec3 film(vec2 f){float c=uPos+(.5-f.y)*16./19.,k=floor(c+.5),v=c-k+.5;
    float in1=smoothstep(8.2/19.,7.95/19.,abs(v-.5));   // only the photograph reaches the wall, never the brown film between two of them
    return texture(tS,vec3(.5+(f.x-.5)*24./35.,v,clamp(k-uFirst,0.,uCount-1.))).rgb*in1;}
  void main(){vec2 f=(q-.5)*(1.+2.*${M})+.5;
    vec2 e=smoothstep(vec2(-.004),vec2(.004),f)*smoothstep(vec2(-.004),vec2(.004),1.-f);
    vec3 c=vec3(0);for(int i=0;i<8;i++)c+=film(f+uWeave+vec2(0,(float(i)-3.5)/8.*uSmear));
    vec2 g=f-.5;o=vec4(c/8.*e.x*e.y*(1.-.32*dot(g,g)),1);}`;

  const FS_LENS = HEAD + `in vec2 q;out vec4 o;uniform sampler2D tG;uniform float uR,uLod;
  void main(){vec3 c=vec3(0),w=vec3(0);
    for(int i=0;i<44;i++){float r=sqrt((float(i)+.5)/44.),a=float(i)*2.39996;
      vec3 k=(.78+.44*smoothstep(.55,1.,r))*(1.+(r*r-.5)*vec3(.34,.02,-.3));   // a bright rim, warm outside, cool inside
      c+=k*textureLod(tG,q+vec2(cos(a),sin(a)*1.5)*r*uR,uLod).rgb;w+=k;}
    o=vec4(c/w,1);}`;

  const FS_ROOM = HEAD + `in vec2 q;out vec4 o;` + WALL + `
  uniform vec3 uC,uF,uRt,uU;uniform vec2 uTan;uniform sampler2D tP;uniform vec4 uPh,uWin;uniform float uSharp,uDim,uT,uOff;uniform vec3 uWarm;  // uPh = the whole photograph in the frame, uWin = the part of it that is shown (centre, size)
  vec3 wall(vec2 h,vec2 px){vec2 f=toF(h);vec3 c=lens(f,0.)*uLamp;
    float in1=0.;if(uSharp>0.){vec2 p=(f-uPh.xy)/uPh.zw+.5,w=px/(uW.zw*uPh.zw),g=(f-uWin.xy)/uWin.zw+.5,wg=px/(uW.zw*uWin.zw);vec2 e=clamp(g/wg+.5,0.,1.)*clamp((1.-g)/wg+.5,0.,1.);
      vec3 s=textureGrad(tP,vec2(p.x,1.-p.y),vec2(w.x,0),vec2(0,w.y)).rgb*e.x*e.y;float mv=min(1.,abs(uOff)*40.),on=e.x*e.y*mix(1.,step(0.,f.y)*step(f.y,1.),mv),m=uSharp*mix(1.,on,mv);c=mix(c,s*mix(uLamp,1.,uDim),m);in1=uSharp*on;}   // uOff: the film is between two frames, the sharp picture goes with it
    float n=vn(h*2.3)*.45+vn(h*vec2(9.,5.))*.25+vn(h*60.)*.3;
    vec3 amb=vec3(.0021,.0019,.0019)*(1.-uDim);
    return c*(1.+(n-.5)*.10*(1.-uSharp))+(halo(h)*uLamp+amb)*(.8+.4*n)*(1.-uDim)*(1.-.75*in1);}
  void main(){vec2 s=q*2.-1.;vec3 d=normalize(uF+uRt*s.x*uTan.x+uU*s.y*uTan.y);
    float t=(WZ-uC.z)/d.z;vec3 h=uC+d*t;vec2 px=fwidth(s)*uTan*t;
    if(h.y>FLOOR){o=vec4(wall(h.xy,px),1);float g=smoothstep(.0,.35,h.y-FLOOR);o.rgb*=mix(.35,1.,g);return;}
    // the floor: dark polished concrete, a mirror near the wall that loses its sharpness towards us
    float tf=(FLOOR-uC.y)/d.y;vec3 p=uC+d*tf;float far=p.z-WZ;
    vec3 r=vec3(d.x,-d.y,d.z);float t2=(WZ-p.z)/r.z;vec2 m=(p+r*t2).xy;
    float scuff=vn(p.xz*vec2(1.6,.9))*.6+vn(p.xz*vec2(9.,5.))*.4;
    float ro=(.35+.25*scuff)*(m.y-FLOOR);vec3 c=vec3(0);float W=0.;
    for(int i=0;i<9;i++){float a=(float(i)-4.)/4.,w=exp(-a*a*1.6);vec2 b=m+vec2(sin(float(i)*2.4)*.06,a*.42)*ro;
      c+=w*(lens(toF(b),2.6+ro*1.2)+halo(b));W+=w;}
    float fr=.17+.60*pow(1.-abs(d.y),5.);
    c=c/W*fr*(.72+.5*scuff);
    c+=textureLod(tB,vec2(.5),9.).rgb*.035*exp(-far*.55)*(.7+.6*scuff)*smoothstep(0.,.5,far);
    vec2 lw=p.xz-uWarm.xz;c+=vec3(1.,.5,.2)*.012*(.6+.8*scuff)/(1.+dot(lw,lw)*1.3);
    o=vec4((c*uLamp+vec3(.0013,.0012,.0012))*(1.-uDim),1);}`;

  const VS_MESH = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aM;
  uniform mat4 uVP,uMod;uniform vec4 uSp;out vec3 vP,vN,vL;flat out int m;   // uSp: spin axis (0 x, 1 z), angle, scale of the wound film, x centre
  void main(){vec3 p=aP,n=aN;float c=cos(uSp.y),s=sin(uSp.y);vL=aP;
    if(uSp.z>0.){vec3 o=vec3(0,uSp.w>0.?${REEL_Y}:-${REEL_Y},uSp.w>0.?${REEL_Z}:-${REEL_Z});vL=p-o;float k=int(aM+.5)==5?uSp.z:1.;
      p=p-o;p.yz=mat2(c,s,-s,c)*p.yz*k;n.yz=mat2(c,s,-s,c)*n.yz;p+=o;}
    else if(uSp.x>.5){p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;}
    vec4 w=uMod*vec4(p,1);vP=w.xyz;vN=mat3(uMod)*n;m=int(aM+.5);gl_Position=uVP*w;}`;

  // light on the machine: the picture on the wall (also as a reflection), a faint cool window above, the lamp's own leak
  const LIGHT = WALL + `
  uniform vec3 uC,uLampP,uGateP;uniform float uDim;
  vec3 env(vec3 p,vec3 R,float ro){vec3 c=vec3(.006,.0058,.0062);
    float a=dot(R,normalize(vec3(-.62,.7,.34)));c+=vec3(.62,.70,.82)*.62*smoothstep(1.-.40-ro*.6,1.-.03,a);
    float b=dot(R,normalize(vec3(.35,.55,.78)));c+=vec3(1.,.66,.36)*.30*smoothstep(.62-ro*.6,1.,b);
    if(R.z<-.03){float t=(WZ-p.z)/R.z;vec2 h=(p+R*t).xy;c+=(lens(toF(h),2.+ro*6.)*1.15+halo(h))*uLamp;}
    return c;}
  vec3 shade(vec3 p,vec3 N,vec3 V,vec3 base,float metal,float ro){
    vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);vec3 F0=mix(vec3(.045),base,metal),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
    vec3 av=textureLod(tB,vec2(.5),9.).rgb*uLamp;
    vec3 L=normalize(vec3(uW.xy,WZ)-p);vec3 d=av*1.5*max(dot(N,L)*.75+.25,0.);
    d+=vec3(.62,.70,.82)*.10*max(dot(N,normalize(vec3(-.62,.7,.34)))*.7+.3,0.);
    vec3 l=uLampP-p;float q=dot(l,l);d+=vec3(1.,.62,.3)*uLamp*.018*max(dot(N,l/sqrt(q))*.8+.2,0.)/(q+.03);
    l=uGateP-p;q=dot(l,l);d+=(av*.5+vec3(1.,.8,.55)*.12)*uLamp*.05*max(dot(N,l/sqrt(q))*.8+.2,0.)/(q+.02);
    return d*base*(1.-metal)+env(p,R,ro)*F;}
  `;
  const FS_MESH = HEAD + `in vec3 vP,vN,vL;flat in int m;out vec4 o;` + LIGHT + `uniform vec4 uSp;
  void main(){vec3 N=normalize(vN),V=normalize(uC-vP);if(dot(N,V)<0.)N=-N;
    vec3 b=vec3(.028,.029,.031);float me=0.,ro=.42,al=1.;vec3 em=vec3(0);
    if(m==0){float n=vn(vL.zy*90.)+vn(vL.xy*90.+7.);N=normalize(N+(vec3(vn(vP.xy*420.),vn(vP.yz*420.),vn(vP.zx*420.))-.5)*.045);ro=.30+.05*n;}
    else if(m==1){b=vec3(.62,.61,.59);me=1.;ro=.26;N=normalize(N+(vn(vL.yz*vec2(8.,240.))-.5)*.05);}
    else if(m==2){b=vec3(.78,.56,.27);me=1.;ro=.24;}
    else if(m==3){b=vec3(.02);ro=.6;float a=atan(vL.y,vL.x);float k=sin(a*64.);N=normalize(N+cross(N,vec3(0,0,1))*k*.42*step(abs(vL.z+.47),.082));me=.55;b=vec3(.34,.33,.32);ro=.33;}
    else if(m==4){b=vec3(.012);ro=.5;}
    else if(m==5){float r=length(vL.yz);float g=vn(vec2(r*260.,3.))*.6+vn(vec2(r*90.,9.))*.4;b=vec3(.055,.032,.02)*(.5+g);ro=.3+.3*g;me=.25;}
    else if(m==6){float g=exp(-pow(abs(vL.y-.085)*5.2,2.)),e=pow(max(dot(N,V),0.),2.6);em=mix(vec3(1.,.30,.055),vec3(1.,.66,.32),g*e)*uLamp*(.05+1.5*g*e+.22*e);b=vec3(.02);}
    else if(m==8){float r=length(vL.yz),a=atan(vL.y,vL.z);   // reel flange: stamped aluminium with five windows
      float k=6.28318/5.,x=abs(mod(a,k)-k*.5);vec2 e=vec2(r-.285,x*r*1.04);
      vec2 z=abs(e)-vec2(.095,.118);z.x+=.0;float d=length(max(z+.045,0.))+min(max(z.x+.045,z.y+.045),0.)-.045;
      float x2=abs(mod(a+k*.5,k)-k*.5);d=min(d,length(vec2(r-.135,x2*r))-.016);
      al=clamp(d/fwidth(d)+.5,0.,1.);b=vec3(.50,.49,.47);me=1.;ro=.36;
      b*=mix(.45,1.,smoothstep(.0,.007,d))*mix(.75,1.,smoothstep(.0,.004,abs(r-.40)));
      N=normalize(N+(vn(vec2(r*70.,a*2.))-.5)*.035+vec3(0,cos(a),-sin(a))*.16*sin(a*2.+r*2.));}
    if(al<.02)discard;
    vec3 c=shade(vP,N,V,b,me,ro)+em;
    c*=mix(1.,.0,uDim);o=vec4(c,al);}`;

  const VS_FILM = HEAD + `layout(location=0)in vec4 aP;layout(location=1)in vec3 aN;uniform mat4 uVP,uMod;out vec3 vP,vN;out float vS,vX;
  void main(){float x=aP.w>0.?.5:-.5;vX=x+.5;vS=aP.x;vec4 w=uMod*vec4(x*${FILM_W},aP.y,aP.z,1);vP=w.xyz;vN=mat3(uMod)*aN;gl_Position=uVP*w;}`;
  const FS_FILM = HEAD + `in vec3 vP,vN;in float vS,vX;out vec4 o;` + LIGHT + `uniform sampler2DArray tS;uniform float uPos,uFirst,uCount,uSmear,uHov;
  void main(){float c=uPos-vS/${PITCH.toFixed(5)},k=floor(c+.5),v=c-k+.5;vec4 t=vec4(0);float dy=fwidth(c),dx=fwidth(vX);
    vec2 gx=vec2(dx,0),gy=vec2(0,max(dy,abs(uSmear)*.22));
    for(int i=0;i<4;i++){float j=c+(float(i)-1.5)/4.*uSmear,kk=floor(j+.5);t+=textureGrad(tS,vec3(vX,j-kk+.5,clamp(kk-uFirst,0.,uCount-1.)),gx,gy)*.25;}
    float a=clamp((t.a-.5)/max(fwidth(t.a),.08)+.5,0.,1.);if(a<.02)discard;
    vec3 N=normalize(vN),V=normalize(uC-vP);if(dot(N,V)<0.)N=-N;
    float g=smoothstep(.104,.096,abs(vS));                                  // the frame in the gate has the lamp behind it
    float L=.20+.36*exp(-abs(vS)*2.1)+1.15*g+.55*uHov*step(abs(c-floor(c+.5)),.5)*step(.5,1.);
    vec3 col=t.rgb*L*(.10+.90*uLamp)*mix(vec3(1.,.9,.78),vec3(1),g);
    vec3 s=shade(vP,N,V,vec3(.02,.013,.009),0.,.16);
    o=vec4((col+s)*(1.-uDim),a);}`;

  const VS_DUST = HEAD + `uniform mat4 uVP;uniform vec3 uE;uniform float uT,uH,uSize;` + WALL + `out vec4 c;
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}
  void main(){float i=float(gl_VertexID),r=h1(i+.7);float s=fract(pow(h1(i+3.1),.55)+uT*.0016*(r-.3));
    vec2 f=vec2(h1(i+11.),h1(i+23.));f+=vec2(sin(uT*.11*(.4+r)+i),cos(uT*.09*(.5+r)+i*1.7))*.05+vec2(0,-uT*.004*(.3+r));f=fract(f);
    vec3 w=vec3(uW.xy+(f-.5)*uW.zw,WZ),p=mix(uE,w,s);gl_Position=uVP*vec4(p,1);
    float tw=.55+.45*sin(uT*(.5+r*1.4)+i*2.);float e=smoothstep(0.,.05,s)*smoothstep(1.,.85,s);
    vec3 L=textureLod(tB,toB(f),2.5).rgb;
    float z=gl_Position.w,sz=uSize*(.35+1.5*r*r*r)/z;c=vec4((L+.03)*uLamp*tw*e*uH*.62/(.18+s*1.2),1);
    float mn=1.6;c.rgb*=min(1.,sz*sz/(mn*mn));gl_PointSize=clamp(max(sz,mn),1.,34.);}`;
  const FS_DUST = HEAD + `in vec4 c;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;o=vec4(c.rgb*smoothstep(1.,.25,d),0);}`;

  const FS_BEAM = HEAD + `in vec2 q;out vec4 o;` + WALL + `
  uniform sampler2D tZ;uniform vec3 uC,uF,uRt,uU,uE;uniform vec2 uTan;uniform float uT,uHaze,uSeed,uClear;
  float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){o=vec4(0);if(uHaze<.002)return;vec2 s=q*2.-1.;vec3 d=uF+uRt*s.x*uTan.x+uU*s.y*uTan.y;   // d·uF = 1, so t is depth
    float z=textureLod(tZ,q,0.).r,zl=2.*${NEAR}*${FAR.toFixed(1)}/(${FAR.toFixed(1)}+${NEAR}-(z*2.-1.)*(${FAR.toFixed(1)}-${NEAR}));
    float a=0.,b=min(zl,(WZ-uC.z)/d.z);
    vec3 e=uC-uE;float iz=1./(WZ-uE.z);vec2 hs=uW.zw*(.5+M*.8);
    // the four sides of the light (planes through the lens), and the lens itself
    for(int i=0;i<5;i++){float g0,g1;
      if(i==4){g0=-e.z;g1=-d.z;}
      else{float sg=(i&1)==0?1.:-1.;vec2 ax=i<2?vec2(1,0):vec2(0,1);float hw=dot(hs,ax),k=dot(uW.xy-uE.xy,ax);
        g0=hw*e.z*iz-sg*(dot(e.xy,ax)-k*e.z*iz);g1=hw*d.z*iz-sg*(dot(d.xy,ax)-k*d.z*iz);}
      if(abs(g1)<1e-6){if(g0<0.)return;}else{float r=-g0/g1;if(g1>0.)a=max(a,r);else b=min(b,r);}}
    if(b<=a)return;
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uSeed,vec2(.06711056,.00583715)))),st=(b-a)/30.;vec3 c=vec3(0);
    for(int i=0;i<30;i++){vec3 p=uC+d*(a+st*(float(i)+j));float k=(p.z-uE.z)*iz;vec2 f=toF(uE.xy+(p.xy-uE.xy)/max(k,.004));
      vec3 w=p*vec3(1.1,1.5,.75)+vec3(uT*.035,-uT*.022,uT*.05);float n=n3(w*1.3)*.6+n3(w*3.3+5.)*.4;n=smoothstep(.22,.86,n);
      c+=lens(f,2.+k*1.6)*(.12+1.5*n)/(.022+k*k*3.6+k*.62);}
    // a sharp picture is not looked at through smoke: the air clears in front of it
    vec2 g=toF((uC+d*((WZ-uC.z)/d.z)).xy);g=min(g,1.-g);float veil=1.-uClear*.90*smoothstep(-.02,.16,min(g.x,g.y));
    o=vec4(c*st*uHaze*uLamp*.085*veil,1);}`;

  const FS_DOWN = HEAD + `in vec2 q;out vec4 o;uniform sampler2D tX;uniform float uCut;void main(){vec2 p=1./vec2(textureSize(tX,0));vec3 c=vec3(0);
    for(int y=-1;y<=1;y+=2)for(int x=-1;x<=1;x+=2)c+=texture(tX,q+vec2(x,y)*p).rgb;c*=.25;
    if(uCut>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uCut*.6,uCut*1.8,l);c=min(c,vec3(6));}o=vec4(c,1);}`;
  const FS_UP = HEAD + `in vec2 q;out vec4 o;uniform sampler2D tX;void main(){vec2 p=1./vec2(textureSize(tX,0));vec3 c=texture(tX,q).rgb*4.;
    for(int i=0;i<4;i++){vec2 d=vec2(i<2?float(i)*2.-1.:0.,i>1?float(i)*2.-5.:0.);c+=texture(tX,q+d*p*1.4).rgb*2.+texture(tX,q+vec2(d.x+d.y,d.y-d.x)*p).rgb;}
    o=vec4(c/16.,1);}`;
  const FS_END = HEAD + `in vec2 q;out vec4 o;uniform sampler2D tX,tV,tGl;uniform float uGlow,uGrain,uSeed,uVig;
  float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  void main(){vec3 c=texelFetch(tX,ivec2(gl_FragCoord.xy),0).rgb;vec2 p=1./vec2(textureSize(tV,0));vec3 v=texture(tV,q).rgb*4.;
    for(int y=-1;y<=1;y+=2)for(int x=-1;x<=1;x+=2)v+=texture(tV,q+vec2(x,y)*p*1.5).rgb*2.;
    for(int i=0;i<4;i++){vec2 d=vec2(i<2?float(i)*2.-1.:0.,i>1?float(i)*2.-5.:0.);v+=texture(tV,q+d*p*3.).rgb;}
    c+=v/16.+texture(tGl,q).rgb*uGlow;
    vec2 g=q-.5;c*=1.-uVig*dot(g,g)*1.1;
    c=mix(c,.8+.2*(1.-exp(-(c-.8)/.2)),step(.8,c));
    c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
    float n=h(gl_FragCoord.xy+uSeed*vec2(37.,17.))+h(gl_FragCoord.xy+uSeed*vec2(11.,53.)+9.)-1.;
    c+=n*(uGrain*(.35+.65*(1.-c))+1./255.);
    o=vec4(c,1);}`;

  // ---------- small maths (column-major) ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  const at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);

  // ---------- the machine, from a few kinds of parts ----------
  // materials: 0 dark enamel · 1 aluminium · 2 brass · 3 knurled ring · 4 black · 5 wound film · 6 glow between the fins · 8 reel flange
  function machine() {
    const V = [], parts = {}; let mark = 0;
    const tri = (a, na, b, nb, c, nc, m) => V.push(...a, ...na, m, ...b, ...nb, m, ...c, ...nc, m);
    const quad = (a, na, b, nb, c, nc, d, nd, m) => { tri(a, na, b, nb, c, nc, m); tri(a, na, c, nc, d, nd, m); };
    const put = { x: (u, v, h) => [h, u, v], y: (u, v, h) => [u, h, v], z: (u, v, h) => [u, v, h] };
    // turned on a lathe: profile = [radius, height] pairs, each step its own hard edge
    function lathe(ax, c, prof, m, seg = 72) {
      const P = put[ax];
      for (let i = 0; i + 1 < prof.length; i++) {
        const [r0, h0, mm] = prof[i], [r1, h1] = prof[i + 1], dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1, mt = mm === undefined ? m : mm;
        for (let j = 0; j < seg; j++) {
          const a = j / seg * 6.283185, b = (j + 1) / seg * 6.283185, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          const n = (x, y) => P(x * dh / l, y * dh / l, -dr / l), p = (r, x, y, h) => { const q = P(r * x, r * y, h); return [q[0] + c[0], q[1] + c[1], q[2] + c[2]]; };
          quad(p(r0, ca, sa, h0), n(ca, sa), p(r0, cb, sb, h0), n(cb, sb), p(r1, cb, sb, h1), n(cb, sb), p(r1, ca, sa, h1), n(ca, sa), mt);
        }
      }
    }
    // a convex outline pushed along an axis, with a bevel
    function slab(ax, out, h0, h1, bv, m, c = [0, 0, 0]) {
      const P = put[ax], N = out.length, add = q => [q[0] + c[0], q[1] + c[1], q[2] + c[2]];
      const ring = (h, ins) => out.map(([u, v, nu, nv]) => add(P(u - nu * ins, v - nv * ins, h)));
      const R = [ring(h0, bv), ring(h0 + bv, 0), ring(h1 - bv, 0), ring(h1, bv)], k = Math.SQRT1_2;
      const nn = [i => P(out[i][2] * k, out[i][3] * k, -k), i => P(out[i][2], out[i][3], 0), i => P(out[i][2] * k, out[i][3] * k, k)];
      for (let s = 0; s < 3; s++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; quad(R[s][i], nn[s](i), R[s][j], nn[s](j), R[s + 1][j], nn[s](j), R[s + 1][i], nn[s](i), m); }
      for (const [r, d] of [[R[0], -1], [R[3], 1]]) { const n = P(0, 0, d); for (let i = 1; i + 1 < N; i++) tri(r[0], n, r[i], n, r[i + 1], n, m); }
    }
    const rr = (cu, cv, w, h, r) => { const o = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= 8; i++) { const a = (q + i / 8) * Math.PI / 2, x = Math.cos(a), y = Math.sin(a), sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; o.push([cu + sx * (w / 2 - r) + r * x, cv + sy * (h / 2 - r) + r * y, x, y]); } return o; };
    // the outline round two circles: a tapered arm
    const arm = (a, ra, b, rb) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), w = Math.acos((ra - rb) / d), o = [];
      for (let i = 0; i <= 14; i++) { const g = t + w + (6.283185 - 2 * w) * i / 14; o.push([a[0] + ra * Math.cos(g), a[1] + ra * Math.sin(g), Math.cos(g), Math.sin(g)]); }
      for (let i = 0; i <= 14; i++) { const g = t - w + 2 * w * i / 14; o.push([b[0] + rb * Math.cos(g), b[1] + rb * Math.sin(g), Math.cos(g), Math.sin(g)]); } return o; };
    const end = name => { const n = V.length / 7; parts[name] = [mark, n - mark]; mark = n; };

    // chassis: one slab on the far side; everything is mounted on its near face (outlines are [y, z])
    slab('x', rr(0.0, 0.2, 0.86, 1.36, 0.17), 0.285, 0.39, 0.012, 0);
    slab('x', arm([0.28, 0.16], 0.13, [REEL_Y, REEL_Z], 0.06), 0.31, 0.365, 0.01, 0);
    slab('x', arm([-0.28, -0.16], 0.13, [-REEL_Y, -REEL_Z], 0.06), 0.31, 0.365, 0.01, 0);
    slab('x', rr(0.0, 0.2, 0.80, 1.30, 0.145), 0.278, 0.288, 0.003, 1);                    // a polished seam round the edge
    slab('x', rr(0.0, 0.2, 0.784, 1.284, 0.14), 0.27, 0.284, 0.004, 0);
    for (const s of [1, -1]) {
      lathe('x', [0, s * REEL_Y, s * REEL_Z], [[0, 0.215], [0.028, 0.215], [0.028, 0.32]], 1, 32);
      lathe('x', [0, s * REEL_Y, s * REEL_Z], [[0, -0.262], [0.02, -0.262], [0.03, -0.252], [0.03, -0.226]], 2, 32);
      // guide rollers
      const zr = 0.02 - 0.05;
      lathe('x', [0, s * ROLL, zr], [[0, -0.236], [0.058, -0.236], [0.064, -0.23], [0.064, -0.216], [0.049, -0.212], [0.049, 0.212], [0.064, 0.216], [0.064, 0.23], [0.03, 0.236], [0.022, 0.3]], 1, 40);
      lathe('x', [0, s * 0.24, zr + 0.012], [[0, -0.23], [0.032, -0.23], [0.036, -0.224], [0.036, 0.224], [0.014, 0.23], [0.014, 0.3]], 4, 32);
    }
    for (const [y, z] of [[0.31, -0.36], [-0.31, -0.36], [0.31, 0.76], [-0.31, 0.76]]) lathe('x', [0, y, z], [[0, 0.258], [0.014, 0.258], [0.018, 0.262], [0.018, 0.272]], 1, 24);
    for (const [z, m, r] of [[0.2, 2, 0.036], [0.34, 1, 0.026]]) lathe('x', [0, -0.3, z], [[0, 0.215], [r * 0.8, 0.215], [r, 0.222], [r, 0.255], [r * 1.25, 0.258], [r * 1.25, 0.272]], m, 40);
    // the stand
    lathe('y', [0.335, 0, 0.2], [[0.075, -0.42], [0.075, -0.52], [0.045, -0.54], [0.045, -4]], 0, 40);
    // lamp house: a turned column with cooling fins; the lamp glows between them
    const L = [0.04, 0, 0.74], fins = [[0, -0.345], [0.17, -0.345], [0.19, -0.33], [0.19, -0.13]];
    for (let i = 0; i < 9; i++) { const y = -0.13 + i * 0.05; fins.push([0.146, y, 6], [0.146, y + 0.03], [0.19, y + 0.03], [0.19, y + 0.05]); }
    fins.push([0.19, 0.345], [0.17, 0.365], [0.09, 0.372], [0.09, 0.40], [0.125, 0.41], [0.125, 0.425], [0.0, 0.445]);
    lathe('y', L, fins, 0, 88);
    lathe('y', L, [[0.192, -0.150], [0.194, -0.150], [0.194, -0.138], [0.192, -0.138]], 2, 88);
    lathe('z', [0, 0, 0], [[0.0, 0.34], [0.1, 0.34], [0.118, 0.352], [0.118, 0.40], [0.094, 0.41], [0.094, 0.57]], 1, 56);   // condenser
    // the gate: a brass frame round the chosen picture, a black plate behind the film
    const gw = FILM_W * 24 / 35, gh = FILM_W * 16 / 35, z0 = 0.026, z1 = 0.044;
    slab('z', rr(0, gh / 2 + 0.018, gw + 0.10, 0.026, 0.008), z0, z1, 0.004, 2); slab('z', rr(0, -gh / 2 - 0.018, gw + 0.10, 0.026, 0.008), z0, z1, 0.004, 2);
    slab('z', rr(gw / 2 + 0.027, 0, 0.036, gh + 0.03, 0.008), z0, z1, 0.004, 2); slab('z', rr(-gw / 2 - 0.027, 0, 0.036, gh + 0.03, 0.008), z0, z1, 0.004, 2);
    for (const s of [1, -1]) slab('z', rr(s * 0.225, 0, 0.05, 0.40, 0.012), -0.03, 0.006, 0.004, 0);
    slab('z', rr(0.255, 0, 0.09, 0.12, 0.012), -0.02, 0.02, 0.004, 1);
    // the lens
    lathe('z', [0, 0, 0], [[0.15, -0.045], [0.15, -0.09], [0.118, -0.10], [0.118, -0.20], [0.136, -0.21], [0.136, -0.36]], 0, 80);
    lathe('z', [0, 0, 0], [[0.137, -0.24], [0.139, -0.24], [0.139, -0.25], [0.137, -0.25]], 2, 80);
    lathe('z', [0, 0, 0], [[0.142, -0.565], [0.142, -0.60], [0.158, -0.61], [0.158, -0.78], [0.166, -0.785], [0.166, -0.80], [0.148, -0.80], [0.138, -0.74]], 0, 80);
    lathe('z', [0, 0, 0], [[0.159, -0.70], [0.161, -0.70], [0.161, -0.712], [0.159, -0.712]], 2, 80);
    end('body');
    lathe('z', [0, 0, 0], [[0.136, -0.375], [0.158, -0.375], [0.164, -0.385], [0.164, -0.555], [0.158, -0.565], [0.136, -0.565]], 3, 120);
    slab('z', rr(0, 0.176, 0.02, 0.03, 0.008), -0.50, -0.44, 0.003, 2);
    end('ring');
    for (const s of [1, -1]) {
      const c = [0, s * REEL_Y, s * REEL_Z];
      for (const x of [-0.222, 0.222]) {
        lathe('x', c, [[0.03, x], [REEL_R - 0.01, x]], 8, 96);
        lathe('x', c, [[REEL_R - 0.012, x - 0.006], [REEL_R, x - 0.006], [REEL_R + 0.003, x], [REEL_R, x + 0.006], [REEL_R - 0.012, x + 0.006]], 1, 96);
      }
      lathe('x', c, [[0.05, -0.228], [0.075, -0.226], [0.075, 0.226], [0.05, 0.228]], 1, 48);
      lathe('x', c, [[0.05, -0.212], [1, -0.212], [1, 0.212], [0.05, 0.212]].map(p => [p[0], p[1]]), 5, 120);
      end(s > 0 ? 'up' : 'low');
    }
    return { data: new Float32Array(V), parts };
  }

  // ---------- the film's way: wound reel → roller → gate → roller → wound reel (y, z), s = distance above the gate ----------
  function path(rUp, rLow) {
    const half = (s, r) => {   // s = 1 up, -1 down
      const Q = [s * ROLL, 0.02], K = [s * REEL_Y, s * REEL_Z], d = Math.hypot(Q[0] - K[0], Q[1] - K[1]), f = Math.atan2(Q[1] - K[1], Q[0] - K[0]), w = Math.acos(Math.min(1, r / d));
      const pick = [f + w, f - w].map(a => ({ a, y: K[0] + r * Math.cos(a), z: K[1] + r * Math.sin(a) })).sort((a, b) => s * (a.z - b.z))[0];
      const p = []; for (let i = 0; i <= 12; i++) p.push([s * ROLL * i / 12 * 0.94, 0.02]);
      const A = [s * ROLL * 0.94, 0.02], u = [pick.y - Q[0], pick.z - Q[1]], l = Math.hypot(...u), B = [Q[0] + u[0] / l * 0.05, Q[1] + u[1] / l * 0.05];
      for (let i = 1; i <= 6; i++) { const t = i / 6, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; p.push([a * A[0] + b * Q[0] + c * B[0], a * A[1] + b * Q[1] + c * B[1]]); }
      for (let i = 1; i <= 8; i++) p.push([B[0] + (pick.y - B[0]) * i / 8, B[1] + (pick.z - B[1]) * i / 8]);
      const cr = (pick.y - K[0]) * u[1] - (pick.z - K[1]) * u[0], dir = Math.sign(cr) || 1;   // keep turning the way it arrived
      for (let i = 1; i <= 34; i++) { const a = pick.a + dir * i / 34 * 2.9, q = r + 0.003; p.push([K[0] + q * Math.cos(a), K[1] + q * Math.sin(a)]); }
      return p;
    };
    const up = half(1, rUp), low = half(-1, rLow), out = [];
    let s = 0; const U = up.map((p, i) => { if (i) s += Math.hypot(p[0] - up[i - 1][0], p[1] - up[i - 1][1]); return [s, ...p]; });
    s = 0; const D = low.map((p, i) => { if (i) s -= Math.hypot(p[0] - low[i - 1][0], p[1] - low[i - 1][1]); return [s, ...p]; });
    out.push(...D.reverse().slice(0, -1), ...U); return out;
  }

  // ---------- the scene ----------
  let gl, cv, P = {}, T = {}, B = {}, G = null, w = 0, h = 0, ms = 4, first = 0, count = 1, lost = false, tris = 0, mod = null, exitP = [0, 0, 0];
  const photos = new Map();   // album index → texture of its cover, whole

  function supported() {
    try { const c = document.createElement('canvas').getContext('webgl2'); const ok = !!(c && c.getExtension('EXT_color_buffer_float')); if (c) { const e = c.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } return ok; }
    catch (e) { return false; }
  }
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); p['s' + t] = o; }
    gl.linkProgram(p); return { p, vs, fs };
  }
  function ready(o) {
    const p = o.p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('projector shader: ' + [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map(t => gl.getShaderInfoLog(p['s' + t])).join(' ') + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function target(W, H, mips, fmt) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(W, H))) + 1 : 1, fmt || gl.RGBA16F, W, H);
    filt(gl.TEXTURE_2D, mips);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w: W, h: H };
  }
  function filt(k, mips) {
    gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(k, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(k, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  const drop = o => { if (!o) return; gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); if (o.r) gl.deleteRenderbuffer(o.r); if (o.d) gl.deleteRenderbuffer(o.d); };

  // layers = number of frames on the film, k0 = the number of the first one (the leader has negative numbers)
  function setup(canvas, layers, k0) {
    cv = canvas; lost = false; photos.clear(); T = {}; B = {}; G = null; w = h = 0; first = k0; count = layers;
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return false;
    canvas.addEventListener('webglcontextlost', () => { if (cv === canvas) lost = true; });
    const src = { gate: [VS_TRI, FS_GATE], lens: [VS_TRI, FS_LENS], room: [VS_TRI, FS_ROOM], mesh: [VS_MESH, FS_MESH], film: [VS_FILM, FS_FILM], dust: [VS_DUST, FS_DUST], beam: [VS_TRI, FS_BEAM], down: [VS_TRI, FS_DOWN], up: [VS_TRI, FS_UP], end: [VS_TRI, FS_END] };
    const raw = {}; for (const k in src) raw[k] = prog(...src[k]);
    try { for (const k in raw) P[k] = ready(raw[k]); } catch (e) { console.warn(e.message); return false; }
    const m = machine(); B.parts = m.parts; tris = m.data.length / 21;
    const buf = (vao, data, use) => { gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
    B.mesh = gl.createVertexArray(); buf(B.mesh, m.data, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); });
    B.film = gl.createVertexArray(); B.fb = buf(B.film, 200 * 2 * 28, gl.DYNAMIC_DRAW); B.fd = new Float32Array(200 * 14);
    [[0, 4, 0], [1, 3, 16]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); });
    B.none = gl.createVertexArray(); gl.bindVertexArray(null);
    // the film: one layer per frame
    T.s = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.s); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.SRGB8_ALPHA8, LW, LH, layers); filt(gl.TEXTURE_2D_ARRAY, true);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); T.an = an;
    if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const small = Math.min(innerWidth, innerHeight) < 600;
    T.g = target(small ? 576 : 768, small ? 384 : 512, true); T.b = target(small ? 576 : 768, small ? 384 : 512, true);
    ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    return true;
  }
  function size(W, H) {
    if (W === w && H === h) return; w = W; h = H; cv.width = W; cv.height = H;
    drop(T.c); drop(T.v); (T.gl || []).forEach(drop); if (G) { gl.deleteFramebuffer(G.f); gl.deleteRenderbuffer(G.r); gl.deleteRenderbuffer(G.d); }
    G = { f: gl.createFramebuffer(), r: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, G.r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA16F, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, G.r);
    gl.bindRenderbuffer(gl.RENDERBUFFER, G.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, G.d);
    T.c = target(W, H);
    if (T.z) gl.deleteTexture(T.z);
    T.z = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, W, H);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.z, 0);
    T.v = target(Math.max(2, W >> 1), Math.max(2, H >> 1));
    T.gl = [2, 3, 4, 5, 6].map(i => target(Math.max(2, W >> i), Math.max(2, H >> i)));
  }
  function layer(k, canvas) { if (!gl || lost) return; gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.s); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k - first, LW, LH, 1, gl.RGBA, gl.UNSIGNED_BYTE, canvas); T.dirty = true; }
  function photo(k, img) {   // the whole cover for the moment it is in focus; at most four are kept
    if (!gl || lost) return; let t = photos.get(k); if (t) return;
    t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); filt(gl.TEXTURE_2D, true);
    if (T.an) gl.texParameterf(gl.TEXTURE_2D, T.an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    photos.set(k, t); if (photos.size > 4) { const old = [...photos.keys()].reduce((a, b) => Math.abs(b - k) > Math.abs(a - k) ? b : a); gl.deleteTexture(photos.get(old)); photos.delete(old); }
  }
  const hasPhoto = k => photos.has(k);

  // where the machine stands: S = { pos, yaw, pitch, scale }
  function place(m) {
    const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw), cx = Math.cos(m.pitch), sx = Math.sin(m.pitch), s = m.scale;
    mod = new Float32Array([cy * s, 0, -sy * s, 0, sy * sx * s, cx * s, cy * sx * s, 0, sy * cx * s, -sx * s, cy * cx * s, 0, ...m.pos, 1]);
    exitP = at(mod, [0, 0, -0.77]); return { lamp: at(mod, [0.04, 0.05, 0.74]), gate: at(mod, [0, 0, 0.1]) };
  }
  function camera(c, asp) {
    const F = norm(c.dir), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), ty = c.tan, tx = ty * asp;
    const V = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, c.pos), -dot(U, c.pos), dot(F, c.pos), 1]);
    const pr = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(FAR + NEAR) / (FAR - NEAR), -1, 0, 0, -2 * FAR * NEAR / (FAR - NEAR), 0]);
    return { F, R, U, vp: mul(pr, V), tx, ty };
  }
  let cam = null;
  const PITCH_F = LH / (16 * MM);   // from one frame to the next, in heights of the picture
  const project = (p, c) => { const m = (c ? camera(c, w / h) : cam).vp, W = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / W * .5 + .5, .5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / W * .5, W]; };
  // a frame on the straight run of film, by its distance from the gate: its corners on the screen (0…1)
  const frameAt = s => [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]].map(([x, y]) => project(at(mod, [x * FILM_W, s + y * PITCH, 0.02])));

  function draw(S) {
    if (!gl || lost || !w) return;
    const set = (o, k, ...v) => { const l = o.u[k]; if (l === undefined) return; gl['uniform' + v.length + 'f'](l, ...v); };
    const tex = (o, k, unit, t, kind) => { const l = o.u[k]; if (l === undefined) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind || gl.TEXTURE_2D, t); gl.uniform1i(l, unit); };
    const use = o => { gl.useProgram(o.p); return o; };
    const full = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : w, t ? t.h : h); gl.bindVertexArray(B.none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    if (T.dirty) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.s); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); T.dirty = false; }
    const mc = place(S.machine); cam = camera(S.cam, w / h);

    let o = use(P.gate); tex(o, 'tS', 0, T.s, gl.TEXTURE_2D_ARRAY); set(o, 'uPos', S.film); set(o, 'uSmear', S.smear); set(o, 'uFirst', first); set(o, 'uCount', count); set(o, 'uWeave', S.weave[0], S.weave[1]); full(T.g);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.g.t); gl.generateMipmap(gl.TEXTURE_2D);
    const R = S.blur / (1 + 2 * M); o = use(P.lens); tex(o, 'tG', 0, T.g.t); set(o, 'uR', R); set(o, 'uLod', Math.max(0, Math.log2(Math.max(1e-4, R) * T.g.w / 3.4))); full(T.b);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.b.t); gl.generateMipmap(gl.TEXTURE_2D);

    const wall = p => { tex(p, 'tB', 0, T.b.t); set(p, 'uW', S.wall[0], S.wall[1], S.wall[2], S.wall[3]); set(p, 'uLamp', S.lamp); set(p, 'uHalo', S.halo); set(p, 'uFit', S.glow[0], S.glow[1]); };
    const eye = p => { set(p, 'uC', ...S.cam.pos); set(p, 'uF', ...cam.F); set(p, 'uRt', ...cam.R); set(p, 'uU', ...cam.U); set(p, 'uTan', cam.tx, cam.ty); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.f); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false);
    o = use(P.room); wall(o); eye(o); const ph = photos.get(S.photo); set(o, 'uSharp', ph ? S.sharp : 0); tex(o, 'tP', 1, ph || T.b.t); const off = S.sharp ? S.film - Math.round(S.film) : 0; set(o, 'uOff', off); set(o, 'uPh', .5 + S.whole[0], .5 + S.whole[1] + off * PITCH_F, S.whole[2], S.whole[3]); set(o, 'uWin', .5 + S.shown[0], .5 + S.shown[1] + off * PITCH_F, S.shown[2], S.shown[3]); set(o, 'uDim', S.dim); set(o, 'uT', S.t); set(o, 'uWarm', ...mc.lamp);
    gl.bindVertexArray(B.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (S.dim < 0.995) {
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const lit = p => { wall(p); eye(p); gl.uniformMatrix4fv(p.u.uVP, false, cam.vp); gl.uniformMatrix4fv(p.u.uMod, false, mod); set(p, 'uLampP', ...mc.lamp); set(p, 'uGateP', ...mc.gate); set(p, 'uDim', S.dim); };
      o = use(P.mesh); lit(o); gl.bindVertexArray(B.mesh);
      const part = (n, a, b, c, d) => { set(o, 'uSp', a, b, c, d); gl.drawArrays(gl.TRIANGLES, ...B.parts[n]); };
      part('body', 0, 0, 0, 0); part('ring', 1, S.ring, 0, 0); part('up', 0, S.spin[0], S.wound[0], 1); part('low', 0, S.spin[1], S.wound[1], -1);
      const pt = path(S.wound[0], S.wound[1]), D = B.fd; let n = 0;
      pt.forEach((p, i) => {
        const a = pt[Math.max(0, i - 1)], b = pt[Math.min(pt.length - 1, i + 1)], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz) || 1;
        for (const x of [-1, 1]) { D[n++] = p[0]; D[n++] = p[1]; D[n++] = p[2]; D[n++] = x; D[n++] = 0; D[n++] = -dz / l; D[n++] = dy / l; }
      });
      gl.bindVertexArray(B.film); gl.bindBuffer(gl.ARRAY_BUFFER, B.fb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n);
      o = use(P.film); lit(o); tex(o, 'tS', 1, T.s, gl.TEXTURE_2D_ARRAY); set(o, 'uPos', S.film); set(o, 'uSmear', S.smear); set(o, 'uFirst', first); set(o, 'uCount', count); set(o, 'uHov', 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n / 7);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.depthMask(false);
      if (S.haze > 0.01) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); o = use(P.dust); wall(o); gl.uniformMatrix4fv(o.u.uVP, false, cam.vp); set(o, 'uE', ...exitP); set(o, 'uT', S.t); set(o, 'uH', S.haze); set(o, 'uSize', h * 0.0125);
        gl.bindVertexArray(B.none); gl.drawArrays(gl.POINTS, 0, S.motes); gl.disable(gl.BLEND);
      }
      gl.disable(gl.DEPTH_TEST);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.c.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    o = use(P.beam); wall(o); eye(o); tex(o, 'tZ', 1, T.z); set(o, 'uE', ...exitP); set(o, 'uT', S.t); set(o, 'uHaze', S.haze); set(o, 'uClear', S.clear || 0); set(o, 'uSeed', S.frame % 64); full(T.v);
    o = use(P.down); let prev = T.c; T.gl.forEach((t, i) => { tex(o, 'tX', 0, prev.t); set(o, 'uCut', i ? 0 : 1.0); full(t); prev = t; });
    o = use(P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.gl.length - 1; i > 0; i--) { tex(o, 'tX', 0, T.gl[i].t); full(T.gl[i - 1]); } gl.disable(gl.BLEND);
    o = use(P.end); tex(o, 'tX', 0, T.c.t); tex(o, 'tV', 1, T.v.t); tex(o, 'tGl', 2, T.gl[0].t); set(o, 'uGlow', 0.32 * (1 - S.dim)); set(o, 'uGrain', S.grain * (1 - S.dim)); set(o, 'uSeed', S.seed); set(o, 'uVig', 0.55 * (1 - S.dim)); full(null);
  }
  function dispose() { if (gl) { const e = gl.getExtension('WEBGL_lose_context'); lost = true; if (e) e.loseContext(); } gl = null; photos.clear(); }

  return { supported, setup, size, layer, photo, hasPhoto, draw, dispose, project, frameAt, lost: () => lost, info: () => ({ w, h, tris, ms }), LW, LH, MM, PITCH, WZ };
})();
