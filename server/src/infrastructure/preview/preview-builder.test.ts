import { describe, expect, it } from 'vitest';
import { SandboxedPreviewDocumentBuilder } from './preview-builder.js';

describe('preview builder', () => {
  const previewBuilder = new SandboxedPreviewDocumentBuilder();

  it('keeps user JavaScript as data so Babel can transform JSX in the sandbox', () => {
    const document = previewBuilder.build({
      executionId: '6dce4941-5a76-45a8-a05d-0a0c7c9459c7',
      html: '<div id="root"></div><script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>',
      css: '',
      javascript: 'ReactDOM.createRoot(document.getElementById("root")).render(<App />);',
    });

    expect(document).toContain('const userScript =');
    expect(document).toContain('window.Babel.transform');
    expect(document).toContain('render(\\u003cApp />)');
  });

  it('escapes closing script tags inside user JavaScript', () => {
    const document = previewBuilder.build({
      executionId: '6dce4941-5a76-45a8-a05d-0a0c7c9459c7',
      html: '',
      css: '',
      javascript: 'console.log("</script>")',
    });

    expect(document).toContain('\\u003c/script>');
    expect(document).not.toContain('console.log("</script>")');
  });

  it('escapes script-state and style breakouts', () => {
    const document = previewBuilder.build({
      executionId: '6dce4941-5a76-45a8-a05d-0a0c7c9459c7',
      html: '',
      css: 'a::after { content: "</style><script>alert(1)</script>"; }',
      javascript: 'const marker = "<!--<script>";',
    });

    expect(document).not.toContain('<!--<script>');
    expect(document.match(/<\/style>/g)).toHaveLength(1);
  });

  it('restricts previews to https resources without frames, forms or base changes', () => {
    const document = previewBuilder.build({
      executionId: '6dce4941-5a76-45a8-a05d-0a0c7c9459c7',
      html: '',
      css: '',
      javascript: '',
    });

    expect(document.indexOf('Content-Security-Policy')).toBeLessThan(document.indexOf('<script>'));
    expect(document.indexOf('<script>')).toBeLessThan(document.indexOf('<style>'));
    expect(document).toContain("default-src 'none'");
    expect(document).toContain('connect-src https:;');
  });

  it('includes the execution ID in every console message', () => {
    const document = previewBuilder.build({
      executionId: '6dce4941-5a76-45a8-a05d-0a0c7c9459c7',
      html: '',
      css: '',
      javascript: '',
    });

    expect(document).toContain('executionId: "6dce4941-5a76-45a8-a05d-0a0c7c9459c7"');
    expect(document).toContain("['log', 'info', 'warn', 'error']");
    expect(document).toContain("window.addEventListener('unhandledrejection'");
  });
});
