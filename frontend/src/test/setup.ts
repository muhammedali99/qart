import '@testing-library/jest-dom';

// jsdom lacks these browser APIs used by the UI.
window.scrollTo = (() => {}) as typeof window.scrollTo;
Element.prototype.scrollIntoView = function scrollIntoView() {};
window.matchMedia =
  window.matchMedia ||
  ((query: string) =>
    ({ matches: false, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as unknown as MediaQueryList);

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});
