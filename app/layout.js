import './style.css';

export const metadata = {
  title: { default: 'Truth Academy', template: '%s · Truth Academy' },
  description: 'La piattaforma di formazione di Truth S.r.l.',
};

export default function Layout({ children }) {
  return <html lang="it"><body>{children}</body></html>;
}
