import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Suppress ResizeObserver loop warnings (common with React Flow)
const resizeObserverLoopErrRe = /^[^(]*ResizeObserver loop/;
const resizeObserverLoopErrRe2 = /^[^(]*ResizeObserver loop completed with undelivered notifications/;

const originalError = console.error;
console.error = (...args) => {
  if (
    resizeObserverLoopErrRe.test(args[0]) ||
    resizeObserverLoopErrRe2.test(args[0])
  ) {
    return;
  }
  originalError.call(console, ...args);
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

