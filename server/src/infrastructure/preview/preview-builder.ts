import type { PreviewDocumentBuilder, PreviewDocumentInput } from '../../application/ports/preview-document-builder.js';

const scriptLiteral = (value: string): string => JSON.stringify(value).replace(/<\/script/gi, '<\\/script');

export class SandboxedPreviewDocumentBuilder implements PreviewDocumentBuilder {
  build({ executionId, html, css, javascript }: PreviewDocumentInput): string {
    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>${css}</style>
  </head>
  <body>
    ${html}
    <script>
      (() => {
        const serialize = (value) => {
          if (typeof value === 'string') return value;
          try {
            return JSON.stringify(value, null, 2);
          } catch {
            return String(value);
          }
        };

        const postConsoleMessage = (level, args) => {
          // The iframe uses sandbox="allow-scripts" without allow-same-origin, which
          // makes its origin opaque. window.parent.location.origin is inaccessible
          // from inside the sandboxed context, so '*' is required here. The parent
          // validates the message origin and the 'codesnippets-preview' source tag.
          window.parent.postMessage(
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
          const reason = event.reason instanceof Error ? event.reason.message : event.reason;
          postConsoleMessage('error', ['Unhandled promise rejection', reason]);
        });

    const userScript = ${scriptLiteral(javascript)};

    const toExecutableScript = (source) => {
      if (window.Babel?.transform) {
        return window.Babel.transform(source, { presets: ['react'] }).code;
      }
      return source;
    };

    try {
      const executableScript = toExecutableScript(userScript);
      new Function(executableScript)();
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
    }
      })();
    </script>
  </body>
</html>`;
  }
}
