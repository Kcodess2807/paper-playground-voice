import type { Metadata } from "next";
import Translator from "../../../components/Translator";
import { levels } from "../../../lib/levels";
export const metadata: Metadata = {
  title: "Break a real translator | Paper Playground",
  description:
    "A real Transformer that runs on your own device. See what each of its 144 heads looks at, and switch them off until it breaks.",
  alternates: { canonical: "/try/translator" },
};
export default function Page() {
  return <Translator more={levels("1706.03762")} />;
}
