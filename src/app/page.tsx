export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <span className="rounded-full border border-black/[.08] px-3 py-1 text-xs font-medium tracking-wide text-zinc-600 uppercase dark:border-white/[.145] dark:text-zinc-400">
        Em construção
      </span>
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
        Blipo
      </h1>
      <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Projeto iniciado com Next.js, TypeScript e Tailwind CSS. Edite{" "}
        <code className="rounded bg-black/[.06] px-1.5 py-0.5 font-mono text-[0.9em] dark:bg-white/[.08]">
          src/app/page.tsx
        </code>{" "}
        para começar.
      </p>
    </main>
  );
}
