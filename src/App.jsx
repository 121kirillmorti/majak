import { useEffect, useRef, useState } from 'react';
import { createGlobe } from './globe.js';

const TG = 'Femboyak228';

const FRIENDS = [
  { n: 'Аня', i: 'А', place: 'Кофейня на Абая', d: '350 м', t: '2 мин' },
  { n: 'Тимур', i: 'Т', place: 'Спортзал «Титан»', d: '1,2 км', t: '15 мин' },
  { n: 'Мама', i: 'М', place: 'Дома · Актобе', d: '1 840 км', t: 'сейчас' },
  { n: 'Даня', i: 'Д', place: 'Прилетел в Стамбул ✈', d: '3 900 км', t: '1 ч' },
];

function Glass({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--mx', `${e.clientX - r.left}px`);
    ref.current.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return <Tag ref={ref} onPointerMove={move} className={`glass ${className}`} {...rest}>{children}</Tag>;
}

export default function App() {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);
  const [mail, setMail] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const g = createGlobe(canvas.current, { onReady: () => setReady(true) });
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      g.setProgress(max > 0 ? window.scrollY / max : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('in', e.isIntersecting)), { threshold: 0.35 });
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
    return () => { g.dispose(); io.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const text = `Здравствуйте! Увидел сайт «Орбита» и хочу похожий проект.\nКонтакт: ${mail}`;
    window.open(`https://t.me/${TG}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    setSent(true);
  };

  return (
    <>
      <svg className="svg-defs" aria-hidden="true">
        <filter id="liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="4" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="46" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <canvas ref={canvas} className={`globe ${ready ? 'ready' : ''}`} />
      <div className="vignette" />
      {!ready && <div className="loader"><span />Загружаем планету…</div>}

      <Glass as="header" className="nav">
        <a href="#top" className="logo"><span className="logo-dot" />Орбита</a>
        <nav>
          <a href="#share">Как работает</a>
          <a href="#friends">Друзья</a>
          <a href="#privacy">Приватность</a>
        </nav>
        <a href="#join" className="btn btn-black sm">Скачать</a>
      </Glass>

      <main>
        <section id="top" className="screen hero">
          <div className="reveal center">
            <Glass className="pill">Новая соцсеть · бета</Glass>
            <h1>Твои люди —<br />на карте мира</h1>
            <p className="lead">Делись, где ты, с теми, кто важен. Видь друзей рядом, близких в другом городе и всех, кто сейчас в пути.</p>
            <div className="row">
              <a href="#join" className="btn btn-black">Попасть в бету</a>
              <a href="#share" className="btn btn-ghost">Как это работает ↓</a>
            </div>
          </div>
          <div className="scroll-hint">Листай — планета оживёт</div>
        </section>

        <section id="share" className="screen left">
          <div className="reveal col">
            <span className="kicker">01 · Делись местом</span>
            <h2>Местом, а не адресом</h2>
            <p>Сам решаешь, насколько точно: город, район или точка на карте. И на сколько: на час, до вечера или пока не выключишь.</p>
            <div className="chips">
              {['Город', 'Район', 'Точно', 'На 1 час', 'До вечера', 'Только близким'].map((c, i) => (
                <Glass key={c} className={`chip ${i === 2 || i === 4 ? 'on' : ''}`}>{c}</Glass>
              ))}
            </div>
          </div>
        </section>

        <section id="friends" className="screen right">
          <div className="reveal col">
            <span className="kicker">02 · Друзья рядом</span>
            <h2>Кто рядом, кто далеко</h2>
            <p>На планете загораются точки там, где сейчас твои люди. Нажми и увидишь статус, расстояние и когда обновлялось.</p>
            <Glass className="phone">
              <div className="phone-top"><b>Рядом с тобой</b><span>4 онлайн</span></div>
              {FRIENDS.map((f) => (
                <div className="friend" key={f.n}>
                  <div className="ava">{f.i}<i /></div>
                  <div className="fi"><b>{f.n}</b><span>{f.place}</span></div>
                  <div className="fd"><b>{f.d}</b><span>{f.t}</span></div>
                </div>
              ))}
            </Glass>
          </div>
        </section>

        <section className="screen glow-screen">
          <div className="reveal center">
            <span className="kicker">03 · Живая планета</span>
            <h2 className="big">Земля светится<br />там, где твои люди</h2>
            <div className="stats">
              <Glass className="stat"><b>Live</b><span>статус друзей в реальном времени</span></Glass>
              <Glass className="stat"><b>Маршруты</b><span>видно, кто летит или едет к тебе</span></Glass>
              <Glass className="stat"><b>Метки</b><span>любимые места компании на карте</span></Glass>
            </div>
          </div>
        </section>

        <section id="privacy" className="screen left">
          <div className="reveal col">
            <span className="kicker">04 · Приватность</span>
            <h2>Тебя видят, только когда ты хочешь</h2>
            <div className="list">
              <Glass className="li"><b>Режим призрака</b><span>Одно касание, и ты пропал с карты для всех.</span></Glass>
              <Glass className="li"><b>Шифрование</b><span>Геопозиция уходит только тем, кому ты её открыл.</span></Glass>
              <Glass className="li"><b>Никакой рекламы</b><span>Мы не продаём твои перемещения.</span></Glass>
            </div>
          </div>
        </section>

        <section id="join" className="screen join">
          <div className="reveal center">
            <h2 className="big">Залетай в Орбиту</h2>
            <p className="lead">Оставь контакт, и мы позовём в закрытую бету.</p>
            {!sent ? (
              <Glass as="form" className="join-form" onSubmit={submit}>
                <input required value={mail} onChange={(e) => setMail(e.target.value)} placeholder="Telegram или e-mail" aria-label="Telegram или e-mail" />
                <button className="btn btn-black" type="submit">Хочу в бету</button>
              </Glass>
            ) : (
              <Glass className="join-form done">Готово! Открыли Telegram, отправь сообщение.</Glass>
            )}
          </div>
          <footer>
            <span>Концепт-сайт · Земля: спутниковые снимки NASA</span>
            <a href={`https://t.me/${TG}`} target="_blank" rel="noopener">Дизайн и разработка: Kotik Tortik Tech ↗</a>
          </footer>
        </section>
      </main>
    </>
  );
}
