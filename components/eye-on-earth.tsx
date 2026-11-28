"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import {
  fetchEarthquakes,
  fetchIssPosition,
  fetchUpcomingLaunches,
  formatCountdown,
  formatDateTime,
  formatUtcTime,
  latLonToVector3,
  type Earthquake,
  type IssPosition,
  type Launch,
} from "@/lib/live-earth";

const EARTH_RADIUS = 2.2;
const ISS_RADIUS = EARTH_RADIUS * 1.09;
const QUAKE_RADIUS = EARTH_RADIUS * 1.012;
const MAX_RENDERED_QUAKES = 300;

type LayerState<T> = {
  status: "loading" | "ready" | "error";
  data: T | null;
  updatedAt: number | null;
  error: string | null;
};

function loadingState<T>(): LayerState<T> {
  return { status: "loading", data: null, updatedAt: null, error: null };
}

function createProceduralEarthTexture() {
  const width = 256;
  const height = 128;
  const data = new Uint8Array(width * height * 4);
  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    for (let x = 0; x < width; x++) {
      const lon = (x / width - 0.5) * Math.PI * 2;
      const i = (y * width + x) * 4;
      const broad =
        Math.sin(lon * 2.1 + Math.sin(lat * 3.2)) * Math.cos(lat * 2.8) +
        Math.sin(lon * 4.4 - lat * 3.1) * 0.43 +
        Math.cos(lon * 7.1 + lat * 5.2) * 0.2;
      const detail = (hash(x >> 1, y >> 1) - 0.5) * 0.22 + (hash(x, y) - 0.5) * 0.12;
      let r = 0.02;
      let g = 0.16;
      let b = 0.48;
      if (Math.abs(lat) > 1.22) {
        r = 0.78;
        g = 0.84;
        b = 0.88;
      } else if (broad + detail > 0.23) {
        const green = Math.sin(lat * 8 + lon * 2) + detail;
        r = green > 0.75 ? 0.65 : 0.32 + detail;
        g = green > 0.75 ? 0.58 : 0.39 + detail;
        b = green > 0.75 ? 0.31 : 0.19 + detail;
      } else {
        const ocean = 0.78 + detail;
        r = 0.025 * ocean;
        g = 0.16 * ocean;
        b = 0.48 * ocean;
      }
      data[i] = Math.max(0, Math.min(255, Math.round(r * 255)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function quakeColor(magnitude: number) {
  if (magnitude >= 6) return "#f87171";
  if (magnitude >= 4.5) return "#fb923c";
  if (magnitude >= 3) return "#facc15";
  return "#7dd3fc";
}

function quakeMarkerRadius(magnitude: number) {
  return Math.min(0.075, 0.018 + Math.max(0, magnitude - 2) * 0.008);
}

function EarthGlobe({
  iss,
  issTrail,
  quakes,
  selectedQuakeId,
  onSelectQuake,
  reducedMotion,
}: {
  iss: IssPosition | null;
  issTrail: IssPosition[];
  quakes: Earthquake[];
  selectedQuakeId: string | null;
  onSelectQuake: (quake: Earthquake) => void;
  reducedMotion: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const proceduralTexture = useMemo(() => createProceduralEarthTexture(), []);
  const [sourcedTexture, setSourcedTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      "/textures/2k_earth_daymap.jpg",
      (texture) => {
        if (!active) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        setSourcedTexture(texture);
      },
      undefined,
      () => {
        // The procedural texture remains in place if the hosted map fails.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useFrame((_, delta) => {
    if (!group.current || reducedMotion) return;
    group.current.rotation.y += delta * 0.035;
  });

  const issPosition = iss
    ? latLonToVector3(iss.latitude, iss.longitude, ISS_RADIUS)
    : null;
  const trailPoints = issTrail.map((point) =>
    latLonToVector3(point.latitude, point.longitude, ISS_RADIUS),
  );
  const visibleQuakes = quakes.slice(0, MAX_RENDERED_QUAKES);

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 3, 5]} intensity={2.1} />
      <pointLight position={[-4, -2, -3]} intensity={0.35} color="#83b8ff" />
      <Stars
        radius={80}
        depth={45}
        count={1700}
        factor={3}
        saturation={0}
        fade
        speed={reducedMotion ? 0 : 0.35}
      />
      <group ref={group}>
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
          <meshStandardMaterial
            map={sourcedTexture ?? proceduralTexture}
            roughness={0.94}
            metalness={0}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS * 1.075, 48, 48]} />
          <meshBasicMaterial
            color="#4b9cff"
            side={THREE.BackSide}
            transparent
            opacity={0.16}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {trailPoints.length > 1 && (
          <Line
            points={trailPoints}
            color="#8fe0c1"
            lineWidth={1.4}
            transparent
            opacity={0.65}
          />
        )}
        {iss && issPosition && (
          <group position={issPosition}>
            <mesh>
              <sphereGeometry args={[0.045, 18, 18]} />
              <meshBasicMaterial color="#d9fff0" />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.115, 18, 18]} />
              <meshBasicMaterial
                color="#8fe0c1"
                transparent
                opacity={0.24}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
            <Html position={[0, 0.18, 0]} center distanceFactor={7}>
              <span className="earth-iss-chip">
                ISS · {iss.latitude.toFixed(1)}°, {iss.longitude.toFixed(1)}°
              </span>
            </Html>
          </group>
        )}

        {visibleQuakes.map((quake) => {
          const selected = quake.id === selectedQuakeId;
          return (
            <mesh
              key={quake.id}
              position={latLonToVector3(quake.latitude, quake.longitude, QUAKE_RADIUS)}
              scale={selected ? 1.8 : 1}
              onClick={(event) => {
                event.stopPropagation();
                onSelectQuake(quake);
              }}
              onPointerOver={(event) => {
                event.stopPropagation();
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                document.body.style.cursor = "auto";
              }}
            >
              <sphereGeometry args={[quakeMarkerRadius(quake.magnitude), 12, 12]} />
              <meshBasicMaterial color={quakeColor(quake.magnitude)} />
            </mesh>
          );
        })}
      </group>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.07}
        enablePan={false}
        minDistance={3.2}
        maxDistance={9}
      />
    </>
  );
}

function LayerStatus({ state }: { state: LayerState<unknown> }) {
  return (
    <div className="earth-layer-meta">
      <span className={`earth-status earth-status-${state.status}`}>
        {state.status === "ready" ? "LIVE" : state.status === "loading" ? "LOADING" : "UNAVAILABLE"}
      </span>
      <span>{state.updatedAt ? `Updated ${formatUtcTime(state.updatedAt)}` : "Not updated yet"}</span>
    </div>
  );
}

function LayerError({ state }: { state: LayerState<unknown> }) {
  if (state.status !== "error") return null;
  return (
    <p className="earth-layer-error">
      {state.data ? "Feed failed; showing the last good data." : "This feed is unavailable right now. The other layers still work."}
    </p>
  );
}

export function EyeOnEarth() {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [issState, setIssState] = useState<LayerState<IssPosition>>(loadingState);
  const [issTrail, setIssTrail] = useState<IssPosition[]>([]);
  const [quakeState, setQuakeState] = useState<LayerState<Earthquake[]>>(loadingState);
  const [launchState, setLaunchState] = useState<LayerState<Launch[]>>(loadingState);
  const [selectedQuake, setSelectedQuake] = useState<Earthquake | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    const frame = requestAnimationFrame(update);
    query.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      query.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchIssPosition();
        if (!active) return;
        setIssState({ status: "ready", data, updatedAt: Date.now(), error: null });
        setIssTrail((previous) => [...previous, data].slice(-18));
      } catch {
        if (!active) return;
        setIssState((previous) => ({
          status: "error",
          data: previous.data,
          updatedAt: previous.updatedAt,
          error: "ISS feed unavailable",
        }));
      }
    };
    void load();
    const interval = setInterval(() => void load(), 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchEarthquakes();
        if (!active) return;
        setQuakeState({ status: "ready", data, updatedAt: Date.now(), error: null });
      } catch {
        if (!active) return;
        setQuakeState((previous) => ({
          status: "error",
          data: previous.data,
          updatedAt: previous.updatedAt,
          error: "Earthquake feed unavailable",
        }));
      }
    };
    void load();
    const interval = setInterval(() => void load(), 5 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchUpcomingLaunches(8);
        if (!active) return;
        setLaunchState({ status: "ready", data, updatedAt: Date.now(), error: null });
      } catch {
        if (!active) return;
        setLaunchState((previous) => ({
          status: "error",
          data: previous.data,
          updatedAt: previous.updatedAt,
          error: "Launch feed unavailable",
        }));
      }
    };
    void load();
    const interval = setInterval(() => void load(), 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const quakes = quakeState.data ?? [];
  const launches = launchState.data ?? [];
  const nextLaunch = launches[0] ?? null;
  const strongestQuake = quakes[0] ?? null;

  return (
    <div className="earth-layout">
      <div className="earth-stage-wrap">
        <div className="earth-stage" aria-label="Interactive 3D Earth with live ISS and earthquake markers">
          <Canvas
            fallback={
              <div className="earth-fallback" role="status">
                3D graphics are not available in this browser. The live data panels still work.
              </div>
            }
            camera={{ position: [0, 1.35, 6.4], fov: 42 }}
            dpr={[1, 1.75]}
            gl={{ antialias: true, alpha: false }}
            onCreated={({ gl }) => {
              gl.setClearColor("#070a15");
            }}
          >
            <EarthGlobe
              iss={issState.data}
              issTrail={issTrail}
              quakes={quakes}
              selectedQuakeId={selectedQuake?.id ?? null}
              onSelectQuake={setSelectedQuake}
              reducedMotion={reducedMotion}
            />
          </Canvas>
          <div className="earth-stage-hint">Drag to rotate · Scroll to zoom · Click a quake marker</div>
        </div>
        <p className="earth-disclaimer">
          Live educational view: the ISS marker altitude is exaggerated so it stays visible, earthquake markers are sized by magnitude, and launch times can change. If the USGS feed contains more than {MAX_RENDERED_QUAKES} events, the globe shows the strongest {MAX_RENDERED_QUAKES} while the count uses the full feed.
        </p>
      </div>

      <aside className="earth-panel" aria-label="Live Earth data">
        <div className="earth-summary-grid">
          <div>
            <strong>{quakeState.data ? quakes.length : "—"}</strong>
            <span>quakes in 24 h</span>
          </div>
          <div>
            <strong>{nextLaunch ? formatCountdown(nextLaunch.net, now) : "—"}</strong>
            <span>next launch</span>
          </div>
          <div>
            <strong>{issState.data ? `${Math.round(issState.data.velocityKmh).toLocaleString()} km/h` : "—"}</strong>
            <span>ISS velocity</span>
          </div>
        </div>

        <section className="earth-card" aria-labelledby="earth-iss-heading">
          <div className="earth-card-heading">
            <div>
              <p className="eyebrow">ORBIT</p>
              <h3 id="earth-iss-heading">International Space Station</h3>
            </div>
            <LayerStatus state={issState} />
          </div>
          <LayerError state={issState} />
          {issState.data ? (
            <dl className="earth-facts">
              <div><dt>Latitude</dt><dd>{issState.data.latitude.toFixed(2)}°</dd></div>
              <div><dt>Longitude</dt><dd>{issState.data.longitude.toFixed(2)}°</dd></div>
              <div><dt>Altitude</dt><dd>{Math.round(issState.data.altitudeKm)} km</dd></div>
              <div><dt>Velocity</dt><dd>{Math.round(issState.data.velocityKmh).toLocaleString()} km/h</dd></div>
              {issState.data.visibility && <div><dt>Visibility</dt><dd>{issState.data.visibility}</dd></div>}
            </dl>
          ) : (
            <p className="earth-muted">Waiting for the next ISS position…</p>
          )}
        </section>

        <section className="earth-card" aria-labelledby="earth-quakes-heading">
          <div className="earth-card-heading">
            <div>
              <p className="eyebrow">SEISMIC</p>
              <h3 id="earth-quakes-heading">Earthquakes, last 24 h</h3>
            </div>
            <LayerStatus state={quakeState} />
          </div>
          <LayerError state={quakeState} />
          {quakeState.data ? (
            <>
              <p className="earth-muted">
                {quakes.length} quakes in 24 h{strongestQuake ? ` · strongest M${strongestQuake.magnitude.toFixed(1)}` : ""}. Click a marker or choose from the strongest events.
              </p>
              <div className="earth-quake-list">
                {quakes.slice(0, 5).map((quake) => (
                  <button
                    type="button"
                    key={quake.id}
                    className={selectedQuake?.id === quake.id ? "is-selected" : undefined}
                    onClick={() => setSelectedQuake(quake)}
                  >
                    <span>M{quake.magnitude.toFixed(1)}</span>
                    <strong>{quake.place}</strong>
                  </button>
                ))}
              </div>
              {selectedQuake && (
                <div className="earth-selected-quake">
                  <p className="eyebrow">SELECTED QUAKE</p>
                  <h4>M{selectedQuake.magnitude.toFixed(1)} — {selectedQuake.place}</h4>
                  <p>{formatDateTime(selectedQuake.time)} · {selectedQuake.latitude.toFixed(2)}°, {selectedQuake.longitude.toFixed(2)}°{selectedQuake.depthKm !== null ? ` · depth ${Math.round(selectedQuake.depthKm)} km` : ""}</p>
                  {selectedQuake.url && <a href={selectedQuake.url} target="_blank" rel="noopener noreferrer">USGS event page ↗</a>}
                </div>
              )}
            </>
          ) : (
            <p className="earth-muted">Loading the USGS feed…</p>
          )}
        </section>

        <section className="earth-card" aria-labelledby="earth-launches-heading">
          <div className="earth-card-heading">
            <div>
              <p className="eyebrow">LAUNCHES</p>
              <h3 id="earth-launches-heading">Upcoming launches</h3>
            </div>
            <LayerStatus state={launchState} />
          </div>
          <LayerError state={launchState} />
          {launchState.data ? (
            <ol className="earth-launch-list">
              {launches.map((launch) => (
                <li key={launch.id}>
                  <div>
                    <strong>{launch.name}</strong>
                    <span>{launch.provider} · {launch.pad}, {launch.location}</span>
                  </div>
                  <em>{formatCountdown(launch.net, now)}</em>
                </li>
              ))}
            </ol>
          ) : (
            <p className="earth-muted">Loading upcoming launches…</p>
          )}
        </section>
      </aside>
    </div>
  );
}
