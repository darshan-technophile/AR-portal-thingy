import { EFFECT_TO_INDEX, PortalState, SHAPE_TO_INDEX } from '../types/portal';

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_position;
out vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  // Flip Y so top-left of video/canvas corresponds to v_uv.y = 0
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_videoTex;
uniform sampler2D u_bgTex;
uniform vec2 u_resolution;
uniform float u_time;
uniform int u_mirror;
uniform int u_hasBg;

// Portal A uniforms
uniform vec2 u_centerA;
uniform float u_radiusA;
uniform int u_shapeA;
uniform int u_effectA;
uniform float u_intensityA;
uniform int u_activeA;
uniform vec3 u_colorA;

// Portal B uniforms
uniform vec2 u_centerB;
uniform float u_radiusB;
uniform int u_shapeB;
uniform int u_effectB;
uniform float u_intensityB;
uniform int u_activeB;
uniform vec3 u_colorB;

vec2 applyMirror(vec2 uv) {
  return u_mirror == 1 ? vec2(1.0 - uv.x, uv.y) : uv;
}

float sdCircle(vec2 p, float r) {
  return length(p) - r;
}

// Regular hexagon SDF (Inigo Quilez)
float sdHexagon(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

// 5-pointed star SDF (Inigo Quilez)
float sdStar5(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  // Point top vertex upward
  p.y = -p.y;
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

float evalPortalSDF(vec2 uv, vec2 center, float radius, int shape, float aspect) {
  vec2 p = (uv - center) * vec2(aspect, 1.0);
  if (shape == 0) {
    return sdCircle(p, radius);
  } else if (shape == 1) {
    // Rotate slightly over time? Keep upright precision geometry
    return sdHexagon(p, radius * 0.92);
  } else {
    return sdStar5(p, radius * 1.08, 0.46);
  }
}

vec3 sampleThermal(vec3 col, float intensity) {
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  // Contrast boost around midtones for clearer thermal separation
  float t = clamp((lum - 0.08) * 1.18, 0.0, 1.0);

  vec3 c0 = vec3(0.04, 0.03, 0.16);
  vec3 c1 = vec3(0.47, 0.11, 0.43);
  vec3 c2 = vec3(0.84, 0.24, 0.30);
  vec3 c3 = vec3(0.98, 0.62, 0.23);
  vec3 c4 = vec3(0.99, 0.99, 0.75);

  vec3 therm;
  if (t < 0.25) {
    therm = mix(c0, c1, t / 0.25);
  } else if (t < 0.5) {
    therm = mix(c1, c2, (t - 0.25) / 0.25);
  } else if (t < 0.75) {
    therm = mix(c2, c3, (t - 0.5) / 0.25);
  } else {
    therm = mix(c3, c4, (t - 0.75) / 0.25);
  }
  return mix(col, therm, intensity);
}

vec3 sampleNeonEdge(vec2 sampleUv, float intensity, vec3 accent) {
  vec2 texel = 1.35 / u_resolution;
  vec3 tl = texture(u_videoTex, clamp(sampleUv + vec2(-texel.x, -texel.y), 0.0, 1.0)).rgb;
  vec3 t  = texture(u_videoTex, clamp(sampleUv + vec2(0.0, -texel.y), 0.0, 1.0)).rgb;
  vec3 tr = texture(u_videoTex, clamp(sampleUv + vec2(texel.x, -texel.y), 0.0, 1.0)).rgb;
  vec3 l  = texture(u_videoTex, clamp(sampleUv + vec2(-texel.x, 0.0), 0.0, 1.0)).rgb;
  vec3 c  = texture(u_videoTex, clamp(sampleUv, 0.0, 1.0)).rgb;
  vec3 r  = texture(u_videoTex, clamp(sampleUv + vec2(texel.x, 0.0), 0.0, 1.0)).rgb;
  vec3 bl = texture(u_videoTex, clamp(sampleUv + vec2(-texel.x, texel.y), 0.0, 1.0)).rgb;
  vec3 b  = texture(u_videoTex, clamp(sampleUv + vec2(0.0, texel.y), 0.0, 1.0)).rgb;
  vec3 br = texture(u_videoTex, clamp(sampleUv + vec2(texel.x, texel.y), 0.0, 1.0)).rgb;

  vec3 gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
  vec3 gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
  float edge = length(gx) + length(gy);
  float glow = smoothstep(0.18, 1.15, edge * (0.7 + intensity * 1.4));

  vec3 edgeColor = mix(accent * 1.35, vec3(0.92, 0.98, 1.0), pow(glow, 2.0));
  vec3 darkBase = c * 0.14;
  vec3 neon = darkBase + edgeColor * glow * 1.45;
  return mix(c, neon, intensity);
}

vec3 computePortalEffect(
  vec2 uv,
  vec2 center,
  float radius,
  int effect,
  float intensity,
  vec3 accent,
  float aspect
) {
  vec2 sampleUv = applyMirror(uv);
  vec3 baseCol = texture(u_videoTex, sampleUv).rgb;

  if (effect == 0) {
    // Background Reveal / Invisibility
    if (u_hasBg == 1) {
      vec3 bgCol = texture(u_bgTex, sampleUv).rgb;
      return mix(baseCol, bgCol, intensity);
    } else {
      // Fallback cloak shimmer if no plate captured yet
      vec2 refractUv = applyMirror(uv + vec2(sin(uv.y * 28.0 + u_time * 2.0), cos(uv.x * 28.0)) * 0.006 * intensity);
      vec3 refracted = texture(u_videoTex, refractUv).rgb;
      return mix(baseCol, mix(refracted, vec3(0.08, 0.14, 0.22), 0.28), intensity);
    }
  } else if (effect == 1) {
    // Swirl Distortion
    vec2 delta = (uv - center) * vec2(aspect, 1.0);
    float dist = length(delta);
    float normDist = clamp(dist / max(radius, 0.001), 0.0, 1.0);
    float angle = pow(1.0 - normDist, 1.75) * intensity * 5.8;
    float s = sin(angle);
    float c = cos(angle);
    vec2 rotated = vec2(delta.x * c - delta.y * s, delta.x * s + delta.y * c);
    vec2 warpedUv = center + rotated / vec2(aspect, 1.0);
    vec2 mirroredWarped = applyMirror(clamp(warpedUv, 0.001, 0.999));
    // Subtle chromatic radial offset near center
    float ca = (1.0 - normDist) * 0.004 * intensity;
    float rCh = texture(u_videoTex, clamp(mirroredWarped + vec2(ca, 0.0), 0.0, 1.0)).r;
    float gCh = texture(u_videoTex, mirroredWarped).g;
    float bCh = texture(u_videoTex, clamp(mirroredWarped - vec2(ca, 0.0), 0.0, 1.0)).b;
    return vec3(rCh, gCh, bCh);
  } else if (effect == 2) {
    // Thermal Vision
    return sampleThermal(baseCol, intensity);
  } else if (effect == 3) {
    // Pixelation
    float cellPx = mix(6.0, 42.0, intensity);
    vec2 grid = u_resolution / cellPx;
    vec2 snappedUv = (floor(uv * grid) + 0.5) / grid;
    return texture(u_videoTex, applyMirror(clamp(snappedUv, 0.0, 1.0))).rgb;
  } else if (effect == 4) {
    // Neon Edge
    return sampleNeonEdge(sampleUv, intensity, accent);
  } else {
    // Grayscale
    float lum = dot(baseCol, vec3(0.2126, 0.7152, 0.0722));
    // Subtle photographic S-curve
    float contrasted = smoothstep(0.05, 0.95, lum);
    return mix(baseCol, vec3(contrasted), intensity);
  }
}

void main() {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  float aa = 2.0 / max(u_resolution.y, 1.0);

  vec2 baseSampleUv = applyMirror(v_uv);
  vec3 color = texture(u_videoTex, baseSampleUv).rgb;

  // Composite Portal A
  if (u_activeA == 1 && u_radiusA > 0.005) {
    float dA = evalPortalSDF(v_uv, u_centerA, u_radiusA, u_shapeA, aspect);
    float maskA = 1.0 - smoothstep(-aa * 1.5, aa * 1.5, dA);
    if (maskA > 0.001) {
      vec3 effA = computePortalEffect(v_uv, u_centerA, u_radiusA, u_effectA, u_intensityA, u_colorA, aspect);
      color = mix(color, effA, maskA);
    }
    // Crisp optical rim
    float rimA = exp(-abs(dA) * u_resolution.y * 0.22) * 0.88;
    float innerLineA = 1.0 - smoothstep(0.0, aa * 1.6, abs(dA));
    color = mix(color, u_colorA * 1.15, clamp(rimA * 0.45 + innerLineA * 0.85, 0.0, 1.0));
  }

  // Composite Portal B
  if (u_activeB == 1 && u_radiusB > 0.005) {
    float dB = evalPortalSDF(v_uv, u_centerB, u_radiusB, u_shapeB, aspect);
    float maskB = 1.0 - smoothstep(-aa * 1.5, aa * 1.5, dB);
    if (maskB > 0.001) {
      vec3 effB = computePortalEffect(v_uv, u_centerB, u_radiusB, u_effectB, u_intensityB, u_colorB, aspect);
      color = mix(color, effB, maskB);
    }
    float rimB = exp(-abs(dB) * u_resolution.y * 0.22) * 0.88;
    float innerLineB = 1.0 - smoothstep(0.0, aa * 1.6, abs(dB));
    color = mix(color, u_colorB * 1.15, clamp(rimB * 0.45 + innerLineB * 0.85, 0.0, 1.0));
  }

  outColor = vec4(color, 1.0);
}
`;

export class PortalRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private videoTex: WebGLTexture;
  private bgTex: WebGLTexture;
  private hasBgPlate = false;

  private uniforms: {
    videoTex: WebGLUniformLocation | null;
    bgTex: WebGLUniformLocation | null;
    resolution: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    mirror: WebGLUniformLocation | null;
    hasBg: WebGLUniformLocation | null;
    centerA: WebGLUniformLocation | null;
    radiusA: WebGLUniformLocation | null;
    shapeA: WebGLUniformLocation | null;
    effectA: WebGLUniformLocation | null;
    intensityA: WebGLUniformLocation | null;
    activeA: WebGLUniformLocation | null;
    colorA: WebGLUniformLocation | null;
    centerB: WebGLUniformLocation | null;
    radiusB: WebGLUniformLocation | null;
    shapeB: WebGLUniformLocation | null;
    effectB: WebGLUniformLocation | null;
    intensityB: WebGLUniformLocation | null;
    activeB: WebGLUniformLocation | null;
    colorB: WebGLUniformLocation | null;
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true, // Needed for clean frame snapshot exports
    });

    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }

    this.gl = gl;
    this.program = this.createProgram(VERTEX_SHADER_SOURCE, FRAGMENT_SHADER_SOURCE);

    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO');
    this.vao = vao;

    gl.bindVertexArray(vao);
    const quadVertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
      -1,  1,
       1, -1,
       1,  1,
    ]);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.videoTex = this.createVideoTexture();
    this.bgTex = this.createVideoTexture();

    this.uniforms = {
      videoTex: gl.getUniformLocation(this.program, 'u_videoTex'),
      bgTex: gl.getUniformLocation(this.program, 'u_bgTex'),
      resolution: gl.getUniformLocation(this.program, 'u_resolution'),
      time: gl.getUniformLocation(this.program, 'u_time'),
      mirror: gl.getUniformLocation(this.program, 'u_mirror'),
      hasBg: gl.getUniformLocation(this.program, 'u_hasBg'),
      centerA: gl.getUniformLocation(this.program, 'u_centerA'),
      radiusA: gl.getUniformLocation(this.program, 'u_radiusA'),
      shapeA: gl.getUniformLocation(this.program, 'u_shapeA'),
      effectA: gl.getUniformLocation(this.program, 'u_effectA'),
      intensityA: gl.getUniformLocation(this.program, 'u_intensityA'),
      activeA: gl.getUniformLocation(this.program, 'u_activeA'),
      colorA: gl.getUniformLocation(this.program, 'u_colorA'),
      centerB: gl.getUniformLocation(this.program, 'u_centerB'),
      radiusB: gl.getUniformLocation(this.program, 'u_radiusB'),
      shapeB: gl.getUniformLocation(this.program, 'u_shapeB'),
      effectB: gl.getUniformLocation(this.program, 'u_effectB'),
      intensityB: gl.getUniformLocation(this.program, 'u_intensityB'),
      activeB: gl.getUniformLocation(this.program, 'u_activeB'),
      colorB: gl.getUniformLocation(this.program, 'u_colorB'),
    };
  }

  private compileShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type);
    if (!shader) throw new Error('Failed to create shader');
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const info = this.gl.getShaderInfoLog(shader);
      this.gl.deleteShader(shader);
      throw new Error(`Shader compilation error: ${info}`);
    }
    return shader;
  }

  private createProgram(vsSource: string, fsSource: string): WebGLProgram {
    const vs = this.compileShader(this.gl.VERTEX_SHADER, vsSource);
    const fs = this.compileShader(this.gl.FRAGMENT_SHADER, fsSource);
    const program = this.gl.createProgram();
    if (!program) throw new Error('Failed to create WebGL program');
    this.gl.attachShader(program, vs);
    this.gl.attachShader(program, fs);
    this.gl.linkProgram(program);
    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const info = this.gl.getProgramInfoLog(program);
      this.gl.deleteProgram(program);
      throw new Error(`Program link error: ${info}`);
    }
    this.gl.deleteShader(vs);
    this.gl.deleteShader(fs);
    return program;
  }

  private createVideoTexture(): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) throw new Error('Failed to create texture');
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // Initialize with 1x1 dark pixel so texture is complete before first video frame
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([10, 14, 22, 255])
    );
    return tex;
  }

  public captureBackgroundPlate(source: TexImageSource): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.hasBgPlate = true;
  }

  public clearBackgroundPlate(): void {
    this.hasBgPlate = false;
  }

  public hasBackground(): boolean {
    return this.hasBgPlate;
  }

  public render(
    source: TexImageSource,
    width: number,
    height: number,
    portalA: PortalState,
    portalB: PortalState,
    mirror: boolean,
    timeSec: number
  ): void {
    const gl = this.gl;

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1i(this.uniforms.videoTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
    gl.uniform1i(this.uniforms.bgTex, 1);

    gl.uniform2f(this.uniforms.resolution, width, height);
    gl.uniform1f(this.uniforms.time, timeSec);
    gl.uniform1i(this.uniforms.mirror, mirror ? 1 : 0);
    gl.uniform1i(this.uniforms.hasBg, this.hasBgPlate ? 1 : 0);

    // Portal A
    gl.uniform2f(this.uniforms.centerA, portalA.x, portalA.y);
    gl.uniform1f(this.uniforms.radiusA, portalA.radius);
    gl.uniform1i(this.uniforms.shapeA, SHAPE_TO_INDEX[portalA.shape]);
    gl.uniform1i(this.uniforms.effectA, EFFECT_TO_INDEX[portalA.effect]);
    gl.uniform1f(this.uniforms.intensityA, portalA.intensity);
    gl.uniform1i(this.uniforms.activeA, portalA.active ? 1 : 0);
    gl.uniform3fv(this.uniforms.colorA, portalA.accentRgb);

    // Portal B
    gl.uniform2f(this.uniforms.centerB, portalB.x, portalB.y);
    gl.uniform1f(this.uniforms.radiusB, portalB.radius);
    gl.uniform1i(this.uniforms.shapeB, SHAPE_TO_INDEX[portalB.shape]);
    gl.uniform1i(this.uniforms.effectB, EFFECT_TO_INDEX[portalB.effect]);
    gl.uniform1f(this.uniforms.intensityB, portalB.intensity);
    gl.uniform1i(this.uniforms.activeB, portalB.active ? 1 : 0);
    gl.uniform3fv(this.uniforms.colorB, portalB.accentRgb);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  public dispose(): void {
    const gl = this.gl;
    gl.deleteTexture(this.videoTex);
    gl.deleteTexture(this.bgTex);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
