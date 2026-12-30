import { Cursor } from "../components/Cursor";
import { Footer } from "../components/Footer";
import { Forge } from "../components/Forge";
import { Header } from "../components/Header";
import { WorkAndInquiry } from "../components/Inquiry";
import { Motion } from "../components/Motion";

export default function Home() {
  return (
    <div id="vrh">
      <a className="skip-link" href="#sadrzaj">
        Preskočite na sadržaj
      </a>
      <Header />
      <main id="sadrzaj" tabIndex={-1}>
        <Forge />
        <WorkAndInquiry />
      </main>
      <Footer />
      <Cursor />
      <Motion />
    </div>
  );
}
