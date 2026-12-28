import { useState, useRef, useMemo, useEffect, useLayoutEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Heart, Sparkles, FileText, X } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { useSalePricing } from "@/lib/promotions";
import { buildNoirCatalog, NOIR_SKUS } from "@/lib/noir-catalog";
import "./collection.css";

const assets = "/noir-home/assets/";
const keys = ["apple", "lemon", "lychee", "passion"];
const crops = ["0 0", "100% 0", "0 100%", "100% 100%"];
const savedKey = "noir.home.v1.saved";
const quiz = {
  start: [["fresh", "fresh", ["apple","lemon"]], ["sweet", "sweet", ["lychee","passion"]]],
  fresh: [["tart", "apple", ["apple"]], ["citrus", "lemon", ["lemon"]]],
  sweet: [["floral", "lychee", ["lychee"]], ["tropical", "passion", ["passion"]]],
};

function readSaved() {
  try {
    const stored = JSON.parse(localStorage.getItem(savedKey));
    if (Array.isArray(stored)) return keys.filter(k => stored.includes(k));
  } catch { /* A visitor may have disabled browser storage. */ }
  return [];
}

const Fruit = ({ name }) => <img className="fruit" src={assets + name + ".svg"} width="88" height="74" alt="" />;

// An uploaded picture replaces the built-in sprite but keeps its frame.
const cover = (src) => src ? { backgroundImage: `url(${JSON.stringify(String(src))})`, backgroundSize: "cover", backgroundPosition: "center" } : {};

// Plain admin text; in English the last word of a multi-word heading is set in italics.
function Accent({ text, english, breakLine = false }) {
  const value = String(text ?? "");
  const cut = value.trim().lastIndexOf(" ");
  if (!english || cut < 1) return value;
  const head = value.trim().slice(0, cut);
  return <>{head}{breakLine ? <br /> : " "}<em>{value.trim().slice(cut + 1)}</em></>;
}

const Photo = ({ name, label, mode = "styled", pictures }) => {
  if (mode === "bottle") return <img src={pictures.bottle(name)} width="1254" height="1254" alt={label} />;
  if (mode === "campaign") return <span role="img" aria-label={label} className={"poster " + name} style={cover(pictures.splash(name))} />;
  return <span className="still" role="img" aria-label={label}
    style={/** @type {import("react").CSSProperties} */ ({ "--crop": crops[keys.indexOf(name)], ...cover(pictures.photo(name)) })} />;
};

function Hero({ label, english, pictures, onView, onFind, onShop }) {
  const [slide, setSlide] = useState(0);
  const origin = useRef(null);
  const hero = useRef(null);
  const move = (amount) => setSlide(i => (i + amount + 5) % 5);
  const pick = (i) => {
    setSlide(slide === i ? 0 : i);
    if (hero.current.getBoundingClientRect().top < 0) hero.current.scrollIntoView({ block: "start" });
  };
  const touchEnd = e => {
    if (!origin.current) return;
    const dx = e.changedTouches[0].clientX - origin.current.clientX;
    const dy = e.changedTouches[0].clientY - origin.current.clientY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
    origin.current = null;
  };
  return <>
    <section id="hero" ref={hero} className="hero" aria-label={label("homecare")} tabIndex={0}
      onTouchStart={e => { origin.current = e.touches[0]; }} onTouchEnd={touchEnd}
      onKeyDown={e => {
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <article className={"slide intro" + (slide === 0 ? " active" : "")} aria-hidden={slide !== 0} {...(slide ? { inert: "" } : {})}>
        <div className="hero-img"><img src={label("hero_image")} width="1944" height="809" alt={"NOIR · " + keys.map(label).join(", ")} /></div>
        <div className="hero-copy">
          <p className="overline">{label("homecare")}</p>
          <h1><Accent text={label("product")} english={english} breakLine /></h1>
          <p className="intro-line">{label("tagline")}</p>
          <div className="hero-links">
            <a className="button" href="#collection" onClick={onShop}>{label("shopAll")}</a>
            <button className="finder-alt" data-panel="quiz" onClick={onFind}><Sparkles /><span>{label("finder")}</span></button>
          </div>
        </div>
      </article>
      {keys.map((key, i) => (
        <article key={key} className={"slide feature " + key + (slide === i+1 ? " active" : "")}
          {...(slide === i+1 ? {} : { inert: "" })} aria-hidden={slide !== i+1}>
          <div className="scene" role="img" aria-label={"NOIR " + label(key)} style={cover(pictures.splash(key))} />
          <div className="hero-copy">
            <p className="overline">{label("product")}</p>
            <h2>{label(key)}</h2>
            <p className="intro-line">{label(key + "Desc")}</p>
            <button className="button" data-product={key} onClick={() => onView(key)}>{label("details")}</button>
          </div>
        </article>
      ))}
      <svg className="surf" aria-hidden="true" viewBox="0 0 1440 54" preserveAspectRatio="none"><path d="M0 23 C205 -14 407 6 602 29 S990 55 1201 26 Q1342 3 1440 13 L1440 55 L0 55Z" /></svg>
      <div className="slide-controls">
        <button aria-label={label("prev")} onClick={() => move(-1)}><ChevronLeft /></button>
        <div className="slide-dots">
          {["all", ...keys].map((key, i) => <button key={key} aria-label={label(key)} data-slide={i}
            aria-current={slide === i ? "true" : undefined} onClick={() => setSlide(i)} />)}
        </div>
        <button aria-label={label("next")} onClick={() => move(1)}><ChevronRight /></button>
      </div>
      <span role="status" className="sr">{label(slide ? keys[slide-1] : "all")}</span>
    </section>
    <nav className="fruit-bar" aria-label={label("choose")}>
      {keys.map((key, i) => <button key={key} className={"fruit-pick " + key} data-fruit={i+1}
        aria-controls="hero" aria-pressed={slide === i+1} onClick={() => pick(i+1)}>
        <Fruit name={key} />
        <span><span>{label(key)}</span><small>{label(key+"Hint")}</small></span>
      </button>)}
    </nav>
  </>;
}

function Story({ label }) {
  return <>
    <section id="story" className="story">
      <div className="story-photo"><img src={label("story_image")} width="1254" height="1254" loading="lazy" alt={"NOIR " + label("apple")} /></div>
      <div className="stamp" aria-hidden="true">
        <svg viewBox="0 0 160 160">
          <defs><path id="stamp-top" d="M 23,80 A 57,57 0 0,1 137,80" /><path id="stamp-bottom" d="M 14,80 A 66,66 0 0,0 146,80" /></defs>
          <circle cx="80" cy="80" r="77" /><circle cx="80" cy="80" r="48" />
          <text><textPath href="#stamp-top" startOffset="50%">NOIR HOME CARE</textPath></text>
          <text><textPath href="#stamp-bottom" startOffset="50%">PHNOM PENH</textPath></text>
          <path className="petal" d="M18 73Q19 80 24 80Q19 81 18 87Q17 81 12 80Q17 79 18 73ZM142 73Q143 80 148 80Q143 81 142 87Q141 81 136 80Q141 79 142 73Z" />
        </svg>
        <img src={assets+"noir.png"} width="640" height="224" alt="" />
      </div>
      <div className="story-text">
        <p className="overline">{label("story")}</p>
        <h2>{label("storyTitle")}</h2>
        <p>{label("intro")}</p><p>{label("storyBody")}</p>
        <a className="file-link" href="/noir-home/NOIR_Company_Profile.pdf" target="_blank" rel="noopener noreferrer">
          <FileText /><span>{label("profile")}</span><small>{label("pdf")}</small>
        </a>
      </div>
    </section>
    <section id="wholesale" className="trade">
      <img src={label("trade_image")} width="1774" height="887" alt="" loading="lazy" />
      <div>
        <p className="overline">{label("trade")}</p><h2>{label("tradeTitle")}</h2>
        <p>{label("tradeBody")}</p>
        <Link to="/wholesale" className="button inverse">{label("apply")}</Link>
      </div>
    </section>
  </>;
}

function ScentDialog({ panel, dismiss, label, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const prior = document.documentElement.style.overflow;
    el.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el.close();
      document.documentElement.style.overflow = prior;
    };
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    el.scrollTop = 0;
    el.querySelector("#panel-title")?.focus({ preventScroll: true });
  }, [panel.type, panel.step]);

  return <dialog id="panel" ref={ref} data-type={panel.type} aria-labelledby="panel-title"
    onCancel={e => { e.preventDefault(); dismiss(); }}
    onClick={e => {
      if (e.target !== e.currentTarget) return;
      const box = e.currentTarget.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dismiss();
    }}>
    <button className="icon-btn x" data-close="" aria-label={label("close")} onClick={dismiss}><X /></button>
    {children}
  </dialog>;
}

export default function NoirCollection({ products, enabled, loading }) {
  const { setting, language, formatPrice, t } = useLocalization();
  const { variant } = useSalePricing();
  const catalog = useMemo(() => buildNoirCatalog(products, variant, formatPrice), [products, variant, formatPrice]);
  const label = key => setting("home.scents." + key);
  const item = key => catalog[NOIR_SKUS[keys.indexOf(key)]];
  const title = key => [label(key), label("product"), label("vol")].join(" · ");
  const english = language !== "KH";
  const pictures = {
    photo: k => label(k + "_photo"),
    splash: k => label(k + "_splash"),
    bottle: k => label(k + "_bottle") || assets + k + ".jpg",
  };
  const price = (entry, className) => entry.wasText
    ? <span className={className}><s className="was">{entry.wasText}</s> <span className="now">{entry.priceText}</span></span>
    : <span className={className}>{entry.priceText}</span>;
  const [saved, setSaved] = useState(readSaved);
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const fromHash = location.hash === "#scent-finder";
  const start = () => setPanel({ type: "quiz", step: "start" });
  const detail = (key, match = false) => setPanel({ type: "detail", key, match, finder: match, photo: "styled" });
  const dismiss = () => {
    setPanel(null);
    if (fromHash) navigate({ pathname: "/", search: location.search }, { replace: true });
  };
  useEffect(() => {
    if (fromHash) start();
    else setPanel(null);
    window.addEventListener("noir-open-finder", start);
    return () => window.removeEventListener("noir-open-finder", start);
  }, [fromHash]);

  const toCollection = e => {
    e.preventDefault();
    if (panel) dismiss();
    if (!enabled) { navigate("/shop"); return; }
    requestAnimationFrame(() => {
      document.getElementById("collection")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      document.getElementById("collection-title")?.focus({ preventScroll: true });
    });
  };
  const saveButton = key => {
    const liked = saved.includes(key);
    return <button className="save" data-save={key} aria-pressed={liked}
      aria-label={label(liked ? "remove" : "add") + " · " + label(key)}
      onClick={() => {
        const next = liked ? saved.filter(s => s !== key) : [...saved, key];
        setSaved(next);
        setNotice(label(key) + " · " + label(liked ? "removedMsg" : "savedMsg"));
        try { localStorage.setItem(savedKey, JSON.stringify(next)); } catch { /* Keep the selection in memory. */ }
      }}><Heart /></button>;
  };
  const key = panel?.key;
  const active = key && item(key);
  const stock = k => item(k).available === false && <span className="stock-note">{label("out")}</span>;

  return <div id="noir-home"><div className="noir-shell" lang={language === "KH" ? "km" : "en"}>
    {enabled && <>
      <Hero label={label} english={english} pictures={pictures} onView={detail} onFind={start} onShop={toCollection} />
      <section id="collection" className="section collection" aria-labelledby="collection-title">
        <div className="section-head">
          <h2 id="collection-title" tabIndex={-1}><Accent text={label("collection_title")} english={english} /></h2>
          <div className="collection-tools">
            <button className="finder-link" data-panel="quiz" onClick={start}><Sparkles /><span>{label("finder")}</span></button>
            <button className="icon-btn saved-link" data-panel="saved" aria-label={label("saved")+" ("+saved.length+")"} onClick={() => setPanel({ type: "saved" })}>
              <Heart />{saved.length > 0 && <span className="saved-total">{saved.length}</span>}
            </button>
          </div>
        </div>
        <div id="products" className="grid" aria-busy={loading}>
          {keys.map(k => <article className="tile" key={k}>
            <button className="tile-main" data-product={k} onClick={() => detail(k)}>
              <span className={"tile-photo " + k}>
                <Photo name={k} label={title(k)} pictures={pictures} /><Photo name={k} label="" mode="campaign" pictures={pictures} />
                <span className="quick">{label("view")}</span>
              </span>
              <span className="tile-info"><span className="tile-name">{label(k)}</span>{price(item(k), "tile-price")}</span>
              <span className="tile-type">{label("product")} · {label("vol")}</span>{stock(k)}
            </button>
            {saveButton(k)}
          </article>)}
        </div>
      </section>
      <Story label={label} />
    </>}
    <span className="sr" role="status">{notice}</span>
    {panel && <ScentDialog label={label} panel={panel} dismiss={dismiss}>
      {panel.type === "quiz" && <section className="panel-pad quiz">
        <p className="overline">{label("finder")} · {panel.step === "start" ? "1" : "2"} / 2</p>
        <h2 id="panel-title" tabIndex={-1}>{label(panel.step === "start" ? "quizQ" : "secondQ")}</h2>
        {quiz[panel.step].map(([text, next, fruit]) =>
          <button key={next} className="choice" data-pick={next}
            onClick={() => keys.includes(next) ? detail(next, true) : setPanel({ type: "quiz", step: next })}>
            <span className="quiz-fruits">{fruit.map(k => <Fruit key={k} name={k} />)}</span>
            <span>{label(text)}</span><ChevronRight />
          </button>
        )}
        {panel.step !== "start" && <button className="under" onClick={start}>{label("back")}</button>}
      </section>}
      {panel.type === "saved" && <section className="panel-pad">
        <h2 id="panel-title" tabIndex={-1}>{label("saved")}</h2>
        <div className="list" aria-live="polite">
          {!saved.length && <p className="empty">{label("noSaved")}</p>}
          {saved.map(k => <div className="row" key={k}>
            <button data-product={k} onClick={() => detail(k)}>
              <Photo name={k} label={title(k)} pictures={pictures} />
              <span className="row-info"><span><b>{label(k)}</b><small>{label("product")} · {label("vol")}</small></span>{price(item(k))}</span>
            </button>
            {saveButton(k)}
          </div>)}
        </div>
        <a href="#collection" className="button" onClick={toCollection}>{label("browse")}</a>
      </section>}
      {panel.type === "detail" && <div className="detail">
        <div className="gallery">
          <div className="showcase"><Photo name={key} label={title(key)} mode={panel.photo} pictures={pictures} /></div>
          <div className="tabs" role="group" aria-label={label("photos")}>
            {["styled","campaign","bottle"].map(mode =>
              <button key={mode} data-photo={mode} aria-pressed={mode === panel.photo} onClick={() => setPanel({ ...panel, photo: mode })}>
                {label(mode)}
              </button>)}
          </div>
        </div>
        <div className="detail-copy" aria-live="polite">
          <p className="overline">{label(panel.match ? "recommendation" : "product")}</p>
          <h2 id="panel-title" tabIndex={-1}>{label(key)}</h2>
          <p className="price">{active.wasText && <><s className="was">{active.wasText}</s> </>}{active.priceText}<span className={active.priceText ? "" : "size-only"}>{label("vol")}</span></p>{stock(key)}
          <p className="scent-desc">{label(key+"Desc")} {label("format")}</p>
          <div className="switcher" role="group" aria-label={label("choose")}>
            {keys.map(k => <button key={k} data-switch={k} aria-pressed={key === k} aria-label={label(k)} title={label(k)}
              onClick={() => setPanel({ ...panel, key: k, match: panel.match && key === k })}><Fruit name={k} /></button>)}
          </div>
          <div className="detail-tools">
            {loading ? <button className="button" disabled>{t("Checking stock…", "កំពុងពិនិត្យស្តុក…", "home.checking_stock")}</button> :
              <Link className="button" data-select={key} to={active.href}>
                {label(active.href === "/shop" ? "store" : active.available === false ? "check" : "order")}
              </Link>}
            {saveButton(key)}
          </div>
          {panel.finder && <button className="under" onClick={start}>{label("again")}</button>}
        </div>
      </div>}
    </ScentDialog>}
  </div></div>;
}
