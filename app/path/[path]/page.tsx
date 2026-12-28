import Path from "../../../components/Path";
import { PATHS } from "../../../lib/path";
import { PLAYS } from "../../../lib/plays";

type Props = { params: Promise<{ path: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => PATHS.map(({ slug }) => ({ path: slug }));
const find = async ({ params }: Props) => {
  const { path } = await params;
  return PATHS.find((p) => p.slug === path)!;
};
export const generateMetadata = async (p: Props) => {
  const way = await find(p);
  return {
    title: `${way.title} | Paper Playground`,
    description: `${way.steps.map((s) => s.name).join(", ")}. ${way.lead}`,
    alternates: { canonical: `/path/${way.slug}` },
    openGraph: { images: [`/cards/${way.steps[0].slug}.webp`] },
  };
};
export default async function Page(props: Props) {
  const way = await find(props);
  return <Path way={way} years={way.steps.map((s) => PLAYS.find((p) => p.slug === s.slug)!.year)} />;
}
