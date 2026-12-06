import { useRef, useState, type RefObject } from "react";
import { describeGate, type GateDesign } from "../lib/catalog";
import { loadPropertyPhoto, type PropertyPhoto } from "../lib/property-photo";
import { GateDrawing } from "./GateDrawing";

const initialPlacement = { x: 62, y: 82, size: 52, tilt: 0 };
const controls = [
  { key: "x", name: "Lijevo / desno", min: 0, max: 100 },
  { key: "y", name: "Gore / dolje", min: 0, max: 100 },
  { key: "size", name: "Veličina prikaza", min: 10, max: 100 },
  { key: "tilt", name: "Nagib prilaza", min: -25, max: 25 },
] as const;

export function PropertyPreview({ design, photo, onPhoto, preview }: {
  design: GateDesign;
  photo: PropertyPhoto | null;
  onPhoto: (photo: PropertyPhoto | null) => void;
  preview: RefObject<SVGSVGElement | null>;
}) {
  const [placement, setPlacement] = useState(initialPlacement);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(0);

  async function choosePhoto(file?: File) {
    if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024)) {
      setStatus("Odaberite JPG, PNG ili WebP fotografiju do 15 MB.");
      return;
    }
    const id = ++request.current;
    const source = file ? URL.createObjectURL(file) : "/concepts/adriatic-villa-small.webp";
    setStatus("");
    setLoading(true);
    try {
      const loaded = await loadPropertyPhoto(source);
      if (id !== request.current) return;
      onPhoto(loaded);
      setPlacement(initialPlacement);
      setStatus("Fotografija je spremna. Podesite položaj kapije ili ograde.");
    } catch {
      if (id === request.current) setStatus("Fotografija se ne može otvoriti. Pokušajte sa drugom datotekom.");
    } finally {
      if (file) URL.revokeObjectURL(source);
      if (id === request.current) setLoading(false);
    }
  }

  return <>
    {photo ? (() => {
      const { width, height } = photo;
      const gateWidth = width * placement.size / 100;
      const gateHeight = gateWidth * design.height / design.width;
      const labelSize = Math.max(10, Math.min(width, height) * .026);
      return <svg ref={preview} className="property-preview" width={width} height={height}
        viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Koncept na fotografiji: ${describeGate(design)}`}>
        <image href={photo.source} width={width} height={height} />
        <g transform={`translate(${width * placement.x / 100} ${height * placement.y / 100}) skewY(${placement.tilt})`}>
          <ellipse cy={1} rx={gateWidth * .49} ry={Math.max(1, gateWidth * .012)} fill="#201a13" opacity=".34" />
          <svg x={-gateWidth / 2} y={-gateHeight} width={gateWidth} height={gateHeight}>
            <GateDrawing design={design} tight />
          </svg>
        </g>
        <rect y={height - labelSize * 2.45} width={width} height={labelSize * 2.45} fill="#171916" opacity=".88" />
        <text x={labelSize} y={height - labelSize * .83} fill="#f5f2eb" fontSize={labelSize}
          fontFamily="sans-serif">Kovane Ograde MNE · Konceptualni prikaz</text>
      </svg>;
    })() : <div className="drawing-body"><GateDrawing design={design} dimensions /></div>}
    <div className="property-tools">
      <div className="property-heading">
        <h3>Na vašem prilazu</h3>
        <p>Dodajte fotografiju kuće ili isprobajte primjer. Fotografija ostaje u vašem pregledaču.</p>
      </div>
      <div className="property-actions" aria-busy={loading}>
        <label className="photo-upload button button-dark">
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void choosePhoto(file);
          }} />
          {photo ? "Zamijenite fotografiju" : "Dodajte fotografiju"}
        </label>
        <button type="button" className="plain-button" onClick={() => void choosePhoto()}>Koristite primjer</button>
        {photo && <button type="button" className="plain-button" onClick={() => {
          request.current += 1;
          setLoading(false);
          onPhoto(null);
          setStatus("Fotografija je uklonjena.");
        }}>Uklonite</button>}
      </div>
      <p className="photo-status" role="status">{loading ? "Pripremamo fotografiju…" : status}</p>
      {photo && <div className="placement-controls">
        {controls.map(({ key, name, min, max }) => <label key={key}>
          <span>{name}</span>
          <input type="range" min={min} max={max} value={placement[key]}
            onChange={(event) => setPlacement({ ...placement, [key]: event.currentTarget.valueAsNumber })} />
        </label>)}
      </div>}
    </div>
  </>;
}
