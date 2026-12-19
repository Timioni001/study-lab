'use client';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="top-center"
    className="toaster group"
    toastOptions={{ classNames: { toast: '!rounded-2xl !border-border !bg-card !text-foreground !shadow-[0_18px_40px_-18px_rgb(0_0_0/.35)]', description: '!text-muted-foreground' } }}
    style={{ '--normal-bg': 'var(--color-card)', '--normal-text': 'var(--color-foreground)', '--normal-border': 'var(--color-border)' } as React.CSSProperties}
    {...props}
  />
);
export { Toaster };
