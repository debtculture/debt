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
    <header className="max-w-3xl border-b border-line pb-8">
      <p className="font-mono text-xs tracking-stamp text-signal uppercase">{kicker}</p>
      <h1 className="mt-3 font-serif text-5xl leading-[0.95] font-medium tracking-tight md:text-6xl">
        {title}
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{lede}</p>
    </header>
  );
}
