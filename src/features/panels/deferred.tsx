import { createElement, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';

export interface DeferredComponent<P extends object> {
  Component: ComponentType<P>;
  register: (component: ComponentType<P>) => void;
  load: () => Promise<ComponentType<P>>;
}

export function createDeferredComponent<P extends object>(
  loadModule: () => Promise<ComponentType<P>>,
  fallback: (props: P) => ReactNode,
  options: { restorePanelFocus?: boolean } = {},
): DeferredComponent<P> {
  let registered: ComponentType<P> | null = null;
  let loading: Promise<ComponentType<P>> | null = null;

  const load = () => {
    loading ??= loadModule().then((component) => {
      registered = component;
      return component;
    });
    return loading;
  };

  function Deferred(props: P) {
    const [component, setComponent] = useState<ComponentType<P> | null>(() => registered);
    const waitedForLoad = useRef(false);
    useEffect(() => {
      if (component) return;
      waitedForLoad.current = true;
      let current = true;
      void load().then((loaded) => {
        if (current) setComponent(() => loaded);
      });
      return () => { current = false; };
    }, [component]);

    useEffect(() => {
      if (!component || !waitedForLoad.current || options.restorePanelFocus === false) return;
      waitedForLoad.current = false;
      const frame = window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('#panel-heading')?.focus({ preventScroll: window.scrollY === 0 });
      });
      return () => window.cancelAnimationFrame(frame);
    }, [component]);

    if (!component) return <>{fallback(props)}</>;
    return createElement(component, props);
  }

  return { Component: Deferred, register: (component) => { registered = component; }, load };
}
