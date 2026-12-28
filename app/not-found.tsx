import { Bar, Foot } from "../components/Bar";

export const metadata = { title: "Page not found | Paper Playground" };
export default function NotFound() {
  return (
    <div className="way">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar />
      <main id="main">
        <div className="way-top">
          <h1>There is no page here</h1>
          <p className="lead">The address may be mistyped, or the page may have moved. These lead somewhere.</p>
          <div className="go">
            <a className="button" href="/papers">
              See the papers
            </a>
            <a href="/path">Follow a path</a>
            <a href="/your-paper">Bring your own paper</a>
          </div>
        </div>
      </main>
      <Foot path="/" />
    </div>
  );
}
