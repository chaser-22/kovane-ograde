"use client";

import { useRef, useState } from "react";
import { loadPropertyPhoto, type Placement, type PropertyPhoto } from "../lib/property-photo";

const controls = [
  { key: "x", name: "Lijevo / desno", min: 0, max: 100 },
  { key: "y", name: "Gore / dolje", min: 0, max: 100 },
  { key: "size", name: "Veličina prikaza", min: 10, max: 150 },
  { key: "tilt", name: "Nagib prilaza", min: -25, max: 25 },
] as const;

export function PropertyPreview({ photo, onPhoto, placement, changePlacement }: {
  photo: PropertyPhoto | null; onPhoto: (photo: PropertyPhoto | null) => void;
  placement: Placement; changePlacement: (value: Placement) => void;
}) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(0);

  async function choosePhoto(file?: File) {
    const id = ++request.current;
    if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024)) {
      setLoading(false);
      setStatus("Odaberite JPG, PNG ili WebP fotografiju do 15 MB.");
      return;
    }
    const source = file ? URL.createObjectURL(file) : "/concepts/adriatic-villa-small.webp";
    setStatus("");
    setLoading(true);
    try {
      const loaded = await loadPropertyPhoto(source);
      if (id !== request.current) return;
      onPhoto(loaded);
      setStatus("Fotografija je spremna. Povucite model do željenog položaja.");
    } catch {
      if (id === request.current) setStatus("Fotografija se ne može otvoriti. Pokušajte sa drugom datotekom.");
    } finally {
      if (file) URL.revokeObjectURL(source);
      if (id === request.current) setLoading(false);
    }
  }

  return <div className="property-tools">
    <div className="property-heading">
      <h3>Na vašem prilazu</h3>
      <p>Dodajte fotografiju kuće i postavite svoj 3D model na prilaz. Fotografija ostaje u vašem pregledaču.</p>
    </div>
    <div className="property-actions" aria-busy={loading}>
      <label className="photo-upload button button-iron">
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void choosePhoto(file);
        }} />
        {photo ? "Zamijenite fotografiju" : "Dodajte fotografiju"}
      </label>
      <button type="button" className="plain-button" onClick={() => void choosePhoto()}>Koristite primjer</button>
      {photo && <button type="button" className="plain-button" onClick={() => {
        request.current += 1; setLoading(false); onPhoto(null); setStatus("Fotografija je uklonjena.");
      }}>Uklonite</button>}
    </div>
    <p className="photo-status" role="status">{loading ? "Pripremamo fotografiju…" : status}</p>
    {photo && <div className="placement-controls">
      {controls.map(({ key, name, min, max }) => <label key={key}>
        <span>{name}</span>
        <input type="range" min={min} max={max} value={placement[key]}
          onChange={(event) => changePlacement({ ...placement, [key]: event.currentTarget.valueAsNumber })} />
      </label>)}
    </div>}
  </div>;
}
