import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { HataSiniri } from './HataSiniri';
import '@fontsource-variable/inter/standard.css';
import './arayuz.css';

createRoot(document.getElementById('kok')!).render(
  <StrictMode>
    <HataSiniri><App /></HataSiniri>
  </StrictMode>,
);
