import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { Entrance } from "../components/Entrance";
import { Loader } from "../components/Loader";
import { WorkAndInquiry } from "../components/Inquiry";
import { Motion } from "../components/Motion";

export default function Home() {
  return (
    <div id="vrh">
      <Loader />
      <a className="skip-link" href="#sadrzaj">
        Preskočite na sadržaj
      </a>
      <Header />
      <main id="sadrzaj" tabIndex={-1}>
        <Entrance />
        <WorkAndInquiry />
      </main>
      <Footer />
      <Motion />
    </div>
  );
}
