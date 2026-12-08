import { Cursor } from "../components/Cursor";
import { Entrance } from "../components/Entrance";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { StudioAndInquiry } from "../components/Inquiry";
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
        <Services />
        <StudioAndInquiry />
      </main>
      <Footer />
      <Cursor />
      <Motion />
    </div>
  );
}
