import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService, SubscriptionPlan } from './api.service';
import { openRazorpayCheckout, RazorpayResult } from './razorpay-checkout';

/**
 * Registration payment step. For a paid plan it creates the Razorpay order and opens checkout;
 * the account itself is created afterwards by /addUser, which verifies the payment.
 * A completed payment is remembered so retrying after an error doesn't charge again.
 */
@Injectable({ providedIn: 'root' })
export class PlanCheckoutService {
  private paid: { key: string; result: RazorpayResult } | null = null;

  constructor(private api: ApiService) { }

  /** Fields to add to the registration form for the chosen plan. */
  async paymentFields(
    plan: SubscriptionPlan,
    role: 2 | 3,
    person: { name: string; email: string; mobile: string }
  ): Promise<Record<string, string>> {
    const fields: Record<string, string> = { plan_id: String(plan.id) };
    if (plan.is_free) return fields;

    const key = `${plan.id}|${person.email.trim().toLowerCase()}`;
    if (this.paid?.key !== key) {
      const order: any = await firstValueFrom(this.api.createRegistrationOrder({
        plan_id: plan.id, role, email: person.email.trim(), mobile: person.mobile.trim(), name: person.name.trim()
      }));
      const result = await openRazorpayCheckout(order, {
        description: `${plan.name} plan · ${role === 2 ? 'Chef' : 'Vendor'} registration`,
        prefill: { name: person.name, email: person.email, contact: person.mobile }
      });
      this.paid = { key, result };
    }
    return { ...fields, ...this.paid.result };
  }

  /** True when a payment for this plan and email is already done. */
  hasPaid(plan: SubscriptionPlan | null, email: string): boolean {
    return !!plan && this.paid?.key === `${plan.id}|${String(email || '').trim().toLowerCase()}`;
  }

  clear() {
    this.paid = null;
  }
}
