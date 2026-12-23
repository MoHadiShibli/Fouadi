// The home-screen widgets: what each draws, for the system's widget task and for the app, which
// redraws them when it saves and when it goes to the background. Each is drawn in the app's look;
// on Automatic, in both, and the system shows the one for its own setting. Their taps open links
// into the app (links.ts).

import {
  requestWidgetUpdate,
  type WidgetInfo,
  type WidgetRepresentation,
  type WidgetTaskHandler,
} from 'react-native-android-widget';

import type { Theme } from '@/ui/theme';
import { stone, stoneOrnament, wood, woodOrnament } from '@/ui/tokens';

import { heartPxPerDp, tapsIn, wholeFrame } from './heartLayout';
import { contentBox, heartArt, heartPng, heartViewBox } from './heartPicture';
import { HeartWhole, ReviewsWidget, WirdWidget } from './panels';
import { widgetData, type WidgetData } from './widgetData';

/** The widgets' names, as the app's config declares them. */
export const WIDGETS = ['Heart', 'Wird', 'Reviews'] as const;

const WOOD: Theme = { name: 'wood', scheme: 'dark', colors: wood, ornament: woodOrnament };
const STONE: Theme = { name: 'stone', scheme: 'light', colors: stone, ornament: stoneOrnament };

async function draw(info: WidgetInfo, data: WidgetData, theme: Theme): Promise<React.JSX.Element> {
  if (info.widgetName === 'Heart') {
    const { width, height } = info;
    const pxPerDp = heartPxPerDp(width, height, info.screenInfo.density);
    const art = await heartArt(data, theme);
    const content = contentBox(art, heartViewBox(data.preferences.heartStyle));
    const frame = wholeFrame(content, width, height);
    const image = heartPng(
      art,
      width * pxPerDp,
      height * pxPerDp,
      { ...frame, scale: frame.scale * pxPerDp },
      pxPerDp,
    );
    return (
      <HeartWhole image={image} taps={tapsIn(frame, width, height)} width={width} height={height} />
    );
  }
  if (info.widgetName === 'Wird') {
    return (
      <WirdWidget
        view={data.view}
        days={data.days}
        theme={theme}
        width={info.width}
        height={info.height}
      />
    );
  }
  return <ReviewsWidget view={data.view} theme={theme} height={info.height} />;
}

/** One widget as it should look now. */
export async function drawWidget(info: WidgetInfo): Promise<WidgetRepresentation> {
  const data = await widgetData();
  const choice = data.preferences.theme;
  if (choice === 'system') {
    return { light: await draw(info, data, STONE), dark: await draw(info, data, WOOD) };
  }
  return draw(info, data, choice === 'stone' ? STONE : WOOD);
}

/** The system asks for a widget: added, resized, or its hourly refresh. Taps open their links. */
export const widgetTaskHandler: WidgetTaskHandler = async ({
  widgetInfo,
  widgetAction,
  renderWidget,
}) => {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  renderWidget(await drawWidget(widgetInfo));
};

let pending: ReturnType<typeof setTimeout> | null = null;

/** Redraws every widget on the home screen, a moment after the last call (saves come in bursts). */
export function refreshWidgets(): void {
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    for (const widgetName of WIDGETS) {
      requestWidgetUpdate({ widgetName, renderWidget: drawWidget }).catch(() => undefined);
    }
  }, 1500);
}
