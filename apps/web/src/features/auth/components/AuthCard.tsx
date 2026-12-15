import type { ReactNode } from 'react';

export interface AuthCardProps {
  title: string;
  children: ReactNode;
}

/** 로그인 · 로그인 예외 화면의 가운데 카드 (A01 · K02 · K05) */
export function AuthCard({ title, children }: AuthCardProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-subtle p-4">
      <section className="flex w-full max-w-100 flex-col gap-6 rounded-card border border-border bg-surface p-8 shadow-card">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="flex size-8 items-center justify-center rounded-control bg-accent text-h3 font-semibold text-text-inverse"
          >
            A
          </span>
          <span className="text-h3 font-semibold text-text">Polaris Atlas</span>
        </div>
        <h1 className="text-h1 font-semibold text-text">{title}</h1>
        <div className="flex flex-col gap-2.5">{children}</div>
      </section>
    </main>
  );
}
