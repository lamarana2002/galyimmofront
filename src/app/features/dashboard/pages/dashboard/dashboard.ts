import { Component, ChangeDetectionStrategy, computed, inject, OnInit, signal } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { CommonModule } from '@angular/common';
import {
  lucideBanknote,
  lucideArrowRight,
  lucidePlusCircle,
  lucideUsers,
  lucideFileText,
  lucideAlertTriangle,
  lucideCalendarClock,
  lucideMessageCircleWarning,
  lucideHouse,
  lucideWrench,
  lucideReceipt,
  lucideFileSignature,
  lucideTrendingUp,
} from '@ng-icons/lucide';
import { RouterLink } from '@angular/router';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { QuickPaymentModalComponent } from '../../../../shared/components/quick-payment-modal/quick-payment-modal';
import {
  ApexAxisChartSeries,
  ApexChart,
  ApexXAxis,
  ApexDataLabels,
  ApexTooltip,
  ApexStroke,
  NgApexchartsModule,
  ApexPlotOptions,
  ApexYAxis,
  ApexFill,
  ApexLegend,
  ApexNonAxisChartSeries,
} from 'ng-apexcharts';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { DashboardService } from '../../services/dashboard.service';
import { IDashboardSummary, IOccupancySummary, IRevenueTrendPoint } from '../../models/dashboard-summary.model';

export type ChartOptions = {
  series: ApexAxisChartSeries | ApexNonAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  stroke: ApexStroke;
  tooltip: ApexTooltip;
  dataLabels: ApexDataLabels;
  plotOptions: ApexPlotOptions;
  yaxis: ApexYAxis;
  fill: ApexFill;
  legend: ApexLegend;
  labels: string[];
  colors: string[];
};

const MONTH_LABELS: Record<string, string> = {
  '01': 'Jan', '02': 'Fév', '03': 'Mar', '04': 'Avr', '05': 'Mai', '06': 'Juin',
  '07': 'Juil', '08': 'Août', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Déc',
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    NgIconComponent,
    RouterLink,
    NgApexchartsModule,
    HasPermissionDirective,
    QuickPaymentModalComponent,
  ],
  providers: [
    provideIcons({
      lucideBanknote,
      lucideArrowRight,
      lucidePlusCircle,
      lucideUsers,
      lucideFileText,
      lucideAlertTriangle,
      lucideCalendarClock,
      lucideMessageCircleWarning,
      lucideHouse,
      lucideWrench,
      lucideReceipt,
      lucideFileSignature,
      lucideTrendingUp,
    }),
  ],
  templateUrl: './dashboard.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);

  userName = this.authService.user()?.prenom || 'Propriétaire';

  showQuickPayment = signal(false);

  loading = signal(true);
  error = signal<string | null>(null);
  summary = signal<IDashboardSummary | null>(null);

  revenueChartOptions: ChartOptions | null = null;
  occupancyChartOptions: ChartOptions | null = null;

  collectedPercent = computed(() => {
    const rc = this.summary()?.rent_collection;
    if (!rc || rc.expected <= 0) return 0;
    return Math.min(100, Math.round((rc.collected / rc.expected) * 100));
  });

  // Vrai si au moins un des deux blocs qui alimentent l'activité récente est
  // accessible (ni l'un ni l'autre = pas la permission, pas juste "rien à afficher" —
  // dashboard-response.md §2.1).
  hasActivityAccess = computed(() => {
    const s = this.summary();
    return !!s?.recent_payments || !!s?.recent_leases;
  });

  hasRevenueChart = computed(() => !!this.summary()?.revenue_trend);
  hasOccupancyChart = computed(() => !!this.summary()?.occupancy);
  hasAnyChart = computed(() => this.hasRevenueChart() || this.hasOccupancyChart());

  hasAnyAlert = computed(() => {
    const s = this.summary();
    if (!s) return false;
    return !!s.leases_to_handle || s.tickets_open_count !== null;
  });

  // Fusionne paiements et baux récents en une seule chronologie (front-changes.md
  // n'a pas de flux d'activité unique : on combine les deux listes du résumé).
  recentActivity = computed(() => {
    const s = this.summary();
    if (!s) return [];

    const payments = (s.recent_payments ?? []).map((p) => ({
      kind: 'payment' as const,
      date: p.paid_at,
      title: `Paiement reçu — ${p.locataire.full_name}`,
      subtitle: `${p.unite_location.unit_number ?? p.property.name} · ${p.amount.toLocaleString('fr-FR')} GNF`,
      // Référence sans ambiguïté de l'unité, utile en info-bulle (dashboard-response.md §2.4).
      unitCode: p.unite_location.unit_code,
    }));

    const leases = (s.recent_leases ?? []).map((l) => ({
      kind: 'lease' as const,
      date: l.date_location,
      title: `Bail signé — ${l.locataire.full_name}`,
      subtitle: `${l.unite_location.unit_number ?? l.property.name} · ${l.reference}`,
      unitCode: l.unite_location.unit_code,
    }));

    return [...payments, ...leases]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  });

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.loading.set(true);
    this.error.set(null);

    this.dashboardService.getSummary().subscribe({
      next: (res) => {
        this.summary.set(res.data);
        if (res.data.revenue_trend) this.buildRevenueChart(res.data.revenue_trend);
        if (res.data.occupancy) this.buildOccupancyChart(res.data.occupancy);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Erreur lors du chargement du tableau de bord.');
        this.loading.set(false);
      },
    });
  }

  private buildRevenueChart(trend: IRevenueTrendPoint[]): void {
    const categories = trend.map((p) => {
      const [, month] = p.month.split('-');
      return MONTH_LABELS[month] ?? p.month;
    });
    const values = trend.map((p) => p.collected);

    this.revenueChartOptions = {
      series: [{ name: 'Encaissé (GNF)', data: values }],
      chart: { type: 'area', fontFamily: 'inherit', height: 300, toolbar: { show: false } },
      dataLabels: { enabled: false },
      stroke: { curve: 'smooth', width: 2, colors: ['#b35a3e'] },
      fill: {
        type: 'gradient',
        gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.05, stops: [0, 90, 100] },
      },
      xaxis: { categories, axisBorder: { show: false }, axisTicks: { show: false } },
      yaxis: {
        labels: {
          formatter: (val: number) => (val / 1000).toFixed(0) + ' k',
        },
      },
      tooltip: { theme: 'light' },
    } as unknown as ChartOptions;
  }

  private buildOccupancyChart(o: IOccupancySummary): void {
    this.occupancyChartOptions = {
      series: [o.rented, o.available, o.maintenance, o.reserved],
      chart: { type: 'donut', height: 280, fontFamily: 'inherit' },
      labels: ['Louées', 'Disponibles', 'En maintenance', 'Réservées'],
      colors: ['#0e7c5a', '#b35a3e', '#c8872e', '#6b7280'],
      plotOptions: {
        pie: { donut: { size: '70%', labels: { show: true, name: { show: true }, value: { show: true } } } },
      },
      dataLabels: { enabled: false },
      legend: { position: 'bottom' },
    } as unknown as ChartOptions;
  }
}
