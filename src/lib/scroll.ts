export function smoothScrollToTop(): void {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  } catch {
    window.scrollTo(0, 0);
  }
}

let pendingFooterScrollCleanup: (() => void) | null = null;

export function smoothScrollToTopThen(callback: () => void): void {
  if (typeof window === 'undefined') {
    callback();
    return;
  }

  if (pendingFooterScrollCleanup) {
    pendingFooterScrollCleanup();
    pendingFooterScrollCleanup = null;
  }

  if (window.scrollY <= 20) {
    smoothScrollToTop();
    callback();
    return;
  }

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('scroll', onScroll);
    window.clearTimeout(fallbackTimer);
    pendingFooterScrollCleanup = null;
    callback();
  };

  const onScroll = () => {
    if (window.scrollY <= 20) {
      finish();
    }
  };

  const fallbackTimer = window.setTimeout(finish, 480);
  pendingFooterScrollCleanup = () => {
    done = true;
    window.removeEventListener('scroll', onScroll);
    window.clearTimeout(fallbackTimer);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  smoothScrollToTop();
}
