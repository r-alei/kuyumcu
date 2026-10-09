import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { HataSiniri } from './HataSiniri';
import '@fontsource-variable/inter/standard.css';
import './stil.css';
import './tasarim.css';
import './piyasa.css';
import './form.css';
import './calisma.css';
import './kurlar.css';
import './gorseller.css';
import './tezgah.css';
import './muhasebe.css';

createRoot(document.getElementById('kok')!).render(
  <StrictMode>
    <HataSiniri><App /></HataSiniri>
  </StrictMode>,
);
