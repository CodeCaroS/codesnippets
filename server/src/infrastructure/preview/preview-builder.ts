import type { PreviewDocumentBuilder, PreviewDocumentInput } from '../../application/ports/preview-document-builder.js';

/** Escapes every "<", so neither "</script" nor "<!--<script" in user code can end or extend the inline script. */
const scriptLiteral = (value: string): string => JSON.stringify(value).replace(/</g, '\\u003c');

const styleContent = (value: string): string => value.replace(/<\/(style)/gi, '<\\/$1');

/**
 * Snippet code is untrusted. Only https is reachable, so previews cannot probe plain-http services
 * on this machine or the local network; frames, forms and base-URL changes are blocked.
 */
const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' https: blob:",
  "style-src 'unsafe-inline' https:",
  'img-src https: data: blob:',
  'font-src https: data:',
  'media-src https: data: blob:',
  'connect-src https:',
  'worker-src blob:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/**
 * The first script of the document. It captures console output before any user code runs, and holds the JavaScript
 * tab until the page is parsed. The code becomes a classic script, so its functions work in onclick.
 */
const bridge = (executionId: string, javascript: string): string => `
      (() => {
        // The JavaScript tab shares the global scope, so a snippet can redeclare these names.
        const { parent, Element, Error, Map, Set } = window;

        const describeError = (error) => {
          const name = String(error);
          const stack = typeof error.stack === 'string' ? error.stack : '';
          return stack.startsWith(name) ? stack : [name, stack].filter(Boolean).join('\\n');
        };

        // JSON knows none of these and would print {} or nothing.
        const toJsonValue = (_key, value) => {
          if (value instanceof Error) return describeError(value);
          if (value instanceof Map) return { ['Map(' + value.size + ')']: [...value] };
          if (value instanceof Set) return { ['Set(' + value.size + ')']: [...value] };
          if (value instanceof Element) return value.outerHTML.slice(0, 1000);
          if (typeof value === 'bigint') return value + 'n';
          return value;
        };

        const serialize = (value) => {
          if (typeof value === 'string') return value;
          try {
            if (typeof value === 'bigint' || value instanceof Error || value instanceof Element) return toJsonValue('', value);
            return JSON.stringify(value, toJsonValue, 2) ?? String(value);
          } catch {
            return String(value);
          }
        };

        const postConsoleMessage = (level, args) => {
          // The iframe uses sandbox="allow-scripts" without allow-same-origin, which
          // makes its origin opaque. window.parent.location.origin is inaccessible
          // from inside the sandboxed context, so '*' is required here. The parent
          // validates the source window, the execution ID and the 'codesnippets-preview' source tag.
          parent.postMessage(
            {
              source: 'codesnippets-preview',
              type: 'console',
              executionId: ${scriptLiteral(executionId)},
              level,
              args: args.map(serialize),
            },
            '*',
          );
        };

        ['log', 'info', 'warn', 'error'].forEach((level) => {
          const original = console[level].bind(console);
          console[level] = (...args) => {
            postConsoleMessage(level, args);
            original(...args);
          };
        });

        window.addEventListener('error', (event) => {
          postConsoleMessage('error', [event.message]);
        });

        window.addEventListener('unhandledrejection', (event) => {
          postConsoleMessage('error', ['Unhandled promise rejection', event.reason]);
        });

        const userScript = ${scriptLiteral(javascript)};

        const toExecutableScript = (source) => {
          if (window.Babel?.transform) {
            return window.Babel.transform(source, { presets: ['react'] }).code;
          }
          return source;
        };

        const runUserScript = () => {
          delete window.codesnippetsRun;
          document.removeEventListener('readystatechange', runUserScript);
          try {
            const script = document.createElement('script');
            script.textContent = toExecutableScript(userScript);
            (document.body ?? document.documentElement).append(script);
            script.remove();
          } catch (error) {
            console.error(error);
          }
        };

        // The script after the HTML calls it. An unclosed comment or element in the HTML swallows that script;
        // then it runs as soon as the page is parsed, still before DOMContentLoaded.
        window.codesnippetsRun = runUserScript;
        document.addEventListener('readystatechange', runUserScript);
      })();
    `;

export class SandboxedPreviewDocumentBuilder implements PreviewDocumentBuilder {
  build({ executionId, html, css, javascript }: PreviewDocumentInput): string {
    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy}" />
    <meta name="referrer" content="no-referrer" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script>${bridge(executionId, javascript)}</script>
    <style>${styleContent(css)}</style>
  </head>
  <body>
    ${html}
    <script>codesnippetsRun()</script>
  </body>
</html>`;
  }
}
