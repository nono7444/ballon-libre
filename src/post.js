// Image finale : la scene est dessinee a la taille que l'appareil tient, puis agrandie en suivant les contours et affinee.
import * as THREE from 'three';
const VS = 'out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const TONE = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D s;
vec3 fit(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.432951)+.238081;return a/b;}
void main(){vec3 c=min(texture(s,u).rgb,vec3(60.))*1.02/.6;
c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=fit(c);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;c=clamp(c,0.,1.);
c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(.41667))-.055,step(.0031308,c));o=vec4(c,1.);}`;
// agrandissement directionnel : 12 points autour du pixel, noyau etire le long du contour
const UP = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D s;uniform vec2 z;uniform float k;
float L(vec3 c){return c.g+.5*(c.r+c.b);}
void acc(inout vec3 A,inout float W,vec2 d,vec2 dir,vec2 len,float lob,vec3 c){vec2 v=vec2(dot(d,dir),dot(d,vec2(-dir.y,dir.x)))*len;float r=min(dot(v,v),1./lob);float a=.4*r-1.,b=lob*r-1.;a*=a;b*=b;a=1.5625*a-.5625;float w=a*b;A+=c*w;W+=w;}
void grad(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e){float x=d-b;dir.x+=x*w;float q=max(abs(d-c),abs(c-b));q=clamp(abs(x)/max(q,1e-5),0.,1.);len+=q*q*w;float y=e-a;dir.y+=y*w;q=max(abs(e-c),abs(c-a));q=clamp(abs(y)/max(q,1e-5),0.,1.);len+=q*q*w;}
void main(){vec2 p=u*z-.5,fp=floor(p),f=p-fp;ivec2 i=ivec2(fp),m=ivec2(z)-1;
#define T(x,y) texelFetch(s,clamp(i+ivec2(x,y),ivec2(0),m),0).rgb
vec3 b=T(0,-1),c=T(1,-1),e=T(-1,0),F=T(0,0),g=T(1,0),h=T(2,0),I=T(-1,1),j=T(0,1),K=T(1,1),l=T(2,1),n=T(0,2),q=T(1,2);
float lb=L(b),lc=L(c),le=L(e),lf=L(F),lg=L(g),lh=L(h),li=L(I),lj=L(j),lk=L(K),ll=L(l),ln=L(n),lq=L(q);
vec2 d=vec2(0.);float t=0.;grad(d,t,(1.-f.x)*(1.-f.y),lb,le,lf,lg,lj);grad(d,t,f.x*(1.-f.y),lc,lf,lg,lh,lk);grad(d,t,(1.-f.x)*f.y,lf,li,lj,lk,ln);grad(d,t,f.x*f.y,lg,lj,lk,ll,lq);
float r=dot(d,d);d=r<1e-5?vec2(1.,0.):d*inversesqrt(r);t*=.5;t*=t;float st=1./max(abs(d.x),abs(d.y));vec2 len=vec2(1.+(st-1.)*t,1.-.5*t);float lob=.5-.29*t;vec3 A=vec3(0.);float W=0.;
acc(A,W,vec2(0,-1)-f,d,len,lob,b);acc(A,W,vec2(1,-1)-f,d,len,lob,c);acc(A,W,vec2(-1,0)-f,d,len,lob,e);acc(A,W,-f,d,len,lob,F);acc(A,W,vec2(1,0)-f,d,len,lob,g);acc(A,W,vec2(2,0)-f,d,len,lob,h);acc(A,W,vec2(-1,1)-f,d,len,lob,I);acc(A,W,vec2(0,1)-f,d,len,lob,j);acc(A,W,vec2(1,1)-f,d,len,lob,K);acc(A,W,vec2(2,1)-f,d,len,lob,l);acc(A,W,vec2(0,2)-f,d,len,lob,n);acc(A,W,vec2(1,2)-f,d,len,lob,q);
vec3 lo=min(min(F,g),min(j,K)),hi=max(max(F,g),max(j,K));vec3 x=A/W;vec3 av=(b+c+e+h+I+l+n+q)*.125;x+=(x-av)*k*(1.-clamp(dot(hi-lo,vec3(.5)),0.,1.)*.6);vec3 mg=(hi-lo)*.12;o=vec4(clamp(x,lo-mg,hi+mg),1.);}`;
export class Post {
  constructor(R) {
    this.R = R; const g = R.getContext(), hd = !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); this.ok = R.capabilities.isWebGL2 !== false && hd; if (!this.ok) return;
    this.cam = new THREE.Camera(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); const mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.b = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter }); this.m1 = mk(TONE, { s: { value: this.a.texture } }); this.m2 = mk(UP, { s: { value: this.b.texture }, z: { value: new THREE.Vector2() }, k: { value: .35 } });
  }
  size(w, h) { if (!this.ok || this.w === w && this.h === h) return; this.w = w; this.h = h; this.a.setSize(w, h); this.b.setSize(w, h); this.m2.uniforms.z.value.set(w, h); }
  render(scene, cam) {
    const R = this.R; if (!this.ok || !this.on) return R.render(scene, cam);
    R.setRenderTarget(this.a); R.clear(); R.render(scene, cam); const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; this.q.material = this.m1; R.setRenderTarget(this.b); R.render(this.sc, this.cam); this.q.material = this.m2; R.setRenderTarget(null); R.render(this.sc, this.cam); R.shadowMap.autoUpdate = au;
  }
}
