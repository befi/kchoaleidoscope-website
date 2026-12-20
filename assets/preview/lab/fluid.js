'use strict';

// The same jets and pressure solver feed both paths. Keep the two dye channels
// and their mass on the GPU until the surface has been lit at display resolution.
window.createLabInk = function createLabInk() {
  if (!window.WebGL2RenderingContext) return null;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {alpha:true, premultipliedAlpha:true,
    depth:false, stencil:false, antialias:false});
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') ||
               gl.getExtension('EXT_color_buffer_half_float'))) return null;

  const quad = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const splatVertex = `#version 300 es
    layout(location=0) in vec4 ellipse;
    layout(location=1) in vec3 ink;
    out vec2 corner;
    out vec3 colour;
    void main() {
      corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
      colour = ink;
      gl_Position = vec4(2.0 * (ellipse.xy + corner * ellipse.zw) - 1.0, 0.0, 1.0);
    }`;
  const splat = `#version 300 es
    precision highp float;
    in vec2 corner;
    in vec3 colour;
    out vec4 paint;
    void main() {
      float r = max(0.0, 1.0 - dot(corner,corner));
      float coverage = 1.0 - exp(-1.35 * colour.z * r * r);
      paint = vec4(colour.xy, 1.0, 1.0) * coverage;
    }`;
  const flow = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform highp sampler2D dye, velocity;
    uniform float elapsed, decay;
    out vec4 paint;
    void main() {
      vec2 grid = vec2(textureSize(velocity, 0));
      vec2 jet = texture(velocity, (uv * (grid - 1.0) + 0.5) / grid).rg;
      vec3 ink = texture(dye, uv - jet * elapsed / grid).rgb * decay;
      paint = ink.b < .002 ? vec4(0.0) : vec4(ink, ink.b);
    }`;
  const surface = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform highp sampler2D dye;
    uniform vec3 palette[3];
    uniform float fade;
    out vec4 pixel;
    void main() {
      // The physics grid follows pointer coordinates from the top left.
      vec2 p = vec2(uv.x, 1.0 - uv.y);
      vec3 ink = texture(dye,p).rgb;
      float a = ink.b;
      if (a < .007) { pixel = vec4(0.0); return; }
      vec2 d = 1.0 / vec2(textureSize(dye,0));
      vec2 slope = vec2(texture(dye,p+vec2(d.x,0)).b - texture(dye,p-vec2(d.x,0)).b,
                        texture(dye,p+vec2(0,d.y)).b - texture(dye,p-vec2(0,d.y)).b);
      vec3 n = normalize(vec3(slope * 5.2, .62));
      float light = max(0.0, dot(n, vec3(-.43,.57,.70)));
      float lip = min(1.0, length(slope)*2.65);
      float t = (ink.x + .21 * ink.y) / a - .063;
      vec3 rgb = mix(palette[0],palette[1],smoothstep(.06,.48,t));
      rgb = mix(rgb,palette[2],smoothstep(.48,.94,t));
      rgb = rgb * (.52 + .47 * light + .17 * lip) + .36 * pow(light,7.0);
      float alpha = smoothstep(.007,.16,a) * (.36 + .64 * sqrt(min(a,1.0))) * fade;
      pixel = vec4(min(vec3(.97),rgb) * alpha, alpha);
    }`;

  function program(vertex, fragment, names) {
    const id = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const stage = gl.createShader(type);
      gl.shaderSource(stage,source);
      gl.compileShader(stage);
      gl.attachShader(id,stage);
      gl.deleteShader(stage);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id,gl.LINK_STATUS)) {
      console.warn('Lab ink',gl.getProgramInfoLog(id));
      return null;
    }
    const p = {id};
    for (const name of names) p[name] = gl.getUniformLocation(id,name);
    return p;
  }
  const brush = program(splatVertex,splat,[]);
  const drift = program(quad,flow,['velocity','elapsed','decay']);
  const light = program(quad,surface,['palette','fade']);
  if (!brush || !drift || !light) return null;
  gl.useProgram(drift.id);
  gl.uniform1i(drift.velocity,1); // dye stays on texture unit 0

  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for (let i=0; i<2; ++i) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===0 ? 4 : 3,gl.FLOAT,false,28,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);

  function texture() {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  }
  const field = texture();
  let src = {frame:gl.createFramebuffer(),ink:texture()};
  let dst = {frame:gl.createFramebuffer(),ink:texture()};
  let jets = new Float32Array(2*2048), used = 0, speed, w, h, vw, vh;
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; });

  function reset() {
    used = 0;
    if (!w || lost) return;
    for (const side of [src,dst]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,side.frame);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function resize(width,height,nx,ny) {
    canvas.width = width; canvas.height = height;
    // Bound texture traffic on tablets while keeping thin streams several texels wide.
    const scale = Math.min(1,640/Math.min(width,height),1440/Math.max(width,height));
    w = Math.round(width*scale); h = Math.round(height*scale);
    vw = nx; vh = ny;
    speed = new Float32Array(vw*vh*2);
    gl.bindTexture(gl.TEXTURE_2D,field);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16F,vw,vh,0,gl.RG,gl.FLOAT,null);
    for (const side of [src,dst]) {
      gl.bindTexture(gl.TEXTURE_2D,side.ink);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,side.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,side.ink,0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return !gl.isContextLost();
  }
  function add(x,y,rx,ry,amt,ix,iy) {
    if (used+7>jets.length) {
      const grown = new Float32Array(jets.length*2);
      grown.set(jets);
      jets = grown;
    }
    jets[used++] = x; jets[used++] = y;
    jets[used++] = rx; jets[used++] = ry;
    jets[used++] = ix; jets[used++] = iy; jets[used++] = amt;
  }
  function flush() {
    if (!used || !w || lost) return;
    gl.viewport(0,0,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,src.frame);
    gl.useProgram(brush.id);
    gl.bindVertexArray(vao);
    gl.bufferData(gl.ARRAY_BUFFER,jets,gl.STREAM_DRAW,0,used);
    gl.enable(gl.BLEND);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,used/7);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    used = 0;
  }
  function step(vx,vy,dt,decay) {
    gl.viewport(0,0,w,h);
    flush();
    for (let i=0; i<vx.length; ++i) {
      speed[2*i] = vx[i]; speed[2*i+1] = vy[i];
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst.frame);
    gl.useProgram(drift.id);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,field);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,vw,vh,gl.RG,gl.FLOAT,speed);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,src.ink);
    gl.uniform1f(drift.elapsed,dt);
    gl.uniform1f(drift.decay,decay);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const old = src; src = dst; dst = old;
  }
  function render(ctx,colours,fade) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.useProgram(light.id);
    gl.bindTexture(gl.TEXTURE_2D,src.ink);
    gl.uniform3fv(light.palette,colours.flat());
    gl.uniform1f(light.fade,fade);
    gl.drawArrays(gl.TRIANGLES,0,3);
    ctx.drawImage(canvas,0,0);
  }
  return {resize,reset,add,flush,step,render,isLost:()=>lost || gl.isContextLost()};
};
