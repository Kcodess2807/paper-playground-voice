import WalkLoader from "../../../components/WalkLoader";
import { levels } from "../../../lib/levels";

/** The paper each walk follows. */
const PAPER = { "residual-network": "1512.03385", transformer: "1706.03762", diffusion: "2006.11239", graph: "1609.02907" };
const TITLES = { "residual-network": "Inside a residual network", transformer: "Inside a Transformer", diffusion: "Inside a diffusion model", graph: "Inside a graph network" };
type Props = { params: Promise<{ model: keyof typeof TITLES }> };
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(TITLES).map((model) => ({ model }));
export const generateMetadata = async ({ params }: Props) => { const { model } = await params; return { title: `${TITLES[model]} | Paper Playground`, alternates: { canonical: `/inside/${model}` } }; };
export default async function Page({ params }: Props) {
  const { model } = await params; return <WalkLoader id={model} more={levels(PAPER[model])} />;
}
