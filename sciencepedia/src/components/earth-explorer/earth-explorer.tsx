"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Database, Layers, Loader2, Minus, Plus, RefreshCw, Route, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  HideUiButton,
  RestoreUiButton,
  useImmersiveChrome,
  useStageFullscreen,
} from "@/components/immersive/immersive-chrome";
import { SourceNote, StageFrame } from "@/components/immersive/stage-frame";
import { InfoSheet } from "@/components/tools/info-sheet";
import {
  ContextLostGuard,
  StageFullscreenButton,
  StageIconButton,
  StageResetButton,
  WebGLGate,
} from "@/components/tools/shell-kit";
import { findCountry, type CountryShape } from "@/lib/earth-explorer/datasets";
import { getJourney, stepScene, type JourneyId } from "@/lib/earth-explorer/journeys";
import { BASE_SOURCES, getLayer } from "@/lib/earth-explorer/layers";
import { getPlace } from "@/lib/earth-explorer/places";
import {
  COMPARES,
  DEFAULT_SCENES,
  MODES,
  REGIONS,
  type CompareId,
  type ModeId,
  type RegionId,
  type Scene,
} from "@/lib/earth-explorer/scene";
import { cn } from "@/lib/utils";
import { CompareHandle } from "./compare-handle";
import { ControlsPanel, ModePicker } from "./controls-panel";
import { EarthCanvas, type EngineState } from "./earth-canvas";
import type { EarthEngine, FlyTarget } from "./earth-engine";
import { useEarthFormat } from "./format";
import { SceneInfo, SelectionInfo, useSelectionTitle, type Selection } from "./info-panel";
import { JourneyList, JourneyPanel } from "./journey-panel";
import { SearchBox, type SearchHit } from "./search-box";
import { SourcesDialog } from "./sources-dialog";
import { TimelineBar } from "./timeline-bar";
import { GLASS } from "./ui";
import { useApplyScene, useSceneData } from "./use-earth-scene";

type SheetId = "controls" | "journeys" | "info";
type Hover = { lon: number; lat: number } | null;

const IDLE: EngineState = { engine: null, status: "loading", tilesDown: false, retry: () => {} };

/** Tâm nhìn khi mở một chế độ toàn cầu: phần đáng xem nhất của lớp ấy. */
const MODE_CENTRES: Record<ModeId, [lon: number, lat: number] | null> = {
  explore: null,
  dynamic: [130, 8],
  climate: [160, 5],
  ocean: [150, 5],
  satellite: [106, 14],
  time: [40, 30],
};

export function EarthExplorer() {
  const t = useTranslations("earthExplorer");
  const { locale } = useEarthFormat();
  const titleOf = useSelectionTitle();
  const chrome = useImmersiveChrome();
  const { frameRef, isFullscreen, toggleFullscreen } = useStageFullscreen<HTMLElement>();

  const [mode, setMode] = useState<ModeId>("explore");
  const [scenes, setScenes] = useState<Record<ModeId, Scene>>(DEFAULT_SCENES);
  const [journeyAt, setJourneyAt] = useState<{ id: JourneyId; step: number } | null>(null);
  const [journeyScene, setJourneyScene] = useState<Scene | null>(null);
  const [picked, setPicked] = useState<Selection | null>(null);
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [wantCountries, setWantCountries] = useState(false);
  const [split, setSplit] = useState(0.5);
  const [busy, setBusy] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [near, setNear] = useState(false);
  const [globe, setGlobe] = useState<EngineState>(IDLE);
  const { engine } = globe;
  const hover = useRef<(at: Hover) => void>(() => {});

  const journey = getJourney(journeyAt?.id ?? null);
  const step = journey && journeyAt ? journey.steps[journeyAt.step] : null;
  const scene = journeyScene ?? scenes[mode];
  const data = useSceneData(scene, wantCountries);
  const countries = data.countries.data;

  const onScene = useCallback(
    (patch: Partial<Scene>) => {
      if (journeyScene) setJourneyScene({ ...journeyScene, ...patch });
      else setScenes((all) => ({ ...all, [mode]: { ...all[mode], ...patch } }));
    },
    [journeyScene, mode],
  );

  /** Bấm vào đất liền ở chế độ khám phá: đổi toạ độ thành quốc gia khi đã có ranh giới. */
  const selection = useMemo<Selection | null>(() => {
    if (picked?.kind !== "point" || mode !== "explore" || journey || !countries) return picked;
    const country = findCountry(countries, picked.lon, picked.lat);
    return country ? { kind: "country", country, lon: picked.lon, lat: picked.lat } : picked;
  }, [picked, mode, journey, countries]);
  const selectedPlace = selection?.kind === "place" ? selection.place.id : null;
  const selectedCountry = selection?.kind === "country" ? selection.country : null;

  useApplyScene(engine, scene, data, locale, selectedPlace, selectedCountry, split);

  /* ---------------------------------------------------------- camera */

  const flyToSelection = useCallback(
    (target: Selection) => {
      const view = selectionView(target);
      if (view) engine?.flyTo(view);
    },
    [engine],
  );
  const revisitSelection = (target: Selection) => {
    const view = selectionView(target);
    if (view) engine?.revisit(view);
  };

  const viewMode = useCallback(
    (id: ModeId, target: Scene) => {
      const centre = MODE_CENTRES[id];
      if (target.compare) engine?.flyTo(COMPARES[target.compare].view);
      else if (centre) engine?.globeAt(...centre);
      else engine?.home();
    },
    [engine],
  );

  const viewStep = useCallback(() => {
    if (!engine || !step) return;
    if (step.view.type === "globe") engine.globeAt(step.view.lon, step.view.lat);
    else engine.flyTo(step.view);
  }, [engine, step]);
  useEffect(() => viewStep(), [viewStep]);

  /* ---------------------------------------------------------- hành động */

  const changeMode = (next: ModeId) => {
    setMode(next);
    setPicked(null);
    setSheet(null);
    viewMode(next, scenes[next]);
  };
  const goStep = (id: JourneyId, index: number) => {
    const target = getJourney(id)?.steps[index];
    if (!target) return;
    setJourneyAt({ id, step: index });
    setJourneyScene(stepScene(target));
    // Bước có so sánh trước/sau luôn mở với vạch ở giữa.
    setSplit(0.5);
    setPicked(null);
    setSheet(null);
  };
  const exitJourney = () => {
    setJourneyAt(null);
    setJourneyScene(null);
    setPicked(null);
    // Chờ sân khấu về lại đủ chiều cao (di động) rồi mới tính cự ly cho vừa.
    requestAnimationFrame(() => viewMode(mode, scenes[mode]));
  };
  const onCompare = (id: CompareId | null) => {
    onScene({ compare: id });
    setSplit(0.5);
    if (id) engine?.flyTo(COMPARES[id].view);
    else engine?.globeAt(106, 14);
  };
  const onRegion = (region: RegionId) => {
    onScene({ region });
    const { view } = REGIONS[region];
    if (view) engine?.flyTo(view);
    else engine?.globeAt(130, 8);
  };
  const onSearch = (hit: SearchHit) => {
    if (hit.kind === "journey") return goStep(hit.id, 0);
    const next: Selection =
      hit.kind === "place" ? hit : { kind: "country", country: hit.country, lon: hit.country.x, lat: hit.country.y };
    if (journeyScene) {
      setJourneyAt(null);
      setJourneyScene(null);
    }
    // Đáy biển chỉ thấy được khi đã tháo nước; mọi nơi khác xem ở Khám phá.
    const home: ModeId = hit.kind === "place" && hit.place.category === "seafloor" ? "ocean" : "explore";
    setMode(home);
    if (home === "ocean") setScenes((all) => ({ ...all, ocean: { ...DEFAULT_SCENES.ocean } }));
    setPicked(next);
    setSheet(null);
    flyToSelection(next);
  };

  const events = useMemo(
    () => ({
      onPick: ({ id, lon, lat }: { id: string | null; lon: number | null; lat: number | null }) => {
        const quake = id ? data.quakes.find((q) => q.id === id) : undefined;
        const volcano = id ? data.volcanoes.find((v) => v.id === id) : undefined;
        if (quake) setPicked({ kind: "quake", quake });
        else if (volcano) setPicked({ kind: "volcano", volcano });
        else if (lon !== null && lat !== null) {
          if (mode === "explore") setWantCountries(true);
          setPicked({ kind: "point", lon, lat });
        } else setPicked(null);
      },
      onMarker: (id: string) => {
        const place = getPlace(id);
        if (!place) return;
        const next: Selection = { kind: "place", place };
        setPicked(next);
        flyToSelection(next);
      },
      onHover: (at: Hover) => hover.current(at),
      onProgress: (pending: number) => setBusy(pending > 0),
      onSpinStop: () => setSpinning(false),
      onNear: setNear,
    }),
    [data.quakes, data.volcanoes, mode, flyToSelection],
  );

  const reset = () => {
    setPicked(null);
    setSpinning(false);
    if (step) viewStep();
    else viewMode(mode, scene);
  };

  /* ---------------------------------------------------------- liên kết sâu */

  const [linkRead, setLinkRead] = useState(false);
  const opened = useRef(false);
  useEffect(() => {
    if (!engine || opened.current) return;
    opened.current = true;
    const query = new URLSearchParams(window.location.search);
    const wanted = query.get("mode") as ModeId | null;
    const linked = getJourney(query.get("journey"));
    const place = getPlace(query.get("place"));
    if (linked) {
      const index = Math.min(linked.steps.length, Math.max(1, Number(query.get("step")) || 1)) - 1;
      setJourneyAt({ id: linked.id, step: index });
      setJourneyScene(stepScene(linked.steps[index]));
    } else {
      const start = wanted && MODES.includes(wanted) ? wanted : "explore";
      if (start !== "explore") {
        setMode(start);
        if (!place) viewMode(start, DEFAULT_SCENES[start]);
      }
      if (place) {
        setPicked({ kind: "place", place });
        flyToSelection({ kind: "place", place });
      } else if (start === "explore") {
        setSpinning(engine.setSpin(true));
      }
    }
    setLinkRead(true);
  }, [engine, flyToSelection, viewMode]);

  useEffect(() => {
    if (!linkRead) return;
    const query = new URLSearchParams();
    if (journeyAt) {
      query.set("journey", journeyAt.id);
      query.set("step", String(journeyAt.step + 1));
    } else {
      if (mode !== "explore") query.set("mode", mode);
      if (selectedPlace) query.set("place", selectedPlace);
    }
    const search = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  }, [linkRead, mode, journeyAt, selectedPlace]);

  /* ---------------------------------------------------------- dựng */

  const controls = (
    <ControlsPanel
      mode={mode}
      scene={scene}
      onScene={onScene}
      onCompare={onCompare}
      onRegion={onRegion}
      shownQuakes={data.quakes.length}
      shownVolcanoes={data.volcanoes.length}
      near={near}
    />
  );
  const hasSceneInfo = Boolean(
    scene.layer || scene.compare || scene.seafloor || scene.quakes || scene.plates || scene.volcanoes !== "off",
  );
  const sceneInfo = hasSceneInfo ? <SceneInfo scene={scene} data={data} /> : <ExploreIntro onStart={(id) => goStep(id, 0)} />;
  const selectionTitle = selection ? titleOf(selection) : null;
  const selectionBody = selection && (
    <SelectionInfo
      selection={selection}
      engine={engine}
      gistemp={data.gistemp.data}
      gistempYear={scene.layer === "gistemp" ? (scene.year ?? 2025) : null}
      onFly={() => revisitSelection(selection)}
      onJourney={journey ? undefined : goStep}
    />
  );
  const timeline = !scene.compare && (
    <TimelineBar layer={data.layer} scene={scene} onScene={onScene} className="pointer-events-auto mx-auto w-full max-w-xl" />
  );

  return (
    <StageFrame
      ref={frameRef}
      as="section"
      aria-label={t("title")}
      isFullscreen={isFullscreen}
      data-chrome-hidden={chrome.hidden || undefined}
      className="bg-stage-abyss text-white"
    >
      <WebGLGate
        unsupportedLabel={t("globe.unsupported")}
        fallbackClassName="grid h-full place-items-center px-6 text-center text-sm text-white/80"
      >
        <ContextLostGuard className={cn("absolute inset-0", journey && !selection && "max-lg:h-1/2")}>
          <EarthCanvas events={events} onState={setGlobe} />
        </ContextLostGuard>
      </WebGLGate>

      {scene.compare && (
        // Cùng khung với quả cầu: tấm hành trình trên di động không được che nút kéo.
        <div className={cn("pointer-events-none absolute inset-0", journey && !selection && "max-lg:h-1/2")}>
          <CompareHandle id={scene.compare} split={split} onSplit={setSplit} />
        </div>
      )}

      <GlobeStatus state={globe} busy={busy} failed={globe.tilesDown ? [...data.failed, globe] : data.failed} />

      {/* ---------------------------------------------- hàng trên */}
      <header data-chrome className="pointer-events-none absolute inset-x-0 top-0 z-panel flex flex-col gap-2 p-3">
        <div className="flex items-center gap-2 lg:gap-4">
          <h1 className="sr-only">{t("title")}</h1>
          <p
            aria-hidden
            className="hidden font-display text-lg font-bold whitespace-nowrap text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)] sm:block"
          >
            {t("title")}
          </p>
          <SearchBox
            countries={countries}
            onWake={() => setWantCountries(true)}
            onPick={onSearch}
            className="pointer-events-auto min-w-0 flex-1 lg:mx-auto lg:max-w-sm"
          />
          <StageIconButton
            label={t("sources.button")}
            onClick={() => setSourcesOpen(true)}
            className="pointer-events-auto bg-stage-panel/75 hover:bg-stage-panel"
          >
            <Database className="size-4" aria-hidden />
          </StageIconButton>
        </div>
        {!journey && (
          <ModePicker
            mode={mode}
            onChange={changeMode}
            className="pointer-events-auto -mx-3 scrollbar-none flex gap-1.5 overflow-x-auto px-3 lg:hidden"
            buttonClassName="rounded-full bg-stage-panel/80 whitespace-nowrap backdrop-blur-glass-xl"
          />
        )}
      </header>

      {/* ---------------------------------------------- cột trái (desktop) */}
      <aside
        data-chrome
        aria-label={t("controls.label")}
        className={cn(
          GLASS,
          "absolute top-16 left-3 z-panel hidden max-h-[calc(100%-7.5rem)] w-72 flex-col overflow-hidden lg:flex",
          journey && !selection && !hasSceneInfo && "lg:hidden",
        )}
      >
        {journey ? (
          selectionTitle ? (
            <PanelBody title={selectionTitle.title} onClose={() => setPicked(null)}>
              {selectionBody}
            </PanelBody>
          ) : (
            hasSceneInfo && <div className="min-h-0 flex-1 overflow-y-auto p-4">{sceneInfo}</div>
          )
        ) : (
          <>
            <ModePicker mode={mode} onChange={changeMode} className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-white/10 p-3" />
            <div className="min-h-0 flex-1 overflow-y-auto p-3">{controls}</div>
          </>
        )}
      </aside>

      {/* ---------------------------------------------- cột phải (desktop) */}
      <aside
        data-chrome
        aria-label={t("info.label")}
        className={cn(
          GLASS,
          "absolute top-16 right-3 z-panel hidden max-h-[calc(100%-9.5rem)] w-80 flex-col overflow-hidden lg:flex",
        )}
      >
        {journey && journeyAt ? (
          <JourneyPanel
            journey={journey}
            index={journeyAt.step}
            onIndex={(index) => goStep(journey.id, index)}
            onReplay={viewStep}
            onExit={exitJourney}
          />
        ) : selectionTitle ? (
          <PanelBody title={selectionTitle.title} onClose={() => setPicked(null)}>
            {selectionBody}
          </PanelBody>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{sceneInfo}</div>
        )}
      </aside>

      {/* ---------------------------------------------- điều khiển camera */}
      <div
        data-chrome
        role="group"
        aria-label={t("camera.label")}
        className={cn(
          "absolute right-3 z-stage flex flex-col gap-1.5 [&_button]:bg-stage-panel/75 [&_button:hover]:bg-stage-panel [&_button[aria-pressed=true]]:bg-white/35 max-lg:top-32 lg:bottom-9 lg:flex-row",
          journey && "max-lg:top-20",
        )}
      >
        <StageIconButton label={t("camera.zoomIn")} onClick={() => engine?.zoom(0.55)} disabled={!engine}>
          <Plus className="size-4" aria-hidden />
        </StageIconButton>
        <StageIconButton label={t("camera.zoomOut")} onClick={() => engine?.zoom(1.8)} disabled={!engine}>
          <Minus className="size-4" aria-hidden />
        </StageIconButton>
        <StageResetButton onReset={reset} />
        <StageIconButton
          label={t("camera.spin")}
          aria-pressed={spinning}
          disabled={!engine}
          onClick={() => setSpinning(engine?.setSpin(!spinning) ?? false)}
          className="max-lg:hidden"
        >
          <RefreshCw className="size-4" aria-hidden />
        </StageIconButton>
        <StageFullscreenButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
        <HideUiButton
          onHide={chrome.hide}
          iconOnly
          className="border border-white/15 bg-white/10 backdrop-blur-glass max-lg:hidden lg:size-10 lg:min-w-10"
        />
      </div>

      {/* ---------------------------------------------- đáy */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-3 bottom-2 z-stage flex flex-col gap-2 lg:right-[21.5rem] lg:left-[19.5rem]",
        )}
      >
        <div data-chrome className="flex flex-col gap-2">
          {!(journey && sheet === null && !selection) && timeline && <div className="max-lg:hidden">{timeline}</div>}
          {journey && !selection && <div className="max-lg:hidden">{timeline}</div>}
          {!journey && !selection && <div className="lg:hidden">{timeline}</div>}
          {!journey && !selection && (
            <div className="pointer-events-auto flex justify-center gap-2 lg:hidden">
              {(
                [
                  ["controls", Layers],
                  ["info", Database],
                  ["journeys", Route],
                ] as const
              )
                .filter(([id]) => id !== "info" || hasSceneInfo)
                .map(([id, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    aria-expanded={sheet === id}
                    onClick={() => setSheet(id)}
                    className="flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-stage-panel/85 px-4 text-xs font-semibold backdrop-blur-glass-xl focus-visible:outline-2 focus-visible:outline-white/70"
                  >
                    <Icon className="size-4" aria-hidden />
                    {t(`sheets.${id}`)}
                  </button>
                ))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-0.5">
          <Attribution scene={scene} layerId={data.layer?.id ?? null} />
          <Readout engine={engine} subscribe={hover} />
        </div>
      </div>

      {/* ---------------------------------------------- bảng trượt (di động) */}
      {journey && journeyAt && !selection && (
        <div data-chrome className="absolute inset-x-0 bottom-0 z-stage-sheet flex h-[52%] flex-col rounded-t-3xl border-t border-white/10 bg-stage-panel/90 backdrop-blur-glass-xl lg:hidden">
          {timeline && <div className="px-3 pt-3">{timeline}</div>}
          <JourneyPanel
            journey={journey}
            index={journeyAt.step}
            onIndex={(index) => goStep(journey.id, index)}
            onReplay={viewStep}
            onExit={exitJourney}
            legend={hasSceneInfo ? sceneInfo : undefined}
          />
        </div>
      )}
      {sheet && !selection && !journey && (
        <div
          data-chrome
          role="dialog"
          aria-label={t(`sheets.${sheet}`)}
          className="absolute inset-x-0 bottom-0 z-stage-sheet flex max-h-[62%] flex-col rounded-t-3xl border-t border-white/10 bg-stage-panel/95 backdrop-blur-glass-xl lg:hidden"
        >
          <PanelBody title={t(`sheets.${sheet}`)} onClose={() => setSheet(null)}>
            {sheet === "controls" ? controls : sheet === "info" ? sceneInfo : <JourneyList onStart={(id) => goStep(id, 0)} />}
          </PanelBody>
        </div>
      )}
      <InfoSheet
        open={Boolean(selection)}
        onClose={() => setPicked(null)}
        title={selectionTitle?.title}
        peekFact={selectionTitle?.fact}
        expandLabel={t("info.expand")}
        collapseLabel={t("info.collapse")}
        resetKey={selectionTitle?.title}
        dataChrome
      >
        {selectionBody}
      </InfoSheet>

      {chrome.hidden && <RestoreUiButton onShow={chrome.show} />}
      <SourcesDialog open={sourcesOpen} onOpenChange={setSourcesOpen} />
    </StageFrame>
  );
}

/** Góc nhìn của thứ đang chọn; điểm bấm bất kỳ thì không có. */
function selectionView(target: Selection): FlyTarget | null {
  switch (target.kind) {
    case "place":
      return target.place;
    case "country":
      return countryView(target.country);
    case "quake":
      return { ...target.quake, range: 900_000 };
    case "volcano":
      return {
        lon: target.volcano.lon,
        lat: target.volcano.lat,
        height: Math.max(0, target.volcano.elevation ?? 0),
        range: 28_000,
        pitch: -25,
      };
    default:
      return null;
  }
}

/** Khung nhìn vừa trọn vùng lãnh thổ lớn nhất của nước đó. */
function countryView(country: CountryShape): { lon: number; lat: number; range: number } {
  const main = country.r.reduce((a, b) => (b.length > a.length ? b : a), country.r[0]);
  let [south, north, west, east] = [90, -90, 180, -180];
  for (let i = 0; i < main.length; i += 2) {
    west = Math.min(west, main[i]);
    east = Math.max(east, main[i]);
    south = Math.min(south, main[i + 1]);
    north = Math.max(north, main[i + 1]);
  }
  // Vắt qua kinh tuyến 180° hoặc ôm cực: tâm hộp vô nghĩa, dùng điểm đặt nhãn.
  const wraps = east - west > 180;
  const lat = wraps ? country.y : (south + north) / 2;
  const width = (east - west) * Math.cos((lat * Math.PI) / 180);
  return {
    lon: wraps ? country.x : (west + east) / 2,
    lat,
    range: Math.max(120_000, Math.min(1.4e7, Math.max(width, north - south) * 111_000 * 2.1)),
  };
}

function PanelBody({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("common");
  return (
    <>
      <div className="flex shrink-0 items-start justify-between gap-2 px-4 pt-3">
        <h2 className="font-display text-lg leading-snug font-bold">{title}</h2>
        <StageIconButton label={t("close")} onClick={onClose} className="-mt-1 -mr-1.5 border-transparent bg-transparent">
          <X className="size-4" aria-hidden />
        </StageIconButton>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">{children}</div>
    </>
  );
}

function ExploreIntro({ onStart }: { onStart: (id: JourneyId) => void }) {
  const t = useTranslations("earthExplorer");
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg leading-snug font-bold">{t("journey.title")}</h2>
        <p className="mt-1 text-xs leading-relaxed text-white/75">{t("journey.intro")}</p>
      </div>
      <JourneyList onStart={onStart} />
      <div className="border-t border-white/10 pt-3">
        <p className="text-meta font-semibold text-white/70">{t("related.title")}</p>
        <ul className="mt-1 text-xs">
          <li>
            <Link
              href="/earth-live"
              className="flex min-h-11 items-center text-white/85 underline decoration-white/30 underline-offset-2 hover:text-white lg:min-h-8"
            >
              {t("related.live")}
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}

function GlobeStatus({
  state,
  busy,
  failed,
}: {
  state: EngineState;
  busy: boolean;
  failed: { retry: () => void }[];
}) {
  const t = useTranslations("earthExplorer.globe");
  if (state.status === "error") {
    return (
      <div role="alert" className="absolute inset-0 z-panel grid place-items-center bg-stage-abyss/80 px-6 text-center">
        <div className="max-w-sm">
          <p className="text-sm font-semibold">{t("error")}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-white/75">{t("errorHint")}</p>
          <Button type="button" variant="stage" className="mt-4" onClick={state.retry}>
            {t("retry")}
          </Button>
        </div>
      </div>
    );
  }
  if (state.status === "loading") {
    return (
      <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
        <span className="flex items-center gap-2 rounded-full bg-black/55 px-4 py-2 text-xs text-white/85">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t("loading")}
        </span>
      </div>
    );
  }
  if (failed.length > 0) {
    return (
      <div role="alert" className="absolute top-32 left-1/2 z-panel flex w-max max-w-[90%] -translate-x-1/2 items-center gap-3 rounded-full border border-amber-300/40 bg-stage-panel/90 px-4 py-1 text-xs lg:top-16">
        {t("dataError")}
        <button
          type="button"
          onClick={() => failed.forEach((item) => item.retry())}
          className="min-h-11 font-semibold text-stage-accent lg:min-h-9"
        >
          {t("retry")}
        </button>
      </div>
    );
  }
  return (
    <p
      role="status"
      className={cn(
        "pointer-events-none absolute top-32 left-3 z-stage flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-xs text-white/80 transition-opacity delay-500 lg:top-auto lg:bottom-9 lg:left-1/2 lg:-translate-x-1/2",
        busy ? "opacity-100" : "opacity-0 delay-0",
      )}
    >
      {busy && (
        <>
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          {t("tiles")}
        </>
      )}
    </p>
  );
}

/** Ghi công luôn thấy, kể cả khi ẩn giao diện. */
function Attribution({ scene, layerId }: { scene: Scene; layerId: Parameters<typeof getLayer>[0] | null }) {
  const t = useTranslations("earthExplorer");
  const [, terrain, quakes, volcanoes, plates, borders] = BASE_SOURCES;
  const shown = scene.compare ? COMPARES[scene.compare].layer : layerId;
  const names = [
    ...(shown ? [`${getLayer(shown).source.name} (${getLayer(shown).source.publisher})`] : ["NASA Blue Marble, Landsat · GIBS", "Copernicus Sentinel-2"]),
    `Terrain Tiles (${terrain.publisher.split(" — ")[0]})`,
    ...(scene.quakes ? [quakes.publisher] : []),
    ...(scene.volcanoes !== "off" ? [volcanoes.publisher.replace("National Centers for Environmental Information", "NCEI")] : []),
    ...(scene.plates ? [plates.name.split(" — ")[0]] : []),
    ...(scene.borders ? [borders.publisher] : []),
  ];
  return (
    <SourceNote variant="overlay" className="min-w-0 rounded-md bg-black/45 px-2 py-0.5 text-xs text-white/85">
      {t("sources.line", { names: names.join(" · ") })}
      {scene.exaggeration > 1 && ` · ${t("seafloor.badge", { factor: scene.exaggeration })}`}
    </SourceNote>
  );
}

/** Toạ độ và độ cao dưới con trỏ; tự giữ state để cả trang không vẽ lại theo chuột. */
function Readout({
  engine,
  subscribe,
}: {
  engine: EarthEngine | null;
  subscribe: RefObject<(at: Hover) => void>;
}) {
  const { coords, num } = useEarthFormat();
  const [at, setAt] = useState<Hover>(null);
  const [metres, setMetres] = useState<number | null>(null);
  useEffect(() => {
    subscribe.current = setAt;
    return () => {
      subscribe.current = () => {};
    };
  }, [subscribe]);
  useEffect(() => {
    if (!at || !engine) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      engine.elevation.at(at.lon, at.lat, 7).then(
        (value) => !stale && setMetres(Number.isFinite(value) ? value : null),
        () => {},
      );
    }, 120);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [at, engine]);
  if (!at) return null;
  return (
    <p aria-hidden className="hidden rounded-md bg-black/45 px-2 py-0.5 text-meta text-white/85 tabular-nums lg:block">
      {coords(at.lon, at.lat, 1)}
      {metres !== null && ` · ≈ ${num(Math.round(metres / 10) * 10)} m`}
    </p>
  );
}
