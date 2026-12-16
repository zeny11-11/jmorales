/* Header background: a fine grid of square dots. Most are dim, a few twinkle,
   a faint ripple passes through now and then, and dots stir near the cursor.
   Drawn on one canvas by the graphics card; stops when the header is covered. */
(function () {
  var header = document.getElementById('header');
  var canvas = header && header.querySelector('.header-dots');
  var gl = canvas && canvas.getContext('webgl', { antialias: false });
  if (!gl) return; // plain dark header

  // Easy things to tune
  var SPACING = 6.25;                 // px between dots
  var ACCENT  = [0.482, 0.788, 0.678]; // #7bc9ad, the glow around the cursor

  var VERTEX = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  var FRAGMENT = [
    'precision highp float;',
    'uniform vec2 size, pointer;',
    'uniform float ratio, time, spacing, stir;',
    'uniform vec4 words;',            // left, top, right, bottom of the title
    'uniform vec3 accent;',
    'float rand(vec2 c, float k){',
    '  vec3 q = fract(vec3(c.xyx) * .1031 + k * .137);',
    '  q += dot(q, q.yzx + 33.33);',
    '  return fract((q.x + q.y) * q.z);',
    '}',
    'void main(){',
    '  vec2 at = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;',
    '  vec2 cell = floor(at / spacing);',
    '  vec2 home = (cell + .5) * spacing;',
    '  float a = rand(cell, 1.), b = rand(cell, 2.), c = rand(cell, 3.);',

    // gentle wander, plus a push away from the cursor (kept inside the cell)
    '  vec2 away = home - pointer;',
    '  float far = length(away);',
    '  float near = stir * exp(-far * far / 9000.);',
    '  vec2 dot_ = home + vec2(sin(time * .5 + a * 40.), cos(time * .45 + b * 40.)) * .6',
    '            + away / (far + .01) * near * 1.6;',

    // brightness: dim base, slow shimmer, rare sparkles, passing ripple
    '  float glow = .10 + .08 * sin(time * (.5 + 2.5 * b) + a * 44.);',
    '  glow += .7 * pow(max(0., sin(time * .32 + c * 97.)), 70.);',
    '  float beat = mod(time, 9.);',
    '  float ring = (length(home - size * .5) - beat * 240.) / 34.;',
    '  glow += .16 * exp(-ring * ring) * (1. - beat / 9.);',

    // quieter behind the title so it stays easy to read
    '  float gap = length(clamp(home, words.xy, words.zw) - home);',
    '  glow *= mix(.35, 1., smoothstep(0., 40., gap));',
    '  glow += near * .55;',

    '  float half_ = .7 + .45 * c + near * .7;',
    '  vec2 d = abs(at - dot_);',
    '  float edge = .5 / ratio;',
    '  float ink = 1. - smoothstep(half_ - edge, half_ + edge, max(d.x, d.y));',
    '  float alpha = clamp(glow, 0., 1.) * ink;',
    '  gl_FragColor = vec4(mix(vec3(1.), accent, min(1., near * 1.5)) * alpha, alpha);',
    '}'
  ].join('\n');

  function shader(type, source) {
    var s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  }

  var program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);

  var at = {};
  ['size', 'pointer', 'ratio', 'time', 'spacing', 'stir', 'words', 'accent'].forEach(function (n) {
    at[n] = gl.getUniformLocation(program, n);
  });
  gl.uniform1f(at.spacing, SPACING);
  gl.uniform3fv(at.accent, ACCENT);

  var calm    = window.matchMedia('(prefers-reduced-motion: reduce)');
  var work    = document.getElementById('portfolio_sec');
  var title   = document.getElementById('logo');
  var mouse   = { x: -999, y: -999 }, eased = { x: -999, y: -999 };
  var stir    = 0, frame = 0, width = 0, height = 0;

  function resize() {
    width = header.clientWidth;
    height = header.clientHeight;
    if (!width) return;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.size, width, height);
    gl.uniform1f(at.ratio, ratio);

    var top  = title.offsetTop - title.offsetHeight / 2; // centred with translate
    var text = document.getElementById('subtitle-wrapper');
    gl.uniform4f(at.words, text.offsetLeft, top,
      text.offsetLeft + text.offsetWidth, top + title.offsetHeight);
    draw(performance.now());
  }

  function draw(now) {
    eased.x += (mouse.x - eased.x) * 0.16;
    eased.y += (mouse.y - eased.y) * 0.16;
    stir *= 0.965; // settles once the cursor stops
    gl.uniform2f(at.pointer, eased.x, eased.y);
    gl.uniform1f(at.stir, stir);
    gl.uniform1f(at.time, now / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function covered() {
    return work && work.getBoundingClientRect().top <= 0;
  }

  function loop(now) {
    frame = 0;
    if (calm.matches || covered()) return;
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(loop);
  }

  header.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || calm.matches) return;
    var box = header.getBoundingClientRect();
    mouse.x = e.clientX - box.left;
    mouse.y = e.clientY - box.top;
    if (stir < 0.02) { eased.x = mouse.x; eased.y = mouse.y; }
    stir = Math.min(1, stir + 0.12);
  });

  new ResizeObserver(resize).observe(header);
  new ResizeObserver(resize).observe(title); // the web font changes its size
  window.addEventListener('scroll', wake, { passive: true });
  calm.addEventListener('change', wake);
  wake();
})();
