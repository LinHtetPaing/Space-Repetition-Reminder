/**
 * @jest-environment jsdom
 */
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useRouter } from "next/navigation";
import { ApiError } from "./api";
import { me } from "./auth";
import { useRequireAuth } from "./use-require-auth";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const replace = jest.fn();

jest.mock("./auth", () => ({
  me: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

const meMock = me as unknown as jest.Mock;

function GateProbe() {
  const gate = useRequireAuth();
  return createElement("pre", null, JSON.stringify(gate));
}

function mount() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(createElement(GateProbe));
  });
  return {
    text: () => container.textContent ?? "",
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

function deferred<T>() {
  let resolvePromise: (value: T) => void = () => undefined;
  let rejectPromise: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });
  return { promise, resolve: resolvePromise, reject: rejectPromise };
}

describe("useRequireAuth", () => {
  beforeEach(() => {
    replace.mockReset();
    meMock.mockReset();
    (useRouter as jest.Mock).mockReturnValue({ replace });
  });

  it("shows the signed-in user and does not send them to login", async () => {
    const pending = deferred<{ user: { id: string; email: string; createdAt: string } }>();
    meMock.mockReturnValue(pending.promise);
    const view = mount();

    expect(view.text()).toContain('"status":"loading"');

    await act(async () => {
      pending.resolve({
        user: {
          id: "user-1",
          email: "ada@example.com",
          createdAt: "2026-03-01T00:00:00.000Z",
        },
      });
    });

    expect(view.text()).toContain('"status":"ready"');
    expect(view.text()).toContain("ada@example.com");
    expect(replace).not.toHaveBeenCalled();
    view.unmount();
  });

  it("sends an expired session to login and does not show that as a page error", async () => {
    const pending = deferred<never>();
    meMock.mockReturnValue(pending.promise);
    const view = mount();

    await act(async () => {
      pending.reject(new ApiError(401, "unauthorized"));
    });

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/login");
    expect(view.text()).toContain('"status":"loading"');
    expect(view.text()).not.toContain("unauthorized");
    view.unmount();
  });

  it("shows the server message when the session check fails for another reason", async () => {
    const pending = deferred<never>();
    meMock.mockReturnValue(pending.promise);
    const view = mount();

    await act(async () => {
      pending.reject(new ApiError(503, "database unavailable"));
    });

    expect(replace).not.toHaveBeenCalled();
    expect(view.text()).toContain('"status":"error"');
    expect(view.text()).toContain("database unavailable");
    view.unmount();
  });

  it("shows a generic message when the session check fails without an API status", async () => {
    const pending = deferred<never>();
    meMock.mockReturnValue(pending.promise);
    const view = mount();

    await act(async () => {
      pending.reject(new Error("socket closed"));
    });

    expect(replace).not.toHaveBeenCalled();
    expect(view.text()).toContain("Could not load session.");
    expect(view.text()).not.toContain("socket closed");
    view.unmount();
  });

  it("does not send the reader to login after they leave the page", async () => {
    const pending = deferred<never>();
    meMock.mockReturnValue(pending.promise);
    const view = mount();

    expect(meMock).toHaveBeenCalledTimes(1);
    view.unmount();

    await act(async () => {
      pending.reject(new ApiError(401, "unauthorized"));
    });

    expect(replace).not.toHaveBeenCalled();
  });
});
