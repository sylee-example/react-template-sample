import '@ant-design/v5-patch-for-react-19';
import '@testing-library/jest-dom/vitest';
import type { AgGridReactProps } from 'ag-grid-react';

// jsdom에 없는 브라우저 API 대체 (antd, AG Grid가 사용)
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

window.scrollTo = () => {};

window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const getComputedStyle = window.getComputedStyle.bind(window);
window.getComputedStyle = (element: Element) => getComputedStyle(element);

// license key 없이 테스트할 때 AG Grid Enterprise가 출력하는 안내문 제거
const consoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  if (typeof args[0] === 'string' && args[0].startsWith('*')) return;
  consoleError(...args);
};

vi.mock('ag-grid-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('ag-grid-react')>();
  const { createElement } = await import('react');
  const { gridApis } = await import('./grid');
  const AgGridReact = (props: AgGridReactProps) =>
    createElement(actual.AgGridReact, {
      ...props,
      onGridReady: (event) => {
        gridApis.push(event.api);
        props.onGridReady?.(event);
      },
    });
  return { ...actual, AgGridReact };
});
