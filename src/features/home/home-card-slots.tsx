import type { ComponentProps } from 'react';
import { createDeferredComponent } from '../panels/deferred';
import type DailyReapingCardComponent from './DailyReapingCard';
import type MapQuizCardComponent from './MapQuizCard';

type DailyReapingCardProps = ComponentProps<typeof DailyReapingCardComponent>;
type MapQuizCardProps = ComponentProps<typeof MapQuizCardComponent>;

function loadingCard(label: string) {
  return () => <p className="home-card-loading" role="status">{label}</p>;
}

export const dailyReapingCardSlot = createDeferredComponent<DailyReapingCardProps>(
  () => import('./home-cards').then((module) => module.DailyReapingCard),
  loadingCard('Opening today’s question…'),
);

export const mapQuizCardSlot = createDeferredComponent<MapQuizCardProps>(
  () => import('./home-cards').then((module) => module.MapQuizCard),
  loadingCard('Opening the map quiz…'),
);
