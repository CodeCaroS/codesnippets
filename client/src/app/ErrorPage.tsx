import { Link, useRouteError } from 'react-router';

export const NotFoundPage = () => (
  <section className="reference-scroll-page">
    <h1>Page not found</h1>
    <Link className="reference-button" to="/">Open workspace</Link>
  </section>
);

export const ErrorPage = () => {
  const error = useRouteError();
  return (
    <section className="reference-scroll-page" role="alert">
      <h1>Something went wrong</h1>
      <p>{error instanceof Error ? error.message : 'Unknown error'}</p>
      <p>Unsaved edits are kept in this browser.</p>
      <a className="reference-button" href="/">Reload workspace</a>
    </section>
  );
};
