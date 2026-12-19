(() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav becomes solid on scroll ---------- */
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("is-solid", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Transmission line ---------- */
  const svg = document.getElementById("lineSvg");
  const tagLayer = document.getElementById("lineTags");
  if (!svg || !tagLayer) return;

  const W = 1200, H = 300, GROUND = 286;
  const el = (name, attrs, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(n);
    return n;
  };

  // Tower geometry, drawn around x = 0. Arms: [y, half width].
  const ARMS = [[62, 72], [104, 96], [146, 76]];
  const legX = (y) => 8 + (y - 40) * (34 - 8) / (GROUND - 40); // half width of the body at height y

  function tower(cx, scale, cls, parent) {
    const g = el("g", { transform: `translate(${cx} ${GROUND}) scale(${scale}) translate(0 ${-GROUND})` }, parent);
    let d = `M${-8} 40 L0 22 L8 40 Z M${-legX(GROUND)} ${GROUND} L-8 40 M${legX(GROUND)} ${GROUND} L8 40`;
    // lattice: struts and cross braces
    const levels = [40, 62, 84, 104, 126, 146, 172, 200, 230, 260, GROUND];
    for (let i = 0; i < levels.length - 1; i++) {
      const y1 = levels[i], y2 = levels[i + 1];
      const a = legX(y1), b = legX(y2);
      d += ` M${-a} ${y1} L${a} ${y1} M${-a} ${y1} L${b} ${y2} M${a} ${y1} L${-b} ${y2}`;
    }
    // arms with under-braces and insulators
    for (const [y, w] of ARMS) {
      const lx = legX(y);
      d += ` M${-w} ${y} L${w} ${y} M${-w} ${y} L${-lx} ${y + 16} M${w} ${y} L${lx} ${y + 16}`;
      d += ` M${-w} ${y} L${-w} ${y + 12} M${w} ${y} L${w} ${y + 12}`;
    }
    el("path", { d, class: cls }, g);
    if (cls === "pl") {
      for (const [y, w] of ARMS) {
        el("circle", { cx: -w, cy: y + 12, r: 3.2, class: "ins" }, g);
        el("circle", { cx: w, cy: y + 12, r: 3.2, class: "ins" }, g);
      }
    }
    return g;
  }

  // ground
  el("rect", { x: -400, y: GROUND, width: W + 800, height: 40, class: "ground" });

  // far row (depth)
  const far = el("g", { opacity: 1 });
  const farXs = [40, 330, 620, 910, 1200];
  const farScale = 0.42;
  farXs.forEach((x) => tower(x, farScale, "pl pl--far", far));
  {
    const y = GROUND - (GROUND - (104 + 12)) * farScale;
    let d = `M${farXs[0] - 290} ${y}`;
    for (let i = 0; i < farXs.length; i++) d += ` Q${farXs[i] - 145} ${y + 14} ${farXs[i] + 96 * farScale} ${y}`;
    d += ` Q${farXs[farXs.length - 1] + 145} ${y + 14} ${farXs[farXs.length - 1] + 290} ${y}`;
    el("path", { d, class: "cable cable--far" }, far);
  }

  // near row
  const XS = [175, 600, 1025];
  const SPAN = XS[1] - XS[0];
  const conductors = [
    { dx: -72, y: 74, sag: 30 },
    { dx: 96, y: 116, sag: 36 },
    { dx: -76, y: 158, sag: 32 },
  ];
  const cablePaths = conductors.map((c) => {
    const pts = [XS[0] - SPAN, ...XS, XS[2] + SPAN].map((x) => x + c.dx);
    let d = `M${pts[0]} ${c.y}`;
    for (let i = 1; i < pts.length; i++) d += ` Q${(pts[i - 1] + pts[i]) / 2} ${c.y + c.sag * 2} ${pts[i]} ${c.y}`;
    return el("path", { d, class: "cable" });
  });
  XS.forEach((x) => tower(x, 1, "pl"));

  /* ---------- Tags travelling along the wire ---------- */
  const ROLES = [
    "Senior DevOps Engineer, Austin TX",
    "ICU Travel Nurse, Phoenix AZ",
    "Controller, Charlotte NC",
    "Staff Data Engineer, Remote",
    "Plant Manager, Columbus OH",
    "Payroll Specialist, Tampa FL",
    "Field Service Tech, Dallas TX",
    "Head of Finance, Boston MA",
    "Clinical Nurse Manager, Denver CO",
    "Backend Engineer, Seattle WA",
  ];
  const BOOKED = ["Intro call booked, Tue 10:30", "Intro call booked, Wed 2:00", "Intro call booked, Thu 11:15", "Intro call booked, Fri 9:45"];
  const RIDE = [0, 1]; // conductors that carry tags
  const lengths = cablePaths.map((p) => p.getTotalLength());

  let scale = 1, offX = 0, offY = 0;
  function measure() {
    const r = svg.getBoundingClientRect();
    const host = tagLayer.getBoundingClientRect();
    scale = Math.min(r.width / W, r.height / H);
    offX = r.left - host.left + (r.width - W * scale) / 2;
    offY = r.top - host.top + (r.height - H * scale);
  }
  measure();
  window.addEventListener("resize", measure);

  const toScreen = (pt) => [offX + pt.x * scale, offY + pt.y * scale];
  const BOOK_X = XS[2] + 40; // past the last tower, a role becomes a meeting

  function makeTag(text) {
    const t = document.createElement("div");
    t.className = "tag";
    t.innerHTML = "<i></i><span></span>";
    t.lastChild.textContent = text;
    tagLayer.appendChild(t);
    return t;
  }
  function place(tag, cable, s) {
    const pt = cablePaths[cable].getPointAtLength(s);
    const [x, y] = toScreen(pt);
    tag.style.transform = `translate(${x}px, ${y + 11}px) translate(-50%, 0)`;
    return pt;
  }

  let roleI = 0, bookI = 0;
  if (reduce) {
    // static composition: a few roles on the wire, one booked meeting
    const spots = [[1, 0.28], [0, 0.42], [1, 0.55], [0, 0.73]];
    spots.forEach(([c, f], i) => {
      const t = makeTag(ROLES[i]);
      place(t, RIDE[c], lengths[RIDE[c]] * f);
    });
    const b = makeTag(BOOKED[0]);
    b.classList.add("is-booked");
    place(b, RIDE[0], lengths[RIDE[0]] * 0.86);
    return;
  }

  const live = [];
  const SPEED = 62; // viewBox units per second
  const startAt = (c) => {
    // first point of the cable that is on screen
    for (let s = 0; s < lengths[c]; s += 10) if (cablePaths[c].getPointAtLength(s).x > -60) return s;
    return 0;
  };
  const starts = cablePaths.map((_, c) => startAt(c));

  function spawn(at) {
    const c = RIDE[roleI % 2];
    const tag = makeTag(ROLES[roleI++ % ROLES.length]);
    live.push({ tag, c, s: at != null ? at : starts[c], booked: false });
  }

  // seed the wire so the first frame already tells the story
  const small = () => window.innerWidth < 720;
  [0.22, 0.5, 0.78].forEach((f, i) => {
    const c = RIDE[i % 2];
    const tag = makeTag(ROLES[roleI++ % ROLES.length]);
    live.push({ tag, c, s: starts[c] + (lengths[c] - starts[c]) * f * 0.8, booked: false });
  });

  let last = performance.now(), sinceSpawn = 0, running = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running) {
      sinceSpawn += dt;
      if (sinceSpawn > (small() ? 4.2 : 2.6)) { spawn(); sinceSpawn = 0; }
      for (let i = live.length - 1; i >= 0; i--) {
        const L = live[i];
        L.s += SPEED * dt;
        const pt = place(L.tag, L.c, L.s);
        if (!L.booked && pt.x > BOOK_X) {
          L.booked = true;
          L.tag.classList.add("is-booked");
          L.tag.lastChild.textContent = BOOKED[bookI++ % BOOKED.length];
        }
        if (pt.x > W + 220 || L.s >= lengths[L.c]) { L.tag.remove(); live.splice(i, 1); }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // pause when the hero is off screen or the tab is hidden
  const io = new IntersectionObserver(([e]) => { running = e.isIntersecting; last = performance.now(); });
  io.observe(svg);
  document.addEventListener("visibilitychange", () => { running = !document.hidden; last = performance.now(); });
})();

/* ---------- Contact form ---------- */
(() => {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const ENDPOINT = "https://formsubmit.co/ajax/liviopicard@gmail.com";
  const status = document.getElementById("f-status");
  const btn = document.getElementById("f-submit");

  const setStatus = (msg, kind) => {
    status.textContent = msg;
    status.className = "form__status" + (kind ? " is-" + kind : "");
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let firstBad = null;
    form.querySelectorAll("[required]").forEach((f) => {
      const ok = f.type === "email" ? /^\S+@\S+\.\S+$/.test(f.value.trim()) : f.value.trim() !== "";
      f.closest(".field").classList.toggle("is-invalid", !ok);
      if (!ok && !firstBad) firstBad = f;
    });
    if (firstBad) {
      setStatus("Fill in your name, agency, work email and niche.", "err");
      firstBad.focus();
      return;
    }
    if (form._honey.value) return;

    const data = Object.fromEntries(new FormData(form));
    delete data._honey;
    data._subject = "Pylon: call request from " + data.agency;
    data._template = "table";

    btn.disabled = true;
    btn.textContent = "Sending";
    setStatus("");
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      btn.textContent = "Request sent";
      setStatus("Request sent. Livio will email you within one business day to set a time.", "ok");
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Request a call";
      setStatus("Your request did not go through. Check your connection and try again.", "err");
    }
  });
})();
