/* ===== Intro trailer =====
   Full-screen opening: random clips from WORK play a few seconds each like a trailer, under film grain,
   a soft blur and a running film-strip border. Moving the cursor to the centre focuses the picture and
   reveals the logo + "Go to site"; on touch screens it appears by itself. Shown once per visit. */
const INTRO = Object.assign({ enabled: true, clipSeconds: 3.2, oncePerVisit: true }, SITE_DATA.intro); // set in the admin Content panel
(() => {
  const box0 = document.getElementById("intro");
  if (!box0) return;
  const TPL = box0.outerHTML,
    HOME = { parent: box0.parentNode, next: box0.nextSibling };
  const done = (() => {
    try {
      if (sessionStorage.getItem("sr-intro-replay") === "1") {
        sessionStorage.removeItem("sr-intro-replay");
        return false;
      } // logo clicked on another page
      return INTRO.oncePerVisit && sessionStorage.getItem("sr-intro") === "1";
    } catch {
      return false;
    }
  })();
  // the logo opens the landing again (see brand click handler)
  window.__playIntro = () => {
    if (!INTRO.enabled || document.getElementById("intro")) return false;
    const t = document.createElement("div");
    t.innerHTML = TPL;
    const nb = t.firstElementChild;
    HOME.parent.insertBefore(nb, HOME.next && HOME.next.parentNode ? HOME.next : HOME.parent.firstChild);
    run(nb);
    return true;
  };
  if (!INTRO.enabled || done) {
    box0.remove();
    return;
  }
  run(box0);
  function run(box) {
    // the landing always opens the site at its top, not at a restored scroll position
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    scrollTo(0, 0);
    document.body.classList.add("intro-on");
    // the page behind the trailer is out of reach for Tab and screen readers until the visitor enters
    const behind = [...document.body.children].filter(el => el !== box && !el.contains(box) && el.tagName !== "SCRIPT");
    behind.forEach(el => (el.inert = true));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches,
      touch = matchMedia("(hover: none)").matches;
    const tones = [
      "linear-gradient(135deg,#3A0D12,#0E0B0A)",
      "linear-gradient(160deg,#16252E,#0C0A09)",
      "linear-gradient(135deg,#2E0B10,#0D0B0A)",
      "linear-gradient(200deg,#1B3442,#0C0A0A)",
      "linear-gradient(150deg,#3B1016,#0E0B0A)",
    ];
    const list = WORK.map((w, i) => ({ ...w, i })).sort(() => Math.random() - 0.5);
    const reel = document.getElementById("introReel"),
      cap = document.getElementById("introCap"),
      cut = document.getElementById("introCut");
    // edge print on the strips
    // one segment per frame: 8 perforations + its frame number, repeated twice for a seamless loop
    const frames = Math.max(12, Math.ceil(innerWidth / 240) + 2);
    const segs = Array.from({ length: frames }, (_, k) => {
      const n = String(k + 1).padStart(2, "0");
      return `<div class="seg"><span>S&amp;R 400 <b>▸ ${n}</b> ${n}A</span></div>`;
    }).join("");
    document.getElementById("trackT").innerHTML = segs + segs;
    document.getElementById("trackB").innerHTML = segs + segs;
    // the strip advances exactly one frame (8 perforations) per clip, so the moving numbers keep time with the trailer
    ["trackT", "trackB"].forEach(
      id => (document.getElementById(id).style.animationDuration = frames * INTRO.clipSeconds + "s")
    );
    const make = w => {
      const c = document.createElement("div");
      c.className = "clip";
      const ph = document.createElement("div");
      ph.className = "ph";
      ph.style.setProperty("--g", tones[w.i % tones.length]);
      c.appendChild(ph);
      const v = document.createElement("video");
      Object.assign(v, { muted: true, playsInline: true, preload: "auto" });
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      if (w.poster) v.poster = w.poster;
      const src = document.createElement("source");
      src.src = w.video;
      src.type = "video/mp4";
      src.onerror = () => v.remove();
      v.appendChild(src);
      v.addEventListener("loadedmetadata", () => {
        if (v.duration > 8) v.currentTime = Math.random() * Math.max(0, Math.min(v.duration - 5, 40));
      });
      c.appendChild(v);
      reel.appendChild(c);
      return c;
    };
    const clips = list.map(make);
    let k = 0,
      timer;
    const show = n => {
      clips.forEach((c, j) => {
        c.classList.toggle("on", j === n);
        const v = c.querySelector("video");
        if (v) {
          if (j === n) v.play().catch(() => {});
          else v.pause();
        }
      });
      const w = list[n];
      cap.innerHTML = "";
      const b = document.createElement("b");
      b.textContent = String(w.i + 1).padStart(2, "0");
      cap.append(b, `${w.title} · ${w.cat}`);
      cut.classList.remove("go");
      void cut.offsetWidth;
      cut.classList.add("go");
    };
    show(0);
    if (!reduce)
      timer = setInterval(() => {
        k = (k + 1) % clips.length;
        show(k);
      }, INTRO.clipSeconds * 1000);
    // timecode
    const t0 = performance.now(),
      pad = n => String(n).padStart(2, "0"),
      tc = document.getElementById("introTc");
    const tick = setInterval(() => {
      const ms = performance.now() - t0,
        s = Math.floor(ms / 1000);
      tc.textContent = `00:${pad(Math.floor(s / 60))}:${pad(s % 60)}:${pad(Math.floor(ms / 40) % 25)}`;
    }, 40);
    // centre focus
    const focus = on => box.classList.toggle("focus", on);
    if (touch || reduce) setTimeout(() => focus(true), 1500);
    else
      box.addEventListener("mousemove", e => {
        const dx = e.clientX - innerWidth / 2,
          dy = e.clientY - innerHeight / 2;
        focus(Math.hypot(dx / innerWidth, dy / innerHeight) < 0.2 || e.target.closest(".go"));
      });
    const goBtn = document.getElementById("introGo");

    /* camera shutter: an iris of eight blades closes over the trailer, a soft exposure flash,
       then it opens on the site, which settles from a slight zoom (transform and opacity only) */
    const shutter = finish => {
      const R = Math.hypot(innerWidth, innerHeight) / 2 + 2,
        N = 8,
        CLOSE = 560,
        HOLD = 150,
        OPEN = 950,
        TWIST = 12,
        ZOOM = "#nav, #top > .hero",
        T = CLOSE + HOLD + OPEN;
      // the frame is captured: the trailer holds still under the closing blades
      box.querySelectorAll("video").forEach(v => v.pause());
      const iris = document.createElement("div");
      iris.className = "iris";
      iris.setAttribute("aria-hidden", "true");
      // each blade's inner edge sits at distance d from the centre; together they form an octagon
      const at = (a, d) => `rotate(${a}deg) translateY(${-d}px)`;
      const anims = [];
      for (let i = 0; i < N; i++) {
        const a = (360 / N) * i,
          b = document.createElement("i");
        // 2R wide and 1.2R deep: eight of them still cover the whole frame when closed
        b.style.cssText = `width:${R * 2}px;height:${R * 1.2}px;margin:${-R * 1.2}px 0 0 ${-R}px;transform:${at(a, R)}`;
        iris.appendChild(b);
        anims.push(
          b.animate(
            [
              // gentle start, soft stop when closed; a long expo ease-out to open
              { transform: at(a, R), easing: "cubic-bezier(0.65, 0, 0.35, 1)" },
              { transform: at(a + TWIST, 0), offset: CLOSE / T },
              { transform: at(a + TWIST, 0), offset: (CLOSE + HOLD) / T, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
              { transform: at(a + TWIST * 2, R) },
            ],
            { duration: T, fill: "forwards" }
          )
        );
      }
      const flash = document.createElement("b");
      iris.appendChild(flash);
      document.body.appendChild(iris);
      flash.animate(
        [
          // the exposure: fades in as the blades meet, out as they part
          { opacity: 0 },
          { opacity: 0, offset: (CLOSE - 60) / T, easing: "ease-out" },
          { opacity: 0.14, offset: (CLOSE + HOLD / 2) / T, easing: "ease-in-out" },
          { opacity: 0, offset: (CLOSE + HOLD + 200) / T },
          { opacity: 0 },
        ],
        { duration: T }
      );
      // the site settles like a lens coming to rest; it is set up (scaled, on its own layer) while the blades close,
      // so nothing has to be painted at the moment they open
      document.querySelectorAll(ZOOM).forEach(el => {
        el.style.willChange = "transform";
        el.style.transformOrigin = `50% ${innerHeight / 2 - el.getBoundingClientRect().top}px`;
        el.animate([{ transform: "scale(1.06)" }, { transform: "scale(1)" }], {
          duration: 1300,
          delay: CLOSE,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "backwards",
        }).finished.finally(() => {
          el.style.willChange = "";
          el.style.transformOrigin = "";
        });
      });
      // shutter closed: the trailer is gone, the site waits behind the blades
      setTimeout(() => (box.style.visibility = "hidden"), CLOSE);
      let ended = false;
      const end = () => {
        if (ended) return;
        ended = true;
        iris.remove();
        finish();
      };
      Promise.all(anims.map(a => a.finished)).then(end, end);
      setTimeout(end, T + 800);
    };

    const enter = (mode = "fade") => {
      if (box.classList.contains("out") || box.dataset.leaving) return;
      box.dataset.leaving = "1";
      try {
        sessionStorage.setItem("sr-intro", "1");
      } catch {
        /* storage or clipboard blocked: nothing to do */
      }
      document.body.classList.remove("intro-on");
      behind.forEach(el => (el.inert = false));
      clearInterval(timer);
      clearInterval(tick);
      const cleanup = () => {
        box.querySelectorAll("video").forEach(v => v.pause());
        box.remove();
        document
          .querySelector(".hero video")
          ?.play?.()
          .catch(() => {});
      };
      document.getElementById("top")?.focus?.({ preventScroll: true });
      if (mode === "shutter" && !reduce) {
        try {
          return shutter(cleanup);
        } catch {
          box.style.visibility = "";
        }
      }
      box.classList.add("out");
      setTimeout(cleanup, 1000);
    };
    goBtn.addEventListener("click", e => {
      e.stopPropagation();
      enter("shutter");
    });
    document.getElementById("introSkip").addEventListener("click", e => {
      e.stopPropagation();
      enter("fade");
    });
    box.addEventListener("click", e => {
      if (box.classList.contains("focus") && !e.target.closest(".skip")) enter("shutter");
    });
    addEventListener("keydown", function k(e) {
      if (!document.getElementById("intro")) return removeEventListener("keydown", k);
      if (["Enter", " ", "Escape"].includes(e.key)) {
        e.preventDefault();
        enter(e.key === "Escape" ? "fade" : "shutter");
      }
    });
    setTimeout(() => document.getElementById("introGo").focus({ preventScroll: true }), 50);
  }
})();
