import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Телефоны и планшеты без мыши: WebGL не грузим, показываем статичную картинку
const LITE = window.matchMedia('(max-width: 820px), (hover: none) and (max-width: 1100px)').matches;
const TITLES = ['Маяк', 'Проблема', 'Что делает', 'Как работает', 'Для кого', 'Пилот'];
// TODO: заменить на реальный контакт команды
const CONTACT = 't.me/majak_pilot';

const I = {
  eye: <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />,
  hide: <path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  bell: <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9Zm4.3 13a2 2 0 0 0 3.4 0" />,
  beam: <path d="M12 3v3M10 6h4l1 15H9l1-15Zm-1 6h6M3 8l5 2M3 14l5-2M21 8l-5 2M21 14l-5-2" />,
};
const Icon = ({ name, ...p }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{I[name]}</svg>
);

// Статичная картинка роя для мобильных и пока грузится WebGL
function SwarmStill({ calm }) {
  const pts = [[120, 90], [210, 60], [300, 110], [90, 190], [190, 170], [280, 200], [370, 160], [150, 270], [250, 280], [340, 260], [60, 120], [400, 90]];
  const links = [[0, 1], [1, 2], [0, 4], [3, 4], [4, 5], [2, 6], [5, 6], [3, 7], [7, 8], [8, 9], [5, 9], [0, 10], [10, 3], [2, 11], [6, 11], [4, 8]];
  return (
    <svg className="still" viewBox="0 0 460 340" aria-hidden="true">
      {links.map(([a, b], i) => (
        <path key={i} d={`M${pts[a]} Q${(pts[a][0] + pts[b][0]) / 2},${Math.min(pts[a][1], pts[b][1]) - 24} ${pts[b]}`} />
      ))}
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 4 ? 0 : 3.2} />)}
      <circle className={`alert ${calm ? 'calm' : ''}`} cx="190" cy="170" r="9" />
    </svg>
  );
}

export default function App() {
  const root = useRef(null);
  const canvas = useRef(null);
  const scene = useRef(null);
  const activeRef = useRef(0);
  const [active, setActive] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);

  // Lazy-загрузка three.js: отдельный чанк, только на десктопе, после первой отрисовки
  useEffect(() => {
    if (LITE) return;
    let api, dead = false;
    const start = () => import('./scene.js').then(({ mountScene }) => {
      if (dead) return;
      api = mountScene(canvas.current, { animate: !REDUCE });
      scene.current = api; setSceneReady(true);
    });
    const id = window.requestIdleCallback ? requestIdleCallback(start, { timeout: 700 }) : setTimeout(start, 150);
    return () => { dead = true; window.cancelIdleCallback?.(id); api?.dispose(); };
  }, []);

  // Как в «Орбите»: 3D следует за прокруткой. GSAP ScrollTrigger отдаёт прогресс 0..1 всей страницы
  useEffect(() => {
    if (!sceneReady) return;
    const st = ScrollTrigger.create({
      trigger: root.current.querySelector('main'), start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => scene.current?.setProgress(self.progress),
    });
    scene.current.setProgress(st.progress);
    return () => st.kill();
  }, [sceneReady]);

  // ScrollTrigger: какой слайд активен + появление элементов
  useEffect(() => {
    const ctx = gsap.context(() => {
      const chat = gsap.timeline({ paused: true })
        .from('.msg', { autoAlpha: 0, y: 14, stagger: 0.25, duration: 0.4 })
        .to('.msg.bad', { filter: 'blur(6px)', opacity: 0.35, scale: 0.96, duration: 0.6 }, '+=0.5')
        .to('.msg.bad .veil', { autoAlpha: 1, duration: 0.4 }, '<0.2')
        .from('.notice', { autoAlpha: 0, x: 40, duration: 0.6, ease: 'back.out(1.6)' }, '+=0.2');

      gsap.utils.toArray('.slide').forEach((el, i) => {
        const items = el.querySelectorAll('.r');
        if (!REDUCE) gsap.set(items, { autoAlpha: 0, y: 28 });
        ScrollTrigger.create({
          trigger: el, start: 'top 55%', end: 'bottom 45%',
          onToggle: ({ isActive }) => {
            if (isActive) {
              activeRef.current = i; setActive(i);
              if (REDUCE) { if (i === 3) chat.progress(1); return; }
              gsap.to(items, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out', overwrite: true });
              if (i === 3) chat.restart(true);
            } else if (!REDUCE) {
              gsap.to(items, { autoAlpha: 0, y: -12, duration: 0.3, overwrite: true });
            }
          },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const go = useCallback((i) => {
    const n = Math.max(0, Math.min(TITLES.length - 1, i));
    root.current.querySelectorAll('.slide')[n].scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
  }, []);

  // Основная навигация — колесо мыши / свайп (обычная прокрутка, как в «Орбите»).
  // Запасной вариант с клавиатуры: → ↓ пробел PgDn — дальше; ← ↑ PgUp — назад; F — полный экран
  useEffect(() => {
    const onKey = (e) => {
      const k = e.key;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) { e.preventDefault(); go(activeRef.current + 1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); go(activeRef.current - 1); }
      else if (k === 'Home') go(0);
      else if (k === 'End') go(TITLES.length - 1);
      else if (/^[fFаА]$/.test(k)) document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <div ref={root}>
      {!LITE && <canvas ref={canvas} className={`scene ${sceneReady ? 'ready' : ''} ${active > 1 ? 'dim' : ''}`} aria-hidden="true" />}
      {(LITE || !sceneReady) && <div className={`still-wrap ${active > 0 ? 'dim' : ''}`}><SwarmStill calm={active >= 2} /></div>}

      <main>
        <section className="slide s1" aria-label="Маяк">
          <p className="kicker r">Бот-модератор школьных чатов в Telegram</p>
          <h1 className="r"><Icon name="beam" className="logo" />Маяк</h1>
          <p className="slogan r">Спокойствие в каждом классе</p>
          <p className="hint r" aria-hidden="true">Листайте ↓</p>
        </section>
        {/* СЛАЙД 1 (~8 сек)
            Спикер 1: «Мы — команда „Маяка“. Это бот-модератор школьных чатов в Telegram.»
            Спикер 2: «Наша идея простая: спокойствие в каждом классе.» */}

        <section className="slide s2" aria-label="Проблема">
          <p className="kicker r">Проблема</p>
          <div className="big r">32%</div>
          <p className="lead r">учеников травили сверстники за последний месяц</p>
          <p className="phrase r">А чат класса учитель не видит.</p>
          <p className="src r">ЮНЕСКО, 2019</p>
        </section>
        {/* СЛАЙД 2 (~10 сек)
            Источник: UNESCO, «Behind the numbers: Ending school violence and bullying», 2019 — 32% учеников
            хотя бы раз за последний месяц подвергались травле со стороны сверстников.
            Спикер 1: «По данным ЮНЕСКО, почти каждого третьего ученика травят сверстники — хотя бы раз в месяц.»
            Спикер 2: «И всё чаще это происходит в чате класса, куда учитель не заглядывает.» */}

        <section className="slide s3" aria-label="Что делает Маяк">
          <h2 className="r">Что делает Маяк</h2>
          <div className="cards">
            <div className="card r"><Icon name="eye" /><b>Видит</b><span>оскорбления, угрозы, мемы</span></div>
            <div className="card r"><Icon name="hide" /><b>Скрывает</b><span>без публичного позора</span></div>
            <div className="card r"><Icon name="bell" /><b>Сигналит</b><span>учителю — приватно</span></div>
          </div>
        </section>
        {/* СЛАЙД 3 (~10 сек) — на этом слайде тревожный узел в 3D гаснет
            Спикер 1: «„Маяк“ замечает оскорбления, угрозы, обидные стикеры и травлю одного ученика группой.»
            Спикер 2: «Он тихо скрывает сообщение и пишет классному руководителю — без публичного позора.» */}

        <section className="slide s4" aria-label="Как работает">
          <h2 className="r">Как это работает</h2>
          <div className="how">
            <ol className="steps">
              <li className="r"><i>1</i>Читает чат класса</li>
              <li className="r"><i>2</i>Тихо скрывает травлю</li>
              <li className="r"><i>3</i>Пишет классруку</li>
            </ol>
            {/* Мини-демо без слов: обычные сообщения → одно обидное скрывается → учителю приходит сигнал */}
            <div className="demo r" aria-hidden="true">
              <div className="msg"><span style={{ width: '70%' }} /></div>
              <div className="msg me"><span style={{ width: '45%' }} /></div>
              <div className="msg bad"><span style={{ width: '80%' }} /><span style={{ width: '55%' }} /><em className="veil"><Icon name="hide" /></em></div>
              <div className="msg"><span style={{ width: '60%' }} /></div>
              <div className="notice"><Icon name="bell" /><span /><span /></div>
            </div>
          </div>
        </section>
        {/* СЛАЙД 4 (~10 сек)
            Спикер 1: «Бот работает только в чате класса и по правилам, которые задаёт школа.»
            Спикер 2: «Учитель получает сигнал с контекстом и сам решает, как поговорить с детьми.» */}

        <section className="slide s5" aria-label="Для кого и приватность">
          <div className="cols">
            <div className="col r">
              <h3>Школам</h3>
              <p>Свои правила</p><p>Своя строгость</p><p>Свои модераторы</p>
            </div>
            <div className="col r">
              <h3>Приватность</h3>
              <p>Только группа</p><p>Личка закрыта</p><p>Родители в курсе</p>
            </div>
          </div>
        </section>
        {/* СЛАЙД 5 (~12 сек)
            Спикер 1: «Каждому классу — свои правила, строгость и модераторы. Плюс польза: домашка по расписанию, напоминания и сводка за неделю.»
            Спикер 2: «Личные переписки бот не читает, а школа и родители заранее знают, что он в чате.» */}

        <section className="slide s6" aria-label="Пилот">
          <h2 className="r">Пилот в вашей школе</h2>
          <p className="lead r">Начнём с одного класса</p>
          <a className="cta r" href={`https://${CONTACT}`} target="_blank" rel="noopener">{CONTACT}</a>
          <p className="slogan sm r">Спокойствие в каждом классе</p>
        </section>
        {/* СЛАЙД 6 (~8 сек)
            Спикер 1: «Мы ищем школу для пилота — начнём с одного класса.»
            Спикер 2: «Напишите нам, покажем бота вживую. Спасибо!» */}
      </main>

      <nav className="dots" aria-label="Слайды">
        {TITLES.map((t, i) => (
          <button key={t} className={i === active ? 'on' : ''} aria-label={`Слайд ${i + 1}: ${t}`} aria-current={i === active ? 'step' : undefined} onClick={() => go(i)} />
        ))}
      </nav>
    </div>
  );
}
