/**
 * WebGL 1. Every program shares one set of uniforms. The unit of length is the rest radius of the
 * body, and colors are mixed in OKLab. The output is premultiplied, and `emit` keeps rgb <= alpha:
 * without it WebKit alone paints yellow and cyan specks where the halo ends.
 */
const GLSL_COMMON = `
precision highp float;
uniform vec4 uBox;     /* centre x, centre y, rest radius (device px), half canvas in rest radii */
uniform vec4 uShape;   /* scale, wobble amplitude, lobe frequency, level */
uniform vec4 uFlow;    /* flow phase, spin phase, warp, swirl */
uniform vec4 uRing;    /* alpha, radius, fullness (0 arc .. 1 circle), head angle */
uniform vec4 uTone;    /* glow, scheme (0 light .. 1 dark), small (0 .. 1), saturation */
uniform vec4 uPulse[4];/* radius, alpha, half width, unused */
uniform vec3 uK1;      /* OKLab */
uniform vec3 uK2;
uniform vec3 uK3;
const float TAU = 6.2831853;
vec4 perm(vec4 x){ return mod((34.0*x + 1.0)*x, 289.0); }
/* 3D gradient noise, about -1 .. 1 */
float noise(vec3 p){
  vec3 i = mod(floor(p), 289.0), f = fract(p);
  vec3 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  vec4 ox = vec4(0.0,1.0,0.0,1.0), oy = vec4(0.0,0.0,1.0,1.0);
  vec4 h = perm(perm(i.x + ox) + i.y + oy);
  vec4 a = perm(h + i.z), b = perm(h + i.z + 1.0);
  vec4 ax = fract(a*0.1429)*2.0 - 1.0, ay = fract(a*0.0732)*2.0 - 1.0, az = fract(a*0.3713)*2.0 - 1.0;
  vec4 bx = fract(b*0.1429)*2.0 - 1.0, by = fract(b*0.0732)*2.0 - 1.0, bz = fract(b*0.3713)*2.0 - 1.0;
  vec4 dx = f.x - ox, dy = f.y - oy;
  vec4 na = (ax*dx + ay*dy + az*f.z) * inversesqrt(ax*ax + ay*ay + az*az + 0.02);
  vec4 nb = (bx*dx + by*dy + bz*(f.z - 1.0)) * inversesqrt(bx*bx + by*by + bz*bz + 0.02);
  vec4 m = mix(na, nb, u.z);
  vec2 n = mix(m.xz, m.yw, u.x);
  return mix(n.x, n.y, u.y) * 1.55;
}
/* noise around a circle, off the lattice's axes so the lobes are never square */
float lobes(vec2 d, float f, float t){ return noise((d.x*vec3(0.80, 0.36, -0.48) + d.y*vec3(-0.18, 0.90, 0.39))*f + t*vec3(0.56, -0.23, 0.79)); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 toRgb(vec3 k){
  float l = k.x + 0.3963377774*k.y + 0.2158037573*k.z;
  float m = k.x - 0.1055613458*k.y - 0.0638541728*k.z;
  float s = k.x - 0.0894841775*k.y - 1.2914855480*k.z;
  l = l*l*l; m = m*m*m; s = s*s*s;
  vec3 c = vec3(4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
               -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
               -0.0041960863*l - 0.7034186147*m + 1.7076147010*s);
  c = clamp(c, 0.0, 1.0);
  return mix(12.92*c, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c));
}
/* The signal ring: whole when listening, an arc that turns when thinking; the pulses travel through it. */
float signal(vec2 p, float r, float px){
  float w = max(0.009, px*mix(0.6, 0.9, uTone.z)) * mix(1.0, 1.5, uTone.z);
  float s = fract((uRing.w - atan(p.y, p.x))/TAU);
  float arc = pow(clamp(1.0 - s/0.42, 0.0, 1.0), 1.3) * smoothstep(0.0, 0.012, s);
  /* the whole ring is not even: a slow light goes round it */
  float lit = mix(0.42 + 0.58*(0.5 + 0.5*cos(TAU*s)), 0.9, uTone.z);
  float vis = mix(arc, lit, uRing.z);
  float core = 1.0 - smoothstep(w - 0.7*px, w + 0.9*px, abs(r - uRing.y));
  float halo = exp(-abs(r - uRing.y)*mix(20.0, 14.0, uTone.z))*0.24;
  float v = uRing.x*vis*(core*0.9 + halo);
  for (int i = 0; i < 4; i++) {
    float d = abs(r - uPulse[i].x);
    float ww = max(uPulse[i].z, px*0.7);
    v += uPulse[i].y*(exp(-d*d/(ww*ww))*0.8 + exp(-d*11.0)*0.18);
  }
  return v;
}
`;
const GLSL_DITHER = `/* premultiplied out: a color above its alpha comes back as specks where the engine divides again (WebKit) */
vec4 emit(vec4 c, float dz){ float a = clamp(c.a + dz*step(0.004, c.a), 0.0, 1.0); return vec4(clamp(c.rgb + dz*step(0.004, c.a), 0.0, a), a); }
float dither(){ return (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5)/255.0; }
`;
export const VS_QUAD = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

export const FS_FLUID = `${GLSL_COMMON}${GLSL_DITHER}
void main(){
  vec2 p = (gl_FragCoord.xy - uBox.xy)/uBox.z;
  float r = length(p), px = 1.0/uBox.z, dark = uTone.y, small = uTone.z;
  vec2 dir = r > 1e-4 ? p/r : vec2(1.0, 0.0);

  /* outline */
  float n1 = lobes(dir, uShape.z, uFlow.x*1.7 + 3.0);
  float n2 = lobes(dir, uShape.z*1.75, uFlow.x*2.4 + 19.0);
  float rho = uShape.x*(1.0 + uShape.y*(n1*1.2 + n2*0.32));
  float d = r/rho;
  float cov = 1.0 - smoothstep(rho - 0.75*px, rho + 0.75*px, r);

  vec4 col = vec4(0.0);
  if (cov > 0.0) {
    float dd = min(d, 1.0), z = sqrt(max(0.0, 1.0 - dd*dd));
    vec3 nrm = vec3(p/rho, z);
    float inv = 1.0 - dd;
    vec3 q = nrm;
    q.xy = rot(uFlow.w*inv*inv + uFlow.y)*q.xy;
    q *= mix(0.86, 0.72, small);
    float t = uFlow.x;
    vec3 w = vec3(noise(q*0.90 + vec3(0.0, 0.0, t)),
                  noise(q*0.90 + vec3(5.2, 1.3, -t)),
                  noise(q*0.90 + vec3(-3.1, 7.7, t*0.8)));
    float f = noise(q*0.80 + w*uFlow.z*0.95 + vec3(t*0.4, 0.0, 4.0));
    float g = noise(q*0.85 - w*uFlow.z*0.80 + vec3(9.0, -t*0.5, 2.0));

    /* two wide fields of color, then bright folds where the second one turns over */
    vec3 k = mix(uK1, uK2, smoothstep(-0.42, 0.38, f));
    /* a sheet of silk: lit along its edge, thinning inward, so it folds instead of drawing a line */
    float sg = g + 0.22*w.y;
    float fold = smoothstep(-0.26, 0.07, sg)*exp(-max(sg - 0.05, 0.0)*1.5);
    float g2 = noise(nrm*0.8 + w.yzx*uFlow.z*0.8 + vec3(-6.0, 3.0, t*0.6));
    float deep = smoothstep(-0.30, 0.10, g2)*exp(-max(g2 - 0.08, 0.0)*2.2);
    k = mix(k, uK1, deep*0.45*(1.0 - fold));
    k.x -= deep*0.05*(1.0 - fold);
    k = mix(k, uK3, fold*fold*0.80);
    k.x += fold*(0.02 + 0.08*uShape.w) + w.x*0.04;

    /* a sphere: light from the top left, a deep lower limb, a lit rim */
    vec3 L = normalize(vec3(-0.45, 0.62, 0.64));
    float lam = dot(nrm, L);
    float fres = pow(1.0 - z, 2.2);
    k.x += mix(0.085, 0.12, dark)*lam - mix(0.03, 0.09, dark);
    k.x -= smoothstep(0.35, 1.0, dd)*smoothstep(0.2, -0.9, lam)*mix(0.07, 0.15, dark);
    vec3 rim = mix(uK2, uK3, 0.5 + 0.5*n1);
    rim.x = mix(rim.x*0.93, min(0.93, rim.x + 0.20), dark);
    k = mix(k, rim, fres*mix(0.62, 0.82, dark));
    /* core: the light inside, brighter with the voice */
    k.x += exp(-dd*dd*3.2)*(0.03 + 0.10*uShape.w);
    /* soft window reflection, and its bounce */
    vec2 h = rot(0.62)*(nrm.xy - vec2(-0.40, 0.50));
    float spec = exp(-(h.x*h.x*7.0 + h.y*h.y*26.0));
    vec2 h2 = nrm.xy - vec2(0.36, -0.62);
    float bounce = exp(-dot(h2, h2)*9.0);
    k = mix(k, vec3(0.985, k.yz*0.18), spec*mix(0.72, 0.58, dark));
    k.x += bounce*0.07;
    k.yz *= uTone.w;
    k.x = clamp(k.x, 0.0, 0.99);
    col = vec4(toRgb(k), 1.0)*cov;
  }

  /* outside: the halo and the signal */
  float edge = 1.0 - smoothstep(uBox.w*0.80, uBox.w*0.985, r);
  float out1 = max(r - rho, 0.0);
  vec3 hk = mix(uK2, mix(uK1, uK3, 0.5 + 0.5*n1), 0.55);
  hk.yz *= uTone.w;
  vec2 ps = p + vec2(0.0, 0.10*(1.0 - dark));               /* light: a colored shadow, a little low */
  float hr = max(length(ps) - rho*mix(0.97, 1.0, dark), 0.0);
  float halo = uTone.x*(exp(-hr*mix(6.0, 4.3, dark))*mix(0.42, 0.46, dark) + exp(-hr*18.0)*mix(0.10, 0.20, dark));
  halo *= edge*mix(1.0, 0.75, small);
  float sig = signal(p, r, px)*edge;
  vec3 sk = mix(uK2, uK3, 0.5);
  sk.yz *= uTone.w;
  sk.x = mix(min(sk.x, 0.62), max(sk.x, 0.80), dark);
  float sa = clamp(sig, 0.0, 1.0);
  vec4 outside = vec4(toRgb(vec3(mix(hk.x, hk.x + 0.02, dark), hk.yz)), 1.0)*clamp(halo, 0.0, 1.0);
  outside = vec4(toRgb(sk), 1.0)*sa + outside*(1.0 - sa);
  col += outside*(1.0 - cov);
  gl_FragColor = emit(col, dither());
}`;

export const FS_RINGS = `${GLSL_COMMON}${GLSL_DITHER}
uniform vec4 uStrand; /* tilt (rad), spread, stream amount, stream phase */
uniform vec2 uStrand2;/* rest radius of the strands, glass */
void main(){
  vec2 p = (gl_FragCoord.xy - uBox.xy)/uBox.z;
  float r = length(p), px = 1.0/uBox.z, dark = uTone.y, small = uTone.z;
  float edge = 1.0 - smoothstep(uBox.w*0.80, uBox.w*0.985, r);
  vec3 acc = vec3(0.0); float alpha = 0.0;

  /* a breath of glass inside, so it is still an orb and not five lines */
  float inner = smoothstep(uShape.x*1.02, uShape.x*0.25, r);
  float rimg = exp(-abs(r - uShape.x*0.9)*7.0);
  float gk = uTone.x*(smoothstep(uShape.x*0.95, uShape.x*0.1, r)*0.07*uStrand2.y + smoothstep(uShape.x*0.2, uShape.x*0.92, r)*inner*0.5*uStrand2.y + rimg*mix(0.16, 0.24, dark))*edge;
  vec3 k0 = mix(uK1, uK2, 0.5 + 0.5*p.y); k0.yz *= uTone.w;
  acc = toRgb(k0)*gk; alpha = gk;

  for (int i = 0; i < 5; i++) {
    if (small > 0.6 && i > 2) break;                         /* three strands when small */
    float fi = float(i), nS = small > 0.6 ? 3.0 : 5.0;
    float u = fi/(nS - 1.0) - 0.5;
    float ori = uFlow.y*(1.0 + 0.16*fi) + fi*(TAU*0.5/nS);
    vec2 q = rot(ori)*p;
    float ct = cos(uStrand.x*(1.0 - 0.05*fi));
    float fz = q.y;                                          /* > 0 far half, < 0 near half */
    q.y /= ct;
    float ql = length(q), a = atan(q.y, q.x);
    vec2 qd = ql > 1e-4 ? q/ql : vec2(1.0, 0.0);
    float s = fract(uStrand.w + fi/nS);                      /* the stream: radii that travel */
    float base = mix(uStrand2.x + u*uStrand.y, mix(0.42, 1.36, s), uStrand.z);
    float R0 = uShape.x*base, grad = length(vec2(qd.x, qd.y/ct));
    if (max(abs(ql - R0)/max(grad, 1e-3), r - R0) > 0.34 + uShape.y*1.3) continue; /* too far to see: no noise */
    float n = lobes(qd, uShape.z, uFlow.x*1.6 + fi*0.5)
            + 0.28*lobes(qd, uShape.z*1.7, uFlow.x*2.3 + fi + 9.0);
    float fade = mix(1.0, smoothstep(0.0, 0.22, s)*(1.0 - smoothstep(0.62, 1.0, s)), uStrand.z);
    float R = R0*(1.0 + uShape.y*n);
    float dist = max(abs(ql - R)/max(grad, 1e-3), r - R);     /* the second term stops the glow spiking at the tips */
    float th = mix(0.024, 0.052, small)*(0.65 + 0.55*sin(a + fi*1.3 + uFlow.x*2.0)*(1.0 - small) + 0.45*uShape.w);
    th = max(th, px*0.55);
    float core = 1.0 - smoothstep(th - 0.6*px, th + 1.0*px, dist);
    float glow = uTone.x*max(0.0, exp(-dist*mix(15.0, 12.0, small)) - 0.006)*mix(0.26, 0.42, dark);
    float depth = mix(1.0, mix(0.40, 1.0, smoothstep(0.35, -0.35, fz)), smoothstep(0.2, 0.8, uStrand.x));
    /* a bead runs along each strand while the ring fullness is an arc (thinking) */
    float hd = fract((uRing.w*(1.0 + 0.13*fi) + fi*1.9 - a)/TAU);
    float bead = uRing.x*(1.0 - uRing.z)*pow(clamp(1.0 - hd/0.45, 0.0, 1.0), 2.0)*smoothstep(0.0, 0.03, hd);
    float v = (core*(0.78 + bead*0.6) + glow*(0.8 + bead*1.6))*depth*fade*edge;
    vec3 k = u < 0.0 ? mix(uK2, uK1, -u*2.0) : mix(uK2, uK3, u*2.0);
    k.x += mix(-0.02, 0.06, dark) + bead*mix(0.0, 0.14, dark);
    float over = max(k.x - 0.70, 0.0)*(1.0 - dark);           /* on white a pale color is darkened and keeps its strength */
    k.x -= over; k.yz *= 1.0 + over*2.2;
    k.yz *= uTone.w;
    v = clamp(v, 0.0, 1.0);
    vec3 c = toRgb(k);
    acc = mix(c*v + acc*(1.0 - v), acc + c*v, dark*0.7);
    alpha = v + alpha*(1.0 - v);
  }
  float sig = signal(p, r, px)*edge*uRing.z;                 /* listening keeps the still ring too */
  vec3 sk = mix(uK2, uK3, 0.5); sk.x = mix(min(sk.x, 0.62), max(sk.x, 0.80), dark); sk.yz *= uTone.w;
  sig = clamp(sig, 0.0, 1.0);
  acc = toRgb(sk)*sig + acc*(1.0 - sig); alpha = sig + alpha*(1.0 - sig);
  gl_FragColor = emit(vec4(acc, max(alpha, max(acc.r, max(acc.g, acc.b))*dark)), dither());
}`;

export const VS_DOTS = `${GLSL_COMMON}
attribute float aI;
uniform vec4 uDots;    /* count, point size (device px), galaxy 0..1, stream -1..1 */
uniform vec2 uView;    /* canvas size in device px */
varying vec4 vK;       /* lab + alpha */
varying float vS;
void main(){
  float t = (aI + 0.5)/uDots.x;
  float ph = aI*2.39996323;
  float y = 1.0 - 2.0*t, rr = sqrt(1.0 - y*y);
  vec3 s = vec3(cos(ph)*rr, y, sin(ph)*rr);
  float h = fract(sin(aI*12.9898)*43758.547);
  /* the sphere turns about a tilted axis */
  s.xz = rot(uFlow.y)*s.xz;
  float n = noise(s*uShape.z*1.5 + vec3(0.0, uFlow.x*1.2, uFlow.x*0.7));
  float lift = 1.0 + uShape.y*(n*2.1 + 0.15);
  /* the stream: one dot in three leaves the surface (speaking) or comes to it (listening) */
  float st = abs(uDots.w), inS = step(0.60, h)*st;
  vec3 a = s*lift*0.96*uShape.x;
  a.yz = rot(-0.42)*a.yz;
  /* they form the same figures as the lines of the other variants: the still ring and the ripples */
  float slot = floor(fract(h*17.3)*4.0);
  vec4 pu = slot < 1.0 ? uPulse[0] : slot < 2.0 ? uPulse[1] : slot < 3.0 ? uPulse[2] : uPulse[3];
  float still = step(uDots.w, 0.0)*step(0.5, fract(h*5.9));
  float ringA = aI*2.39996323 + uFlow.y*0.6;
  float ringR = mix(pu.x, uRing.y, still)*(1.0 + (fract(h*33.1) - 0.5)*0.035);
  a = mix(a, vec3(cos(ringA)*ringR, sin(ringA)*ringR, 0.25), inS);
  float fade = mix(1.0, mix(clamp(pu.y*1.5, 0.0, 1.0), 0.9, still), inS);
  /* the galaxy: the same dots on a tilted, two-armed disc */
  float gr = 0.16 + 1.02*sqrt(fract(h*3.7 + t*0.618));
  float arm = floor(h*2.0)*TAU*0.5;
  float ga = arm + gr*3.6 - uFlow.y*3.2/(0.45 + gr) + (fract(h*91.7) - 0.5)*0.95;
  vec3 b = vec3(cos(ga)*gr, (fract(h*57.3) - 0.5)*0.34*(1.15 - gr), sin(ga)*gr);
  b.yz = rot(-0.98)*b.yz;
  b.xy = rot(0.35)*b.xy;
  vec3 q = mix(a, b*1.06, uDots.z);
  float persp = 1.0/(1.0 - q.z*0.16);
  vec2 c = q.xy*mix(persp, 1.0, inS);
  float depth = clamp(q.z*0.5 + 0.5, 0.0, 1.0);
  float sz = uDots.y*mix(0.62, 1.25, depth)*(1.0 + 0.55*uShape.w*max(n, 0.0))*mix(1.0, 0.8, inS);
  sz *= mix(1.0, 1.0 + 0.8*smoothstep(0.55, 0.16, gr), uDots.z);
  vec2 dpx = uBox.xy + c*uBox.z;
  gl_Position = vec4(dpx/uView*2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = sz + 2.0;
  vS = sz;
  float m = clamp(0.5 + 0.5*mix(s.y*0.9 + n*0.6, 1.2 - gr*2.0, uDots.z), 0.0, 1.0);
  vec3 k = m < 0.5 ? mix(uK1, uK2, m*2.0) : mix(uK2, uK3, m*2.0 - 1.0);
  k.x += mix(-0.04, 0.06, uTone.y) + (depth - 0.5)*mix(-0.10, 0.16, uTone.y) + 0.10*uShape.w*max(n, 0.0);
  float over = max(k.x - 0.70, 0.0)*(1.0 - uTone.y);
  k.x -= over; k.yz *= 1.0 + over*2.2;
  k.yz *= uTone.w;
  vK = vec4(k, mix(0.16, 1.0, smoothstep(0.08, 0.85, depth))*fade);
  if (uTone.z > 0.6) vK.a *= mix(step(0.42, depth), 1.0, max(uDots.z, inS));
}`;
export const FS_DOTS = `${GLSL_COMMON}
varying vec4 vK;
varying float vS;
void main(){
  float d = length(gl_PointCoord - 0.5)*(vS + 2.0);
  float c = 1.0 - smoothstep(vS*0.5 - 0.7, vS*0.5 + 0.7, d);
  gl_FragColor = vec4(toRgb(vK.xyz), 1.0)*c*vK.a;
}`;
/** Behind the dots: the halo and a faint body. */
export const FS_AURA = `${GLSL_COMMON}${GLSL_DITHER}
uniform vec4 uDots;
void main(){
  vec2 p = (gl_FragCoord.xy - uBox.xy)/uBox.z;
  float r = length(p), dark = uTone.y;
  float edge = 1.0 - smoothstep(uBox.w*0.80, uBox.w*0.985, r);
  vec2 q = rot(-0.35)*p; q.y /= mix(1.0, 0.62, uDots.z);
  float e = length(q)/uShape.x;
  float body = mix(exp(-pow(abs(e - 0.92), 1.3)*7.0)*0.20 + smoothstep(1.0, 0.0, e)*0.10, exp(-e*e*3.2)*0.42, uDots.z);
  float halo = uTone.x*(body*mix(0.75, 1.0, dark)*(1.0 + 0.8*uShape.w))*edge;
  vec3 k = mix(uK1, uK2, clamp(0.5 + 0.6*p.y, 0.0, 1.0)); k = mix(k, uK3, uDots.z*exp(-e*4.0)); k.yz *= uTone.w;
  vec4 c = vec4(toRgb(k), 1.0)*clamp(halo, 0.0, 1.0);
  gl_FragColor = emit(c, dither());
}`;
