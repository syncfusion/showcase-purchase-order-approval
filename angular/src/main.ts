import { bootstrapApplication } from '@angular/platform-browser';
import { registerLicense } from '@syncfusion/ej2-base';
import { key } from './license';

if (key) registerLicense(key);
const media = matchMedia('(prefers-color-scheme: dark)');
async function theme() {
  const old = document.querySelector('link[data-theme]');
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'tailwind3' + (media.matches ? '-dark' : '') + '.css';
  link.dataset['theme'] = '';
  await new Promise((resolve, reject) => {
    link.onload = resolve;
    link.onerror = reject;
    document.head.insertBefore(link, document.head.querySelector('link[rel=stylesheet],style'));
  });
  old?.remove();
}
media.addEventListener('change', theme);
theme().then(() => import('./app')).then(({App}) => bootstrapApplication(App))
  .catch(error => {
    console.error(error);
    document.querySelector('po-app')!.textContent = 'Unable to load the application. Refresh to retry.';
  });
