declare global {
  interface Window {
    turnstile?: { render(el: HTMLElement, opts: Record<string, unknown>): string };
  }
}

/** Returns a Turnstile token, or undefined when no site key is configured. */
export async function captchaToken(): Promise<string | undefined> {
  const sitekey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY;
  if (!sitekey) return undefined;
  if (!window.turnstile) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('captcha failed to load'));
      document.head.append(script);
    });
  }
  const box = document.createElement('div');
  box.className = 'captcha-box';
  document.body.append(box);
  try {
    return await new Promise<string>((resolve, reject) => {
      window.turnstile!.render(box, {
        sitekey,
        appearance: 'interaction-only',
        callback: resolve,
        'error-callback': () => reject(new Error('captcha failed')),
      });
    });
  } finally {
    box.remove();
  }
}
