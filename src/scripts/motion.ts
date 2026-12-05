/**
 * Every interaction on the site, in one small module with no dependencies.
 *
 * Each feature is opt-in through a data attribute, so markup decides what
 * moves and this file never needs to know about specific pages. Everything
 * degrades: without JS the page is complete and static, and with
 * prefers-reduced-motion the content appears without travelling.
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

declare global {
  interface Window {
    __motion?: boolean;
  }
}
window.__motion = true;

/* -------------------------------------------------------------------------- */
/* Scroll reveals, with optional stagger across a parent's children            */
/* -------------------------------------------------------------------------- */

document.querySelectorAll<HTMLElement>('[data-stagger]').forEach((parent) => {
  const step = Number(parent.dataset.stagger) || 80;
  Array.from(parent.children).forEach((child, i) => {
    const el = child as HTMLElement;
    if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '');
    el.style.setProperty('--d', String(i * step));
  });
});

const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target as HTMLElement;
      el.classList.add('is-in');
      revealObserver.unobserve(el);
      // Once settled, drop the reveal hooks so the element's own hover
      // transitions apply again without the reveal's duration and delay.
      const delay = Number(el.style.getPropertyValue('--d')) || 0;
      window.setTimeout(() => {
        el.removeAttribute('data-reveal');
        el.classList.remove('is-in');
      }, 1100 + delay);
    }
  },
  { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
);
document
  .querySelectorAll('[data-reveal]')
  .forEach((el) => revealObserver.observe(el));

/* -------------------------------------------------------------------------- */
/* Run CSS animations only while their element is on screen                    */
/* -------------------------------------------------------------------------- */

const activeObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle('is-active', entry.isIntersecting);
      if (entry.isIntersecting) entry.target.classList.add('was-active');
    }
  },
  { threshold: 0.15 },
);
document.querySelectorAll('[data-active]').forEach((el) => activeObserver.observe(el));

/* -------------------------------------------------------------------------- */
/* Count-up numbers                                                             */
/* -------------------------------------------------------------------------- */

const counters = document.querySelectorAll<HTMLElement>('[data-count]');
const countObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      countObserver.unobserve(entry.target);
      const el = entry.target as HTMLElement;
      const target = Number(el.dataset.count);
      const decimals = Number(el.dataset.decimals ?? 0);
      if (reduced || !Number.isFinite(target)) continue;
      const duration = 1600;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 4);
        el.textContent = (target * eased).toFixed(decimals);
        if (t < 1) requestAnimationFrame(tick);
      };
      el.textContent = (0).toFixed(decimals);
      requestAnimationFrame(tick);
    }
  },
  { threshold: 0.6 },
);
counters.forEach((el) => countObserver.observe(el));

/* -------------------------------------------------------------------------- */
/* Text scramble: decodes a label from noise, like a terminal resolving it     */
/* -------------------------------------------------------------------------- */

const GLYPHS = '01<>/\\[]{}=+*#%&_$@!?abcdef0x';

function scramble(el: HTMLElement, text: string, duration = 700): Promise<void> {
  return new Promise((resolve) => {
    if (reduced) {
      el.textContent = text;
      resolve();
      return;
    }
    const start = performance.now();
    const from = el.textContent ?? '';
    const length = Math.max(from.length, text.length);
    const frame = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      let out = '';
      for (let i = 0; i < length; i += 1) {
        const settle = i / length;
        if (progress >= settle + 0.25 || progress === 1) out += text[i] ?? '';
        else if (progress >= settle) out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        else out += from[i] ?? '';
      }
      el.textContent = out;
      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

const scrambleObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      scrambleObserver.unobserve(entry.target);
      const el = entry.target as HTMLElement;
      const text = el.dataset.scramble || el.textContent || '';
      scramble(el, text, 900);
    }
  },
  { threshold: 0.8 },
);
document.querySelectorAll<HTMLElement>('[data-scramble]').forEach((el) => {
  el.dataset.scramble = el.textContent ?? '';
  scrambleObserver.observe(el);
});

/* Rotating phrase in the hero: cycles through data-rotate (JSON array). */
document.querySelectorAll<HTMLElement>('[data-rotate]').forEach((el) => {
  let phrases: string[] = [];
  try {
    phrases = JSON.parse(el.dataset.rotate ?? '[]');
  } catch {
    return;
  }
  if (phrases.length < 2 || reduced) return;
  let index = 0;
  const next = async () => {
    index = (index + 1) % phrases.length;
    await scramble(el, phrases[index], 650);
    window.setTimeout(next, 2600);
  };
  window.setTimeout(next, 2800);
});

/* -------------------------------------------------------------------------- */
/* Pointer effects: board spotlight, card spotlight borders, tilt, magnetic     */
/* -------------------------------------------------------------------------- */

if (finePointer && !reduced) {
  const root = document.documentElement;
  let frame = 0;
  let px = 0;
  let py = 0;
  window.addEventListener(
    'pointermove',
    (event) => {
      px = event.clientX;
      py = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        root.style.setProperty('--cx', `${px}px`);
        root.style.setProperty('--cy', `${py}px`);
      });
    },
    { passive: true },
  );

  document.querySelectorAll<HTMLElement>('.spot').forEach((el) => {
    el.addEventListener('pointermove', (event) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      el.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    const max = Number(el.dataset.tilt) || 6;
    el.addEventListener('pointermove', (event) => {
      const rect = el.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateY(-4px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  });

  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.3;
    el.addEventListener('pointermove', (event) => {
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Scroll: progress bar, header state, and the experience trace that fills     */
/* -------------------------------------------------------------------------- */

const header = document.querySelector<HTMLElement>('.site-header');
const progress = document.querySelector<HTMLElement>('.scroll-progress');
const traces = document.querySelectorAll<HTMLElement>('[data-trace]');
let scrollFrame = 0;

function onScroll() {
  scrollFrame = 0;
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const p = max > 0 ? window.scrollY / max : 0;
  progress?.style.setProperty('--p', p.toFixed(4));
  if (header) header.toggleAttribute('data-scrolled', window.scrollY > 24);

  const mid = window.innerHeight * 0.55;
  traces.forEach((trace) => {
    const rect = trace.getBoundingClientRect();
    const fill = Math.min(Math.max((mid - rect.top) / rect.height, 0), 1);
    trace.style.setProperty('--fill', fill.toFixed(4));
    trace.querySelectorAll<HTMLElement>('[data-node]').forEach((node) => {
      node.toggleAttribute('data-lit', node.getBoundingClientRect().top < mid);
    });
  });
}

window.addEventListener(
  'scroll',
  () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(onScroll);
  },
  { passive: true },
);
window.addEventListener('resize', onScroll, { passive: true });
onScroll();

/* -------------------------------------------------------------------------- */
/* Header controls: theme and mobile menu                                       */
/* -------------------------------------------------------------------------- */

const themeToggle = document.querySelector<HTMLButtonElement>('.theme-toggle');
themeToggle?.addEventListener('click', () => {
  const root = document.documentElement;
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => {
    root.dataset.theme = next;
    themeToggle.setAttribute(
      'aria-label',
      next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
    );
    window.dispatchEvent(new CustomEvent('themechange'));
  };
  try {
    localStorage.setItem('theme', next);
  } catch {
    /* private mode: the choice just won't persist */
  }
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !reduced) doc.startViewTransition(apply);
  else apply();
});

const menuToggle = document.querySelector<HTMLButtonElement>('.menu-toggle');
menuToggle?.addEventListener('click', () => {
  const open = !header?.hasAttribute('data-open');
  header?.toggleAttribute('data-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header?.hasAttribute('data-open')) menuToggle?.click();
});

/* -------------------------------------------------------------------------- */
/* Copy-to-clipboard buttons                                                    */
/* -------------------------------------------------------------------------- */

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  const label = button.querySelector('[data-copy-label]');
  const original = label?.textContent;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy ?? '');
      if (label) label.textContent = 'Copied to clipboard';
    } catch {
      window.location.href = `mailto:${button.dataset.copy}`;
      return;
    }
    window.setTimeout(() => {
      if (label && original) label.textContent = original;
    }, 2200);
  });
});

export {};
