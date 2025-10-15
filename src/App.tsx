import React, { useEffect, useMemo, useState } from "react";

type Mode = "cli" | "py" | "ui";

const CLI_BODY = `$ modelcub project init my-project
$ modelcub dataset add ./images --classes cat dog
$ modelcub train yolo11-seg --imgsz 1024 --epochs 50`;

const PY_BODY = `from modelcub import Project

p = Project.init("my-project")
ds = p.import_dataset("./images", classes=["cat","dog"])
run = p.train(model="yolo11-seg", imgsz=1024, epochs=50)
print(run.metrics["mAP50"])`;

const UI_BODY = `$ modelcub ui

# Launch the local ModelCub web app.
# Manage datasets, label, train, and visualize runs — all from your browser.
# Everything stays on your machine.`;

/** Build React nodes (no HTML strings) */
function renderHighlighted(code: string, mode: Mode): React.ReactNode[] {
  type Match = { start: number; end: number; cls: string };
  const matches: Match[] = [];
  const clone = (r: RegExp) => new RegExp(r.source, r.flags);

  const rules =
    mode === "py"
      ? [
        { re: /\b(from|import|print)\b/g, cls: "kw" },
        { re: /\b(Project|init|import_dataset|train)\b/g, cls: "fn" },
        { re: /"[^"]*"|'[^']*'/g, cls: "str" },
        { re: /\b\d+\b/g, cls: "num" },
      ]
      : [
        { re: /^\$/gm, cls: "sym" },
        { re: /\b(modelcub|train|dataset|init|io)\b/g, cls: "fn" },
        { re: /--\w+/g, cls: "kw" },
        { re: /\b\d+\b/g, cls: "num" },
      ];

  for (const { re, cls } of rules) {
    const r = clone(re);
    let m;
    while ((m = r.exec(code)) !== null) {
      matches.push({ start: m.index, end: m.index + m[0].length, cls });
      if (m.index === r.lastIndex) r.lastIndex++;
    }
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const filtered: Match[] = [];
  let lastEnd = -1;
  for (const m of matches) {
    if (m.start >= lastEnd) {
      filtered.push(m);
      lastEnd = m.end;
    }
  }

  const out: React.ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  for (const m of filtered) {
    if (cursor < m.start) out.push(<span key={`t-${key++}`}>{code.slice(cursor, m.start)}</span>);
    out.push(
      <span key={`h-${key++}`} className={m.cls}>
        {code.slice(m.start, m.end)}
      </span>
    );
    cursor = m.end;
  }
  if (cursor < code.length) out.push(<span key={`t-${key++}`}>{code.slice(cursor)}</span>);
  return out;
}

const STORAGE_KEY = "modelcub_mode";

const App: React.FC = () => {
  const [mode, setMode] = useState<Mode>("cli");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const hash = (location.hash.replace("#", "") || "").toLowerCase();
    if (hash === "py" || hash === "ui" || hash === "cli") setMode(hash as Mode);
    else {
      const saved = localStorage.getItem(STORAGE_KEY) as Mode | null;
      if (saved) setMode(saved);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
    const newHash = `#${mode}`;
    if (location.hash !== newHash) history.replaceState(null, "", newHash);
  }, [mode]);

  const code = useMemo(() => {
    const top = "pip install modelcub";
    let body = CLI_BODY;
    if (mode === "py") body = PY_BODY;
    else if (mode === "ui") body = UI_BODY;
    return `${top}\n\n${body}`;
  }, [mode]);

  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setToast("Copied to clipboard");
      setTimeout(() => setToast(null), 1100);
    } catch {
      setToast("Copy failed");
      setTimeout(() => setToast(null), 1100);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        doCopy();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  return (
    <div className="page">
      <header className="nav">
        <div className="brand">ModelCub</div>
        <nav className="nav-links">
          <a href="https://docs.modelcub.com" target="_blank" rel="noreferrer">
            Docs
          </a>
          <a href="https://github.com/seifboukerdenna/modelcub" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
      </header>

      <main className="hero">
        <h1 className="title">
          <span className="title-text">Local-first computer-vision toolkit.</span>
          <span className="title-underline" aria-hidden="true" />
        </h1>

        <p className="subtitle">
          Import data, label, train, and track runs—on your machine
        </p>

        <div className="mode" role="tablist" aria-label="Code snippet mode">
          <button
            role="tab"
            aria-selected={mode === "cli"}
            className={`seg ${mode === "cli" ? "active" : ""}`}
            onClick={() => setMode("cli")}
          >
            CLI
          </button>
          <button
            role="tab"
            aria-selected={mode === "py"}
            className={`seg ${mode === "py" ? "active" : ""}`}
            onClick={() => setMode("py")}
          >
            Python SDK
          </button>
          <button
            role="tab"
            aria-selected={mode === "ui"}
            className={`seg ${mode === "ui" ? "active" : ""}`}
            onClick={() => setMode("ui")}
          >
            Web App
          </button>
        </div>

        <section className="snippet" aria-label="Code snippet">
          <pre>
            <code>{renderHighlighted(code, mode)}</code>
          </pre>
          <button className="copy" onClick={doCopy} aria-label="Copy snippet">
            Copy
          </button>
        </section>

        <div className="cta">
          <a className="btn primary" href="https://docs.modelcub.com" target="_blank" rel="noreferrer">
            Read the guide
          </a>
          <a className="btn" href="https://github.com/modelcub/modelcub" target="_blank" rel="noreferrer">
            Star on GitHub
          </a>
        </div>
      </main>

      <footer className="foot"> Built for daily use.</footer>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
