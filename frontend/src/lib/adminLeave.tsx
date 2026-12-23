import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type LeaveGuard = {
  dirty: boolean;
  setDirty: (dirty: boolean) => void;
  /** Runs the action now, or after the "Leave without saving?" dialog. */
  confirmLeave: (action: () => void) => void;
};

const LeaveContext = createContext<LeaveGuard | null>(null);

/**
 * Guards admin forms with unsaved changes. Provides a Stay / Leave dialog for
 * in-app navigation and a native warning for reloads and tab closes.
 */
export function AdminLeaveProvider({ children }: { children: ReactNode }) {
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  const confirmLeave = useCallback((action: () => void) => {
    if (!dirtyRef.current) {
      action();
      return;
    }
    setPending(() => action);
  }, []);

  const stay = useCallback(() => setPending(null), []);
  const leave = useCallback(() => {
    const action = pendingRef.current;
    setPending(null);
    setDirty(false);
    if (action) action();
  }, []);

  // Warn before a reload or tab close while a form has unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Intercept the browser back button while a form is dirty.
  useEffect(() => {
    if (!dirty) return;
    const sentinel = { adminLeaveGuard: true };
    window.history.pushState(sentinel, "", window.location.href);
    const onPopState = () => {
      if (!dirtyRef.current) return;
      window.history.pushState(sentinel, "", window.location.href);
      setPending(() => () => {
        window.history.back();
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dirty]);

  return (
    <LeaveContext.Provider value={{ dirty, setDirty, confirmLeave }}>
      {children}
      {pending ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-olive-deep/50 px-4" role="dialog" aria-modal="true" aria-labelledby="leave-title">
          <div className="w-full max-w-sm rounded-[14px] border border-hairline bg-linen p-6">
            <h2 id="leave-title" className="font-display text-2xl text-olive">
              Leave without saving?
            </h2>
            <p className="mt-2 text-sm leading-6 text-stone">Your changes on this page will be lost.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={stay} className="admin-btn-secondary">
                Stay
              </button>
              <button type="button" onClick={leave} className="admin-btn-danger">
                Leave
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </LeaveContext.Provider>
  );
}

export function useAdminLeave(): LeaveGuard {
  const context = useContext(LeaveContext);
  if (!context) throw new Error("useAdminLeave must be used inside AdminLeaveProvider");
  return context;
}

/**
 * Marks the current page dirty when the given form snapshot changes from the
 * first value seen. Returns a function to call after a successful save (and
 * before navigating away) to clear the guard.
 */
export function useUnsavedChanges(value: unknown, ready = true): () => void {
  const { setDirty } = useAdminLeave();
  const baseline = useRef<string | null>(null);
  const serialized = JSON.stringify(value);

  useEffect(() => {
    if (!ready) return;
    if (baseline.current === null) {
      baseline.current = serialized;
      return;
    }
    setDirty(serialized !== baseline.current);
  }, [serialized, ready, setDirty]);

  useEffect(() => () => setDirty(false), [setDirty]);

  return useCallback(() => {
    baseline.current = null;
    setDirty(false);
  }, [setDirty]);
}
