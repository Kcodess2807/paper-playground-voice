import type { Metadata } from "next";
import YourPaper from "../../components/YourPaper";

export const metadata: Metadata = {
  title: "Bring a paper, study it and play with it | Paper Playground",
  description:
    "Search for any AI or systems paper, or upload your own. We pull out its summary, sections and key words, and open a small working model of its kind, on your own device.",
};
export default function Page() {
  return <YourPaper />;
}
