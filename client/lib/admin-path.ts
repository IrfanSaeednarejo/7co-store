export function adminReturnPath(candidate: unknown) {
  if (
    typeof candidate !== "string" ||
    candidate.length > 240 ||
    !/^\/admin(?:\/[a-zA-Z0-9_-]+)*$/.test(candidate) ||
    candidate === "/admin/login" ||
    candidate.startsWith("/admin/login/")
  )
    return "/admin";
  return candidate;
}

export function adminLoginPath(destination: string) {
  return `/admin/login?next=${encodeURIComponent(adminReturnPath(destination))}`;
}
