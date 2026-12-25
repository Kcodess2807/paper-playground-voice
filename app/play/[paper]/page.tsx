import PaperPlay from "../../../components/PaperPlay";
import { levels } from "../../../lib/levels";
import { PLAYS } from "../../../lib/plays";

type Props = { params: Promise<{ paper: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => PLAYS.map(({ slug }) => ({ paper: slug }));
const find = async ({ params }: Props) => { const { paper } = await params; return PLAYS.find((p) => p.slug === paper)!; };
export const generateMetadata = async (p: Props) => { const s = await find(p); return { title: `${s.plain} | Paper Playground`, description: s.hook, alternates: { canonical: `/play/${s.slug}` }, openGraph: { images: [`/cards/${s.slug}.webp`] } }; };
export default async function Page(props: Props) { const play = await find(props); return <PaperPlay key={play.slug} play={play} more={levels(play.arxiv ?? play.slug)} />; }
