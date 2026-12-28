import PaperPlay from "../../../components/PaperPlay";
import { levels } from "../../../lib/levels";
import { PLAYS } from "../../../lib/plays";

type Props = { params: Promise<{ paper: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => PLAYS.map(({ slug }) => ({ paper: slug }));
const find = async ({ params }: Props) => {
  const { paper } = await params;
  return PLAYS.find((p) => p.slug === paper)!;
};
/** The name a paper is known by: what stands before the colon in its title, as in "BERT: Pre-training of…", or else the whole title. Someone looking for a paper types its name, so the page's title says it. */
const named = (title: string) => {
  const at = title.indexOf(":");
  return at > 0 && at <= 40 ? title.slice(0, at) : title;
};
export const generateMetadata = async (p: Props) => {
  const s = await find(p);
  return {
    title: `${named(s.title)}, explained in 3D | Paper Playground`,
    description: `${s.plain}${/[.!?]$/.test(s.plain) ? "" : "."} ${s.hook} Walk through it step by step${s.arxiv ? " and ask it out loud in ten Indian languages" : ""}.`,
    alternates: { canonical: `/play/${s.slug}` },
    openGraph: { images: [`/cards/${s.slug}.webp`] },
  };
};
export default async function Page(props: Props) {
  const play = await find(props);
  return (
    <>
      <PaperPlay key={play.slug} play={play} more={levels(play.arxiv ?? play.slug)} />
      {/* Without scripts nothing can be drawn, so the steps are given in words. */}
      <noscript>
        <article className="plain">
          <h1>{play.plain}</h1>
          <p>{play.hook}</p>
          <p>The 3D model needs scripts, which are off in this browser. These are its parts, in words. Not yet checked by a reviewer.</p>
          {/* A part that repeats an earlier one has no name of its own, and is left out here. */}
          <ol>
            {play.parts
              .filter((p) => p.name)
              .map((p) => (
                <li key={p.id}>
                  <b>{p.name}.</b> {p.say}
                </li>
              ))}
          </ol>
          <p>
            <a href={play.url ?? `https://arxiv.org/abs/${play.arxiv}`}>{play.title}</a>, {play.authors}, {play.year}.{" "}
            <a href="/papers">All papers</a>
          </p>
        </article>
      </noscript>
    </>
  );
}
