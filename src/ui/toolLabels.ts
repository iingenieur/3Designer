function field(input: unknown, key: string): string {
  const v = input && typeof input === "object" ? (input as Record<string, unknown>)[key] : undefined;
  return typeof v === "string" || typeof v === "number" ? String(v) : "?";
}

/** 채팅에 보일 도구 호출 설명. 조회만 하는 도구나 모르는 도구는 null(화면에 안 보임). */
export function toolLabel(name: string, input: unknown): string | null {
  switch (name) {
    case "set_parameter":
      return `⚙ 치수 변경: ${field(input, "name")} → ${field(input, "value")}`;
    case "add_feature": {
      const feature = input && typeof input === "object" ? (input as Record<string, unknown>).feature : undefined;
      const label = field(feature, "name");
      return `＋ 형상 추가: ${label !== "?" ? label : field(feature, "type")}`;
    }
    case "update_feature":
      return `✎ 형상 수정: ${field(input, "id")}`;
    case "delete_feature":
      return `－ 형상 삭제: ${field(input, "id")}`;
    case "write_model":
      return "↻ 모델 다시 쓰기";
    default:
      return null;
  }
}
