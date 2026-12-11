'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

function focusSection(id: string) {
  const heading = document.getElementById(id);
  if (!heading) return false;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'center' });
  return true;
}

export function HomeSectionButton({
  targetId,
  children,
  className,
}: {
  targetId: 'how-title' | 'location-title';
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!pending || path !== '/') return;
    if (focusSection(targetId)) {
      setPending(false);
      return;
    }
    // The home page can arrive after the shared layout during streaming.
    const observer = new MutationObserver(() => {
      if (focusSection(targetId)) {
        observer.disconnect();
        setPending(false);
      }
    });
    observer.observe(document.getElementById('contenido')!, {
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [pending, path, targetId]);

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (focusSection(targetId)) return;
        setPending(true);
        router.push('/', { scroll: false });
      }}
    >
      {children}
    </button>
  );
}
