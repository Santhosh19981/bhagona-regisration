import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, SubscriptionPlan } from '../../services/api.service';
import { ToastrService } from 'ngx-toastr';
import { PlanPickerComponent } from '../../components/plan-picker/plan-picker.component';
import { PlanCheckoutService } from '../../services/plan-checkout.service';

@Component({
  selector: 'app-chef-registration',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PlanPickerComponent],
  templateUrl: './chef-registration.component.html',
  styleUrl: './chef-registration.component.css'
})
export class ChefRegistrationComponent {
  form!: FormGroup;
  showPassword = false;
  selectedFile: File | null = null;
  imagePreview: string | null = null;

  // Subscription plan
  plans: SubscriptionPlan[] = [];
  plansLoading = true;
  selectedPlan: SubscriptionPlan | null = null;
  planError = false;
  submitting = false;
  submitStage: 'payment' | 'saving' | null = null;

  constructor(
    private fb: FormBuilder,
    private api: ApiService,
    private router: Router,
    private toastr: ToastrService,
    private planCheckout: PlanCheckoutService
  ) {

  }

  ngOnInit() {
    this.form = this.fb.group({
      fullName: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      mobile: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      age: ['', [Validators.required, Validators.min(18)]],
      experience: ['', [Validators.required, Validators.min(0)]],
      address: ['', Validators.required],
      declaration: ['']
    }, { validators: this.experienceValidator });

    this.loadPlans();
  }

  loadPlans() {
    this.plansLoading = true;
    this.api.getPlans('chef').subscribe({
      next: (res: any) => {
        this.plans = res?.data || [];
        if (this.plans.length === 1) this.selectedPlan = this.plans[0];
        this.plansLoading = false;
      },
      error: () => {
        // No plans endpoint/plans: registration works as before.
        this.plans = [];
        this.plansLoading = false;
      }
    });
  }

  selectPlan(plan: SubscriptionPlan) {
    this.selectedPlan = plan;
    this.planError = false;
  }

  get submitLabel(): string {
    const p = this.selectedPlan;
    if (!p || p.is_free) return 'Complete Registration';
    if (this.planCheckout.hasPaid(p, this.form?.value?.email)) return 'Complete Registration';
    return `Pay ₹${Number(p.price).toLocaleString('en-IN')} & Register`;
  }

  // Custom validator to ensure experience doesn't exceed age
  experienceValidator(form: FormGroup) {
    const age = form.get('age')?.value;
    const experience = form.get('experience')?.value;

    if (age && experience && experience > age) {
      form.get('experience')?.setErrors({ exceedsAge: true });
      return { exceedsAge: true };
    }

    // Clear the error if validation passes
    if (form.get('experience')?.hasError('exceedsAge')) {
      const errors = form.get('experience')?.errors;
      if (errors) {
        delete errors['exceedsAge'];
        if (Object.keys(errors).length === 0) {
          form.get('experience')?.setErrors(null);
        }
      }
    }

    return null;
  }



  goBack() {
    this.router.navigate(['/']);
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.toastr.warning('File size should be less than 5MB');
        return;
      }
      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => {
        this.imagePreview = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  async submit() {
    if (this.submitting) return;
    if (!this.form.valid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.plans.length && !this.selectedPlan) {
      this.planError = true;
      document.getElementById('plan-step')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const formData = new FormData();

    // Append all form fields
    Object.keys(this.form.value).forEach(key => {
      formData.append(key, this.form.value[key]);
    });

    // Append additional fields
    formData.append('role', '2');
    formData.append('cookingStyle', '');

    // Append image if selected
    if (this.selectedFile) {
      formData.append('image', this.selectedFile);
    }

    this.submitting = true;
    const plan = this.selectedPlan;
    try {
      if (plan) {
        this.submitStage = plan.is_free ? 'saving' : 'payment';
        const fields = await this.planCheckout.paymentFields(plan, 2, {
          name: this.form.value.fullName, email: this.form.value.email, mobile: this.form.value.mobile
        });
        Object.entries(fields).forEach(([k, v]) => formData.append(k, v));
      }
    } catch (err: any) {
      this.submitting = false;
      this.submitStage = null;
      if (err?.dismissed) {
        this.toastr.info('Payment cancelled. Your details are kept; you can try again.');
      } else {
        this.toastr.error(err?.error?.message || err?.message || 'Could not start the payment');
      }
      return;
    }

    this.submitStage = 'saving';
    this.api.addUser(formData).subscribe({
      next: (res: any) => {
        const paid = plan && !plan.is_free;
        this.toastr.success(paid
          ? `🎉 Payment received! You're registered on the ${plan!.name} plan. It starts once your profile is approved.`
          : '🎉 Chef Registered Successfully!');
        this.planCheckout.clear();
        this.form.reset();
        this.selectedFile = null;
        this.imagePreview = null;
        this.submitting = false;
        this.submitStage = null;
        this.router.navigate(['/']);
      },
      error: (err) => {
        console.log('Error:', err);
        this.submitting = false;
        this.submitStage = null;
        const message = err?.error?.message || err?.message || 'Something went wrong';
        this.toastr.error(plan && !plan.is_free && this.planCheckout.hasPaid(plan, this.form.value.email)
          ? `${message}. Your payment is saved: fix the issue and press Complete Registration (you won't be charged again).`
          : message);
      }
    });
  }
}
