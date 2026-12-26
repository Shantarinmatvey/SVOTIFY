import {
  startTransition,
  memo,
  useMemo,
  useCallback,
  useState,
  useRef,
  useEffect,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  RefreshCw,
  Play,
  Pause,
  Disc3,
  Fish,
  ExternalLink,
  X,
} from "lucide-react";
import "@fontsource-variable/manrope";

import "./style.css";
import { Player, QueueIcon } from "./Player";
import { catalog, collections, playable } from "./collection";
import { score, url, thumbnail, type Track } from "./data";
const themes = ["СВО ремиксы", "Рыбалка ремиксы"];
const pools = [
  catalog,
  ...collections.map(([, tracks]) =>
    tracks.map(([id, title]) => ({ id, title })),
  ),
].map((list) => list.filter(playable));
const phone = matchMedia(
  "(max-width: 900px) and (min-height: 561px), (max-width: 900px) and (orientation: portrait)",
);
const groups = collections.map(
  ([, tracks]) => new Set(tracks.map(([id]) => id)),
);
const ordered = [...catalog].sort(
  (a, b) => Number(playable(b)) - Number(playable(a)),
);
const TrackCard = memo(function TrackCard({
  t,
  selected,
  playing,
  select,
  priority,
}: {
  t: Track;
  selected: boolean;
  playing: boolean;
  select: (track: Track) => void;
  priority: boolean;
}) {
  const cover = (
    <>
      <Disc3 />
      <img
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        src={thumbnail(t.id)}
        alt=""
        onError={(e) => (e.currentTarget.hidden = true)}
      />
      {!playable(t) ? (
        <ExternalLink />
      ) : selected && playing ? (
        <Pause fill="currentColor" />
      ) : (
        <Play fill="currentColor" />
      )}
    </>
  );
  return (
    <article className={selected ? "current" : ""}>
      {playable(t) ? (
        <button
          className="cover"
          aria-label={(playing && selected ? "Пауза " : "Слушать ") + t.title}
          onClick={() => select(t)}
        >
          {cover}
        </button>
      ) : (
        <a
          className="cover"
          href={url(t.id)}
          target="_blank"
          rel="noreferrer"
          aria-label={"На YouTube " + t.title}
        >
          {cover}
        </a>
      )}
      <div className="info">
        <strong title={t.title}>{t.title}</strong>
        <a href={url(t.id)} target="_blank" rel="noreferrer">
          {playable(t) ? "YouTube" : "Только YouTube"}
          <ExternalLink />
        </a>
      </div>
    </article>
  );
});
function TrackGrid({
  items,
  choose,
  toggleCurrent,
  id,
  playing,
}: {
  items: Track[];
  choose: (t: Track) => void;
  toggleCurrent: () => void;
  id: string;
  playing: boolean;
}) {
  // Only stagger the DOM work. Playback and search always use the full catalog.
  const [limit, setLimit] = useState(16);
  useEffect(() => {
    if (limit >= items.length) return;
    const frame = requestAnimationFrame(() =>
      startTransition(() => setLimit(limit + 12)),
    );
    return () => cancelAnimationFrame(frame);
  }, [limit, items.length]);
  return (
    <div className="cards">
      {items.slice(0, limit).map((t, i) => (
        <TrackCard
          key={t.id}
          t={t}
          selected={id === t.id}
          playing={playing && id === t.id}
          priority={i < 2}
          select={id === t.id ? toggleCurrent : choose}
        />
      ))}
    </div>
  );
}
function App() {
  const [mobile, setMobile] = useState(phone.matches);
  useEffect(() => {
    const resize = () => setMobile(phone.matches);
    phone.addEventListener("change", resize);
    return () => phone.removeEventListener("change", resize);
  }, []);
  const [q, query] = useState(""),
    [group, filter] = useState(0),
    [showQueue, show] = useState(false);
  const [queue, enqueue] = useState<Track[]>([]),
    [base, original] = useState<Track[]>([]),
    [id, current] = useState("");
  const [station, setStation] = useState<number | null>(null),
    [playing, setPlaying] = useState(false),
    [shuffle, mix] = useState(false),
    [repeat, cycle] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    playButton = useRef<HTMLButtonElement>(null),
    main = useRef<HTMLElement>(null);
  const active = catalog.find((t) => t.id === id);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement !== input.current) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const wave = station === 0;

  const recent = useRef<string[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("svotify.recent") || "[]");
      if (Array.isArray(saved)) recent.current = saved.slice(0, 40);
    } catch {
      /* Storage may be disabled. */
    }
  }, []);
  function remember(ids: string[]) {
    recent.current = [...new Set([...ids, ...recent.current])].slice(0, 40);
    try {
      localStorage.setItem("svotify.recent", JSON.stringify(recent.current));
    } catch {
      /* Use in-memory history. */
    }
  }
  useEffect(() => {
    if (id) remember([id]);
  }, [id]);
  function fresh(list: Track[], avoid: string[]) {
    const history = [...new Set([...avoid, ...recent.current])];
    const ids = new Set(list.map((t) => t.id));
    // Keep at least half the pool available for small playlists.
    const blocked = new Set(
      history.filter((x) => ids.has(x)).slice(0, Math.floor(list.length / 2)),
    );
    const songs = scramble(list.slice());
    const head = songs.filter((t) => !blocked.has(t.id)).slice(0, 5);
    remember(head.map((t) => t.id));
    return [...head, ...songs.filter((t) => !head.includes(t))];
  }
  function refreshQueue() {
    if (!active) return;
    const pos = queue.findIndex((t) => t.id === id);
    const upcoming = [...queue.slice(pos + 1), ...queue.slice(0, pos)];
    enqueue([
      active,
      ...fresh(
        upcoming,
        upcoming.slice(0, 5).map((t) => t.id),
      ),
    ]);
    mix(true);
  }
  function startWave(index = 0) {
    const inside = pools[index];
    if (!inside.length) return;
    const songs = fresh(inside, [id]);
    original(inside);
    enqueue(songs);
    current(songs[0].id);
    setStation(index);
    mix(true);
    cycle(0);
  }
  function next(n: number, auto = false) {
    const i = queue.findIndex((t) => t.id === id) + n;
    if (i === queue.length && station !== null) {
      startWave(station);
      return;
    }
    if (auto && i === queue.length && repeat !== 2) return;
    if (queue.length) current(queue[(queue.length + i) % queue.length].id);
  }
  function toggleMix() {
    setStation(null);
    mix(!shuffle);
    if (active)
      enqueue(
        shuffle
          ? base
          : [active, ...scramble(queue.filter((t) => t.id !== id))],
      );
  }
  const items = useMemo(() => {
    const list = ordered.filter(
      (t) =>
        group === 0 ||
        (group === 3
          ? playable(t)
          : group === 4
            ? !playable(t)
            : groups[group - 1].has(t.id)),
    );
    if (!q.trim()) return list;
    const scores = new Map(list.map((t) => [t, score(t.title, q)]));
    return list
      .filter((t) => scores.get(t)! >= 0)
      .sort(
        (a, b) =>
          Number(playable(b)) - Number(playable(a)) ||
          scores.get(b)! - scores.get(a)!,
      );
  }, [group, q]);
  const toggleCurrent = useCallback(() => playButton.current?.click(), []);
  const choose = useCallback(
    (t: Track) => {
      const songs = items.filter(playable);
      original(songs);
      setStation(null);
      enqueue(
        shuffle ? [t, ...scramble(songs.filter((x) => x.id !== t.id))] : songs,
      );
      current(t.id);
    },
    [items, shuffle],
  );
  const drawer = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!showQueue) return;
    drawer.current
      ?.querySelector<HTMLButtonElement>(".closeQueue")
      ?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") view(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [showQueue]);
  useEffect(() => {
    drawer.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ block: "nearest" });
  }, [id, showQueue, queue]);
  function view(open: boolean) {
    if (open) opener.current = document.activeElement as HTMLElement;
    else if (drawer.current?.contains(document.activeElement))
      opener.current?.focus({ preventScroll: true });
    show(open);
  }

  const compact = mobile && active;
  const wavePanel = (
    <div className="wave">
      <button
        aria-label={wave && playing ? "Приостановить волну" : "Включить волну"}
        onClick={() => (wave ? playButton.current?.click() : startWave())}
      >
        {wave && playing ? (
          <Pause fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
      </button>
      <div>
        <h1>Моя ГОЙДА</h1>
        <small>{wave ? active?.title : "Вперемешку из каталога"}</small>
      </div>
      <Pulse key={id} playing={playing} />
    </div>
  );
  return (
    <div
      className={
        "app shared " +
        (showQueue ? "withQueue " : "") +
        (active ? "active" : "")
      }
    >
      <main ref={main}>
        <div className="wrap">
          <header className="top">
            <button
              className="brand"
              onClick={() => {
                view(false);
                filter(0);
                query("");
              }}
            >
              <img src="./192.png?v=200" alt="" />
              СВОтифай
              <span className="tricolor" aria-hidden="true" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                view(false);
                input.current?.focus();
              }}
            >
              <button aria-label="Искать">
                <Search />
              </button>
              <input
                ref={input}
                placeholder="Песня или исполнитель"
                aria-label="Поиск"
                value={q}
                onChange={(e) => {
                  view(false);
                  query(e.target.value);
                }}
              />
              {q ? (
                <button
                  type="button"
                  aria-label="Очистить"
                  onClick={() => query("")}
                >
                  <X />
                </button>
              ) : (
                <kbd>/</kbd>
              )}
            </form>
            <button
              className="queueLink"
              aria-pressed={showQueue}
              onClick={() => view(!showQueue)}
            >
              <QueueIcon />
              Очередь {queue.length || ""}
            </button>
          </header>
          {!compact && wavePanel}

          <div className="stations">
            {themes.map((name, i) => {
              const index = i + 1,
                on = station === index && playing;
              const Icon = i === 0 ? Disc3 : Fish;
              const Action = on ? Pause : Play;
              return (
                <button
                  key={name}
                  aria-label={(on ? "Пауза: " : "Слушать: ") + name}
                  aria-pressed={station === index}
                  disabled={!pools[index].length}
                  onClick={() => {
                    filter(index);
                    query("");
                    if (station === index) playButton.current?.click();
                    else startWave(index);
                  }}
                >
                  <Icon aria-hidden="true" />
                  <span>
                    {name}
                    <small>На сайте · {pools[index].length}</small>
                  </span>
                  <Action size={16} fill="currentColor" />
                </button>
              );
            })}
          </div>
          <div className="catalogBar">
            <h2>
              Каталог <small>{items.length}</small>
            </h2>
            <div className="categories">
              {["Все", ...themes, "На сайте", "Только YouTube"].map(
                (label, i) => (
                  <button
                    key={i}
                    aria-pressed={group === i}
                    onClick={() => filter(i)}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          </div>
          {!items.length && (
            <p>Ничего не найдено. Измените запрос или фильтр.</p>
          )}
          <TrackGrid
            items={items}
            choose={choose}
            toggleCurrent={toggleCurrent}
            id={id}
            playing={playing}
          />
          <p className="legal">
            <a href="https://www.youtube.com/t/terms">Условия YouTube</a> ·{" "}
            <a href="https://policies.google.com/privacy">
              Конфиденциальность Google
            </a>
          </p>
        </div>
      </main>
      {showQueue && (
        <section ref={drawer} className="drawer" aria-label="Очередь">
          <div>
            <h2>
              Очередь <small>{queue.length}</small>
            </h2>
            {queue.length > 2 && (
              <button
                className="refreshQueue"
                onClick={refreshQueue}
                aria-label="Обновить очередь"
                title="Перемешать треки после текущего"
              >
                <RefreshCw size={17} /> Обновить
              </button>
            )}
            <button
              className="closeQueue"
              aria-label="Закрыть очередь"
              onClick={() => view(false)}
            >
              <X />
            </button>
          </div>
          <div className="queueRows" tabIndex={0}>
            {!queue.length && <p>Включите трек или запустите «Мою волну».</p>}
            {queue.map((t, i) => (
              <button
                key={t.id}
                aria-current={id === t.id || undefined}
                onClick={() => (id === t.id ? toggleCurrent() : current(t.id))}
              >
                <span>
                  {id === t.id ? playing ? <Pause /> : <Play /> : i + 1}
                </span>
                <strong title={t.title}>{t.title}</strong>
              </button>
            ))}
          </div>
        </section>
      )}
      <Player
        queueOpen={showQueue}
        panel={compact && wavePanel}
        buttonRef={playButton}
        onPlaying={setPlaying}
        single={queue.length === 1}
        track={active}
        onEnd={() => next(1, true)}
        step={next}
        shuffle={shuffle}
        mix={toggleMix}
        repeat={repeat}
        cycle={() => {
          setStation(null);
          cycle((repeat + 1) % 3);
        }}
        queue={() => view(!showQueue)}
        close={() => {
          show(false);
          current("");
          setStation(null);
          enqueue([]);
          original([]);
        }}
      />
    </div>
  );
}
function scramble<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => console.warn("Автономный режим недоступен"));

function Pulse({ playing }: { playing: boolean }) {
  const taps = useRef<number[]>([]);
  const [beat, setBeat] = useState(500);
  function tap(e: React.MouseEvent<HTMLButtonElement>) {
    const now = performance.now();
    const interval = now - (taps.current.at(-1) ?? -Infinity);
    if (interval < 240) return;
    if (interval > 1500) taps.current = [];
    const recent = (taps.current = [...taps.current.slice(-5), now]);
    if (recent.length > 1) setBeat((now - recent[0]) / (recent.length - 1));
    e.currentTarget
      .getAnimations({ subtree: true })
      .forEach((animation) => (animation.currentTime = 0));
  }
  return (
    <button
      className="pulse"
      disabled={!playing}
      onClick={tap}
      title="Нажимайте в такт музыке"
      aria-label="Задать темп волны касаниями"
    >
      <svg aria-hidden="true" viewBox="0 0 640 100" preserveAspectRatio="none">
        {Array.from({ length: 80 }, (_, i) => {
          const h =
            5 +
            Math.abs(Math.sin(i * 0.119) * Math.cos(i * 0.058)) *
              (22 + 19 * Math.abs(Math.sin(i * 1.67)));
          return (
            <path
              key={i}
              d={`M${8 * i + 4} ${50 - h}v${2 * h}`}
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
              style={{
                animationDuration: beat + "ms",
                animationDelay: -(1 - (i % 20) / 60) * beat + "ms",
              }}
            />
          );
        })}
      </svg>
    </button>
  );
}
