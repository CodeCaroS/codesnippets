import type { CreateSnippetRequest } from '@codesnippets/shared';
import type { SnippetTemplate } from './workspace-editor';

export const starterSnippet: CreateSnippetRequest = {
  title: 'New Custom Snippet',
  category: 'Examples',
  description: 'Edit the HTML and watch it compile.',
  tags: ['demo', 'workspace'],
  html:
    '<div class="snippet-demo-card">\n' +
    '  <h2>New Custom Snippet</h2>\n' +
    '  <p>Edit the HTML and watch me compile.</p>\n' +
    '  <button id="clickBtn">Click Me</button>\n' +
    '</div>',
  css:
    '/* Write your styling declarations here */\n' +
    'body { background: #050505; color: #e0e0e0; font-family: system-ui, sans-serif; padding: 24px; }\n' +
    '.snippet-demo-card { max-width: 320px; margin: 0 auto; border: 1px solid #222; background: #080808; padding: 24px; }\n' +
    '.snippet-demo-card h2 { margin: 0 0 8px; color: #c5a059; }\n' +
    '.snippet-demo-card p { color: #888; }\n' +
    '#clickBtn { border: 0; background: #c5a059; color: #000; padding: 10px 16px; cursor: pointer; box-shadow: 0 4px 12px rgba(197, 160, 89, 0.3); }',
  javascript:
    '// Write your runtime JS interactions here\n' +
    'const btn = document.getElementById("clickBtn");\n' +
    'if (btn) btn.addEventListener("click", () => console.log("Custom code running perfectly!"));',
};

export const snippetTemplates: SnippetTemplate[] = [
  {
    id: 'react-18-cdn',
    name: 'React 18 + CDN',
    title: 'React 18 + CDN',
    category: 'Frameworks',
    description: 'Stateful React 18 counter scaffold using CDN scripts and Babel Standalone.',
    tags: ['react', 'cdn', 'counter'],
    html:
      '<div id="root"></div>\n' +
      '<script crossorigin="anonymous" integrity="sha384-hD6/rw4ppMLGNu3tX5cjIb+uRZ7UkRJ6BPkLpg4hAu/6onKUg4lLsHAs9EBPT82L" src="https://unpkg.com/react@18.3.1/umd/react.development.js"></script>\n' +
      '<script crossorigin="anonymous" integrity="sha384-u6aeetuaXnQ38mYT8rp6sbXaQe3NL9t+IBXmnYxwkUI2Hw4bsp2Wvmx4yRQF1uAm" src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js"></script>\n' +
      '<script crossorigin="anonymous" integrity="sha384-tL0JdJBWAk5nHKZhc/dtWf7bZRpYP13x4HjH85NrwCr/JkBnrZ7RNBOAdDzJlpof" src="https://unpkg.com/@babel/standalone@7.28.4/babel.min.js"></script>',
    css:
      'body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050505; color: #e0e0e0; font-family: Inter, system-ui, sans-serif; }\n' +
      '.react-card { width: min(360px, calc(100vw - 32px)); border: 1px solid #222; background: #080808; padding: 24px; }\n' +
      '.react-card h1 { margin: 0 0 8px; color: #c5a059; font-size: 22px; }\n' +
      '.react-card p { color: #888; }\n' +
      '.react-card button { border: 0; background: #c5a059; color: #000; padding: 10px 14px; cursor: pointer; font-weight: 700; }',
    javascript:
      'const { useState } = React;\n' +
      'function App() {\n' +
      '  const [count, setCount] = useState(0);\n' +
      '  return (\n' +
      '    <main className="react-card">\n' +
      '      <h1>React 18 Counter</h1>\n' +
      '      <p>Interactive state is running inside the sandbox.</p>\n' +
      '      <button onClick={() => setCount(count + 1)}>Count: {count}</button>\n' +
      '    </main>\n' +
      '  );\n' +
      '}\n' +
      'ReactDOM.createRoot(document.getElementById("root")).render(<App />);',
  },
  {
    id: 'tailwind-bento',
    name: 'Tailwind Grid / Bento',
    title: 'Tailwind Grid / Bento',
    category: 'Layouts',
    description: 'Offline-compatible bento grid scaffold with utility-inspired class names and native CSS.',
    tags: ['grid', 'bento', 'layout'],
    html:
      '<section class="bento-grid">\n' +
      '  <article class="bento-card bento-card--wide"><span>01</span><h2>Launch Console</h2><p>Dense cards, sharp borders, and hover motion.</p></article>\n' +
      '  <article class="bento-card"><span>02</span><h2>Signals</h2><p>Track local runtime state.</p></article>\n' +
      '  <article class="bento-card"><span>03</span><h2>Warnings</h2><p>Surface risky states early.</p></article>\n' +
      '</section>',
    css:
      'body { margin: 0; min-height: 100vh; background: #050505; color: #e0e0e0; font-family: Inter, system-ui, sans-serif; padding: 24px; }\n' +
      '.bento-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }\n' +
      '.bento-card { border: 1px solid #222; background: #080808; padding: 20px; transition: transform .18s ease, border-color .18s ease; }\n' +
      '.bento-card:hover { transform: translateY(-2px); border-color: rgba(197, 160, 89, .5); }\n' +
      '.bento-card--wide { grid-column: span 2; }\n' +
      '.bento-card span { color: #c5a059; font-family: monospace; font-size: 11px; }\n' +
      '.bento-card h2 { margin: 12px 0 6px; }\n' +
      '.bento-card p { color: #888; }',
    javascript:
      'document.querySelectorAll(".bento-card").forEach((card) => {\n' +
      '  card.addEventListener("mouseenter", () => console.warn("Inspecting", card.querySelector("h2")?.textContent));\n' +
      '});',
  },
  {
    id: 'vue-3-cdn',
    name: 'Vue 3 + CDN',
    title: 'Vue 3 + CDN',
    category: 'Frameworks',
    description: 'Vue 3 Composition API playground loaded from CDN.',
    tags: ['vue', 'cdn', 'composition-api'],
    html:
      '<div id="app">\n' +
      '  <section class="vue-card">\n' +
      '    <h1>{{ message }}</h1>\n' +
      '    <input v-model="message" />\n' +
      '    <button @click="count++">Interactions: {{ count }}</button>\n' +
      '  </section>\n' +
      '</div>\n' +
      '<script crossorigin="anonymous" integrity="sha384-o0XhjjchKAjA3RDDJZatNHsCZEyZGduAW1aoWEOks1/88a83+CPVAdJfYVcM6G/A" src="https://unpkg.com/vue@3.5.22/dist/vue.global.js"></script>',
    css:
      'body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050505; color: #e0e0e0; font-family: Inter, system-ui, sans-serif; }\n' +
      '.vue-card { width: min(360px, calc(100vw - 32px)); border: 1px solid #222; background: #080808; padding: 24px; display: grid; gap: 12px; }\n' +
      '.vue-card h1 { color: #c5a059; margin: 0; }\n' +
      '.vue-card input { background: #000; border: 1px solid #222; color: #e0e0e0; padding: 10px; }\n' +
      '.vue-card button { border: 0; background: #c5a059; color: #000; padding: 10px; cursor: pointer; font-weight: 700; }',
    javascript:
      'const { createApp, ref } = Vue;\n' +
      'createApp({\n' +
      '  setup() {\n' +
      '    const message = ref("Vue 3 Sandbox");\n' +
      '    const count = ref(0);\n' +
      '    return { message, count };\n' +
      '  }\n' +
      '}).mount("#app");',
  },
];
