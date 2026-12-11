import { useEffect, useState } from 'react';
import { styles } from './styles';

export interface ShadowHost {
  /** body-yə əlavə olunan host element (light DOM). */
  host: HTMLElement;
  /** React portal-ının render olunduğu konteyner (shadow root içində). */
  container: HTMLElement;
}

function createShadowHost(): ShadowHost {
  const host = document.createElement('div');
  host.setAttribute('data-tourgen', '');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const container = document.createElement('div');
  container.className = 'tg-root';
  root.append(style, container);
  return { host, container };
}

/**
 * Shadow root-lu host yaradır və mount olanda body-nin sonuna əlavə edir.
 * Yalnız brauzerdə çağırılır (runtime SSR-də render olunmur).
 */
export function useShadowHost(zIndex: number): ShadowHost {
  const [shadow] = useState(createShadowHost);

  useEffect(() => {
    document.body.appendChild(shadow.host);
    return () => shadow.host.remove();
  }, [shadow]);

  useEffect(() => {
    shadow.host.style.setProperty('z-index', String(zIndex));
  }, [shadow, zIndex]);

  return shadow;
}
