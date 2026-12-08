"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  applyStyle,
  barIds,
  decodeDesign,
  defaultDesign,
  describe,
  encodeDesign,
  resolve,
  rules,
  summary,
  type Design,
  type Finish,
  type GateStyle,
  type Member,
} from "../lib/catalog";
import { getLenis } from "../lib/motion";
import { defaultPlacement, type PropertyPhoto } from "../lib/property-photo";
import type { Ambience } from "../lib/showroom/scene";
import { Arrow } from "./Brand";
import { Tool } from "./studio/icons";
import { Basics, Details, House, Look, type Edit } from "./studio/panels";
import { BarCard, defaultView, resizeBy, Stage, views, zoomBy, type Capture } from "./studio/Stage";

export type QuoteSelection = {
  summary: string;
  details: string;
  /** Reopens this exact design in the Studio. */
  link: string;
  image: string | null;
  still: string | null;
};

const tabs = [
  { id: "basics", name: "Osnovno" },
  { id: "look", name: "Izgled" },
  { id: "details", name: "Detalji" },
  { id: "house", name: "Na kući" },
] as const;
type Tab = (typeof tabs)[number]["id"];

type History = { past: Design[]; present: Design; future: Design[]; group: string; at: number };
type Action =
  | { type: "change"; update: (design: Design) => Design; group?: string; at: number }
  | { type: "undo" }
  | { type: "redo" };

function remember(state: History, action: Action): History {
  if (action.type === "undo") {
    const present = state.past.at(-1);
    if (!present) return state;
    return { past: state.past.slice(0, -1), present, future: [state.present, ...state.future], group: "", at: 0 };
  }
  if (action.type === "redo") {
    const [present, ...future] = state.future;
    if (!present) return state;
    return { past: [...state.past, state.present], present, future, group: "", at: 0 };
  }
  const present = action.update(state.present);
  if (JSON.stringify(present) === JSON.stringify(state.present)) return state;
  // Dragging a slider is one step to undo, not fifty.
  const merge = action.group && action.group === state.group && action.at - state.at < 900;
  const past = merge ? state.past : [...state.past.slice(-59), state.present];
  return { past, present, future: [], group: action.group ?? "", at: action.at };
}

const scrollTo = (top: number) => {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo(0, top);
};

const linkFor = (design: Design) => `${location.origin}${location.pathname}#dizajn=${encodeDesign(design)}`;

export function GateStudio({ onQuote }: { onQuote: (selection: QuoteSelection) => void }) {
  const [history, dispatch] = useReducer(remember, {
    past: [],
    present: defaultDesign,
    future: [],
    group: "",
    at: 0,
  });
  const design = history.present;
  const [tab, setTab] = useState<Tab>("basics");
  const [view, setView] = useState(defaultView);
  const [ambience, setAmbience] = useState<Ambience>("day");
  const [measures, setMeasures] = useState(false);
  const [sizing, setSizing] = useState(false);
  const [photo, setPhoto] = useState<PropertyPhoto | null>(null);
  const [placement, setPlacement] = useState(defaultPlacement);
  const [onHouse, setOnHouse] = useState(false);
  const [barId, setBarId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [manualLink, setManualLink] = useState("");
  const capture = useRef<Capture | null>(null);
  const tabList = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sizingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const build = useMemo(() => resolve(design), [design]);
  const ids = useMemo(() => barIds(build), [build]);
  const selected = barId && ids.includes(barId) ? barId : null;
  const gate = rules(design).gate;
  const house = onHouse && !!photo;
  const open = gate && view.open > 0.5;
  const camera = useMemo(() => (gate ? view : { ...view, open: 0 }), [gate, view]);
  const angle = view.detail
    ? "close"
    : (["front", "angle"] as const).find((key) => views[key].yaw === view.yaw && views[key].pitch === view.pitch);

  const edit: Edit = (change, group) => {
    setStatus("");
    setManualLink("");
    dispatch({
      type: "change",
      update: typeof change === "function" ? change : (current) => ({ ...current, ...change }),
      group,
      at: Date.now(),
    });
  };

  // The collection section can hand a concept straight to the Studio.
  useEffect(() => {
    function preset(event: Event) {
      const { style, finish } = (event as CustomEvent<{ style: GateStyle; finish: Finish }>).detail;
      dispatch({
        type: "change",
        update: (current) => ({ ...applyStyle(current, style), product: "drive", finish }),
        at: Date.now(),
      });
      setTab("look");
      setOnHouse(false);
    }
    window.addEventListener("studio:preset", preset);
    return () => window.removeEventListener("studio:preset", preset);
  }, []);

  // A shared link carries its design in the address.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function openShared() {
      const code = location.hash.match(/^#dizajn=([\w-]+)$/)?.[1];
      const shared = code ? decodeDesign(code) : null;
      if (!shared) return;
      dispatch({ type: "change", update: () => shared, at: Date.now() });
      // Wait for the sections above to take their height before scrolling.
      clearTimeout(timer);
      timer = setTimeout(() => {
        const grid = document.querySelector(".studio-grid");
        if (grid) scrollTo(grid.getBoundingClientRect().top + window.scrollY);
      }, 700);
    }
    const first = setTimeout(openShared, 0);
    window.addEventListener("hashchange", openShared);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
      window.removeEventListener("hashchange", openShared);
    };
  }, []);

  useEffect(() => () => clearTimeout(sizingTimer.current), []);

  /** Dimension lines appear by themselves while a size is being changed. */
  function showSizes() {
    setSizing(true);
    setOnHouse(false);
    clearTimeout(sizingTimer.current);
    sizingTimer.current = setTimeout(() => setSizing(false), 1800);
  }

  function go(next: Tab) {
    setTab(next);
    setBarId(null);
    if (next === "house") setOnHouse(true);
    // If the previous tab was scrolled, start the new one from its top.
    requestAnimationFrame(() => {
      const bar = tabList.current?.getBoundingClientRect(),
        body = panel.current?.getBoundingClientRect();
      if (bar && body && body.top < bar.bottom - 2) scrollTo(window.scrollY + body.top - bar.bottom);
    });
  }

  function pick(id: string | null) {
    const next = id && ids.includes(id) ? id : null;
    setBarId(next);
    if (next) {
      setView((current) => ({ ...current, open: 0 }));
      setOnHouse(false);
    }
  }

  function editBar(id: string, change: Member) {
    edit((current) => ({ ...current, members: { ...current.members, [id]: { ...current.members[id], ...change } } }));
  }

  function placePhoto(value: PropertyPhoto | null) {
    setPhoto(value);
    setPlacement(defaultPlacement);
    setOnHouse(!!value);
    setBarId(null);
  }

  function save() {
    const data = capture.current?.picture(house ? photo : null);
    if (!data) return setStatus("Slika se ne može sačuvati. Pokušajte ponovo.");
    const link = document.createElement("a");
    link.href = data;
    link.download = "monte-kov-dizajn.png";
    link.click();
    setStatus("Preuzimanje slike je pokrenuto.");
  }

  async function share() {
    const link = linkFor(design);
    setManualLink("");
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Link je kopiran. Ko ga otvori, vidjeće isti dizajn.");
    } catch {
      setManualLink(link);
      setStatus("Označite i kopirajte link.");
    }
  }

  function requestQuote() {
    onQuote({
      summary: summary(design),
      details: describe(design),
      link: linkFor(design),
      image: photo ? (capture.current?.picture(photo) ?? null) : null,
      still: capture.current?.thumbnail() ?? null,
    });
  }

  const next = tabs[tabs.findIndex((item) => item.id === tab) + 1];

  return (
    <section
      id="studio"
      className="studio"
      data-theme="light"
      aria-labelledby="studio-title"
      onKeyDown={(event) => {
        if (!(event.ctrlKey || event.metaKey) || event.target instanceof HTMLInputElement) return;
        const key = event.key.toLowerCase();
        if (key !== "z" && key !== "y") return;
        event.preventDefault();
        dispatch({ type: key === "y" || event.shiftKey ? "redo" : "undo" });
      }}
    >
      <div className="studio-head">
        <div>
          <p className="eyebrow">Studio kapija i ograda</p>
          <h2 id="studio-title" data-split>
            Dizajnirajte <em>svoju kapiju.</em>
          </h2>
        </div>
        <p data-rise>
          Izaberite šta vam treba, isprobajte izgled i pogledajte ga pred svojom kućom. Nude se samo dijelovi koji na
          taj proizvod zaista idu.
        </p>
      </div>
      <div className="studio-grid">
        <div className="studio-stage">
          <Stage
            capture={capture}
            build={build}
            selected={selected}
            view={camera}
            changeView={setView}
            photo={house ? photo : null}
            placement={placement}
            changePlacement={setPlacement}
            ambience={ambience}
            measures={measures || sizing}
            onPick={pick}
            description={summary(design)}
            title={summary(design)}
            corner={
              <>
                {photo && (
                  <span className="chip-group" role="group" aria-label="Pozadina prikaza">
                    <button type="button" className="chip" aria-pressed={!house} onClick={() => setOnHouse(false)}>
                      3D model
                    </button>
                    <button type="button" className="chip" aria-pressed={house} onClick={() => setOnHouse(true)}>
                      Moja kuća
                    </button>
                  </span>
                )}
                <span className="chip-group">
                  <button
                    type="button"
                    className="chip chip-icon"
                    aria-label="Poništite izmjenu"
                    title="Poništite (Ctrl+Z)"
                    disabled={!history.past.length}
                    onClick={() => dispatch({ type: "undo" })}
                  >
                    <Tool name="undo" />
                  </button>
                  <button
                    type="button"
                    className="chip chip-icon"
                    aria-label="Vratite izmjenu"
                    title="Vratite (Ctrl+Y)"
                    disabled={!history.future.length}
                    onClick={() => dispatch({ type: "redo" })}
                  >
                    <Tool name="redo" />
                  </button>
                </span>
              </>
            }
            card={
              selected && !house ? (
                <BarCard
                  build={build}
                  ids={ids}
                  id={selected}
                  onSelect={pick}
                  onChange={(change) => editBar(selected, change)}
                  onReset={() =>
                    edit((current) => {
                      const members = { ...current.members };
                      delete members[selected];
                      return { ...current, members };
                    })
                  }
                />
              ) : null
            }
            tools={
              <>
                {gate && (
                  <button
                    type="button"
                    className="chip chip-strong"
                    onClick={() => {
                      setBarId(null);
                      setView({ ...view, open: open ? 0 : 1, detail: false });
                    }}
                  >
                    {open ? "Zatvorite" : "Otvorite"}
                  </button>
                )}
                {!house && (
                  <>
                    <span className="chip-group" role="group" aria-label="Pogled">
                      {(["front", "angle", "close"] as const).map((key) => (
                        <button
                          key={key}
                          type="button"
                          className="chip"
                          aria-pressed={angle === key}
                          onClick={() => setView({ ...views[key], open: view.open })}
                        >
                          {{ front: "Sprijeda", angle: "Iz ugla", close: "Izbliza" }[key]}
                        </button>
                      ))}
                    </span>
                    <button
                      type="button"
                      className="chip chip-icon"
                      aria-label="Mjere"
                      title="Mjere"
                      aria-pressed={measures}
                      onClick={() => setMeasures(!measures)}
                    >
                      <Tool name="ruler" />
                    </button>
                    <button
                      type="button"
                      className="chip chip-icon"
                      aria-label="Večernje svjetlo"
                      title="Večernje svjetlo"
                      aria-pressed={ambience === "dusk"}
                      onClick={() => setAmbience(ambience === "day" ? "dusk" : "day")}
                    >
                      <Tool name="moon" />
                    </button>
                  </>
                )}
                <span className="chip-group chip-end" role="group" aria-label={house ? "Veličina modela" : "Uvećanje"}>
                  {([-1, 1] as const).map((direction) => (
                    <button
                      key={direction}
                      type="button"
                      className="chip chip-icon"
                      aria-label={direction > 0 ? "Povećajte" : "Smanjite"}
                      onClick={() => {
                        const factor = direction > 0 ? 1.18 : 1 / 1.18;
                        if (house) setPlacement(resizeBy(placement, factor));
                        else setView(zoomBy(view, factor));
                      }}
                    >
                      <Tool name={direction > 0 ? "plus" : "minus"} />
                    </button>
                  ))}
                </span>
              </>
            }
          />
        </div>

        <div className="studio-controls">
          <div
            className="studio-tabs"
            role="tablist"
            aria-label="Koraci dizajna"
            ref={tabList}
            onKeyDown={(event) => {
              const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
              if (!by) return;
              event.preventDefault();
              const index = (tabs.findIndex((item) => item.id === tab) + by + tabs.length) % tabs.length;
              go(tabs[index].id);
              (event.currentTarget.children[index] as HTMLElement).focus();
            }}
          >
            {tabs.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`studio-tab-${item.id}`}
                aria-selected={tab === item.id}
                aria-controls="studio-panel"
                tabIndex={tab === item.id ? 0 : -1}
                onClick={() => go(item.id)}
              >
                <small aria-hidden="true">{i + 1}</small>
                {item.name}
              </button>
            ))}
          </div>

          <div
            className="studio-panel"
            id="studio-panel"
            role="tabpanel"
            aria-labelledby={`studio-tab-${tab}`}
            ref={panel}
          >
            {tab === "basics" && <Basics design={design} edit={edit} onSizing={showSizes} />}
            {tab === "look" && <Look design={design} build={build} edit={edit} />}
            {tab === "details" && (
              <Details design={design} build={build} edit={edit} onPickBar={() => pick(ids[0] ?? null)} />
            )}
            <div hidden={tab !== "house"}>
              <House photo={photo} onPhoto={placePhoto} placement={placement} changePlacement={setPlacement} />
            </div>
            {next && (
              <button type="button" className="button button-outline studio-next" onClick={() => go(next.id)}>
                Dalje: {next.name} <Arrow />
              </button>
            )}
          </div>

          <div className="studio-actions">
            <p className="action-summary">{summary(design)}</p>
            <button type="button" className="button button-iron" onClick={requestQuote}>
              Zatražite ponudu <Arrow />
            </button>
            <button type="button" className="action-icon" onClick={save}>
              <Tool name="save" />
              <span>Sačuvaj sliku</span>
            </button>
            <button type="button" className="action-icon" onClick={() => void share()}>
              <Tool name="link" />
              <span>Kopiraj link</span>
            </button>
            <p className="action-status" role="status">
              {status}
            </p>
            {manualLink && (
              <input className="action-link" readOnly value={manualLink} aria-label="Link na dizajn" onFocus={(event) => event.target.select()} />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
