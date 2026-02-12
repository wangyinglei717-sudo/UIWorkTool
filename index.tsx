
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// 为浏览器环境注入 process.env 垫片，防止访问 geminiService 时崩溃
if (typeof (window as any).process === 'undefined') {
  (window as any).process = {
    env: {
      API_KEY: '' // 实际运行中会由平台注入
    }
  };
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("无法找到用于挂载的根元素 root");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
