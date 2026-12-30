import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { HostAvatar, hostUrl, SpaceFeature } from "@/components/space";
import { mainRoom, rituals } from "@/data/schedule";
import { shareMeta } from "@/lib/share";

const DESCRIPTION = `${mainRoom.name} with ${mainRoom.host}, ${mainRoom.when}, on X Spaces. The board only lists a Space that is actually on.`;

export const Route = createFileRoute("/week")({
  component: WeekPage,
  head: () => ({
    meta: [
      { title: "This Week — DEBT" },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: "This Week — DEBT", description: DESCRIPTION, path: "/week" }),
    ],
  }),
});

const STEPS = [
  {
    n: "01",
    title: `Follow ${mainRoom.host}`,
    text: "The Space starts from the host's account. Following means X shows it to you when it goes live.",
  },
  {
    n: "02",
    title: "Add it to your calendar",
    text: `${mainRoom.when}. The invite repeats every week, so you only do this once.`,
  },
  {
    n: "03",
    title: "Open X and tap in",
    text: "When it's live, the Space sits at the top of your feed and on the host's profile. Listen, or request to speak.",
  },
];

function WeekPage() {
  return (
    <div className="space-y-14">
      <PageHeader
        kicker="This week"
        title="The room is on a clock."
        lede={`One Space is on the calendar: ${mainRoom.name}, ${mainRoom.when}. More weekly rooms are coming in 2027; they show up here as they go live. Times are Eastern.`}
      />

      <SpaceFeature />

      {mainRoom.about ? (
        <section className="grid gap-6 border border-line bg-[rgb(12_12_14/0.9)] p-6 md:grid-cols-[1fr_auto] md:items-start md:p-8">
          <div>
            <p className="font-mono text-xs tracking-stamp text-signal uppercase">About the show</p>
            <h2 className="mt-2 font-serif text-3xl uppercase md:text-4xl">{mainRoom.name}</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg/90">{mainRoom.about}</p>
            {mainRoom.topics?.length ? (
              <div className="mt-5">
                <p className="font-mono text-[11px] tracking-widest text-muted uppercase">Past topics</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {mainRoom.topics.map((topic) => (
                    <li
                      key={topic}
                      className="border border-signal/50 bg-signal-dim px-3 py-1.5 font-mono text-xs tracking-wide text-fg"
                    >
                      {topic}
                    </li>
                  ))}
                  <li className="px-1 py-1.5 font-mono text-xs text-muted">and more every week</li>
                </ul>
              </div>
            ) : null}
          </div>
          <a
            href={hostUrl(mainRoom.host)}
            target="_blank"
            rel="noreferrer"
            className="tile-link flex items-center gap-4 border border-line bg-bg p-4 no-underline md:flex-col md:text-center"
          >
            <HostAvatar ritual={mainRoom} className="size-20 text-3xl ring-2 ring-signal ring-offset-4 ring-offset-[#0a0a0b]" />
            <span>
              <span className="block font-mono text-[11px] tracking-widest text-muted uppercase">Your host</span>
              <span className="mt-1 block font-mono text-sm font-semibold text-signal">{mainRoom.host}</span>
              <span className="mt-1 block font-mono text-[11px] tracking-widest text-fg uppercase">Follow on X ↗</span>
            </span>
          </a>
        </section>
      ) : null}

      <section>
        <p className="font-mono text-xs tracking-stamp text-signal uppercase">First time?</p>
        <h2 className="mt-2 font-serif text-3xl uppercase md:text-4xl">How to get in the room</h2>
        <ol className="mt-6 grid gap-px border border-line bg-line md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.n} className="bg-[rgb(10_10_11/0.9)] p-5">
              <p className="font-mono text-[11px] tracking-widest text-signal">{step.n}</p>
              <p className="mt-3 font-serif text-xl uppercase">{step.title}</p>
              <p className="mt-2 text-sm text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {rituals.length > 1 ? (
        <section>
          <h2 className="font-serif text-3xl uppercase">Every week</h2>
          <ol className="mt-4 divide-y divide-line border border-line">
            {rituals.map((item) => (
              <li key={item.id} className="flex items-center gap-4 bg-[rgb(10_10_11/0.9)] px-4 py-4">
                <HostAvatar ritual={item} className="size-12 text-lg ring-1 ring-signal/60" />
                <div>
                  <p className="font-serif text-2xl uppercase">{item.name}</p>
                  <p className="text-sm text-muted">
                    {item.when} · {item.where} ·{" "}
                    <a href={hostUrl(item.host)} target="_blank" rel="noreferrer">
                      {item.host}
                    </a>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="border border-line bg-surface p-6">
        <p className="font-mono text-xs tracking-stamp text-signal uppercase">Host a room</p>
        <p className="mt-2 max-w-2xl text-fg/90">
          Want to run a $DEBT Space? Message{" "}
          <a href="https://x.com/DebtCulture" target="_blank" rel="noreferrer">
            @DebtCulture
          </a>
          . Running a segment on {mainRoom.name} is also a{" "}
          <Link to="/holders" hash="bounties">
            paid bounty
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
