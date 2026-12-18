import type { ReactNode } from 'react';
import styles from './AdminDashboard.module.css';

export interface DashboardKpi {
  label: string;
  value: string;
  detail?: string;
  icon: ReactNode;
  tone?: 'green' | 'saffron' | 'blue' | 'red';
}

export default function DashboardKpiCard({ metric }: { metric: DashboardKpi }) {
  return (
    <article className={`${styles.kpiCard} ${metric.tone ? styles[metric.tone] ?? '' : ''}`}>
      <span className={styles.kpiIcon} aria-hidden="true">
        {metric.icon}
      </span>
      <div className={styles.kpiCopy}>
        <span className={styles.kpiLabel}>{metric.label}</span>
        <strong className={styles.kpiValue}>{metric.value}</strong>
        {metric.detail && <span className={styles.kpiDetail}>{metric.detail}</span>}
      </div>
    </article>
  );
}
