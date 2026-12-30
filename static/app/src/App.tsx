import { useEffect, useState } from 'react';
import { view } from '@forge/bridge';
import { ProjectPage } from './ProjectPage';
import { SettingsPage } from './SettingsPage';
import { TimerPanel } from './TimerPanel';

function applyColorMode(colorMode: string | undefined) {
  const dark = colorMode === 'dark' || (colorMode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-color-mode', dark ? 'dark' : 'light');
}

export function App() {
  const [context, setContext] = useState<any>();

  useEffect(() => {
    view.theme.enable().catch(() => {});
    view.getContext().then(setContext);
  }, []);

  const colorMode = context?.theme?.colorMode as string | undefined;

  useEffect(() => {
    applyColorMode(colorMode);
    if (colorMode && colorMode !== 'auto') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyColorMode(colorMode);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [colorMode]);

  if (!context) return <p>Loading…</p>;
  if (context.moduleKey === 'timesheet-page') return <ProjectPage projectKey={context.extension.project.key} siteUrl={context.siteUrl} />;
  if (context.moduleKey === 'settings-page') return <SettingsPage />;
  return <TimerPanel />;
}
