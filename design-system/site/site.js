/* Focus docs site behaviour.
   Springs use the token formula: k = (2π / response)², c = 4πζ / response, mass 1.
   Motion starts from the value on screen and keeps its velocity when retargeted.
   prefers-reduced-motion replaces travel with a short fade. Dragging still tracks 1:1. */

(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const jobs = [];
  let running = false;
  let last = 0;

  function step(state, target, dt, zeta, responseMs) {
    const response = Math.max(0.05, responseMs / 1000);
    const omega = (2 * Math.PI) / response;
    const slices = Math.max(1, Math.round(dt / (1 / 120)));
    const h = dt / slices;
    for (let i = 0; i < slices; i += 1) {
      const x = state.x - target;
      const a = -omega * omega * x - 2 * zeta * omega * state.v;
      state.v += a * h;
      state.x += state.v * h;
    }
  }

  function resting(state, target) {
    return Math.abs(state.x - target) < 0.4 && Math.abs(state.v) < 8;
  }

  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  function tick(now) {
    const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    let alive = false;
    for (const job of jobs) {
      if (job(dt)) alive = true;
    }
    if (alive) requestAnimationFrame(tick);
    else running = false;
  }

  function project(velocity) {
    const deceleration = 0.998;
    return (velocity / 1000) * deceleration / (1 - deceleration);
  }

  function rubber(overshoot, dimension) {
    const constant = 0.55;
    const sign = Math.sign(overshoot);
    const amount = Math.abs(overshoot);
    return sign * ((amount * dimension * constant) / (dimension + constant * amount));
  }

  function toHex(color) {
    const match = String(color).match(/rgba?\(([^)]+)\)/i);
    if (!match) return color;
    const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    const [r, g, b] = parts;
    const a = parts.length > 3 ? parts[3] : 1;
    const byte = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    const hex = ('#' + byte(r) + byte(g) + byte(b)).toUpperCase();
    if (a >= 0.999) return hex;
    return (hex + byte(a * 255)).toUpperCase();
  }

  const toastEl = document.querySelector('.toast');
  let toastTimer = 0;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), 1600);
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      const area = document.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-999px';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    toast('Copied ' + value);
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-copy]');
    if (!target) return;
    const value = target.getAttribute('data-copy');
    if (!value) return;
    copyText(value);
  });

  function refreshLive() {
    document.querySelectorAll('[data-live]').forEach((swatch) => {
      const fill = swatch.querySelector('.chip-fill');
      const hexEl = swatch.querySelector('.hex');
      const button = swatch.querySelector('[data-copy-hex]');
      if (!fill || !button) return;
      const hex = toHex(getComputedStyle(fill).backgroundColor);
      if (hexEl) hexEl.textContent = hex;
      button.setAttribute('data-copy', hex);
      button.setAttribute('aria-label', 'Copy ' + hex);
    });
  }

  const themeEl = document.querySelector('.theme');
  const themeThumb = themeEl ? themeEl.querySelector('.theme-thumb') : null;
  const themeState = { x: 0, v: 0 };
  let themeTarget = 0;
  const themeIndex = { system: 0, dark: 1, light: 2 };

  function currentTheme() {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return 'system';
  }

  function thumbWidth() {
    if (!themeEl) return 0;
    return (themeEl.clientWidth - 4) / 3;
  }

  function paintTheme() {
    if (!themeThumb) return;
    themeThumb.style.transform = 'translate3d(' + (themeState.x) + 'px,0,0)';
  }

  function syncThemeControls(mode, animate) {
    if (!themeEl) return;
    themeEl.dataset.choice = mode;
    themeEl.querySelectorAll('[data-theme-value]').forEach((button) => {
      button.setAttribute('aria-checked', button.getAttribute('data-theme-value') === mode ? 'true' : 'false');
    });
    themeTarget = themeIndex[mode] * thumbWidth();
    if (!animate || reduced.matches) {
      themeState.x = themeTarget;
      themeState.v = 0;
      paintTheme();
    } else {
      wake();
    }
  }

  function applyTheme(mode) {
    if (mode === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', mode);
    try { localStorage.setItem('focus-ds-theme', mode); } catch (error) {}
    syncThemeControls(mode, true);
    refreshLive();
  }

  if (themeEl) {
    syncThemeControls(currentTheme(), false);
    themeEl.addEventListener('click', (event) => {
      const button = event.target.closest('[data-theme-value]');
      if (!button) return;
      applyTheme(button.getAttribute('data-theme-value'));
    });
    jobs.push((dt) => {
      if (reduced.matches) return false;
      if (resting(themeState, themeTarget)) {
        themeState.x = themeTarget;
        themeState.v = 0;
        paintTheme();
        return false;
      }
      step(themeState, themeTarget, dt, 1, 300);
      paintTheme();
      return true;
    });
  }

  refreshLive();

  document.querySelectorAll('.switch-row').forEach((row) => {
    const sw = row.querySelector('.switch');
    if (!sw) return;
    row.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  });

  document.querySelectorAll('.slider-row input[type="range"]').forEach((input) => {
    const paint = () => {
      const min = Number(input.min) || 0;
      const max = Number(input.max) || 100;
      const pct = ((Number(input.value) - min) / (max - min)) * 100;
      input.style.setProperty('--v', pct + '%');
      const out = input.parentElement.querySelector('[data-range-value]');
      if (out) out.textContent = Math.round(Number(input.value)) + '%';
    };
    paint();
    input.addEventListener('input', paint);
  });

  document.querySelectorAll('[data-seg]').forEach((seg) => {
    const thumb = seg.querySelector('.seg-thumb');
    const buttons = [...seg.querySelectorAll('button')];
    const state = { x: 0, v: 0 };
    let target = 0;
    let ready = false;

    function measure(button) {
      return { x: button.offsetLeft, w: button.offsetWidth, h: button.offsetHeight, y: button.offsetTop };
    }

    function paint() {
      thumb.style.transform = 'translate3d(' + state.x + 'px,0,0)';
    }

    function go(button, animate) {
      buttons.forEach((item) => item.classList.toggle('on', item === button));
      const box = measure(button);
      thumb.style.width = box.w + 'px';
      thumb.style.height = box.h + 'px';
      thumb.style.top = box.y + 'px';
      target = box.x;
      if (!animate || reduced.matches) {
        state.x = target;
        state.v = 0;
        if (reduced.matches) {
          thumb.style.opacity = '0';
          paint();
          requestAnimationFrame(() => { thumb.style.opacity = '1'; });
        } else {
          paint();
        }
      } else {
        wake();
      }
    }

    const current = seg.querySelector('button.on') || buttons[0];
    if (current && thumb) {
      go(current, false);
      ready = true;
      buttons.forEach((button) => {
        button.addEventListener('click', () => go(button, true));
      });
      jobs.push((dt) => {
        if (!ready || reduced.matches) return false;
        if (resting(state, target)) {
          state.x = target;
          state.v = 0;
          paint();
          return false;
        }
        step(state, target, dt, 1, 300);
        paint();
        return true;
      });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => go(seg.querySelector('button.on') || buttons[0], false));
      }
    }
  });

  document.querySelectorAll('[data-spring-track]').forEach((track) => {
    const dot = track.querySelector('.dot');
    const button = track.parentElement.querySelector('[data-spring-play]') || track.closest('tr')?.querySelector('[data-spring-play]');
    if (!dot || !button) return;
    const zeta = Number(track.getAttribute('data-damping')) || 1;
    const response = Number(track.getAttribute('data-response')) || 350;
    const state = { x: 0, v: 0 };
    let target = 0;

    function max() {
      return Math.max(0, track.clientWidth - dot.offsetWidth);
    }

    function paint() {
      dot.style.transform = 'translate3d(' + state.x + 'px,0,0)';
    }

    function retarget(next) {
      target = next;
      button.textContent = next > 0 ? 'Reverse' : 'Play';
      if (reduced.matches) {
        dot.style.opacity = '0';
        state.x = next;
        state.v = 0;
        paint();
        requestAnimationFrame(() => { dot.style.opacity = '1'; });
        return;
      }
      wake();
    }

    paint();
    button.addEventListener('click', () => {
      const end = max();
      retarget(target > end / 2 ? 0 : end);
    });
    jobs.push((dt) => {
      if (reduced.matches) return false;
      if (resting(state, target)) {
        if (state.x !== target || state.v !== 0) {
          state.x = target;
          state.v = 0;
          paint();
        }
        return false;
      }
      step(state, target, dt, zeta, response);
      paint();
      return true;
    });
  });

  document.querySelectorAll('[data-demo="widget"]').forEach((stage) => {
    const pill = stage.querySelector('.pill');
    const readout = stage.querySelector('[data-readout]');
    if (!pill) return;
    const margin = 16;
    const pos = { x: 0, y: 0, vx: 0, vy: 0 };
    let goal = null;
    let dragging = false;
    let grabX = 0;
    let grabY = 0;
    let history = [];
    let snapName = 'bottom-left';

    function say(text) {
      if (readout) readout.textContent = text;
    }

    function paint() {
      pill.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
    }

    function points() {
      const maxX = Math.max(0, stage.clientWidth - pill.offsetWidth);
      const maxY = Math.max(0, stage.clientHeight - pill.offsetHeight);
      const xs = [Math.min(margin, maxX), maxX / 2, Math.max(0, maxX - margin)];
      const ys = [Math.min(margin, maxY), maxY / 2, Math.max(0, maxY - margin)];
      return [
        { x: xs[0], y: ys[0], name: 'top-left' },
        { x: xs[1], y: ys[0], name: 'top' },
        { x: xs[2], y: ys[0], name: 'top-right' },
        { x: xs[0], y: ys[1], name: 'left' },
        { x: xs[2], y: ys[1], name: 'right' },
        { x: xs[0], y: ys[2], name: 'bottom-left' },
        { x: xs[1], y: ys[2], name: 'bottom' },
        { x: xs[2], y: ys[2], name: 'bottom-right' },
      ];
    }

    function nearest(x, y) {
      return points().reduce((best, point) => {
        const dist = (point.x - x) ** 2 + (point.y - y) ** 2;
        return dist < best.dist ? { point, dist } : best;
      }, { point: points()[0], dist: Infinity }).point;
    }

    function settleAt(point, animate, velocity) {
      snapName = point.name;
      if (!animate || reduced.matches) {
        pill.style.opacity = reduced.matches ? '0' : '1';
        pos.x = point.x;
        pos.y = point.y;
        pos.vx = 0;
        pos.vy = 0;
        goal = null;
        paint();
        say('Snapped · ' + point.name);
        if (reduced.matches) requestAnimationFrame(() => { pill.style.opacity = '1'; });
        return;
      }
      goal = {
        x: point.x,
        y: point.y,
        zeta: velocity && Math.hypot(velocity.x, velocity.y) > 120 ? 0.8 : 1,
        response: 400,
      };
      if (velocity) {
        pos.vx = velocity.x;
        pos.vy = velocity.y;
      }
      say('Moving · ' + point.name);
      wake();
    }

    function placeInitial() {
      const point = points().find((item) => item.name === 'bottom-left');
      pos.x = point.x;
      pos.y = point.y;
      paint();
      say('Snapped · bottom-left');
    }

    placeInitial();

    pill.addEventListener('pointerdown', (event) => {
      pill.setPointerCapture(event.pointerId);
      dragging = true;
      goal = null;
      const rect = stage.getBoundingClientRect();
      grabX = event.clientX - rect.left - pos.x;
      grabY = event.clientY - rect.top - pos.y;
      history = [{ t: event.timeStamp, x: pos.x, y: pos.y }];
      say('Dragging');
    });

    pill.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      let nx = event.clientX - rect.left - grabX;
      let ny = event.clientY - rect.top - grabY;
      const maxX = stage.clientWidth - pill.offsetWidth;
      const maxY = stage.clientHeight - pill.offsetHeight;
      if (nx < 0) nx = rubber(nx, stage.clientWidth);
      else if (nx > maxX) nx = maxX + rubber(nx - maxX, stage.clientWidth);
      if (ny < 0) ny = rubber(ny, stage.clientHeight);
      else if (ny > maxY) ny = maxY + rubber(ny - maxY, stage.clientHeight);
      pos.x = nx;
      pos.y = ny;
      pos.vx = 0;
      pos.vy = 0;
      history.push({ t: event.timeStamp, x: nx, y: ny });
      history = history.filter((item) => event.timeStamp - item.t <= 100);
      paint();
    });

    function release(event) {
      if (!dragging) return;
      dragging = false;
      const now = event.timeStamp;
      const recent = history.filter((item) => now - item.t <= 100);
      let vx = 0;
      let vy = 0;
      if (recent.length >= 2) {
        const a = recent[0];
        const b = recent[recent.length - 1];
        const dt = (b.t - a.t) / 1000;
        if (dt > 0) {
          vx = (b.x - a.x) / dt;
          vy = (b.y - a.y) / dt;
        }
      }
      const lastSample = history[history.length - 1];
      if (!lastSample || now - lastSample.t >= 80) {
        vx = 0;
        vy = 0;
      }
      const point = nearest(pos.x + project(vx), pos.y + project(vy));
      settleAt(point, true, { x: vx, y: vy });
    }

    pill.addEventListener('pointerup', release);
    pill.addEventListener('pointercancel', release);

    pill.addEventListener('keydown', (event) => {
      const map = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'top',
        ArrowDown: 'bottom',
      };
      const name = map[event.key];
      if (!name) return;
      event.preventDefault();
      const point = points().find((item) => item.name === name);
      if (point) settleAt(point, true, { x: 0, y: 0 });
    });

    window.addEventListener('resize', () => {
      if (dragging) return;
      const point = points().find((item) => item.name === snapName) || points()[0];
      settleAt(point, false);
    });

    jobs.push((dt) => {
      if (!goal || dragging || reduced.matches) return false;
      const sx = { x: pos.x, v: pos.vx };
      const sy = { x: pos.y, v: pos.vy };
      step(sx, goal.x, dt, goal.zeta, goal.response);
      step(sy, goal.y, dt, goal.zeta, goal.response);
      pos.x = sx.x;
      pos.vx = sx.v;
      pos.y = sy.x;
      pos.vy = sy.v;
      const done = resting(sx, goal.x) && resting(sy, goal.y);
      if (done) {
        pos.x = goal.x;
        pos.y = goal.y;
        pos.vx = 0;
        pos.vy = 0;
        say('Snapped · ' + snapName);
        goal = null;
      }
      paint();
      return !done;
    });
  });

  document.querySelectorAll('[data-demo="sheet"]').forEach((stage) => {
    const sheet = stage.querySelector('[data-sheet]');
    const grabber = stage.querySelector('[data-grabber]');
    const openButton = stage.querySelector('[data-sheet-open]');
    if (!sheet || !grabber || !openButton) return;
    const pos = { x: 0, v: 0 };
    let goal = null;
    let dragging = false;
    let pointerStart = 0;
    let origin = 0;
    let history = [];
    let opened = false;

    function closed() {
      return sheet.offsetHeight + 24;
    }

    function paint() {
      sheet.style.transform = 'translate3d(0,' + pos.x + 'px,0)';
      const span = Math.max(1, closed());
      const pct = Math.round(100 * (1 - pos.x / span));
      grabber.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, pct))));
    }

    function setGoal(next, animate, velocity) {
      if (!animate || reduced.matches) {
        sheet.style.opacity = reduced.matches ? '0' : '1';
        pos.x = next;
        pos.v = 0;
        goal = null;
        paint();
        if (reduced.matches) requestAnimationFrame(() => { sheet.style.opacity = '1'; });
        if (next > closed() * 0.5) {
          opened = false;
          openButton.focus();
        }
        return;
      }
      goal = { x: next, zeta: 0.8, response: 300 };
      if (typeof velocity === 'number') pos.v = velocity;
      wake();
    }

    sheet.hidden = false;
    pos.x = closed();
    paint();

    openButton.addEventListener('click', () => {
      opened = true;
      setGoal(0, true, pos.v);
      grabber.focus();
    });

    function onDown(event) {
      grabber.setPointerCapture(event.pointerId);
      dragging = true;
      goal = null;
      pointerStart = event.clientY;
      origin = pos.x;
      history = [{ t: event.timeStamp, y: pos.x }];
    }

    function onMove(event) {
      if (!dragging) return;
      let next = origin + (event.clientY - pointerStart);
      if (next < 0) next = rubber(next, 220);
      pos.x = next;
      history.push({ t: event.timeStamp, y: next });
      history = history.filter((item) => event.timeStamp - item.t <= 100);
      paint();
    }

    function onUp(event) {
      if (!dragging) return;
      dragging = false;
      const now = event.timeStamp;
      const recent = history.filter((item) => now - item.t <= 100);
      let vy = 0;
      if (recent.length >= 2) {
        const a = recent[0];
        const b = recent[recent.length - 1];
        const dt = (b.t - a.t) / 1000;
        if (dt > 0) vy = (b.y - a.y) / dt;
      }
      const lastSample = history[history.length - 1];
      if (!lastSample || now - lastSample.t >= 80) vy = 0;
      const projected = pos.x + project(vy);
      const next = projected > closed() * 0.5 ? closed() : 0;
      setGoal(next, true, vy);
    }

    grabber.addEventListener('pointerdown', onDown);
    grabber.addEventListener('pointermove', onMove);
    grabber.addEventListener('pointerup', onUp);
    grabber.addEventListener('pointercancel', onUp);
    grabber.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setGoal(closed(), true, 0);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        opened = true;
        setGoal(0, true, 0);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !opened) return;
      setGoal(closed(), true, 0);
    });

    jobs.push((dt) => {
      if (!goal || dragging || reduced.matches) return false;
      step(pos, goal.x, dt, goal.zeta, goal.response);
      const done = resting(pos, goal.x);
      if (done) {
        pos.x = goal.x;
        pos.v = 0;
        const closing = goal.x > closed() * 0.5;
        goal = null;
        if (closing) {
          opened = false;
          if (document.activeElement === grabber) openButton.focus();
        } else {
          opened = true;
        }
      }
      paint();
      return !done;
    });
  });

  window.addEventListener('resize', () => {
    if (themeEl) syncThemeControls(currentTheme(), false);
  });
})();
