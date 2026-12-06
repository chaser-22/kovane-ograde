import { CinematicHero, Header } from "../components/Entrance";
import { Collection, Craftsmanship, Footer } from "../components/Portfolio";
import { StudioAndInquiry } from "../components/Studio";

export default function Home() {
  return <div id="vrh">
    <a className="skip-link" href="#sadrzaj">Preskočite na sadržaj</a>
    <Header />
    <main id="sadrzaj">
      <CinematicHero />
      <Collection />
      <Craftsmanship />
      <StudioAndInquiry />
    </main>
    <Footer />
  </div>;
}
