import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { SubscriptionPlan } from '../../services/api.service';

/** Colour accents per plan theme (full class names so Tailwind keeps them). */
const THEMES: Record<string, { bar: string; chip: string; check: string }> = {
  slate:   { bar: 'from-slate-400 to-slate-600',   chip: 'bg-slate-100 text-slate-700',   check: 'text-slate-500' },
  blue:    { bar: 'from-sky-500 to-blue-600',      chip: 'bg-blue-50 text-blue-700',      check: 'text-blue-500' },
  emerald: { bar: 'from-emerald-500 to-teal-600',  chip: 'bg-emerald-50 text-emerald-700', check: 'text-emerald-500' },
  orange:  { bar: 'from-orange-500 to-red-500',    chip: 'bg-orange-50 text-orange-700',  check: 'text-orange-500' },
  purple:  { bar: 'from-violet-500 to-purple-600', chip: 'bg-violet-50 text-violet-700',  check: 'text-violet-500' },
  gold:    { bar: 'from-amber-400 to-yellow-600',  chip: 'bg-amber-50 text-amber-700',    check: 'text-amber-500' },
};

@Component({
  selector: 'app-plan-picker',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './plan-picker.component.html'
})
export class PlanPickerComponent {
  @Input() plans: SubscriptionPlan[] = [];
  @Input() selectedId: number | null = null;
  @Input() loading = false;
  @Input() showError = false;
  @Output() select = new EventEmitter<SubscriptionPlan>();

  expanded = new Set<number>();
  static readonly FEATURES_SHOWN = 4;

  theme(p: SubscriptionPlan) {
    return THEMES[p.theme] || THEMES['slate'];
  }

  period(p: SubscriptionPlan): string {
    const m = p.duration_months;
    if (!m) return p.is_free ? 'forever' : 'one-time';
    if (m === 1) return 'month';
    if (m === 12) return 'year';
    if (m % 12 === 0) return `${m / 12} years`;
    return `${m} months`;
  }

  features(p: SubscriptionPlan): string[] {
    return this.expanded.has(p.id) ? p.features : p.features.slice(0, PlanPickerComponent.FEATURES_SHOWN);
  }

  hiddenCount(p: SubscriptionPlan): number {
    return Math.max(p.features.length - PlanPickerComponent.FEATURES_SHOWN, 0);
  }

  toggleFeatures(p: SubscriptionPlan, event: Event) {
    event.stopPropagation();
    this.expanded.has(p.id) ? this.expanded.delete(p.id) : this.expanded.add(p.id);
  }

  choose(p: SubscriptionPlan) {
    this.select.emit(p);
  }
}
