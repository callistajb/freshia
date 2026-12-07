export type SafeBackFallback =
  | "/(tabs)"
  | "/(tabs)/profile"
  | "/(tabs)/resep"
  | "/(tabs)/scanner"
  | "/signin"
  | "/welcome";

interface SafeRouterLike {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: any) => void;
}

/**
 * Kembali ke layar sebelumnya secara aman.
 * Jika stack navigasi kosong (misal setelah refresh di Web atau router.replace),
 * otomatis diarahkan ke layar fallback agar tidak muncul error "GO_BACK was not handled".
 */
export function safeGoBack(
  router: SafeRouterLike,
  fallback: SafeBackFallback = "/(tabs)",
) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
