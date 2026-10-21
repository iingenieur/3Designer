import { readdirSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const MODEL_SUFFIX = ".3d.json";
/** 하위 폴더를 몇 단계까지 내려가 찾는가 (루트 = 0) */
const MAX_DEPTH = 3;

function walk(root: string, rel: string, depth: number, out: string[]) {
  let entries;
  try {
    entries = readdirSync(join(root, rel), { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (depth < MAX_DEPTH && !entry.name.startsWith(".") && entry.name !== "node_modules") walk(root, path, depth + 1, out);
    } else if (entry.name.endsWith(MODEL_SUFFIX)) {
      try {
        if (statSync(join(root, path)).isFile()) out.push(path); // 심볼릭 링크는 대상이 파일일 때만
      } catch {
        // 깨진 링크
      }
    }
  }
}

/**
 * 루트 아래 모델 파일(`*.3d.json`)의 `/` 구분 상대 경로를 정렬해 돌려준다. 하위 폴더는 MAX_DEPTH까지,
 * 숨김 폴더(`.3designer` 등)와 `node_modules`는 건너뛴다. `*.errors.json`은 접미사가 달라 자연히 빠진다. 폴더가 없으면 [].
 */
export function listModels(root: string): string[] {
  const out: string[] = [];
  walk(root, "", 0, out);
  return out.sort();
}

/**
 * 뷰어가 고른 상대 경로를 절대 경로로 바꾼다. 루트 아래에 실제로 있는 모델만 받는다 —
 * 목록에 없는 경로(`../x`, 절대 경로, 없는 파일)는 null.
 */
export function resolveModel(root: string, rel: string): string | null {
  if (!rel || !listModels(root).includes(rel)) return null;
  const path = resolve(root, rel);
  // 목록에 있으면 루트 안이지만, 혹시 모를 탈출을 한 번 더 막는다
  return relative(root, path).split(sep).includes("..") ? null : path;
}

/** 명령행 인자가 모델 파일이면 그대로, 폴더면 그 안의 첫 모델. 없으면 null. */
export function pickInitialModel(arg: string): string | null {
  const path = resolve(arg);
  let st;
  try {
    st = statSync(path);
  } catch {
    return null;
  }
  if (st.isDirectory()) {
    // 최상위 모델이 있으면 그것부터, 없으면 하위 폴더의 첫 모델
    const models = listModels(path);
    const first = models.find((m) => !m.includes("/")) ?? models[0];
    return first ? join(path, first) : null;
  }
  return st.isFile() ? path : null;
}
