import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { type Track, thumbnail, url } from "./data";
import { collections } from "./collection";

const fishingIds = new Set(
  collections
    .find(([name]) => name === "Рыбалка ремиксы")?.[1]
    .map(([id]) => id),
);
export const clock = (sec: number) =>
  [
    ...(sec >= 3600 ? [Math.floor(sec / 3600)] : []),
    Math.floor(sec / 60) % 60,
    Math.floor(sec) % 60,
  ]
    .map((n, i) => (i ? String(n).padStart(2, "0") : n))
    .join(":");
let api: Promise<void> | undefined;
function youtube() {
  if (window.YT?.Player) return Promise.resolve();
  return (api ??= new Promise<void>((ok, fail) => {
    const script = document.createElement("script");
    const timeout = setTimeout(() => {
      api = undefined;
      script.remove();
      fail();
    }, 15000);
    (
      window as Window & { onYouTubeIframeAPIReady?: () => void }
    ).onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      ok();
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      clearTimeout(timeout);
      api = undefined;
      fail();
    };
    document.head.append(script);
  }));
}
type Props = {
  panel: React.ReactNode;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  onPlaying: (v: boolean) => void;
  single: boolean;
  track?: Track;

  onEnd: () => void;
  step: (n: number) => void;
  shuffle: boolean;
  mix: () => void;
  repeat: number;
  cycle: () => void;
  queueOpen: boolean;
  queue: () => void;
  close: () => void;
};
export function QueueIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2.8"
      strokeLinecap="round"
    >
      <path stroke="#fff" d="M2 5h14" />
      <path stroke="#609cff" d="M2 12h10" />
      <path stroke="#ff6068" d="M2 19h8" />
      <path fill="currentColor" d="M16 10v10l7-5z" />
    </svg>
  );
}
export function Player(props: Props) {
  const { track: t, shuffle, repeat } = props;
  const id = t?.id;
  const live = useRef(props);
  live.current = props;
  const host = useRef<HTMLDivElement>(null),
    player = useRef<YT.Player | null>(null);
  const [playing, setPlaying] = useState(false),
    [time, setTime] = useState(0),
    [length, setLength] = useState(0),
    [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const failed = useRef(false);
  const started = useRef(false);
  const manualPause = useRef(false);
  const [volume, setVolume] = useState(() => Number(localStorage.volume ?? 75));
  useEffect(() => live.current.onPlaying(playing), [playing]);
  useEffect(() => {
    // Prepare the API only. The video iframe still requires a track selection.
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean };
    }).connection;
    if (!connection?.saveData && navigator.onLine && !document.hidden)
      void youtube().catch(() => {
        // A failed warm-up is retried on selection.
      });
  }, []);
  function change(v: number) {
    setVolume(v);
    localStorage.volume = v;
    player.current?.setVolume(v);
    if (v) player.current?.unMute();
  }
  useLayoutEffect(() => {
    started.current = manualPause.current = false;
    setPlaying(false);
    setTime(0);
    setLength(0);
    setError("");
    if (id && failed.current) retry((n) => n + 1);
    else if (id && player.current) {
      player.current.loadVideoById(id);
    }
  }, [id]);
  const mounted = Boolean(id);
  useLayoutEffect(() => {
    failed.current = false;
    if (!mounted) return;
    let gone = false,
      instance: YT.Player | undefined;
    const fail = () => {
      setPlaying(false);
      setError("Видео недоступно. Откройте YouTube.");
    };
    const finish = (p: YT.Player) => {
      if (!started.current || manualPause.current || p !== player.current) return;
      started.current = false;
      setPlaying(false);
      const { repeat, single, onEnd } = live.current;
      if (repeat === 1 || (repeat === 2 && single)) {
        p.seekTo(0, true);
        p.playVideo();
      } else onEnd();
    };
    youtube()
      .then(() => {
        if (gone) return;
        const el = document.createElement("div");
        host.current!.replaceChildren(el);
        const initial = live.current.track!.id;
        instance = new YT.Player(el, {
          videoId: initial,
          width: "100%",
          height: "100%",
          playerVars: { playsinline: 1, origin: location.origin },
          events: {
            onReady: (e) => {
              if (gone) return;
              player.current = e.target;
              e.target.setVolume(Number(localStorage.volume ?? 75));
              const latest = live.current.track?.id;
              if (latest && latest !== initial) {
                if (document.hidden) e.target.cueVideoById(latest);
                else e.target.loadVideoById(latest);
              } else if (!document.hidden) e.target.playVideo();
            },
            onError: () => {
              if (!gone) {
                started.current = false;
                fail();
              }
            },
            onStateChange: (e) => {
              if (gone) return;
              setPlaying(e.data === 1);

              if (e.data === 1) {
                started.current = true;
                manualPause.current = false;
              } else if (e.data === 0) finish(e.target);
            },
          },
        });
      })
      .catch(() => {
        if (!gone) {
          failed.current = true;
          fail();
        }
      });
    const sync = () => {
      const p = player.current;
      if (p) {
        const position = p.getCurrentTime() || 0;
        const duration = p.getDuration() || 0;
        setTime(position);
        setLength(duration);
        const state = p.getPlayerState();
        // A paused final frame can be the last update delivered by the iframe.
        if (state === 0 || (state === 2 && duration > 0 &&
            position >= duration - 0.25 && position <= duration + 0.25)) {
          finish(p);
        }
      }
    };
    const tick = setInterval(sync, 500);
    document.addEventListener("visibilitychange", sync);
    return () => {
      gone = true;
      clearInterval(tick);
      document.removeEventListener("visibilitychange", sync);
      player.current = null;
      instance?.destroy();
    };
  }, [mounted, attempt]);
  const PlayIcon = playing ? Pause : Play,
    RepeatIcon = repeat === 1 ? Repeat1 : Repeat,
    Volume = volume ? Volume2 : VolumeX;
  const total = length;
  if (!id) return null;
  const fraction = total ? Math.min(time / total, 1) : 0;
  return (
    <>
      <div className="screen">
        <div>
          <a href={id ? url(id) : undefined} target="_blank" rel="noreferrer">
            YouTube
          </a>
          <button aria-label="Закрыть видео" onClick={props.close}>
            <X />
          </button>
        </div>
        <div ref={host} />
        {props.panel}
        {error && <small role="alert">{error}</small>}
      </div>
      <footer>
        <div className="now">
          <span className="square">
            <img
              alt=""
              src={thumbnail(id)}
              onError={(e) => (e.currentTarget.hidden = true)}
              key={id}
            />
          </span>
          <div>
            <strong>{t?.title || id}</strong>
            <small>YouTube</small>
          </div>
        </div>
        <div className="transport">
          <div>
            <button
              className="mixToggle"
              title={
                shuffle ? "Перемешивание включено" : "Перемешивание выключено"
              }
              aria-pressed={shuffle}
              aria-label="Перемешать"
              onClick={props.mix}
            >
              <Shuffle />
            </button>
            <button
              disabled={!id}
              aria-label="Предыдущий"
              onClick={() => props.step(-1)}
            >
              <SkipBack fill="currentColor" />
            </button>
            <button
              ref={props.buttonRef}
              className="play"
              disabled={!id}
              aria-label={playing ? "Пауза" : "Играть"}
              onClick={() => {
                manualPause.current = playing;
                if (playing) player.current?.pauseVideo();
                else player.current?.playVideo();
              }}
            >
              <PlayIcon fill="currentColor" />
            </button>
            <button
              disabled={!id}
              aria-label="Следующий"
              onClick={() => props.step(1)}
            >
              <SkipForward fill="currentColor" />
            </button>
            <button
              aria-label={
                ["Повтор выключен", "Повтор трека", "Повтор очереди"][repeat]
              }
              title={
                ["Повтор выключен", "Повтор трека", "Повтор очереди"][repeat]
              }
              aria-pressed={!!repeat}
              onClick={props.cycle}
            >
              <RepeatIcon />
            </button>
          </div>
          <div className="timeline">
            {clock(time)}
            <input
              type="range"
              aria-label="Перемотка"
              className={fishingIds.has(id) ? "fishing" : undefined}
              disabled={!total || !id}
              max={total}
              style={{
                backgroundSize: `calc((100% - 32px) * ${fraction} + 16px) 4px, 100% 4px`,
              }}
              value={Math.min(time, total)}
              onChange={(e) => {
                setTime(+e.target.value);
                player.current?.seekTo(+e.target.value, true);
              }}
            />
            {clock(total)}
          </div>
        </div>
        <div className="sound">
          <button
            aria-expanded={props.queueOpen}
            aria-label={props.queueOpen ? "Скрыть очередь" : "Показать очередь"}
            onClick={props.queue}
          >
            <QueueIcon />
          </button>
          <button aria-label="Звук" onClick={() => change(volume ? 0 : 75)}>
            <Volume />
          </button>
          <input
            type="range"
            aria-label="Громкость"
            value={volume}
            onChange={(e) => change(+e.target.value)}
          />
        </div>
      </footer>
    </>
  );
}
