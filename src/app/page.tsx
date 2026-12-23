import MeetingForm from "@/components/MeetingForm";

function LogoMark() {
  return (
    <svg
      className="logo-mark"
      viewBox="0 0 40 40"
      width="40"
      height="40"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="logo-tile" x="1" y="1" width="38" height="38" rx="6" />
      <rect className="logo-bar" x="9" y="15" width="3.4" height="10" rx="1" />
      <rect className="logo-bar" x="15.3" y="10" width="3.4" height="20" rx="1" />
      <rect className="logo-bar" x="21.6" y="13" width="3.4" height="14" rx="1" />
      <rect className="logo-bar" x="27.9" y="17" width="3.4" height="6" rx="1" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="shell">
      <main className="page">
        <header className="topbar">
          <p className="brand">
            <LogoMark />
            <span className="brand-text">
              <span className="brand-name">Протокол встречи</span>
              <span className="brand-sub">расшифровка в задачи</span>
            </span>
          </p>
        </header>

        <section className="hero">
          <h1>
            Встреча закончилась.
            <span className="h1-accent"> Задачи остались.</span>
          </h1>
          <p className="lede">
            Вставьте расшифровку разговора. Получите резюме и список задач,
            а ответственных и сроки приложение покажет только те, что
            прозвучали на встрече.
          </p>
          <ol className="steps">
            <li>
              <span className="step-no" aria-hidden="true">01</span>
              <span>Вставьте расшифровку</span>
            </li>
            <li>
              <span className="step-no" aria-hidden="true">02</span>
              <span>Нажмите одну кнопку</span>
            </li>
            <li>
              <span className="step-no" aria-hidden="true">03</span>
              <span>Заберите резюме и задачи</span>
            </li>
          </ol>
        </section>

        <MeetingForm />

        <footer className="colophon">
          <p>
            Резюме готовит языковая модель DeepSeek V4.1 Flash 1214 через
            OrcaRouter, запасной маршрут AnyModel. Текст встречи обрабатывается на сервере и нигде не
            сохраняется.
          </p>
        </footer>
      </main>
    </div>
  );
}
