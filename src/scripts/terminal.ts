/**
 * The hero terminal: replays a dmesg-style boot log, then hands the visitor a
 * shell with a few commands that answer the questions a recruiter would ask.
 *
 * Without JS the full boot log is simply visible and the prompt is hidden, so
 * nothing here is load-bearing for reading the page.
 */

type Line = string | { text: string; href: string };
type Command = { out?: Line[]; go?: string; download?: string };
type TermData = { prompt: string; commands: Record<string, Command>; aliases: Record<string, string> };

export function mountTerminal(root: HTMLElement) {
  const dataEl = root.querySelector('[data-term-data]');
  const log = root.querySelector<HTMLElement>('[data-term-log]');
  const out = root.querySelector<HTMLElement>('[data-term-out]');
  const form = root.querySelector<HTMLFormElement>('[data-term-form]');
  const input = root.querySelector<HTMLInputElement>('[data-term-form] input');
  const body = root.querySelector<HTMLElement>('[data-term-body]');
  if (!dataEl || !log || !out || !form || !input || !body) return;

  const data: TermData = JSON.parse(dataEl.textContent ?? '{}');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const history: string[] = [];
  let cursor = 0;

  const lines = Array.from(log.children) as HTMLElement[];

  const boot = () => {
    if (reduced) {
      root.removeAttribute('data-booting');
      root.setAttribute('data-ready', '');
      return;
    }
    root.setAttribute('data-booting', '');
    let delay = 350;
    lines.forEach((line, i) => {
      window.setTimeout(() => {
        line.classList.add('on');
        body.scrollTop = body.scrollHeight;
      }, delay);
      delay += i === lines.length - 2 ? 520 : 150 + Math.random() * 140;
    });
    window.setTimeout(() => {
      root.removeAttribute('data-booting');
      root.setAttribute('data-ready', '');
    }, delay + 150);
  };

  const print = (content: Line[], echo?: string) => {
    const frag = document.createDocumentFragment();
    if (echo !== undefined) {
      const row = document.createElement('div');
      row.className = 'term__echo';
      const ps1 = document.createElement('span');
      ps1.className = 'ps1';
      ps1.textContent = data.prompt;
      row.append(ps1, ` ${echo}`);
      frag.append(row);
    }
    for (const line of content) {
      const row = document.createElement('div');
      row.className = 'term__res';
      if (typeof line === 'string') {
        row.textContent = line || ' ';
      } else {
        const a = document.createElement('a');
        a.href = line.href;
        a.textContent = line.text;
        row.append(a);
      }
      frag.append(row);
    }
    out.append(frag);
    body.scrollTop = body.scrollHeight;
  };

  const run = (raw: string) => {
    const cmd = raw.trim().replace(/\s+/g, ' ');
    if (!cmd) {
      print([], '');
      return;
    }
    const key = data.aliases[cmd.toLowerCase()] ?? cmd.toLowerCase();
    if (key === 'clear') {
      out.textContent = '';
      log.hidden = true;
      return;
    }
    if (key === 'dmesg') {
      log.hidden = false;
      out.textContent = '';
      lines.forEach((line) => line.classList.remove('on'));
      boot();
      return;
    }
    const entry = data.commands[key];
    if (!entry) {
      print([`bash: ${cmd.split(' ')[0]}: command not found. Try 'help'.`], cmd);
      return;
    }
    print(entry.out ?? [], cmd);
    if (entry.go) window.setTimeout(() => (window.location.href = entry.go!), 450);
    if (entry.download) {
      const a = document.createElement('a');
      a.href = entry.download;
      a.download = '';
      document.body.append(a);
      a.click();
      a.remove();
    }
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value;
    if (value.trim()) history.push(value);
    cursor = history.length;
    input.value = '';
    run(value);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' && history.length) {
      cursor = Math.max(0, cursor - 1);
      input.value = history[cursor];
      event.preventDefault();
    } else if (event.key === 'ArrowDown') {
      cursor = Math.min(history.length, cursor + 1);
      input.value = history[cursor] ?? '';
      event.preventDefault();
    } else if (event.key === 'Tab') {
      const partial = input.value.toLowerCase();
      if (!partial) return;
      const match = Object.keys(data.commands).find((name) => name.startsWith(partial));
      if (match) {
        input.value = match;
        event.preventDefault();
      }
    }
  });

  body.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('a')) return;
    if (window.getSelection()?.toString()) return;
    input.focus({ preventScroll: true });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-term-run]').forEach((button) => {
    button.addEventListener('click', () => {
      run(button.dataset.termRun ?? '');
      input.focus({ preventScroll: true });
    });
  });

  boot();
}
