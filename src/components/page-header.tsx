export function PageHeader({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede: string;
}) {
  return (
    <header className="relative max-w-3xl border-b border-line pb-8">
      <p className="flex items-center gap-2 font-mono text-xs tracking-stamp text-signal uppercase">
        <span aria-hidden="true" className="inline-block h-px w-6 bg-signal shadow-[0_0_8px_#ff3b3b]" />
        {kicker}
      </p>
      <h1
        className="glitch mt-4 font-serif text-4xl leading-[1.02] tracking-tight uppercase md:text-6xl"
        data-text={title}
      >
        {title}
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{lede}</p>
    </header>
  );
}
