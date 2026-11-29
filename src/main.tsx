import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { FamilyProvider, ToastHost } from './data/store';

// 미리보기(claude.ai 페이지)에서는 주소 대신 메모리로 화면 이동
const Router = import.meta.env.VITE_ARTIFACT ? MemoryRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <FamilyProvider>
        <App />
        <ToastHost />
      </FamilyProvider>
    </Router>
  </StrictMode>,
);
