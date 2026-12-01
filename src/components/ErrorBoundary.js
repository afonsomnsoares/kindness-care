import React from 'react';
import { languageFromPathname } from '../i18n/language';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.headingRef = React.createRef();
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('ErrorBoundary: falha ao renderizar a aplicação', error, info);
  }

  componentDidUpdate(_prevProps, prevState) {
    if (!prevState.hasError && this.state.hasError) {
      this.headingRef.current?.focus({ preventScroll: true });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const isEn = languageFromPathname(window.location.pathname) === 'en';

    return (
      <div className="error-boundary" role="alert" aria-live="assertive">
        <h1 ref={this.headingRef} tabIndex={-1}>
          {isEn ? 'Something went wrong' : 'Ocorreu um erro'}
        </h1>
        <p>
          {isEn
            ? 'The page could not be displayed. Please try again.'
            : 'Não foi possível apresentar esta página. Tente novamente.'}
        </p>
        <button type="button" onClick={this.handleRetry}>
          {isEn ? 'Try again' : 'Tentar novamente'}
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
