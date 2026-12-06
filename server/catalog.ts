import { createHash } from "node:crypto";
import { fork, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { listModels } from "./modelDir";
import { writeFileAtomic } from "./atomicWrite";
import type { CatalogPart, CatalogProject, PartAnalysis } from "./protocol";

const EXT = ".3d.json";
const DESCRIPTION_MAX = 200;
const DESCRIPTION_FILES = ["README.md", "DESIGN.md"];

export type Analyze = (text: string) => Promise<PartAnalysis>;

/** First prose paragraph of a markdown file: skips headings, fences, tables, front matter and blank lines. */
export function firstParagraph(markdown: string): string | null {
  const lines: string[] = [];
  let inFence = false;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line) {
      if (lines.length) break;
      continue;
    }
    if (/^(#|\||---|<|>|!\[)/.test(line)) {
      if (lines.length) break;
      continue;
    }
    lines.push(line.replace(/^[-*]\s+/, ""));
  }
  if (!lines.length) return null;
  const text = lines
    .join(" ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .trim();
  return text.length > DESCRIPTION_MAX ? `${text.slice(0, DESCRIPTION_MAX - 1)}…` : text;
}

function describe(dir: string): string | null {
  for (const name of DESCRIPTION_FILES) {
    try {
      const text = firstParagraph(readFileSync(join(dir, name), "utf8"));
      if (text) return text;
    } catch {
      // no such file
    }
  }
  return null;
}

/**
 * Project-grouped parts under the model root. Each top-level folder is a project; models sitting directly
 * in the root form the project named "". Part analyses (size, volume, errors, thumbnail) are computed in the
 * background, one at a time, and cached by content hash in `<root>/.3designer/catalog/` so restarts are instant.
 */
export class Catalog {
  private readonly memory = new Map<string, PartAnalysis>();
  private readonly queue: { hash: string; text: string }[] = [];
  private readonly queued = new Set<string>();
  private running = false;

  constructor(
    private readonly root: string,
    private readonly analyze: Analyze,
    /** Called whenever an analysis finishes, so the caller can resend the catalog. */
    private readonly onAnalyzed: () => void,
  ) {}

  private cachePath(hash: string): string {
    return join(this.root, ".3designer", "catalog", `${hash}.json`);
  }

  private lookup(hash: string): PartAnalysis | null {
    const hit = this.memory.get(hash);
    if (hit) return hit;
    try {
      const cached = JSON.parse(readFileSync(this.cachePath(hash), "utf8")) as PartAnalysis;
      this.memory.set(hash, cached);
      return cached;
    } catch {
      return null;
    }
  }

  private enqueue(hash: string, text: string) {
    if (this.queued.has(hash)) return;
    this.queued.add(hash);
    this.queue.push({ hash, text });
    void this.drain();
  }

  private async drain() {
    if (this.running) return;
    this.running = true;
    while (this.queue.length) {
      const { hash, text } = this.queue.shift()!;
      try {
        const analysis = await this.analyze(text);
        this.memory.set(hash, analysis);
        try {
          mkdirSync(join(this.root, ".3designer", "catalog"), { recursive: true });
          writeFileAtomic(this.cachePath(hash), JSON.stringify(analysis));
        } catch (e) {
          console.error(`카탈로그 캐시 저장 실패: ${String(e)}`);
        }
      } catch (e) {
        // Keep it in memory only so the next server start retries.
        this.memory.set(hash, { size: null, volume: null, errors: 1, thumb: null });
        console.error(`부품 평가 실패: ${String(e)}`);
      }
      this.queued.delete(hash);
      this.onAnalyzed();
    }
    this.running = false;
  }

  /** Current listing. Parts without a cached analysis come back with `analysis: null` and get queued. */
  projects(): CatalogProject[] {
    const byProject = new Map<string, CatalogPart[]>();
    for (const path of listModels(this.root)) {
      const abs = join(this.root, path);
      let text: string;
      let mtime: Date;
      try {
        text = readFileSync(abs, "utf8");
        mtime = statSync(abs).mtime;
      } catch {
        continue;
      }
      const hash = createHash("sha1").update(text).digest("hex");
      const analysis = this.lookup(hash);
      if (!analysis) this.enqueue(hash, text);
      const segments = path.split("/");
      const project = segments.length > 1 ? segments[0] : "";
      const file = segments.at(-1)!;
      const name = file.endsWith(EXT) ? file.slice(0, -EXT.length) : file;
      const part: CatalogPart = {
        path,
        name,
        group: segments.slice(project ? 1 : 0, -1).join("/"),
        updatedAt: mtime.toISOString(),
        hasStl: existsSync(abs.slice(0, -EXT.length) + ".stl"),
        analysis,
      };
      byProject.set(project, [...(byProject.get(project) ?? []), part]);
    }
    return [...byProject]
      .map(([name, parts]) => ({
        name,
        description: describe(name ? join(this.root, name) : this.root),
        updatedAt: parts.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), ""),
        parts,
      }))
      .sort((a, b) => (a.name === "" ? 1 : b.name === "" ? -1 : a.name.localeCompare(b.name)));
  }
}

/** Runs `analyzePart` in a child process, restarting it if it crashes or hangs. */
export function createProcessAnalyzer(repoRoot: string, timeoutMs = 60_000): Analyze {
  let child: ChildProcess | null = null;
  let seq = 0;
  const pending = new Map<number, { resolve: (a: PartAnalysis) => void; reject: (e: Error) => void }>();

  function start(): ChildProcess {
    const proc = fork(fileURLToPath(new URL("./catalogWorker.ts", import.meta.url)), [], {
      cwd: repoRoot,
      execArgv: ["--import", "tsx"],
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });
    proc.on("message", (m: { id: number; analysis?: PartAnalysis; error?: string }) => {
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      if (m.analysis) p.resolve(m.analysis);
      else p.reject(new Error(m.error ?? "unknown"));
    });
    proc.on("exit", () => {
      if (child === proc) child = null;
      for (const [id, p] of pending) {
        pending.delete(id);
        p.reject(new Error("평가 프로세스가 종료됐습니다"));
      }
    });
    return proc;
  }

  return (text) =>
    new Promise((resolve, reject) => {
      child ??= start();
      const proc = child;
      const id = ++seq;
      const timer = setTimeout(() => {
        proc.kill(); // exit handler rejects
      }, timeoutMs);
      pending.set(id, {
        resolve: (a) => (clearTimeout(timer), resolve(a)),
        reject: (e) => (clearTimeout(timer), reject(e)),
      });
      proc.send({ id, text });
    });
}
