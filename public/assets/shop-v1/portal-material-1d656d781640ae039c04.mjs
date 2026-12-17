const vertexShader=`varying vec2 vUv;varying vec3 vView;varying vec3 vNormal;
void main(){vUv=uv;vec4 view=modelViewMatrix*vec4(position,1.);vView=view.xyz;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*view;}`;
const fragmentShader=`precision highp float;
uniform float uTime;uniform float uDepth;varying vec2 vUv;varying vec3 vView;varying vec3 vNormal;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
 // Project the view ray onto a virtual plane behind the cloth. Points along
 // the same screen ray sample the same stars, regardless of mesh rotation/UVs.
 vec2 windowUv=vView.xy/max(.01,-vView.z)*5.5;
 vec2 clothUv=(vUv-.5)*vec2(1.,1.7);
 vec2 uv=mix(clothUv,windowUv,uDepth);float light=.0003;
 for(int j=0;j<9;j++){
  float i=float(j),depth=(i+1.)/9.;float scale=14.+i*8.;
  vec2 p=rot(i*1.792+uTime*(.012+.002*i))*uv;
  p*=mix(1.,.65+.7*depth,uDepth);
  p+=vec2(uTime*(.008+i*.0013),-uTime*(.005+i*.0017));p*=scale;
  vec2 cell=floor(p),f=fract(p);float seed=hash(cell+vec2(i*33.7,i*8.1));
  vec2 center=.18+.64*vec2(hash(cell+17.+i),hash(cell+41.+i));vec2 d=f-center;
  float r=mix(.035,.12,hash(cell+71.));float dist=length(d);
  float aa=min(.065,max(fwidth(p.x),fwidth(p.y))*.4);
  float dotLight=1.-smoothstep(max(0.,r-aa),r+aa,dist);
  float power=mix(.002,.065,1.-depth)*(.60+.4*sin(uTime*.6+seed*40.));
  if(seed>.83)power*=2.8;
  if(seed<.28)power=0.;
  light+=dotLight*power;
  // Occasional small sharp points, not a glowing icon or an opaque particle sheet.
  if(seed>.985 && j<3){float dx=abs(d.x),dy=abs(d.y);float crossLight=exp(-min(dx,dy)*55.)*exp(-max(dx,dy)*12.);light+=crossLight*.25;}
 }
 vec3 color=vec3(min(light,1.));gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createPortalMaterial(THREE){return new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:{uTime:{value:0},uDepth:{value:1}},side:THREE.DoubleSide,toneMapped:false});}
export function updatePortalMaterial(material,ms,still){const old=material.userData.portalLast??ms;material.userData.portalLast=ms;if(!still)material.uniforms.uTime.value+=Math.max(0,Math.min(100,ms-old))/1000;}
