// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FEATURE_TIPS, LATEST_TIP_VERSION } from "@/data/tips";
import { HomeTipsBanner } from "./HomeTipsBanner";

let container: HTMLDivElement;
let root: Root;
const originalClientWidthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => Array.from(store.keys())[index] ?? null,
    removeItem: (key) => {
      store.delete(key);
    },
    setItem: (key, value) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

function mockViewportWidth(width: number): void {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).dataset?.testid === "tips-viewport" ? width : 0;
    },
  });
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  installMemoryStorage();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<HomeTipsBanner />);
  });
});

afterEach(async () => {
  if (originalClientWidthDescriptor) {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidthDescriptor);
  } else {
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  }
  await act(async () => {
    root?.unmount();
  });
  container?.remove();
  window.localStorage?.clear();
});

describe("HomeTipsBanner", () => {
  it("초기 렌더 시 NEW 배지와 최신 팁 제목을 표시한다", () => {
    const trigger = container.querySelector("button");
    expect(trigger).not.toBeNull();
    expect(trigger?.textContent).toContain("NEW");
    expect(trigger?.textContent).toContain(FEATURE_TIPS[0].title);
  });

  it("배너 클릭 시 모달이 열리고 localStorage 저장 후 배지가 팁으로 바뀐다", async () => {
    const trigger = container.querySelector("button");
    expect(trigger).not.toBeNull();

    await act(async () => {
      trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(window.localStorage.getItem("gilteun-seen-tips-version")).toBe(LATEST_TIP_VERSION);
    expect(trigger?.textContent).toContain("팁");
    expect(trigger?.textContent).not.toContain("NEW");

    expect(document.body.textContent).toContain(`1 / ${FEATURE_TIPS.length}`);
    expect(document.body.textContent).toContain(FEATURE_TIPS[0].steps![0].title);

    const slides = document.body.querySelectorAll("[data-tip-slide]");
    expect(slides).toHaveLength(1);
    expect(slides[0]?.getAttribute("data-tip-active")).toBe("true");

    const dialogContent = document.body.querySelector("[data-slot='dialog-content']");
    expect(dialogContent?.className).toContain("h-[min(82dvh,680px)]");

    const images = Array.from(document.body.querySelectorAll("img"));
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) {
      expect(img.getAttribute("width")).toBeTruthy();
      expect(img.getAttribute("height")).toBeTruthy();
      expect(img.getAttribute("loading")).not.toBe("lazy");
    }
  });

  it("다음·이전·점 인디케이터·방향키로 이동하고 재오픈 시 1번 팁으로 초기화된다", async () => {
    const trigger = container.querySelector("button");
    await act(async () => {
      trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const findBodyButton = (label: string) =>
      Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent?.trim() === label);

    // 첫 슬라이드에서 ArrowLeft는 무시된다
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(document.body.textContent).toContain(`1 / ${FEATURE_TIPS.length}`);

    await act(async () => {
      findBodyButton("다음")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(document.body.textContent).toContain(`2 / ${FEATURE_TIPS.length}`);
    expect(document.body.textContent).toContain(FEATURE_TIPS[1].title);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(document.body.textContent).toContain(`3 / ${FEATURE_TIPS.length}`);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(document.body.textContent).toContain(`2 / ${FEATURE_TIPS.length}`);

    await act(async () => {
      findBodyButton("이전")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(document.body.textContent).toContain(`1 / ${FEATURE_TIPS.length}`);

    const lastDot = document.body.querySelector(`button[aria-label="${FEATURE_TIPS.length}번 팁 보기"]`);
    expect(lastDot).not.toBeNull();
    await act(async () => {
      lastDot?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(document.body.textContent).toContain(`${FEATURE_TIPS.length} / ${FEATURE_TIPS.length}`);

    // 마지막 슬라이드에서 ArrowRight는 무시된다
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(document.body.textContent).toContain(`${FEATURE_TIPS.length} / ${FEATURE_TIPS.length}`);

    const closeBtn = findBodyButton("닫기");
    expect(closeBtn).toBeDefined();
    await act(async () => {
      closeBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(document.body.querySelector("[role='dialog']")).toBeNull();

    // 다시 열면 1번 팁으로 초기화된다
    await act(async () => {
      trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(document.body.textContent).toContain(`1 / ${FEATURE_TIPS.length}`);
    expect(document.body.querySelectorAll("[data-tip-slide]")).toHaveLength(1);
  });

  it("가로 드래그 시 미리보기 슬라이드를 마운트하고 세로 드래그·경계 드래그는 차단한다", async () => {
    mockViewportWidth(600);
    const trigger = container.querySelector("button");
    await act(async () => {
      trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const viewport = document.body.querySelector("[data-testid='tips-viewport']") as HTMLDivElement | null;
    expect(viewport).not.toBeNull();
    const dialog = document.body.querySelector("[role='dialog']");
    const initialLabelledBy = dialog?.getAttribute("aria-labelledby");
    expect(initialLabelledBy).toBeTruthy();

    // 1) 좌측 드래그 (-100px, 25% 미만): 2번 팁 preview 슬라이드 마운트 + aria-labelledby 유지
    await act(async () => {
      viewport?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          button: 0,
          buttons: 1,
          clientX: 300,
          clientY: 200,
        }),
      );
      viewport?.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          buttons: 1,
          clientX: 200,
          clientY: 200,
        }),
      );
    });

    const slidesDuringDrag = Array.from(document.body.querySelectorAll("[data-tip-slide]"));
    expect(slidesDuringDrag).toHaveLength(2);
    expect(slidesDuringDrag[1]?.getAttribute("data-tip-slide")).toBe(FEATURE_TIPS[1].id);
    expect(slidesDuringDrag[1]?.getAttribute("data-tip-active")).toBe("false");
    expect(slidesDuringDrag[1]?.getAttribute("aria-hidden")).toBe("true");
    expect(dialog?.getAttribute("aria-labelledby")).toBe(initialLabelledBy);

    // 손 떼면 스냅백되어 1번 팁 유지
    await act(async () => {
      viewport?.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          clientX: 200,
          clientY: 200,
        }),
      );
    });
    expect(document.body.textContent).toContain(`1 / ${FEATURE_TIPS.length}`);

    // 2) 첫 슬라이드에서 우측 드래그 (+120px): 경계 고무줄 저항으로 preview 슬라이드 미마운트
    await act(async () => {
      viewport?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          button: 0,
          buttons: 1,
          clientX: 200,
          clientY: 200,
        }),
      );
      viewport?.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          buttons: 1,
          clientX: 320,
          clientY: 200,
        }),
      );
    });
    expect(document.body.querySelectorAll("[data-tip-slide]")).toHaveLength(1);
    await act(async () => {
      viewport?.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          clientX: 320,
          clientY: 200,
        }),
      );
    });

    // 3) 세로 드래그 (dx=2, dy=120): axis="x"로 차단되어 preview 슬라이드 미마운트
    await act(async () => {
      viewport?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          button: 0,
          buttons: 1,
          clientX: 250,
          clientY: 150,
        }),
      );
      viewport?.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          buttons: 1,
          clientX: 248,
          clientY: 270,
        }),
      );
    });
    expect(document.body.querySelectorAll("[data-tip-slide]")).toHaveLength(1);
    await act(async () => {
      viewport?.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          clientX: 248,
          clientY: 270,
        }),
      );
    });
  });
});
