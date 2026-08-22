import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SellerService } from '../../services/seller.service';
import { BikeMlService } from '../../services/bike-ml.service';
import { ToastService } from '../../services/toast.service';
import { Bike } from '../../models/models';

@Component({
  selector: 'app-add-bike',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './add-bike.component.html',
  styleUrl: './add-bike.component.css'
})
export class AddBikeComponent implements OnInit {
  private readonly fb     = inject(FormBuilder);
  private readonly seller = inject(SellerService);
  private readonly ml     = inject(BikeMlService);
  private readonly toast  = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route  = inject(ActivatedRoute);

  editMode = signal<boolean>(false);
  bikeId = signal<number | null>(null);
  currentStep = signal<number>(1);
  loading = signal<boolean>(false);

  // Forms definition
  step1Form!: FormGroup;
  step2Form!: FormGroup;
  step3Form!: FormGroup;
  step4Form!: FormGroup;
  step5Form!: FormGroup;

  // Options
  readonly brands = ['Honda', 'Yamaha', 'Bajaj', 'Suzuki', 'TVS', 'Hero', 'KTM', 'Vespa'];
  readonly conditions = ['Excellent', 'Good', 'Fair', 'Poor'];
  readonly fuelTypes = ['Petrol', 'Electric', 'Hybrid'];
  readonly transmissions = ['Manual', 'Auto'];
  readonly provinces = ['Western', 'Central', 'Southern', 'Northern', 'Eastern', 'North Western', 'North Central', 'Uva', 'Sabaragamuwa'];
  readonly districtsByProvince: Record<string, string[]> = {
    'Western': ['Colombo', 'Gampaha', 'Kalutara'],
    'Central': ['Kandy', 'Matale', 'Nuwara Eliya'],
    'Southern': ['Galle', 'Matara', 'Hambantota'],
    'Northern': ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'],
    'Eastern': ['Ampara', 'Batticaloa', 'Trincomalee'],
    'North Western': ['Kurunegala', 'Puttalam'],
    'North Central': ['Anuradhapura', 'Polonnaruwa'],
    'Uva': ['Badulla', 'Monaragala'],
    'Sabaragamuwa': ['Ratnapura', 'Kegalle']
  };

  modelsByBrand: Record<string, string[]> = {
    'Honda':  ['Dio', 'CB Shine', 'CB Unicorn', 'Hornet', 'CB150R'],
    'Yamaha': ['FZ', 'R15', 'MT15', 'FZS', 'Saluto'],
    'Bajaj':  ['Pulsar', 'Avenger', 'CT100', 'Platina'],
    'Suzuki': ['Gixxer', 'GSX', 'Burgman', 'Bandit'],
    'TVS':    ['Apache', 'Jupiter', 'Ntorq', 'Star City'],
    'Hero':   ['Splendor', 'Passion', 'Glamour', 'Xtreme'],
    'KTM':    ['Duke 200', 'Duke 390', 'RC 125'],
    'Vespa':  ['SXL', 'VXL', 'Notte'],
  };

  // Step 6 Uploads
  documents = signal<any>({ regBook: null, insuranceCert: null, serviceRecords: null });
  bikeBookImageUrl = signal<string | null>(null);
  images = signal<string[]>([]);
  primaryImageIndex = signal<number>(0);
  imageDragOver = signal<boolean>(false);
  uploadingImages = signal<boolean>(false);

  // Step 3 Pricing AI States
  predictedPrice = signal<number>(0);
  suggestedBargain = signal<number>(0);
  healthScore = signal<number>(85);
  resaleValue = signal<number>(0);
  valuationCalculated = signal<boolean>(false);

  // Step 4 Features
  featureTagInput = '';
  additionalFeatures = signal<string[]>([]);

  ngOnInit(): void {
    this.initForms();
    this.checkEditMode();
  }

  private initForms(): void {
    const currentYear = new Date().getFullYear();

    this.step1Form = this.fb.group({
      brand: ['', Validators.required],
      model: ['', Validators.required],
      variant: [''],
      year: [2020, [Validators.required, Validators.min(1990), Validators.max(currentYear)]],
      regYear: [2020, [Validators.min(1990), Validators.max(currentYear)]],
      engineCC: [150, [Validators.required, Validators.min(50), Validators.max(1500)]],
      fuelType: ['Petrol', Validators.required],
      transmission: ['Manual', Validators.required],
      color: ['', Validators.required]
    });

    this.step2Form = this.fb.group({
      mileage: [10000, [Validators.required, Validators.min(0)]],
      ownerCount: [1, [Validators.required, Validators.min(1)]],
      condition: ['Good', Validators.required],
      accidentHistory: ['None', Validators.required],
      serviceHistory: ['Full', Validators.required],
      insuranceStatus: ['Active', Validators.required],
      regBookAvailable: ['Yes', Validators.required],
      chassisNumber: ['', Validators.required]
    });

    this.step3Form = this.fb.group({
      price: [0, [Validators.required, Validators.min(10000)]]
    });

    this.step4Form = this.fb.group({
      description: ['', Validators.required]
    });

    this.step5Form = this.fb.group({
      province: ['', Validators.required],
      district: ['', Validators.required],
      city: ['', Validators.required]
    });
  }

  /** When ?id= is present, load that listing and pre-fill every wizard step. */
  private checkEditMode(): void {
    const id = this.route.snapshot.queryParamMap.get('id');
    if (!id) return;

    const bikeId = Number(id);
    if (Number.isNaN(bikeId)) return;

    this.editMode.set(true);
    this.bikeId.set(bikeId);
    this.loading.set(true);

    this.seller.getBikeById(bikeId).subscribe({
      next: (bike) => {
        this.loading.set(false);
        if (!bike) {
          this.toast.error('That listing could not be found.');
          this.router.navigate(['/seller/listings']);
          return;
        }
        this.populateForms(bike);
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Could not load the listing for editing.');
        this.router.navigate(['/seller/listings']);
      }
    });
  }

  private populateForms(bike: Bike): void {
    this.step1Form.patchValue({
      brand: bike.brand,
      model: bike.model,
      variant: bike.variant ?? '',
      year: bike.year,
      regYear: bike.regYear ?? bike.year,
      engineCC: bike.engineCC,
      fuelType: bike.fuelType,
      transmission: bike.transmission,
      color: bike.color
    });

    this.step2Form.patchValue({
      mileage: bike.mileage,
      ownerCount: bike.ownerCount,
      condition: bike.condition,
      accidentHistory: bike.accidentHistory,
      serviceHistory: bike.serviceHistory,
      insuranceStatus: bike.insurance,
      regBookAvailable: 'Yes'
    });

    this.step3Form.patchValue({ price: bike.price });
    this.step4Form.patchValue({ description: bike.description ?? '' });

    // location is stored as "City, District"; province isn't persisted, so it
    // is inferred from the district where possible.
    const [city, district] = (bike.location || '').split(',').map(part => part.trim());
    const province = this.provinceForDistrict(district);
    this.step5Form.patchValue({ province, district: district ?? '', city: city ?? '' });

    this.images.set([...(bike.imageUrls ?? [])]);
    this.additionalFeatures.set([...(bike.additionalFeatures ?? [])]);
    this.predictedPrice.set(bike.price);
  }

  private provinceForDistrict(district?: string): string {
    if (!district) return '';
    const match = Object.entries(this.districtsByProvince)
      .find(([, districts]) => districts.includes(district));
    return match ? match[0] : '';
  }

  get models(): string[] {
    const brand = this.step1Form.get('brand')?.value;
    return this.modelsByBrand[brand] || [];
  }

  get districts(): string[] {
    const prov = this.step5Form.get('province')?.value;
    return this.districtsByProvince[prov] || [];
  }

  onBrandChange(): void { this.step1Form.get('model')?.setValue(''); }
  onProvinceChange(): void { this.step5Form.get('district')?.setValue(''); }

  nextStep(): void {
    if (this.currentStep() === 1 && this.step1Form.invalid) { this.step1Form.markAllAsTouched(); return; }
    if (this.currentStep() === 2 && this.step2Form.invalid) { this.step2Form.markAllAsTouched(); return; }
    
    if (this.currentStep() === 2) {
      this.calculateAiPrice(); // Trigger AI price logic when moving to Step 3
    }
    
    if (this.currentStep() === 3 && this.step3Form.invalid) { this.step3Form.markAllAsTouched(); return; }
    if (this.currentStep() === 4 && this.step4Form.invalid) { this.step4Form.markAllAsTouched(); return; }
    if (this.currentStep() === 5 && this.step5Form.invalid) { this.step5Form.markAllAsTouched(); return; }
    
    if (this.currentStep() < 6) {
      this.currentStep.update(s => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      this.publishListing();
    }
  }

  prevStep(): void {
    if (this.currentStep() > 1) {
      this.currentStep.update(s => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  onFileSelect(field: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];

      const docs = this.documents();
      docs[field] = 'Uploading...';
      this.documents.set({ ...docs });

      this.seller.uploadImages([file]).subscribe({
        next: (urls) => {
          if (urls && urls.length > 0) {
            const updated = this.documents();
            updated[field] = file.name;
            this.documents.set({ ...updated });

            if (field === 'regBook') {
              this.bikeBookImageUrl.set(urls[0]);
            }
            this.toast.success('Document uploaded successfully.');
          }
        },
        error: (err) => {
          const updated = this.documents();
          updated[field] = null;
          this.documents.set({ ...updated });

          if (field === 'regBook') {
            this.bikeBookImageUrl.set(null);
          }
          const msg = typeof err?.error === 'string' ? err.error : (err?.error?.message || 'Document upload failed. Please try again.');
          this.toast.error(msg);
        }
      });
      input.value = '';
    }
  }
  removeDocument(field: string): void {
    const docs = this.documents();
    docs[field] = null;
    this.documents.set({ ...docs });
    if (field === 'regBook') {
      this.bikeBookImageUrl.set(null);
    }
  }

  onImageDrop(event: DragEvent): void {
    event.preventDefault();
    this.imageDragOver.set(false);
    if (event.dataTransfer?.files) this.uploadImages(event.dataTransfer.files);
  }
  onImageSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) this.uploadImages(input.files);
    // Reset so picking the same file again still fires a change event
    input.value = '';
  }

  /** Sends the chosen photos to the API and keeps the returned URLs. */
  private uploadImages(fileList: FileList): void {
    const files = Array.from(fileList).filter(file => file.type.startsWith('image/'));
    if (files.length === 0) {
      this.toast.error('Please choose image files only (JPG, PNG, WEBP or GIF).');
      return;
    }

    this.uploadingImages.set(true);
    this.seller.uploadImages(files).subscribe({
      next: (urls) => {
        this.images.set([...this.images(), ...urls]);
        this.uploadingImages.set(false);
        this.toast.success(`${urls.length} photo${urls.length === 1 ? '' : 's'} uploaded.`);
      },
      error: (err) => {
        this.uploadingImages.set(false);
        this.toast.error(err?.error || 'Image upload failed. Please try again.');
      }
    });
  }

  deleteImage(index: number): void {
    const list = [...this.images()];
    list.splice(index, 1);
    this.images.set(list);
    if (this.primaryImageIndex() >= list.length) {
      this.primaryImageIndex.set(0);
    }
  }

  private calculateAiPrice(): void {
    this.valuationCalculated.set(false);
    const base = this.step1Form.get('brand')?.value === 'Honda' ? 450000 : 600000;
    const mileage = this.step2Form.get('mileage')?.value || 10000;
    this.predictedPrice.set(base - mileage * 2);
    this.suggestedBargain.set(this.predictedPrice() * 0.9);
    this.resaleValue.set(this.predictedPrice() * 0.85);
    this.healthScore.set(88);
    this.valuationCalculated.set(true);
    
    if (!this.step3Form.get('price')?.value) {
      this.step3Form.get('price')?.setValue(Math.round(this.predictedPrice()));
    }
  }

  get priceDiffPercentage(): number {
    const ask = this.step3Form.get('price')?.value || 0;
    const pred = this.predictedPrice();
    if (pred === 0) return 0;
    return Math.round(((ask - pred) / pred) * 100);
  }

  addFeatureTag(): void {
    if (this.featureTagInput.trim()) {
      const current = this.additionalFeatures();
      if (!current.includes(this.featureTagInput.trim())) {
        current.push(this.featureTagInput.trim());
        this.additionalFeatures.set([...current]);
      }
      this.featureTagInput = '';
    }
  }
  removeFeatureTag(index: number): void {
    const current = this.additionalFeatures();
    current.splice(index, 1);
    this.additionalFeatures.set([...current]);
  }

  publishListing(): void {
    if (!this.step2Form.get('chassisNumber')?.value?.trim()) {
      this.toast.error('Chassis number is required.');
      this.currentStep.set(2);
      return;
    }

    if (!this.bikeBookImageUrl()) {
      this.toast.error('Vehicle Book is required to complete the bike listing.');
      this.currentStep.set(6);
      return;
    }

    if (this.images().length < 3) {
      this.toast.error('Please upload at least 3 bike photos.');
      this.currentStep.set(6);
      return;
    }

    this.loading.set(true);
    const s1 = this.step1Form.value;
    const s2 = this.step2Form.value;
    const s3 = this.step3Form.value;
    const s4 = this.step4Form.value;
    const s5 = this.step5Form.value;

    const bikeData = {
      title: `${s1.brand} ${s1.model} ${s1.year}`,
      brand: s1.brand, model: s1.model, variant: s1.variant,
      bikeType: s1.engineCC > 200 ? 'Superbikes' : 'Motorbikes',
      year: s1.year, regYear: s1.regYear, mileage: s2.mileage, engineCC: s1.engineCC,
      fuelType: s1.fuelType, transmission: s1.transmission, color: s1.color,
      price: s3.price, condition: s2.condition, ownerCount: s2.ownerCount,
      insurance: s2.insuranceStatus, registration: 'Registered', serviceHistory: s2.serviceHistory,
      accidentHistory: s2.accidentHistory, description: s4.description, location: `${s5.city}, ${s5.district}`,
      chassisNumber: s2.chassisNumber ? String(s2.chassisNumber).trim().toUpperCase() : '',
      bikeBookImageUrl: this.bikeBookImageUrl() || '',
      imageUrls: this.images(),
      additionalFeatures: this.additionalFeatures()
    };

    const isEdit = this.editMode();
    const request$ = isEdit
      ? this.seller.updateBike(this.bikeId()!, bikeData)
      : this.seller.createBike(bikeData);

    request$.subscribe({
      next: () => {
        this.toast.success(isEdit
          ? 'Listing updated successfully.'
          : 'Listing submitted successfully! Pending admin approval.');
        this.router.navigate(['/seller/listings']);
      },
      error: (err) => {
        const errorMsg = this.extractErrorMessage(err);
        this.toast.error(errorMsg);
        if (errorMsg.toLowerCase().includes('chassis')) {
          this.currentStep.set(2);
        } else if (errorMsg.toLowerCase().includes('vehicle book')) {
          this.currentStep.set(6);
        }
        this.loading.set(false);
      }
    });
  }

  private extractErrorMessage(err: any): string {
    if (!err) return 'Failed to create listing.';
    if (typeof err.error === 'string' && err.error.trim()) {
      return err.error;
    }
    if (err.error?.errors && typeof err.error.errors === 'object') {
      const messages: string[] = [];
      for (const key of Object.keys(err.error.errors)) {
        const val = err.error.errors[key];
        if (Array.isArray(val)) {
          messages.push(...val);
        } else if (typeof val === 'string') {
          messages.push(val);
        }
      }
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }
    if (err.error?.message) {
      return err.error.message;
    }
    if (err.error?.title) {
      return err.error.title;
    }
    if (err.message) {
      return err.message;
    }
    return 'Failed to create listing.';
  }

  formatPrice(p: number): string { return `Rs. ${p.toLocaleString()}`; }
  Math = Math;
}
