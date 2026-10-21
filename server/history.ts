import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { writeFileAtomic } from "./atomicWrite";
import type { HistoryEntry, HistorySource } from "./protocol";

/** 파일당 남기는 버전 수 */
export const MAX_ENTRIES = 200;
const LABEL_MAX = 60;

interface Line extends HistoryEntry {
  text: string;
}

/**
 * 모델 파일의 버전 이력. `<루트>/.3designer/history/<상대경로>.jsonl`에 한 줄에 한 버전씩 남긴다.
 * 매번 디스크에서 읽으므로 서버를 다시 켜도 그대로다. 직전과 같은 내용은 기록하지 않는다.
 */
export class HistoryStore {
  constructor(private readonly root: string) {}

  private path(rel: string): string {
    return join(this.root, ".3designer", "history", `${rel}.jsonl`);
  }

  private read(rel: string): Line[] {
    let text: string;
    try {
      text = readFileSync(this.path(rel), "utf8");
    } catch {
      return [];
    }
    const lines: Line[] = [];
    for (const raw of text.split("\n")) {
      if (!raw.trim()) continue;
      try {
        lines.push(JSON.parse(raw) as Line);
      } catch {
        // 쓰다 끊긴 줄
      }
    }
    return lines;
  }

  /** 최신순 메타 목록 (텍스트 제외) */
  list(rel: string): HistoryEntry[] {
    return this.read(rel)
      .map(({ id, time, label, source }) => ({ id, time, label, source }))
      .reverse();
  }

  get(rel: string, id: number): string | null {
    return this.read(rel).find((l) => l.id === id)?.text ?? null;
  }

  /** 새 버전을 남긴다. 직전과 같은 텍스트면 남기지 않고 false. */
  record(rel: string, text: string, source: HistorySource, label: string): boolean {
    const lines = this.read(rel);
    const last = lines.at(-1);
    if (last?.text === text) return false;
    const line: Line = {
      id: (last?.id ?? 0) + 1,
      time: new Date().toISOString(),
      label: label.length > LABEL_MAX ? label.slice(0, LABEL_MAX - 1) + "…" : label,
      source,
      text,
    };
    const path = this.path(rel);
    mkdirSync(dirname(path), { recursive: true });
    if (lines.length >= MAX_ENTRIES) {
      const kept = [...lines.slice(lines.length - MAX_ENTRIES + 1), line];
      writeFileAtomic(path, kept.map((l) => JSON.stringify(l)).join("\n") + "\n");
    } else {
      appendFileSync(path, JSON.stringify(line) + "\n");
    }
    return true;
  }
}
