import { FluxLogo } from "./flux-logo";
import { Icon } from "./icons";

export function Footer() {
  return <footer>
    <div className="footer-logo-art" aria-hidden="true"><FluxLogo /></div>
    <nav className="footer-nav" aria-label="Навигация в подвале">
      <a href="/events">Афиша</a>
      <a href="/organizers">Организаторы</a>
      <a href="/privacy">Политика в отношении обработки персональных данных</a>
    </nav>
    <a className="telegram-link" href="https://t.me/flux_meetups" aria-label="Флюкс в Telegram"><Icon name="telegram" size={22} /></a>
  </footer>;
}
