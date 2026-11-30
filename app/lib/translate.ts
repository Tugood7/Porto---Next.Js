import { PortfolioData } from "@/interfaces/post";

const PURE_SYMBOLS_RE = /^[\d\s.,+\-/%:()@#_]+$/;

async function translateSingleChunk(text: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || PURE_SYMBOLS_RE.test(trimmed)) return text;

  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=en&dt=t&q=" +
      encodeURIComponent(trimmed);

    const res = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });
    if (!res.ok) return text;

    const json = (await res.json()) as unknown;
    if (!Array.isArray(json) || !Array.isArray(json[0])) return text;

    const translated = (json[0] as unknown[])
      .map((item) => (Array.isArray(item) && typeof item[0] === "string" ? item[0] : ""))
      .join("")
      .trim();

    return translated || text;
  } catch {
    return text;
  }
}

export async function translateIdToEn(text: string): Promise<string> {
  if (!text || !text.trim()) return text;
  if (text.length <= 2800) {
    return translateSingleChunk(text);
  }
  const paragraphs = text.split("\n");
  const translated: string[] = [];
  for (const para of paragraphs) {
    translated.push(await translateSingleChunk(para));
  }
  return translated.join("\n");
}

function isLocalizedText(val: unknown): val is { id: string; en: string } {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const keys = Object.keys(val);
  if (keys.length !== 2 || !keys.includes("id") || !keys.includes("en")) {
    return false;
  }
  const rec = val as Record<string, unknown>;
  return typeof rec.id === "string" && typeof rec.en === "string";
}

function isLocalizedList(val: unknown): val is { id: string[]; en: string[] } {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const keys = Object.keys(val);
  if (keys.length !== 2 || !keys.includes("id") || !keys.includes("en")) {
    return false;
  }
  const rec = val as Record<string, unknown>;
  return (
    Array.isArray(rec.id) &&
    Array.isArray(rec.en) &&
    rec.id.every((x) => typeof x === "string") &&
    rec.en.every((x) => typeof x === "string")
  );
}

interface PendingTask {
  source: string;
  apply: (translated: string) => void;
}

function collectTranslationTasks(
  nextNode: unknown,
  prevNode: unknown,
  tasks: PendingTask[]
): void {
  if (!nextNode || typeof nextNode !== "object") return;

  if (isLocalizedText(nextNode)) {
    const prevText = isLocalizedText(prevNode) ? prevNode : null;
    const idTrim = nextNode.id.trim();
    const enTrim = nextNode.en.trim();
    const needsTranslate =
      idTrim.length > 0 &&
      !PURE_SYMBOLS_RE.test(idTrim) &&
      (!enTrim || enTrim === idTrim || (prevText !== null && prevText.id !== nextNode.id));

    if (needsTranslate) {
      tasks.push({
        source: nextNode.id,
        apply: (translated) => {
          nextNode.en = translated;
        },
      });
    }
    return;
  }

  if (isLocalizedList(nextNode)) {
    const prevList = isLocalizedList(prevNode) ? prevNode : null;
    const targetEn = [...nextNode.en];
    while (targetEn.length < nextNode.id.length) targetEn.push("");
    nextNode.en = targetEn.slice(0, nextNode.id.length);

    for (let i = 0; i < nextNode.id.length; i++) {
      const idVal = nextNode.id[i] ?? "";
      const enVal = nextNode.en[i] ?? "";
      const prevIdVal = prevList?.id[i];
      const idTrim = idVal.trim();
      const enTrim = enVal.trim();

      const needsTranslate =
        idTrim.length > 0 &&
        !PURE_SYMBOLS_RE.test(idTrim) &&
        (!enTrim || enTrim === idTrim || (prevIdVal !== undefined && prevIdVal !== idVal));

      if (needsTranslate) {
        const index = i;
        tasks.push({
          source: idVal,
          apply: (translated) => {
            nextNode.en[index] = translated;
          },
        });
      }
    }
    return;
  }

  if (Array.isArray(nextNode)) {
    const prevArr = Array.isArray(prevNode) ? prevNode : [];
    for (let i = 0; i < nextNode.length; i++) {
      const nextItem = nextNode[i];
      // Match array items by id or slug when available so reordering doesn't re-translate everything
      let prevItem: unknown = prevArr[i];
      if (nextItem && typeof nextItem === "object") {
        const nextRec = nextItem as Record<string, unknown>;
        if (typeof nextRec.id === "string") {
          prevItem = prevArr.find(
            (p) => p && typeof p === "object" && (p as Record<string, unknown>).id === nextRec.id
          );
        } else if (typeof nextRec.slug === "string") {
          prevItem = prevArr.find(
            (p) =>
              p && typeof p === "object" && (p as Record<string, unknown>).slug === nextRec.slug
          );
        }
      }
      collectTranslationTasks(nextItem, prevItem, tasks);
    }
    return;
  }

  const nextRec = nextNode as Record<string, unknown>;
  const prevRec =
    prevNode && typeof prevNode === "object" && !Array.isArray(prevNode)
      ? (prevNode as Record<string, unknown>)
      : {};

  for (const key of Object.keys(nextRec)) {
    collectTranslationTasks(nextRec[key], prevRec[key], tasks);
  }
}

export async function autoTranslatePortfolioData(
  incoming: PortfolioData,
  previous?: PortfolioData | null
): Promise<PortfolioData> {
  const cloned = structuredClone(incoming);
  const tasks: PendingTask[] = [];
  collectTranslationTasks(cloned, previous ?? null, tasks);

  if (tasks.length === 0) return cloned;

  // Deduplicate identical strings and run with concurrency limit of 6
  const uniqueSources = Array.from(new Set(tasks.map((t) => t.source)));
  const results = new Map<string, string>();
  const CONCURRENCY = 6;

  for (let i = 0; i < uniqueSources.length; i += CONCURRENCY) {
    const batch = uniqueSources.slice(i, i + CONCURRENCY);
    const translatedBatch = await Promise.all(batch.map((src) => translateIdToEn(src)));
    batch.forEach((src, idx) => {
      results.set(src, translatedBatch[idx]);
    });
  }

  for (const task of tasks) {
    const translated = results.get(task.source);
    if (translated) {
      task.apply(translated);
    }
  }

  return cloned;
}

