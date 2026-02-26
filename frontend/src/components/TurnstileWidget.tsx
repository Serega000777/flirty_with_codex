import { useEffect, useRef } from "react";

type Props = {
  onToken: (token: string) => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => void;
      remove: (id: string) => void;
    };
  }
}

export default function TurnstileWidget({ onToken }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const scriptId = "turnstile-script";
    const existing = document.getElementById(scriptId);

    const mount = () => {
      if (!rootRef.current || !window.turnstile) return;
      window.turnstile.render(rootRef.current, {
        sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
        callback: (token: string) => onToken(token),
      });
    };

    if (!existing) {
      const s = document.createElement("script");
      s.id = scriptId;
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.defer = true;
      s.onload = mount;
      document.body.appendChild(s);
    } else {
      mount();
    }
  }, [onToken]);

  return <div ref={rootRef} />;
}
