// ─── Carousel Manager ────────────────────────────────────────────────────────
// Fixed: retry loop now has a hard cap (20 attempts = ~2 seconds then gives up).
// Autoplay pauses when user hovers or switches tabs.

class CarouselManager {
  constructor() {
    this.currentSlide = 0;
    this.slides = [];
    this.indicators = [];
    this.autoPlayInterval = null;
    this._retries = 0;
    this._maxRetries = 20;
    this._init();
  }

  _init() {
    const container = document.getElementById('carouselSlides');
    if (!container) {
      if (this._retries++ < this._maxRetries) {
        setTimeout(() => this._init(), 100);
      }
      return;
    }

    this.slides = Array.from(container.querySelectorAll('.carousel-slide'));
    if (this.slides.length === 0) {
      if (this._retries++ < this._maxRetries) {
        setTimeout(() => this._init(), 100);
      }
      return;
    }

    this._setupIndicators();
    this._setupControls();

    // Ensure only first slide is active
    this.slides.forEach((s, i) => s.classList.toggle('active', i === 0));
  }

  reinit() {
    this._retries = 0;
    if (this.slides.length === 0) {
      this._init();
    } else {
      this.slides.forEach((s, i) => s.classList.toggle('active', i === this.currentSlide));
      this.startAutoPlay();
    }
  }

  _setupIndicators() {
    const wrap = document.getElementById('carouselIndicators');
    if (!wrap) return;
    wrap.innerHTML = '';
    this.indicators = [];
    this.slides.forEach((_, i) => {
      const btn = document.createElement('button');
      btn.className = `carousel-indicator${i === 0 ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-label', `Go to slide ${i + 1}`);
      btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      btn.addEventListener('click', () => this.goToSlide(i));
      wrap.appendChild(btn);
      this.indicators.push(btn);
    });
  }

  _setupControls() {
    const prev = document.getElementById('carouselPrev');
    const next = document.getElementById('carouselNext');
    if (prev && !prev.dataset.bound) {
      prev.addEventListener('click', () => this.prevSlide());
      prev.dataset.bound = '1';
    }
    if (next && !next.dataset.bound) {
      next.addEventListener('click', () => this.nextSlide());
      next.dataset.bound = '1';
    }

    const wrapper = document.querySelector('.carousel-wrapper');
    if (wrapper && !wrapper.dataset.bound) {
      wrapper.addEventListener('mouseenter', () => this.stopAutoPlay());
      wrapper.addEventListener('mouseleave', () => {
        if (document.getElementById('home')?.classList.contains('active')) {
          this.startAutoPlay();
        }
      });
      wrapper.dataset.bound = '1';
    }

    // Pause when tab hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopAutoPlay();
      } else if (document.getElementById('home')?.classList.contains('active')) {
        this.startAutoPlay();
      }
    });
  }

  goToSlide(index) {
    if (index < 0 || index >= this.slides.length) return;
    if (this.slides[this.currentSlide]) {
      this.slides[this.currentSlide].classList.remove('active');
    }
    if (this.indicators[this.currentSlide]) {
      this.indicators[this.currentSlide].classList.remove('active');
      this.indicators[this.currentSlide].setAttribute('aria-selected', 'false');
    }
    this.currentSlide = index;
    if (this.slides[this.currentSlide]) {
      this.slides[this.currentSlide].classList.add('active');
    }
    if (this.indicators[this.currentSlide]) {
      this.indicators[this.currentSlide].classList.add('active');
      this.indicators[this.currentSlide].setAttribute('aria-selected', 'true');
    }
  }

  nextSlide() { this.goToSlide((this.currentSlide + 1) % this.slides.length); }
  prevSlide() { this.goToSlide((this.currentSlide - 1 + this.slides.length) % this.slides.length); }

  startAutoPlay() {
    this.stopAutoPlay();
    this.autoPlayInterval = setInterval(() => this.nextSlide(), 5000);
  }

  stopAutoPlay() {
    if (this.autoPlayInterval) {
      clearInterval(this.autoPlayInterval);
      this.autoPlayInterval = null;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.carouselManager = new CarouselManager();
});
