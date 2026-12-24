const STACK_KEY = "jerlia-admin-history";
const MAX_DEPTH = 30;

/**
 * Session history of admin paths (path + query). Only /admin paths are ever
 * stored, so Back can never leave the admin area.
 */
export function readAdminStack(): string[] {
  try {
    const raw = window.sessionStorage.getItem(STACK_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((path) => typeof path === "string" && path.startsWith("/admin"));
  } catch {
    return [];
  }
}

function writeAdminStack(stack: string[]): void {
  try {
    window.sessionStorage.setItem(STACK_KEY, JSON.stringify(stack.slice(-MAX_DEPTH)));
  } catch {
    // Ignore storage failures (private mode).
  }
}

/**
 * Records a navigation. Going back to the previous entry pops the stack
 * instead of pushing it again.
 */
export function recordAdminPath(path: string): string[] {
  if (!path.startsWith("/admin")) return readAdminStack();
  const stack = readAdminStack();
  const last = stack[stack.length - 1];
  if (last === path) return stack;
  if (stack[stack.length - 2] === path) {
    stack.pop();
  } else {
    stack.push(path);
  }
  writeAdminStack(stack);
  return stack;
}

/**
 * The parent page for a workspace when there is no previous admin entry in
 * this session's history (direct open or new tab).
 */
export function adminParentPath(pathname: string): string {
  if (/^\/admin\/orders\/[^/]+/.test(pathname)) return "/admin/orders";
  if (/^\/admin\/products\/[^/]+/.test(pathname)) return "/admin/products";
  if (/^\/admin\/customers\/[^/]+/.test(pathname)) return "/admin/customers";
  if (/^\/admin\/policies\/[^/]+/.test(pathname)) return "/admin/policies";
  if (/^\/admin\/settings\/pages\/[^/]+/.test(pathname)) return "/admin/settings/pages";
  if (pathname === "/admin/settings/pages") return "/admin/settings";
  return "/admin";
}

export type AdminBackTarget = { to: string; fromHistory: boolean };

/** Where Back goes: the previous admin page, or the sensible parent. */
export function adminBackTarget(currentPath: string, stack: string[]): AdminBackTarget {
  const current = currentPath.split("?")[0];
  const previous = [...stack]
    .reverse()
    .find((path) => path.split("?")[0] !== current && path.startsWith("/admin"));
  if (previous) return { to: previous, fromHistory: true };
  return { to: adminParentPath(current), fromHistory: false };
}
