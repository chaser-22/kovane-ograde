import { Beyond } from "../components/Beyond";
import { Collection } from "../components/Collection";
import { Craft } from "../components/Craft";
import { Cursor } from "../components/Cursor";
import { Entrance } from "../components/Entrance";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { StudioAndInquiry } from "../components/Inquiry";
import { Manifest } from "../components/Manifest";
import { Motion } from "../components/Motion";
import { Services } from "../components/Services";

export default function Home() {
  return (
    <div id="vrh">
      <a className="skip-link" href="#sadrzaj">
        Preskočite na sadržaj
      </a>
      <Header />
      <main id="sadrzaj" tabIndex={-1}>
        <Entrance />
        <Manifest />
        <Services />
        <Collection />
        <Craft />
        <Beyond />
        <StudioAndInquiry />
      </main>
      <Footer />
      <Cursor />
      <Motion />
    </div>
  );
}
