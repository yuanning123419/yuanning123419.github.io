/* Mineradio 精简分享页 —— 只保留粒子舞台
 * 着色器来自原版 00-pointer-cover-particles.js（原样，未改动）
 * 去掉：105 个模块、three.js、歌词引擎、3D歌单架、登录、搜索、splash
 */
(function () {
  'use strict';

  var VS = "precision highp float;\nattribute vec3 position;\nuniform mat4 modelViewMatrix;\nuniform mat4 projectionMatrix;\nuniform mat4 modelMatrix;\nuniform mat4 viewMatrix;\nuniform vec3 cameraPosition;\nuniform float uTime, uBass, uMid, uTreble, uBeat, uEnergy, uBurstAmt;\nuniform float uPreset, uIntensity, uDepth, uPointScale, uSpeed, uTwist;\nuniform float uVinylSpin;\nuniform float uColorBoost, uScatter, uCoverRes, uBgFade;\nuniform float uHasCover, uHasDepth, uEdgeEnabled, uAiBoost;\nuniform float uMouseActive, uPixel, uColorMixT, uLoading;\nuniform sampler2D uCoverTex, uPrevCoverTex, uEdgeTex, uRippleTex;\nuniform int uRippleCount;\nuniform vec2 uMouseXY, uHandXY;\nuniform float uHandActive, uGestureGrip;\nuniform vec3 uTintColor;\nuniform float uTintStrength;\nattribute vec2 aUv;\nattribute float aRand;\nvarying vec3 vColor;\nvarying float vBright, vRipple, vEdgeBoost, vAlpha, vSourceLum;\n\n#define PI 3.14159265359\n\nvec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}\nvec4 mod289v(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}\nvec4 perm(vec4 x){return mod289v(((x*34.0)+1.0)*x);}\nfloat snoise(vec3 v){\n  const vec2 C=vec2(1.0/6.0,1.0/3.0);\n  const vec4 D=vec4(0.0,0.5,1.0,2.0);\n  vec3 i=floor(v+dot(v,C.yyy));\n  vec3 x0=v-i+dot(i,C.xxx);\n  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g;\n  vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);\n  vec3 x1=x0-i1+C.xxx;\n  vec3 x2=x0-i2+C.yyy;\n  vec3 x3=x0-D.yyy;\n  i=mod289(i);\n  vec4 p=perm(perm(perm(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));\n  float n_=0.142857142857;\n  vec3 ns=n_*D.wyz-D.xzx;\n  vec4 j=p-49.0*floor(p*ns.z*ns.z);\n  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);\n  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy;\n  vec4 h=1.0-abs(x)-abs(y);\n  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);\n  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0;\n  vec4 sh=-step(h,vec4(0.0));\n  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;\n  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);\n  vec4 norm=inversesqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));\n  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;\n  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);\n  m=m*m;\n  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));\n}\n\nfloat hash11(float p) {\n  return fract(sin(p * 127.1) * 43758.5453123);\n}\n\nvec2 safeCoverUv(vec2 uv) {\n  return clamp(uv, vec2(0.0012), vec2(0.9988));\n}\n\nvec3 sampleNewCoverColor(vec2 uv) {\n  return texture2D(uCoverTex, safeCoverUv(uv)).rgb;\n}\n\nvec3 samplePrevCoverColor(vec2 uv) {\n  return texture2D(uPrevCoverTex, safeCoverUv(uv)).rgb;\n}\n\nvec4 sampleEdgeColor(vec2 uv) {\n  return texture2D(uEdgeTex, safeCoverUv(uv));\n}\n\nfloat rippleSumAt(vec2 p, out float maxAmp) {\n  float sum = 0.0; maxAmp = 0.0;\n  for (int ri = 0; ri < 12; ri++) {\nif (ri >= uRippleCount) break;\nfloat vCoord = (float(ri) + 0.5) / 12.0;\nvec4 rd = texture2D(uRippleTex, vec2(0.5, vCoord));\nfloat age = rd.z; float str = rd.w;\nif (str < 0.005 || age < 0.0 || age > 2.0) continue;\nfloat dx = p.x - rd.x, dy = p.y - rd.y;\nfloat dist = sqrt(dx*dx + dy*dy);\nfloat lifeN = age / 2.0;\nfloat fadeIn  = smoothstep(0.0, 0.06, age);\nfloat fadeOut = 1.0 - smoothstep(0.7, 1.0, lifeN);\nfloat env = fadeIn * fadeOut;\n// v7.1: 把幅度放大 — 中心凸起更高更宽\nfloat bulgeW = 0.55 + age * 0.80;\nfloat bulge  = exp(-dist*dist / (2.0 * bulgeW * bulgeW)) * (1.0 - smoothstep(0.0, 0.55, lifeN));\nfloat waveR  = age * 2.10;\nfloat ringW  = 0.40 + age * 0.22;\nfloat ring   = exp(-pow((dist - waveR) / ringW, 2.0));\n// v7.1: 提升整体幅度 ×2\nfloat local  = (bulge * 2.4 + ring * 1.30) * env * str;\nsum += local;\nmaxAmp = max(maxAmp, abs(local));\n  }\n  return sum;\n}\n\nvoid main(){\n  float t = uTime * uSpeed;\n  vec3 pos;\n  vec2 sampleUv = safeCoverUv(aUv);\n  // 切歌颜色渐变: 在新旧封面间 mix\n  vec3 newCol = sampleNewCoverColor(sampleUv);\n  vec3 prevCol = samplePrevCoverColor(sampleUv);\n  vec3 coverColor = mix(prevCol, newCol, clamp(uColorMixT, 0.0, 1.0));\n  vec4 edge = sampleEdgeColor(sampleUv);\n  float depthVal = edge.r;\n  float edgeVal  = edge.g;\n  float fgMask   = edge.b;\n  float lumVal   = edge.a;\n  float maxRippleAmp = 0.0;\n  float rippleZ = 0.0;\n\n  vec3 defaultColor = mix(\nvec3(0.36, 0.28, 0.72),\nmix(vec3(0.85, 0.55, 0.95), vec3(0.45, 0.78, 0.95), aUv.x),\naUv.y\n  );\n  vColor = mix(defaultColor, coverColor, uHasCover);\n  vAlpha = 1.0;\n\n  // 律动强度的真实倍数 (放大 intensity 滑块的影响)\n  float K = uIntensity * 1.6;   // 滑块 1.0 → K=1.6, 滑块 1.6 → K=2.56\n\n  // ====================================================\n  //  Preset 0: SILK — 丝绸 (xy 平面, z 涟漪)\n  //  v7.1: 全部位移 ×2.5\n  // ====================================================\n  if (uPreset < 0.5) {\npos = position;\nrippleZ = rippleSumAt(pos.xy, maxRippleAmp);\n\nfloat midN = snoise(vec3(pos.x*1.4, pos.y*1.4, t*0.55)) * 0.6\n           + snoise(vec3(pos.x*2.8+5.0, pos.y*2.8-3.0, t*0.85)) * 0.4;\nfloat midMask = 0.55 + 0.45 * snoise(vec3(pos.x*0.4, pos.y*0.4, t*0.18));\nfloat midDisp = midN * uMid * 0.55 * midMask * K;       // 0.20 → 0.55\n\nfloat trebleJ = snoise(vec3(pos.x*6.5, pos.y*6.5, t*3.5 + aRand*4.0)) * uTreble * 0.18 * K;  // 0.06→0.18\nfloat bassBreath = snoise(vec3(pos.x*0.35, pos.y*0.35, t*0.4)) * uBass * 0.42 * K;          // 0.14→0.42\n\n// AI 深度: 显著强化 (0.85 → 1.4)\nfloat depthZ = (depthVal - 0.5) * uAiBoost * uDepth * 1.40 * uHasDepth;\n\npos.z = rippleZ * 1.30 + midDisp + trebleJ + bassBreath + depthZ;\n  }\n\n  // ====================================================\n  //  Preset 1: TUNNEL — 隧道 + 自旋\n  // ====================================================\n  else if (uPreset < 1.5) {\n// v7.1: 整体自旋 — 整管缓慢绕 Z 轴\nfloat spin = t * 0.12;\nfloat angle = aUv.x * 2.0 * PI + spin;\nfloat flow = aUv.y - t * 0.08 * (1.0 + uBass * 0.55);\nflow = fract(flow);\nfloat zPos = (flow - 0.5) * 9.0;\nfloat baseR = 2.0 - uBass * 0.28 * K;                  // bass 收缩更明显\nfloat ripG  = sin(angle * 5.0 + zPos * 1.4 + t * 2.2) * 0.10 * (uMid + uTreble) * K;   // 0.04→0.10\nfloat r = baseR + ripG;\npos.x = cos(angle) * r;\npos.y = sin(angle) * r;\npos.z = zPos;\n\nsampleUv = vec2(aUv.x, flow);\nsampleUv = safeCoverUv(sampleUv);\nnewCol = sampleNewCoverColor(sampleUv);\nprevCol = samplePrevCoverColor(sampleUv);\ncoverColor = mix(prevCol, newCol, clamp(uColorMixT, 0.0, 1.0));\nvColor = mix(defaultColor, coverColor, uHasCover);\n\nfloat depthFade = smoothstep(-4.5, 4.5, zPos);\nvColor *= 0.4 + depthFade * 0.7;\n  }\n\n  // ====================================================\n  //  Preset 2: ORBIT — 星球 (保留自转)\n  //  v7.1: 律动幅度加大\n  // ====================================================\n  else if (uPreset < 2.5) {\nfloat theta = aUv.x * 2.0 * PI;\nfloat phi   = (aUv.y - 0.5) * PI;\nfloat baseR = 2.2;\nfloat trebFlare = snoise(vec3(theta * 1.5, phi * 1.5, t * 0.7)) * uTreble * 0.85 * K;   // 0.40→0.85\nfloat bassExpand = uBass * 0.35 * K;                                                      // 0.18→0.35\nfloat r = baseR * (1.0 + bassExpand) + trebFlare;\n\npos.x = r * cos(phi) * cos(theta);\npos.y = r * sin(phi);\npos.z = r * cos(phi) * sin(theta);\n\nfloat yaw = t * 0.18;\nfloat cy = cos(yaw), sy = sin(yaw);\npos.xz = mat2(cy, -sy, sy, cy) * pos.xz;\n  }\n\n  // ====================================================\n  //  Preset 3: VOID — 虚空 (无粒子, 适合自定义背景)\n  // ====================================================\n  else if (uPreset < 3.5) {\npos = vec3((aUv.x - 0.5) * 0.01, (aUv.y - 0.5) * 0.01, -90.0);\nvAlpha = 0.0;\nvColor = vec3(0.0);\nmaxRippleAmp = 0.0;\n  }\n\n  // ====================================================\n  //  Preset 4: VINYL RECORD\n  //  A real record layout: circular album cover in the center, black vinyl\n  //  grooves outside, and a complete white particle rim.\n  // ====================================================\n  else if (uPreset < 4.5) {\nfloat bassDrive = smoothstep(0.08, 0.78, uBass + uBeat * 0.82);\nfloat highDrive = smoothstep(0.05, 0.46, uTreble);\nfloat hiResGuard = smoothstep(1.08, 1.55, uCoverRes);\nfloat edgeGuard = mix(1.0, 0.38, hiResGuard);\nfloat depthGuard = mix(1.0, 0.44, hiResGuard);\nfloat grooveGuard = mix(1.0, 0.48, hiResGuard);\nfloat beatGuard = mix(1.0, 0.36, hiResGuard);\n\nvec2 p = (aUv - 0.5) * 5.12;\nfloat spin = uVinylSpin;\nfloat cs = cos(spin), sn = sin(spin);\nvec2 rp = mat2(cs, -sn, sn, cs) * p;\nfloat d = length(p);\nfloat angle0 = atan(p.y, p.x);\nfloat recordR = 2.46;\nfloat coverR = 1.18;\nfloat recordAlpha = 1.0 - smoothstep(recordR - 0.02, recordR + 0.05, d);\nfloat coverMask = 1.0 - smoothstep(coverR - 0.012, coverR + 0.018, d);\nfloat border = exp(-pow((d - coverR) / 0.064, 2.0)) * edgeGuard;\nfloat outerRim = exp(-pow((d - (recordR - 0.050)) / 0.055, 2.0)) * edgeGuard;\nfloat vinylN = clamp((d - coverR) / max(0.001, recordR - coverR), 0.0, 1.0);\n\npos = vec3(rp * (1.0 + bassDrive * 0.012 * beatGuard + uBeat * 0.026 * beatGuard), 0.0);\nvAlpha = recordAlpha;\n\nif (coverMask > 0.02) {\n  vec2 coverUv = p / (coverR * 2.0) + 0.5;\n  newCol = sampleNewCoverColor(coverUv);\n  prevCol = samplePrevCoverColor(coverUv);\n  coverColor = mix(prevCol, newCol, clamp(uColorMixT, 0.0, 1.0));\n  if (hiResGuard > 0.001) {\n    vec2 sx = vec2(0.0026, 0.0);\n    vec2 sy = vec2(0.0, 0.0026);\n    vec3 softNew = (sampleNewCoverColor(coverUv + sx) + sampleNewCoverColor(coverUv - sx) + sampleNewCoverColor(coverUv + sy) + sampleNewCoverColor(coverUv - sy)) * 0.25;\n    vec3 softPrev = (samplePrevCoverColor(coverUv + sx) + samplePrevCoverColor(coverUv - sx) + samplePrevCoverColor(coverUv + sy) + samplePrevCoverColor(coverUv - sy)) * 0.25;\n    coverColor = mix(coverColor, mix(softPrev, softNew, clamp(uColorMixT, 0.0, 1.0)), hiResGuard * 0.42);\n  }\n  vColor = mix(defaultColor, coverColor, uHasCover);\n  float coverShade = 1.02 + 0.10 * (1.0 - smoothstep(0.0, coverR, d));\n  vColor *= coverShade;\n  vColor = mix(vColor, vec3(1.0), border * 0.54);\n  pos.z = 0.040 + border * 0.026 * depthGuard + uBeat * 0.018 * beatGuard;\n  maxRippleAmp = max(maxRippleAmp, border * 0.30 + bassDrive * 0.075 * beatGuard + uBeat * 0.075 * beatGuard);\n} else {\n  float groove = 0.5 + 0.5 * sin((d - coverR) * mix(98.0, 58.0, hiResGuard));\n  float fineGroove = 0.5 + 0.5 * sin((d - coverR) * mix(170.0, 92.0, hiResGuard) + aRand * 3.0);\n  float tick = smoothstep(0.82, 0.995, hash11(floor((angle0 + PI) * 38.0) + floor(d * 72.0) * 2.1));\n  vec3 vinyl = vec3(0.052, 0.054, 0.058) + vec3(0.052 * grooveGuard) * groove + vec3(0.026 * grooveGuard) * fineGroove;\n  vinyl = mix(vinyl, coverColor * 0.32, 0.18 * (1.0 - vinylN));\n  float whiteRing = max(border * 0.92, outerRim * 0.26);\n  vColor = mix(vinyl, vec3(0.92, 0.94, 0.94), whiteRing);\n  vColor = mix(vColor, vec3(1.0), tick * highDrive * (0.06 + border * 0.12) * grooveGuard);\n  pos.z = groove * 0.010 * grooveGuard + border * 0.024 * depthGuard + bassDrive * vinylN * 0.016 * K * beatGuard + tick * highDrive * 0.010 * grooveGuard;\n  maxRippleAmp = max(maxRippleAmp, border * 0.32 + outerRim * 0.12 + bassDrive * vinylN * 0.11 * beatGuard + tick * highDrive * 0.10 * grooveGuard + uBeat * vinylN * 0.08 * beatGuard);\n}\n  }\n\n  // ====================================================\n  //  Preset 5: WALLPAPER PULSE\n  //  Layered music-particle wallpaper: aurora ribbons, depth sparks,\n  //  and cover-colored audio flow.\n  // ====================================================\n  else if (uPreset < 8.5) {\nfloat bassGlow = smoothstep(0.07, 0.78, uBass) * 0.34 + uBeat * 0.014;\nfloat midGlow = smoothstep(0.07, 0.62, uMid) * 0.42;\nfloat highGlow = smoothstep(0.04, 0.46, uTreble) * 0.46;\nfloat lane = aUv.y;\nfloat transition = clamp(uBurstAmt, 0.0, 1.0);\n\nif (lane < 0.80) {\n  float laneWarp = snoise(vec3(aUv.x * 0.42, lane * 1.7, t * 0.026)) * 0.11 + (hash11(aRand * 73.1) - 0.5) * 0.045;\n  float warpedLane = clamp(lane + laneWarp, 0.0, 0.80);\n  float bandCoord = warpedLane / 0.80 * 5.65 + snoise(vec3(aUv.x * 0.82, lane * 2.25, t * 0.032)) * 0.62;\n  float band = floor(bandCoord);\n  float local = fract(bandCoord + hash11(band * 9.13 + aRand * 2.4) * 0.18);\n  float bandN = clamp((band + 0.5) / 5.65, 0.0, 1.0);\n  float seed = hash11(band * 19.17 + aRand * 31.0);\n  float flow = fract(aUv.x + t * (0.0034 + bandN * 0.0038 + seed * 0.0022) + seed * 0.53);\n  float arc = (flow - 0.5) * PI * (1.35 + bandN * 0.72 + seed * 0.24);\n  float armCurve = sin(arc + bandN * 2.2 + seed * 5.3);\n  float spiralRadius = 9.2 + bandN * 11.8 + seed * 6.0 + local * 2.9;\n  float x = cos(arc * 0.72 + bandN * 0.92 + seed * 1.3) * spiralRadius + (flow - 0.5) * (13.5 + bandN * 9.5);\n  float ribbonPhase = flow * PI * 2.0 * (0.55 + bandN * 0.24 + seed * 0.10) + t * (0.010 + bandN * 0.007) + seed * 5.7;\n  float broadWave = sin(ribbonPhase) * 0.92;\n  float fineWave = sin(ribbonPhase * (1.36 + seed * 0.62) - t * 0.044 + seed * 5.0) * 0.045;\n  float yBase = (bandN - 0.5) * 13.2 + armCurve * (2.3 + bandN * 1.6) + (seed - 0.5) * 1.85 + snoise(vec3(bandN * 2.0, flow * 0.62, seed)) * 0.92;\n  float ridgeCenter = 0.43 + (seed - 0.5) * 0.18;\n  float ridge = exp(-pow((local - ridgeCenter) / (0.25 + seed * 0.04), 2.0));\n  float softMask = smoothstep(0.010, 0.12, lane) * (1.0 - smoothstep(0.72, 0.81, lane));\n  float ribbonNoise = snoise(vec3(flow * 1.18 + seed, bandN * 2.0, t * 0.018)) * 0.74;\n  float zLayer = mix(-23.5, 15.5, bandN) + (seed - 0.5) * 6.0;\n\n  pos.x = x + ribbonNoise * 1.40 + sin(t * 0.012 + seed * 8.0) * 0.22;\n  pos.y = yBase + broadWave + fineWave + (local - 0.5) * (0.58 + ridge * 0.14);\n  pos.z = zLayer + broadWave * 1.35 + ribbonNoise * 1.85;\n\n  float pulseLine = 0.5 + 0.5 * sin(ribbonPhase * (1.7 + seed * 0.9) - t * 0.32 + seed * 6.0);\n  vec3 aurora = mix(vec3(0.52, 0.86, 1.0), vec3(0.70, 0.58, 1.0), bandN);\n  aurora = mix(aurora, vec3(0.96, 0.98, 0.92), bassGlow * 0.05);\n  vAlpha = (0.18 + ridge * 0.78 + pulseLine * highGlow * 0.035 + bassGlow * 0.025) * softMask * (0.96 + transition * 0.02);\n  vColor = mix(coverColor, aurora, 0.62 + ridge * 0.22) * (0.76 + ridge * 0.86 + pulseLine * highGlow * 0.05 + bassGlow * 0.04);\n  maxRippleAmp = max(maxRippleAmp, ridge * (0.12 + midGlow * 0.05) + pulseLine * highGlow * 0.045 + bassGlow * 0.030);\n} else {\n  float q = (lane - 0.80) / 0.20;\n  float seed = hash11(aRand * 917.0 + floor(q * 130.0));\n  float depth = mix(-32.0, 18.0, seed);\n  float drift = fract(aUv.x + t * (0.0014 + seed * 0.0048) + seed * 0.63);\n  float cluster = snoise(vec3(seed * 2.0, q * 3.2, t * 0.007));\n  float x = (drift - 0.5) * (45.0 + seed * 22.0) + cluster * 3.4;\n  float y = (hash11(aRand * 331.0 + seed * 5.0) - 0.5) * 22.0 + sin(t * (0.018 + seed * 0.028) + seed * 7.0) * 0.86;\n  float z = depth + sin(t * (0.020 + seed * 0.032) + aRand * 8.0) * 1.05;\n  float twinkle = pow(0.5 + 0.5 * sin(t * (0.24 + seed * 0.42) + aRand * 17.0), 5.0);\n  float dust = smoothstep(0.22, 0.98, hash11(aRand * 661.0 + floor(q * 160.0)));\n\n  pos = vec3(x, y, z);\n  vAlpha = dust * (0.16 + twinkle * 0.46 + highGlow * 0.025 + bassGlow * 0.018) * (1.0 - q * 0.06);\n  vColor = mix(coverColor, vec3(0.92, 0.97, 1.0), 0.62 + twinkle * 0.14) * (0.72 + twinkle * 0.62 + bassGlow * 0.025);\n  maxRippleAmp = max(maxRippleAmp, twinkle * highGlow * 0.055 + dust * bassGlow * 0.030);\n}\n\nif (transition > 0.001) {\n  float bloom = smoothstep(0.0, 1.0, transition);\n  vec2 burstVec = pos.xy + vec2(hash11(aRand * 31.0) - 0.5, hash11(aRand * 47.0) - 0.5) * 0.75;\n  vec2 burstDir = burstVec / max(length(burstVec), 0.001);\n  pos.xy += burstDir * bloom * 0.026;\n  pos.xy += vec2(snoise(vec3(aRand, t * 0.014, 1.0)), snoise(vec3(aRand, t * 0.014, 5.0))) * bloom * 0.06;\n  pos.xy *= 1.0 + bloom * 0.014;\n  pos.z += (hash11(aRand * 123.0) - 0.5) * bloom * 0.18;\n  vAlpha *= 0.86 + bloom * 0.22;\n  maxRippleAmp = max(maxRippleAmp, bloom * 0.10);\n}\n  }\n\n  // ====================================================\n  //  Preset 9: ECLIPSE HALO — obsidian orbital reliquary\n  // ====================================================\n  else if (uPreset < 9.5) {\nfloat ringIndex = floor(aUv.y * 8.0);\nfloat ringLocal = fract(aUv.y * 8.0);\nfloat ringN = (ringIndex + 0.5) / 8.0;\nfloat ringSeed = hash11(ringIndex * 19.73 + 2.1);\nfloat theta = aUv.x * 2.0 * PI + ringIndex * 0.47 + t * (0.035 + ringN * 0.026);\nfloat eclipseDrive = smoothstep(0.06, 0.76, uBass) * 0.17 + uBeat * 0.08;\nfloat ridge = exp(-pow((ringLocal - 0.5) / (0.17 + ringSeed * 0.045), 2.0));\nfloat radius = 0.92 + ringN * 3.18 + (ringLocal - 0.5) * 0.24 + eclipseDrive * (0.18 + ringN * 0.34);\nfloat eccentric = 0.49 + ringN * 0.20;\nfloat xh = cos(theta) * radius * (1.18 + ringN * 0.10);\nfloat yh = sin(theta) * radius * eccentric;\nfloat zh = (ringN - 0.5) * 1.34 + sin(theta * 2.0 + ringSeed * 6.0) * (0.10 + ringN * 0.09);\nfloat tilt = -0.34 + ringN * 0.72;\nfloat ct = cos(tilt), st = sin(tilt);\npos = vec3(xh, yh * ct - zh * st, yh * st + zh * ct);\n\nvec3 coldRim = vec3(0.48, 0.82, 1.0);\nvec3 antiqueGold = vec3(0.93, 0.72, 0.38);\nvec3 haloColor = mix(coldRim, antiqueGold, smoothstep(0.18, 0.84, ringN + sin(theta) * 0.08));\nhaloColor = mix(haloColor, vec3(0.98, 0.96, 0.88), ridge * (0.28 + uTreble * 0.18));\nvColor = mix(coverColor * 0.72, haloColor, 0.62 + ridge * 0.20);\nfloat corona = pow(0.5 + 0.5 * sin(theta * (13.0 + ringIndex) - t * 0.52 + ringSeed * 9.0), 8.0);\nvAlpha = (0.18 + ridge * 0.74 + corona * (0.08 + uTreble * 0.18)) * smoothstep(0.02, 0.14, aUv.y) * (1.0 - smoothstep(0.93, 1.0, aUv.y));\nmaxRippleAmp = max(maxRippleAmp, ridge * (0.12 + eclipseDrive * 0.20) + corona * uTreble * 0.13);\n  }\n\n  // ====================================================\n  //  Preset 10: NEON DRIZZLE — refracted city rain\n  // ====================================================\n  else if (uPreset < 10.5) {\nfloat column = floor(aUv.x * 52.0);\nfloat columnN = (column + 0.5) / 52.0;\nfloat columnLocal = fract(aUv.x * 52.0);\nfloat rainSeed = hash11(column * 41.17 + floor(columnLocal * 5.0) * 7.9);\nfloat rainSpeed = 0.026 + rainSeed * 0.052 + smoothstep(0.08, 0.76, uBass) * 0.014;\nfloat fall = fract(1.0 - aUv.y + t * rainSpeed + rainSeed * 0.87);\nfloat xRain = (columnN - 0.5) * 11.8 + (columnLocal - 0.5) * 0.11;\nfloat yRain = (0.5 - fall) * 8.8;\nfloat cityDepth = mix(-3.8, 2.6, hash11(column * 11.3 + 0.7));\nfloat wind = sin(t * 0.17 + column * 0.63 + fall * 3.4) * (0.08 + rainSeed * 0.12);\nfloat perspective = 0.76 + smoothstep(-3.8, 2.6, cityDepth) * 0.34;\npos = vec3((xRain + wind) * perspective, yRain, cityDepth + sin(fall * PI * 2.0 + rainSeed * 7.0) * 0.05);\n\nfloat dash = pow(0.5 + 0.5 * sin(fall * (52.0 + rainSeed * 38.0) - t * 0.32), 10.0);\nfloat dropHead = pow(0.5 + 0.5 * sin(fall * 17.0 + rainSeed * 12.0), 18.0);\nvec3 neonA = vec3(0.20, 0.88, 1.0);\nvec3 neonB = vec3(1.0, 0.26, 0.63);\nvec3 neonC = vec3(1.0, 0.72, 0.30);\nvec3 rainColor = mix(neonA, neonB, smoothstep(0.18, 0.78, rainSeed));\nrainColor = mix(rainColor, neonC, smoothstep(0.84, 0.99, rainSeed));\nvColor = mix(coverColor * 0.82, rainColor, 0.58 + dash * 0.18);\nvAlpha = 0.09 + dash * 0.40 + dropHead * (0.22 + uTreble * 0.30);\nvAlpha *= 0.58 + perspective * 0.42;\npos.x += dropHead * sin(t * 0.8 + rainSeed * 8.0) * uTreble * 0.055;\nmaxRippleAmp = max(maxRippleAmp, dash * uMid * 0.10 + dropHead * (0.10 + uTreble * 0.22));\n  }\n\n  // ====================================================\n  //  Preset 11: PRISM FLOCK — folded spectral migration\n  // ====================================================\n  else if (uPreset < 11.5) {\nfloat flockIndex = floor(aUv.y * 12.0);\nfloat wingY = fract(aUv.y * 12.0) * 2.0 - 1.0;\nfloat wingX = aUv.x * 2.0 - 1.0;\nfloat flockSeed = hash11(flockIndex * 23.73 + 4.0);\nfloat gx = mod(flockIndex, 4.0) - 1.5;\nfloat gy = floor(flockIndex / 4.0) - 1.0;\nfloat migrate = t * (0.018 + flockSeed * 0.018);\nvec2 flockCenter = vec2(gx * 2.42 + sin(migrate + flockSeed * 8.0) * 0.48,\n                        gy * 2.10 + cos(migrate * 0.83 + flockSeed * 9.0) * 0.36);\nfloat ax = abs(wingX);\nfloat wingMask = 1.0 - smoothstep(0.72, 1.18, abs(wingY) + ax * 0.38);\nfloat bodyMask = exp(-pow(wingX / 0.075, 2.0)) * (1.0 - smoothstep(0.62, 1.0, abs(wingY)));\nfloat flap = sin(t * (0.72 + flockSeed * 0.35) + flockIndex * 1.7) * (0.34 + uMid * 0.42 + uBeat * 0.16);\nfloat lx = sign(wingX) * (0.12 + pow(ax, 0.76) * 0.88);\nfloat ly = wingY * (0.48 + (1.0 - ax) * 0.22);\nfloat lz = ax * (0.42 + flap) + (1.0 - abs(wingY)) * 0.08;\nfloat heading = -0.20 + (flockSeed - 0.5) * 0.70;\nfloat ch = cos(heading), sh = sin(heading);\nvec2 folded = mat2(ch, -sh, sh, ch) * vec2(lx, ly);\npos = vec3(flockCenter + folded, (flockSeed - 0.5) * 3.4 + lz);\n\nvec3 prismLeft = vec3(0.42, 0.94, 0.82);\nvec3 prismRight = vec3(0.96, 0.62, 0.92);\nvec3 prism = mix(prismLeft, prismRight, smoothstep(-0.8, 0.8, wingX));\nprism = mix(prism, vec3(1.0, 0.91, 0.64), smoothstep(0.72, 1.0, ax));\nvColor = mix(coverColor * 0.78, prism, 0.60 + wingMask * 0.18);\nvAlpha = wingMask * (0.22 + (1.0 - ax) * 0.42 + uTreble * 0.16) + bodyMask * 0.68;\nmaxRippleAmp = max(maxRippleAmp, wingMask * (0.07 + abs(flap) * 0.12) + bodyMask * uBass * 0.12);\n  }\n\n  // ====================================================\n  //  Preset 12: ABYSSAL BLOOM — bioluminescent tide crown\n  // ====================================================\n  else {\nfloat bloomR = pow(aUv.y, 0.72);\nfloat bloomTheta = aUv.x * 2.0 * PI + bloomR * 0.72 + t * 0.018;\nfloat petalWave = 0.5 + 0.5 * cos(bloomTheta * 9.0 - bloomR * 3.8);\nfloat bloomDrive = smoothstep(0.06, 0.74, uBass) * 0.26 + uBeat * 0.10;\nfloat radiusBloom = bloomR * (3.30 + bloomDrive) * (0.78 + petalWave * 0.34);\nfloat petalFold = sin(bloomTheta * 9.0 - bloomR * 5.4 + t * 0.13);\nfloat bowl = (1.0 - bloomR) * 1.12 - bloomR * bloomR * 0.52;\npos.x = cos(bloomTheta) * radiusBloom;\npos.y = sin(bloomTheta) * radiusBloom * 0.82;\npos.z = bowl + petalFold * (0.13 + bloomR * 0.47) + sin(bloomTheta * 3.0 + t * 0.07) * 0.08;\nfloat bloomTilt = -0.30;\nfloat cb = cos(bloomTilt), sb = sin(bloomTilt);\npos.yz = mat2(cb, -sb, sb, cb) * pos.yz;\n\nvec3 abyss = vec3(0.12, 0.58, 0.56);\nvec3 violet = vec3(0.38, 0.32, 0.95);\nvec3 pearl = vec3(0.82, 1.0, 0.94);\nvec3 bloomColor = mix(abyss, violet, smoothstep(0.18, 0.88, bloomR + petalWave * 0.10));\nfloat luminousEdge = smoothstep(0.64, 0.98, bloomR) * (0.55 + petalWave * 0.45);\nbloomColor = mix(bloomColor, pearl, luminousEdge * (0.32 + uTreble * 0.22));\nvColor = mix(coverColor * 0.72, bloomColor, 0.68);\nfloat filament = pow(0.5 + 0.5 * sin(bloomTheta * 18.0 + bloomR * 19.0 - t * 0.26), 7.0);\nvAlpha = (0.16 + petalWave * 0.31 + filament * 0.26 + luminousEdge * 0.30) * smoothstep(0.01, 0.10, bloomR);\nmaxRippleAmp = max(maxRippleAmp, petalWave * bloomDrive * 0.18 + filament * uTreble * 0.17 + luminousEdge * uMid * 0.09);\n  }\n\n  // ====================================================\n  //  鼠标交互 (仅 SILK)\n  // ====================================================\n  if (uMouseActive > 0.5 && uPreset < 0.5) {\nfloat mdx = pos.x - uMouseXY.x;\nfloat mdy = pos.y - uMouseXY.y;\nfloat md = sqrt(mdx*mdx + mdy*mdy);\nif (md < 1.0) {\n  float push = (1.0 - md) * (1.0 - md);\n  pos.z += push * 0.55;\n}\n  }\n\n  // ====================================================\n  //  v8 手势遮挡 — uHandActive 是 0..1 平滑过渡, 大半径推开\n  // ====================================================\n  if (uHandActive > 0.01) {\nfloat hdx = pos.x - uHandXY.x;\nfloat hdy = pos.y - uHandXY.y;\nfloat hd = sqrt(hdx*hdx + hdy*hdy);\nfloat rad = 1.55;\nif (hd < rad) {\n  float push = (rad - hd) / rad;\n  push = push * push * uHandActive;\n  pos.z += push * 1.10;\n  vec2 outDir = vec2(hdx, hdy) / max(0.001, hd);\n  pos.xy += outDir * push * 0.28;\n}\n  }\n  if (uGestureGrip > 0.001) {\nfloat grip = clamp(uGestureGrip, 0.0, 1.0);\nfloat gripWave = 0.5 + 0.5 * sin(uTime * 2.2 + aRand * 6.2831);\npos.xy *= mix(1.0, 0.66 + gripWave * 0.035, grip);\npos.z += grip * (0.18 + uBass * 0.22 + gripWave * 0.10);\n  }\n\n  // ====================================================\n  //  通用: 离散感 / 扭曲\n  // ====================================================\n  if (uScatter > 0.001) {\nvec2 jdir = vec2(cos(aRand * 6.2831), sin(aRand * 6.2831));\npos.xy += jdir * uScatter * (0.05 + uTreble * 0.10);\n  }\n  if (uTwist > 0.001 && uPreset < 0.5) {\nfloat ta = uTwist * pos.z * 0.6;\nfloat cs = cos(ta), sn = sin(ta);\npos.xy = mat2(cs, -sn, sn, cs) * pos.xy;\n  }\n\n  // 颜色\n  float vinylHiResGuard = smoothstep(1.08, 1.55, uCoverRes) * step(3.5, uPreset) * (1.0 - step(4.5, uPreset));\n  float edgeBoost = uEdgeEnabled * edgeVal * mix(1.0, 0.42, vinylHiResGuard);\n  vSourceLum = dot(max(vColor, vec3(0.0)), vec3(0.299, 0.587, 0.114));\n  float blackParticleGuard = 1.0 - smoothstep(0.025, 0.115, vSourceLum);\n  vEdgeBoost = edgeBoost * (uPreset > 3.5 ? 0.22 : 1.0) * (1.0 - blackParticleGuard);\n  vColor = pow(max(vColor, vec3(0.0)), vec3(1.0 / max(0.35, uColorBoost)));\n  float edgeColorMix = edgeBoost * (uPreset > 3.5 ? 0.20 : 0.50) * (1.0 - blackParticleGuard);\n  vColor = mix(vColor, vColor + vec3(0.20), edgeColorMix);\n  float tintLum = max(max(vColor.r, vColor.g), vColor.b);\n  vec3 tintedColor = uTintColor * max(0.24, tintLum * 1.12);\n  vColor = mix(vColor, tintedColor, clamp(uTintStrength, 0.0, 1.0) * (1.0 - blackParticleGuard));\n\n  vBright = 0.82 + maxRippleAmp * 0.55 + uBass * 0.10 + edgeBoost * 0.30 + uEnergy * 0.05 + uBurstAmt * 0.40;\n  if (uPreset > 4.5) {\nvBright = 0.94 + maxRippleAmp * 0.34 + uBass * 0.020 + uEnergy * 0.026 + uBurstAmt * 0.025;\nif (uPreset > 8.5) vBright = 0.86 + maxRippleAmp * 0.52 + uEnergy * 0.045 + uBeat * 0.055;\n  } else if (uPreset > 3.5) {\nvBright = 0.94 + maxRippleAmp * 0.64 + uBass * 0.08 + edgeBoost * 0.12 + uEnergy * 0.05 + uBeat * 0.16 + uBurstAmt * 0.16;\n  }\n  vRipple = clamp(maxRippleAmp * 1.5, 0.0, 1.0);\n\n  if (uHasDepth > 0.5 && uPreset < 0.5) {\nfloat bgMul = mix(1.0, 0.55, uBgFade * (1.0 - fgMask));\nvBright *= bgMul;\n  }\n  vBright += uGestureGrip * 0.22;\n  float loadingMistSize = 1.0;\n\n  // 加载形态: 雾状微尘流，避免廉价旋转圆环\n  if (uLoading > 0.001) {\nfloat mistSeed = hash11(aRand * 931.7);\nfloat mistLayer = floor(mistSeed * 4.0);\nfloat layerN = (mistLayer + 0.5) / 4.0;\nfloat mistAngle = aRand * 6.2831 + uTime * (0.16 + mistSeed * 0.18) + snoise(vec3(aRand * 2.1, uTime * 0.24, 2.0)) * 1.85;\nfloat mistR = mix(1.35, 3.15, sqrt(hash11(aRand * 127.3))) * (1.0 + sin(uTime * 0.42 + aRand * 7.0) * 0.13);\nvec2 mistCurl = vec2(\n  snoise(vec3(aRand * 4.1, uTime * 0.32, 3.0)),\n  snoise(vec3(aRand * 4.7, uTime * 0.30, 8.0))\n);\nfloat mistBreath = 0.5 + 0.5 * sin(uTime * (0.82 + mistSeed * 0.55) + aRand * 17.0);\nfloat mistRibbon = sin(mistAngle * (1.35 + layerN * 0.55) + uTime * 0.34 + mistSeed * 4.0);\nfloat glowPick = smoothstep(0.88, 0.997, hash11(aRand * 1501.0 + mistLayer * 17.0));\nfloat dustPick = 0.34 + glowPick * 0.66;\nvec3 mistPos = vec3(\n  cos(mistAngle) * mistR * (1.24 + mistCurl.x * 0.16) + mistCurl.x * 0.72,\n  sin(mistAngle * 0.82 + mistRibbon * 0.25) * mistR * (0.56 + layerN * 0.10) + mistCurl.y * 0.62,\n  (layerN - 0.5) * 4.85 + mistCurl.x * 0.56 + mistBreath * 0.36 + mistRibbon * 0.24\n);\nvec3 mistCol = mix(vec3(0.62, 0.86, 0.84), vec3(0.36, 0.46, 0.78), mistSeed);\nmistCol = mix(mistCol, vec3(0.94, 1.0, 0.97), glowPick * (0.45 + mistBreath * 0.35));\nvColor = mix(vColor, mistCol, uLoading * 0.78);\nvBright = mix(vBright, 0.20 + mistBreath * 0.18 + abs(mistCurl.x) * 0.06 + glowPick * (0.72 + abs(mistRibbon) * 0.24), uLoading);\nvAlpha = mix(vAlpha, 0.08 + mistBreath * 0.11 + dustPick * 0.11 + glowPick * 0.30, uLoading);\npos = mix(pos, mistPos, uLoading);\nloadingMistSize = 1.26 + mistBreath * 0.24 + abs(mistRibbon) * 0.14 + glowPick * 0.78;\n  }\n\n  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);\n  float depthSize = 36.0 / max(0.5, -mvPos.z);\n  float audioBoost = 1.0 + maxRippleAmp * 0.7 + edgeBoost * 0.55 + uBeat * 0.30 + uBurstAmt * 0.5;\n  float sz = clamp(depthSize * audioBoost, 1.05, 4.95);\n  if (uPreset > 4.5) {\nfloat flowDrive = uBass * 0.070 + uMid * 0.046 + uTreble * 0.060 + uBurstAmt * 0.090 + uBeat * 0.055;\nsz = clamp(depthSize * (1.05 + flowDrive), 1.00, 5.45);\nif (uPreset > 8.5) {\n  float authoredDrive = uBass * 0.10 + uMid * 0.08 + uTreble * 0.12 + uBeat * 0.10;\n  sz = clamp(depthSize * (0.98 + authoredDrive), 1.00, 4.85);\n}\n  } else if (uPreset > 3.5) {\nfloat ringDrive = uBass * 0.30 + uMid * 0.18 + uTreble * 0.22 + uBeat * 0.30;\nsz = clamp(depthSize * (0.90 + ringDrive * 0.62), 1.05, 3.90);\n  }\n  // 加载态下粒子稍大\n  sz = mix(sz, sz * loadingMistSize, uLoading);\n  gl_PointSize = sz * uPixel * uPointScale;\n  gl_Position = projectionMatrix * mvPos;\n}";
  var FS = "precision highp float;\nuniform sampler2D uDotTex;\nuniform float uAlpha, uPreset, uParticleDim, uBackdropAdapt;\nvarying vec3 vColor;\nvarying float vBright, vRipple, vEdgeBoost, vAlpha, vSourceLum;\n\nvoid main(){\n  vec4 tex = texture2D(uDotTex, gl_PointCoord);\n  if (tex.a < 0.02) discard;\n  vec3 col = vColor * vBright;\n  col = mix(col, col * 1.3 + vec3(0.05), vEdgeBoost * 0.35);\n  col = mix(col, col * 1.2, vRipple * 0.4);\n  float keepBlack = 1.0 - smoothstep(0.025, 0.115, vSourceLum);\n  float nonBlack = 1.0 - keepBlack;\n  float dotDist = length(gl_PointCoord - vec2(0.5)) * 2.0;\n  float readableRim = smoothstep(0.44, 0.94, dotDist) * (1.0 - smoothstep(0.94, 1.08, dotDist)) * tex.a;\n  float outLum = dot(col, vec3(0.299, 0.587, 0.114));\n  float lightParticle = smoothstep(0.50, 0.82, outLum) * nonBlack;\n  float darkParticle = (1.0 - smoothstep(0.20, 0.50, outLum)) * nonBlack;\n  float backdropAdapt = clamp(uBackdropAdapt, 0.0, 1.0);\n  if (backdropAdapt > 0.001) {\n    col = mix(col, vec3(0.0), readableRim * lightParticle * (0.38 + backdropAdapt * 0.30));\n    col = mix(col, vec3(1.0), readableRim * darkParticle * (0.20 + backdropAdapt * 0.12));\n  }\n  col = clamp(col, vec3(0.0), vec3(1.6));\n  gl_FragColor = vec4(col, tex.a * uAlpha * uParticleDim * vAlpha);\n}";

  var canvas = document.getElementById('stage');
  var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false })
        || canvas.getContext('experimental-webgl');
  if (!gl) { document.getElementById('title').textContent = '浏览器不支持 WebGL'; return; }

  /* ============ 0. 读参数（短码 / hash 双模式） ============ */
  function b64u(s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    try {
      var bin = atob(s), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8').decode(bytes);
    } catch (e) { try { return atob(s); } catch (e2) { return ''; } }
  }
  var P = {};
  (location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
    var i = kv.indexOf('=');
    if (i > 0) P[kv.slice(0, i)] = kv.slice(i + 1);
  });
  var shareCode = '';
  (location.search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
    var i = kv.indexOf('=');
    if (i > 0 && kv.slice(0, i) === 'c') shareCode = decodeURIComponent(kv.slice(i + 1));
  });

  var track = {
    title: b64u(P.t), artist: b64u(P.a), cover: b64u(P.c), audio: b64u(P.u), lyrics: []
  };
  try { var lj = JSON.parse(b64u(P.l) || '[]'); if (Array.isArray(lj)) track.lyrics = lj; } catch (e) {}

  /* ============ 1. WebGL 骨架 ============ */
  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      throw new Error('shader');
    }
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  gl.useProgram(prog);

  var U = {}, A = {};
  var nu = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (var i = 0; i < nu; i++) {
    var ui = gl.getActiveUniform(prog, i);
    U[ui.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(prog, ui.name);
  }
  var na = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES);
  for (i = 0; i < na; i++) {
    var ai = gl.getActiveAttrib(prog, i);
    A[ai.name] = gl.getAttribLocation(prog, ai.name);
  }

  /* ============ 2. 几何：封面粒子网格 ============ */
  var GRID = 260, PLANE = 4.8, COUNT = GRID * GRID;
  var posArr = new Float32Array(COUNT * 3);
  var uvArr = new Float32Array(COUNT * 2);
  var randArr = new Float32Array(COUNT);
  for (i = 0; i < COUNT; i++) {
    var gx = i % GRID, gy = (i / GRID) | 0;
    uvArr[i * 2] = (gx + 0.5) / GRID;
    uvArr[i * 2 + 1] = (gy + 0.5) / GRID;
    posArr[i * 3] = (gx / (GRID - 1) - 0.5) * PLANE;
    posArr[i * 3 + 1] = (gy / (GRID - 1) - 0.5) * PLANE;
    posArr[i * 3 + 2] = 0;
    randArr[i] = Math.random();
  }
  function buf(arr, n) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return b;
  }
  var bPos = buf(posArr, 3), bUv = buf(uvArr, 2), bRand = buf(randArr, 1);

  /* ============ 3. 圆点贴图 ============ */
  var dotTex = (function () {
    var s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.4, 'rgba(255,255,255,.9)');
    g.addColorStop(.72, 'rgba(255,255,255,.36)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  })();

  /* ============ 4. 封面纹理 ============ */
  var coverTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, coverTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var hasCover = 0;

  function makeFallback() {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#1a1030'); g.addColorStop(.45, '#2d1454');
    g.addColorStop(.75, '#0e2b3d'); g.addColorStop(1, '#05070d');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    gl.bindTexture(gl.TEXTURE_2D, coverTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  makeFallback();

  /* 封面 URL 瘦身：网易云支持 ?param=200y200 拿缩略图，体积只有原图 1/10 */
  function slimCoverUrl(u) {
    if (!u) return '';
    var s = String(u);
    // 网易云 CDN
    if (/music\.126\.net/.test(s)) {
      if (!/\?param=/.test(s)) s += (s.indexOf('?') >= 0 ? '&' : '?') + 'param=200y200';
      return s;
    }
    // QQ 音乐
    if (/y\.qq\.com|qpic\.cn/.test(s)) {
      return s.replace(/\/\d+$/, '/200');
    }
    return s;
  }

  function loadCover(url) {
    if (!url) return;
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = function () {
      try {
        gl.bindTexture(gl.TEXTURE_2D, coverTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        hasCover = 1;
        // 取主色
        var c = document.createElement('canvas');
        c.width = c.height = 32;
        var x = c.getContext('2d');
        x.drawImage(img, 0, 0, 32, 32);
        var d = x.getImageData(0, 0, 32, 32).data;
        var r = 0, g2 = 0, b = 0, n = 0;
        for (var i = 0; i < d.length; i += 4) {
          if (d[i] + d[i + 1] + d[i + 2] > 90) { r += d[i]; g2 += d[i + 1]; b += d[i + 2]; n++; }
        }
        if (n) document.body.style.background =
          'radial-gradient(circle at 50% 45%, rgb(' + (r / n | 0) + ',' + (g2 / n | 0) + ',' + (b / n | 0) + ') 0%, #05060a 70%)';
      } catch (e) {}
    };
    img.onerror = function () {};
    img.src = slimCoverUrl(url);
  }

  /* ============ 5. 涟漪 + 音频 ============ */
  var RMAX = 8;
  var rippleArr = new Float32Array(RMAX * 4);
  var ripples = [];
  for (i = 0; i < RMAX; i++) ripples.push({ x: 0, y: 0, age: -99, str: 0 });

  function spawnRipple(x, y, str) {
    if (x === undefined) { x = (Math.random() - 0.5) * 2; y = (Math.random() - 0.5) * 2; }
    if (str === undefined) str = 0.6 + Math.random() * 0.5;
    var idx = 0, old = -1e9;
    for (var i = 0; i < RMAX; i++) {
      if (ripples[i].str <= 0) { idx = i; break; }
      if (ripples[i].age > old) { old = ripples[i].age; idx = i; }
    }
    ripples[idx] = { x: x, y: y, age: 0, str: str };
  }

  var audio = document.getElementById('audio');
  var bands = { bass: 0, mid: 0, treble: 0, energy: 0, beat: 0 };
  var playStart = 0, lastBeat = -1;

  /* ============ 6. 矩阵 ============ */
  function persp(out, fovy, asp, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    out[0] = f / asp; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = 2 * far * near * nf; out[15] = 0;
  }
  function look(out, e, c, up) {
    var z0 = e[0] - c[0], z1 = e[1] - c[1], z2 = e[2] - c[2];
    var l = Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2) || 1;
    z0 /= l; z1 /= l; z2 /= l;
    var x0 = up[1] * z2 - up[2] * z1, x1 = up[2] * z0 - up[0] * z2, x2 = up[0] * z1 - up[1] * z0;
    l = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2) || 1;
    x0 /= l; x1 /= l; x2 /= l;
    var y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
    out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
    out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
    out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
    out[12] = -(x0 * e[0] + x1 * e[1] + x2 * e[2]);
    out[13] = -(y0 * e[0] + y1 * e[1] + y2 * e[2]);
    out[14] = -(z0 * e[0] + z1 * e[1] + z2 * e[2]);
    out[15] = 1;
  }
  function mul(out, a, b) {
    for (var i = 0; i < 4; i++) {
      var b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      out[i * 4] = b0 * a[0] + b1 * a[4] + b2 * a[8] + b3 * a[12];
      out[i * 4 + 1] = b0 * a[1] + b1 * a[5] + b2 * a[9] + b3 * a[13];
      out[i * 4 + 2] = b0 * a[2] + b1 * a[6] + b2 * a[10] + b3 * a[14];
      out[i * 4 + 3] = b0 * a[3] + b1 * a[7] + b2 * a[11] + b3 * a[15];
    }
  }
  var mProj = new Float32Array(16), mView = new Float32Array(16), mPV = new Float32Array(16);

  /* ============ 7. 渲染循环 ============ */
  var W = 1, H = 1;
  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.floor(innerWidth * d); H = Math.floor(innerHeight * d);
    canvas.width = W; canvas.height = H;
    gl.viewport(0, 0, W, H);
  }
  resize();
  addEventListener('resize', resize);

  var start = performance.now(), prev = start;

  function frame(now) {
    var dt = Math.min(0.05, (now - prev) / 1000) || 0.016;
    prev = now;
    var t = (now - start) / 1000;

    /* ---- 节拍包络（音频被 CORS 掐时也能律动）---- */
    var ct = audio.currentTime || 0;
    if (!audio.paused && ct > 0) {
      var BPM = 96, bp = ct * BPM / 60, bi = Math.floor(bp), bf = bp - bi;
      var accent = (bi % 4 === 0) ? 1 : 0.72;
      var kick = Math.pow(1 - bf, 7) * accent;
      var hf = (bp * 2) % 1;
      var hat = Math.pow(1 - hf, 16) * 0.55;
      var wob = 0.5 + 0.5 * Math.sin(t * 0.83);
      var tb = 0.22 + kick * 0.72 * (0.85 + wob * 0.3);
      var tm = 0.20 + Math.pow(bf, 0.6) * 0.30 * (0.8 + wob * 0.4);
      var tt = 0.14 + hat * 0.52;
      bands.bass += (tb - bands.bass) * 0.45;
      bands.mid += (tm - bands.mid) * 0.45;
      bands.treble += (tt - bands.treble) * 0.45;
      bands.energy += (0.32 + kick * 0.30 - bands.energy) * 0.45;
      bands.beat = kick;
      if (bi !== lastBeat) { lastBeat = bi; spawnRipple(); }
    } else {
      bands.bass *= 0.92; bands.mid *= 0.92; bands.treble *= 0.92;
      bands.energy *= 0.92; bands.beat *= 0.92;
    }

    /* ---- 涟漪 ---- */
    var rcount = 0;
    for (var i = 0; i < RMAX; i++) {
      var r = ripples[i];
      if (r.str > 0) { r.age += dt; if (r.age > 2.2) { r.str = 0; r.age = -99; } }
      rippleArr[i * 4] = r.x; rippleArr[i * 4 + 1] = r.y;
      rippleArr[i * 4 + 2] = r.age; rippleArr[i * 4 + 3] = r.str;
      if (r.str > 0) rcount++;
    }

    /* ---- 相机：星河预设需要拉远，缓慢环绕 ---- */
    var camR = 7.4 + Math.sin(t * 0.17) * 0.35;
    var ang = t * 0.045;
    var ex = Math.sin(ang) * camR;
    var ez = Math.cos(ang) * camR;
    var ey = 1.0 + Math.sin(t * 0.11) * 0.55;
    persp(mProj, Math.PI / 4, W / H, 0.1, 100);
    look(mView, [ex, ey, ez], [0, 0, 0], [0, 1, 0]);
    mul(mPV, mProj, mView);

    gl.clearColor(0.012, 0.014, 0.022, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    /* ---- 传参 ---- */
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
    gl.enableVertexAttribArray(A.position);
    gl.vertexAttribPointer(A.position, 3, gl.FLOAT, false, 0, 0);
    if (A.aUv >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bUv);
      gl.enableVertexAttribArray(A.aUv);
      gl.vertexAttribPointer(A.aUv, 2, gl.FLOAT, false, 0, 0);
    }
    if (A.aRand >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bRand);
      gl.enableVertexAttribArray(A.aRand);
      gl.vertexAttribPointer(A.aRand, 1, gl.FLOAT, false, 0, 0);
    }

    function u1(n, v) { if (U[n]) gl.uniform1f(U[n], v); }
    function u2(n, a, b) { if (U[n]) gl.uniform2f(U[n], a, b); }
    function u3(n, a, b, c) { if (U[n]) gl.uniform3f(U[n], a, b, c); }
    function u4v(n, arr) { if (U[n]) gl.uniform4fv(U[n], arr); }
    function ui1(n, v) { if (U[n]) gl.uniform1i(U[n], v); }
    function um4(n, m) { if (U[n]) gl.uniformMatrix4fv(U[n], false, m); }

    um4('uProjView', mPV); um4('projectionMatrix', mProj); um4('modelViewMatrix', mView);
    u1('uTime', t);
    u1('uBass', bands.bass); u1('uMid', bands.mid); u1('uTreble', bands.treble);
    u1('uBeat', bands.beat); u1('uEnergy', bands.energy);
    u1('uIntensity', 0.85); u1('uPreset', 5);
    u1('uHasCover', hasCover); u1('uAlpha', 1); u1('uBurst', 0);
    u1('uPointScale', (H / 1080) * 0.40); u1('uSpeed', 1);
    u1('uTwist', 0); u1('uColorBoost', 1.1); u1('uScatter', 0);
    u1('uCoverRes', 2); u1('uBgFade', 0.2);
    u1('uBloomStrength', 0.52); u1('uBloomSize', 2.4);
    u1('uTintStrength', 0); u3('uTintColor', 0.62, 0.72, 0.81);
    u1('uColorMixT', 1); u1('uHasDepth', 0); u1('uEdgeEnabled', 0);
    u1('uAiBoost', 0); u1('uDepth', 1);
    u1('uMouseActive', 0); u1('uHandActive', 0); u1('uGestureGrip', 0);
    u1('uLoading', 0); u1('uParticleDim', 1); u1('uFloatAlpha', 0);
    u1('uPixel', Math.min(devicePixelRatio || 1, 2));
    u2('uMouseXY', -999, -999); u2('uHandXY', -999, -999);
    u4v('uRipples', rippleArr); ui1('uRippleCount', rcount);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, coverTex);
    ui1('uCoverTex', 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dotTex);
    ui1('uDotTex', 1);

    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, COUNT);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, COUNT);

    requestAnimationFrame(frame);
  }
  /* ============ 8. UI 绑定 ============ */
  /* ============ 8. UI 绑定（原版底栏 DOM） ============ */
  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function $(id) { return document.getElementById(id); }

  /* 让原版底栏显形：它默认 opacity:0，靠 .visible 类 */
  (function showBar() {
    var bb = $('bottom-bar');
    if (bb) {
      bb.classList.add('visible');
      bb.classList.remove('soft-hidden');
      document.body.classList.add('controls-visible');
    }
    var handle = $('bottom-handle');
    if (handle) handle.style.display = 'none';

    /* 原版这些气泡/弹层默认隐藏靠 JS 控制，lite 页没有那套逻辑，
       这里统一强制收起，否则会糊在底栏上 */
    var killSel = [
      '.lyric-timing-popover', '.volume-popover', '.quality-popover',
      '.mini-queue-popover', '.lyric-timing-control', '.volume-control-popover',
      '[class*="popover"]', '[class*="-panel"][class*="pop"]'
    ];
    killSel.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) {
        el.style.display = 'none';
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      });
    });
    /* 也会有些残留在 body 上的状态类 */
    document.body.classList.remove('diy-mode', 'stage-mode', 'simple-mode');
  })();

  /* 只保留用户圈定的 4 个控件：下载 / 上一首 / 播放暂停 / 下一首
     其余按钮全部隐藏（原版有一堆功能，lite 页不实现就别留） */
  (function trimBar() {
    var KEEP = ['download-btn', 'prev-btn', 'play-btn', 'next-btn'];
    var HIDE = [
      'heart-btn', 'collect-btn', 'share-btn', 'video-download-btn',
      'play-mode-btn', 'cuefield-automix-btn', 'mini-queue-btn',
      'lyrics-toggle-btn', 'lyric-timing-control', 'volume-control',
      'controls-hide-btn', 'immersive-btn', 'quality-control'
    ];    HIDE.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    /* 顺带隐藏队列气泡 */
    var q = document.getElementById('mini-queue-popover');
    if (q) q.style.display = 'none';
    /* 只保留 mini-queue 的分隔线也去掉 */
    document.querySelectorAll('#controls button').forEach(function (el) {
      var keep = false;
      KEEP.forEach(function (k) { if (el.id === k) keep = true; });
      if (!keep && (el.id === '' || el.tagName === 'BUTTON')) el.style.display = 'none';
    });
  })();

  var lyrBox = $('lyricsInner');

  /* 原版底栏元素 */
  var barProgress = $('progress-bar');
  var barFill = $('progress-fill');
  var barThumb = $('progress-thumb');
  var barCover = $('control-cover');
  var barTitle = $('control-title-text');
  var barArtist = $('control-artist');

  /* 播放按钮（原版 id 是 play-btn） */
  var playBtn = $('play-btn') || $('btnPlay');
  if (playBtn) {
    playBtn.onclick = function () {
      if (audio.paused) audio.play().catch(function () {}); else audio.pause();
    };
  }

  /* ---- 上一首 / 下一首：改成后退 / 快进 10 秒 ---- */
  var prevBtn = $('prev-btn');
  var nextBtn = $('next-btn');

  if (prevBtn) {
    prevBtn.title = '后退 10 秒';
    prevBtn.onclick = function () {
      audio.currentTime = Math.max(0, (audio.currentTime || 0) - 10);
    };
  }
  if (nextBtn) {
    nextBtn.title = '快进 10 秒';
    nextBtn.onclick = function () {
      var d = audio.duration || 0;
      var t = (audio.currentTime || 0) + 10;
      audio.currentTime = d ? Math.min(d, t) : t;
    };
  }

  /* ---- 下载按钮：直接把当前音频存下来 ---- */
  var dlBtn = $('download-btn');
  if (dlBtn) {
    dlBtn.onclick = function () {
      var src = audio.src;
      if (!src) return;
      var name = ((window.__MINERADIO_SHARE__ || {}).title || 'mineradio') + '.mp3';
      var a = document.createElement('a');
      a.href = src;
      a.download = name;
      a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
  }

  /* 进度条点击跳转 */
  if (barProgress) {
    barProgress.onclick = function (e) {
      var r = this.getBoundingClientRect();
      if (audio.duration) audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
    };
  }

  /* 播放/暂停图标切换 —— 原版用 <svg>，这里改 fill 状态 */
  function setPlayIcon(playing) {
    if (!playBtn) return;
    var svg = playBtn.querySelector('svg');
    if (svg) {
      svg.innerHTML = playing
        ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
        : '<path d="M8 5v14l11-7z"/>';
    } else {
      playBtn.textContent = playing ? '⏸' : '▶';
    }
    playBtn.classList.toggle('is-playing', !!playing);
  }
  audio.addEventListener('play', function () { setPlayIcon(true); });
  audio.addEventListener('pause', function () { setPlayIcon(false); });

  /* 歌词 */
  var lyrEls = [];
  function buildLyrics(list) {
    lyrBox.innerHTML = '';
    lyrEls = [];
    if (!list || !list.length) { var ly = $('lyrics'); if (ly) ly.style.display = 'none'; return; }
    list = list.map(function (l) {
      return { t: Number(l.t) || 0, x: String(l.x || l.text || '').trim() };
    }).filter(function (l) { return l.x; }).sort(function (a, b) { return a.t - b.t; });
    list.forEach(function (l) {
      var d = document.createElement('div');
      d.className = 'lyr'; d.textContent = l.x;
      lyrBox.appendChild(d);
      lyrEls.push({ t: l.t, el: d });
    });
    audio.addEventListener('timeupdate', function () {
      var ct = audio.currentTime, cur = -1;
      for (var i = 0; i < lyrEls.length; i++) if (ct >= lyrEls[i].t) cur = i;
      lyrEls.forEach(function (o, i) { o.el.classList.toggle('on', i === cur); });
      if (cur >= 0) lyrBox.style.transform = 'translateY(' + (-cur * 30 + 30) + 'px)';
    });
  }

  /* 进度同步 */
  audio.addEventListener('timeupdate', function () {
    var d = audio.duration || 0, c = audio.currentTime || 0;
    var p = d ? (c / d) * 100 : 0;
    if (barFill) barFill.style.width = p + '%';
    if (barThumb) barThumb.style.left = p + '%';
    var td = $('time-display');
    if (td) td.textContent = fmt(c) + ' / ' + fmt(d);
  });
  audio.addEventListener('loadedmetadata', function () {
    var td = $('time-display');
    if (td) td.textContent = '0:00 / ' + fmt(audio.duration);
  });


  /* ============ 9. 启动 ============ */
  function applyTrack(tk) {
    if (!tk) return;
    if (tk.title) {
      var tEl = document.getElementById('title');
      if (tEl) tEl.textContent = tk.title;
      if (barTitle) barTitle.textContent = tk.title;
      document.title = tk.title + (tk.artist ? ' - ' + tk.artist : '');
    }
    if (tk.artist) {
      var aEl = document.getElementById('artist');
      if (aEl) aEl.textContent = tk.artist;
      if (barArtist) barArtist.textContent = tk.artist;
    }
    if (tk.cover) {
      loadCover(tk.cover);
      if (barCover) {
        barCover.classList.remove('cover-empty');
        barCover.style.backgroundImage = 'url("' + slimCoverUrl(tk.cover) + '")';
        barCover.style.backgroundSize = 'cover';
        barCover.style.backgroundPosition = 'center';
      }
    }
    if (Array.isArray(tk.lyrics) && tk.lyrics.length) buildLyrics(tk.lyrics);
    if (tk.audio) {
      playWithFallback(tk.audio);
    }
    window.__MINERADIO_SHARE__ = tk;
  }

  /* 音频多源回退：<audio> 只能一个 src，主源失败自动切 CDN 镜像 */
  function playWithFallback(primary) {
    var triedCdn = /cdn\.jsdelivr\.net|cdn\.statically\.io/.test(primary);
    var m = primary.match(/^https:\/\/yuanning123419\.github\.io\/(.+)$/);
    var alt = (m && !triedCdn)
      ? 'https://cdn.jsdelivr.net/gh/yuanning123419/yuanning123419.github.io@main/' + m[1]
      : '';

    var usedAlt = false;
    audio.onerror = null;
    audio.onerror = function () {
      if (usedAlt || !alt) {
        console.warn('[Lite] 音频全部源失败', audio.error && audio.error.code);
        return;
      }
      usedAlt = true;
      console.warn('[Lite] 主源失败，切 CDN 镜像');
      audio.src = alt;
      audio.play().catch(function () {});
    };

    audio.src = primary;
    audio.play().catch(function () {});
  }


  /* ============ 播放队列（上一首/下一首真正切歌） ============ */
  var queue = [];
  var qIdx = 0;

  function loadTrackAt(i) {
    if (!queue.length) return;
    qIdx = (i + queue.length) % queue.length;
    applyTrack(queue[qIdx]);
    spawnRipple(0, 0, 1.1);
  }

  window.__MR_PREV__ = function () {
    if (queue.length > 1) loadTrackAt(qIdx - 1);
    else audio.currentTime = 0;
  };
  window.__MR_NEXT__ = function () {
    if (queue.length > 1) {
      loadTrackAt(qIdx + 1);
    } else {
      // 单曲：重播
      audio.currentTime = 0;
      audio.play().catch(function () {});
    }
  };

  audio.addEventListener('ended', function () {
    if (queue.length > 1) loadTrackAt(qIdx + 1);
    else audio.currentTime = 0;
  });

  function setQueue(list, startIdx) {
    queue = Array.isArray(list) ? list.filter(Boolean) : [];
    qIdx = startIdx || 0;
    if (!queue.length) return false;
    applyTrack(queue[qIdx]);
    return true;
  }
  function boot() {
    document.getElementById('loading').classList.add('off');
    requestAnimationFrame(frame);
    spawnRipple(0, 0, 1.0);

    if (shareCode) {
      /* 短码 JSON 也做多源竞速：GitHub 原站 + jsdelivr CDN
         手机上哪个先通就用哪个，避免单点慢 */
      fetchShareJson(shareCode)
        .then(function (j) {
          if (Array.isArray(j.songs) && j.songs.length) {
            setQueue(j.songs.map(function (s) {
              return { title: s.t, artist: s.a, cover: s.c, audio: s.u, lyrics: s.l || [] };
            }), j.idx || 0);
          } else {
            setQueue([{ title: j.t, artist: j.a, cover: j.c, audio: j.u, lyrics: j.l || [] }], 0);
          }
        })
        .catch(function (e) {
          console.warn('[Lite] 短码失败', e.message);
          document.getElementById('title').textContent = '分享已失效';
          document.getElementById('artist').textContent = '错误码 ' + shareCode;
        });
    } else {
      setQueue([track], 0);
    }
  }

  /* 多源竞速拉取短码 JSON */
  function fetchShareJson(code) {
    var urls = [
      's/' + code + '.json' + '?t=' + Date.now(),
      'https://cdn.jsdelivr.net/gh/yuanning123419/yuanning123419.github.io@main/s/' + code + '.json',
      'https://cdn.statically.io/gh/yuanning123419/yuanning123419.github.io/main/s/' + code + '.json'
    ];
    return new Promise(function (resolve, reject) {
      var settled = false, failed = 0;
      urls.forEach(function (u) {
        fetch(u, { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (j) {
            if (settled) return;
            settled = true;
            resolve(j);
          })
          .catch(function () {
            failed++;
            if (!settled && failed === urls.length) reject(new Error('all sources failed'));
          });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
