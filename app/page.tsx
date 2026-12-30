import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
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
        <Hero />
        <WorkAndInquiry />
      </main>
      <Footer />
      <Motion />
    </div>
  );
}
