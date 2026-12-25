// A real six-second shot from my stream camera. The file holds two pictures, one above the other: the room, and a mask of me.
// The top half plays as it is. The same frame, cut out with the mask, is drawn again on top, so 3D can pass in between.
Site.camera = (box) => {
  const { calm, watch, el } = Site, cam = box.querySelector('.cam'), cut = box.querySelector('.cut'), v = el('video'), c = el('canvas'); let gl, fresh = false;
  if (calm) return;
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src: 'video/me.mp4' }); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
  function setup() {
    c.width = 1280; c.height = 704; gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!gl) throw new Error('no WebGL');
    const p = gl.createProgram(), add = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); };
    add(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}');
    add(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){float y=clamp(u.y,.003,.997)*.5;float m=smoothstep(.06,.94,texture2D(t,vec2(u.x,y+.5)).r);gl_FragColor=vec4(texture2D(t,vec2(u.x,y)).rgb*m,m);}');
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  }
  const paint = () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  // Both halves have to work before either one replaces its still picture.
  v.addEventListener('playing', () => { if (gl) return; try { setup(); paint(); cam.append(v); cut.append(c); box.classList.add('moving'); if (v.requestVideoFrameCallback) { const next = () => { fresh = true; v.requestVideoFrameCallback(next); }; next(); } } catch (e) { console.info('Showing the still picture instead.', e.message); v.pause(); v.removeAttribute('src'); } });
  c.addEventListener('webglcontextlost', () => { box.classList.remove('moving'); v.remove(); c.remove(); v.pause(); });
  watch(box, () => { if (!v.src) return; if (v.paused && !document.hidden) v.play().catch(() => {}); if (gl && v.isConnected && (fresh || !v.requestVideoFrameCallback)) { fresh = false; paint(); } });
  new IntersectionObserver((l) => { if (!l[0].isIntersecting) v.pause(); }).observe(box);
};
