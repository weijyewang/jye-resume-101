import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';

import { RIBBON_VIEW_BOX, ribbonPaths } from './ribbon';

@Component({
  selector: 'jye-resume',
  standalone: false,
  templateUrl: './resume.component.html',
  styleUrls: ['./resume.component.scss'],
})
export class ResumeComponent implements AfterViewInit, OnDestroy {
  @ViewChild('ribbon') ribbon!: ElementRef<SVGSVGElement>;

  readonly ribbonViewBox = RIBBON_VIEW_BOX;
  readonly threads = ribbonPaths(0);

  private readonly zone = inject(NgZone);
  private frame = 0;
  private reducedMotion?: MediaQueryList;

  ngAfterViewInit(): void {
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reducedMotion?.addEventListener('change', this.updateMotion);
    this.updateMotion();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.reducedMotion?.removeEventListener('change', this.updateMotion);
  }

  private readonly updateMotion = (): void => {
    cancelAnimationFrame(this.frame);
    if (!this.reducedMotion || this.reducedMotion.matches) return;

    const svg = this.ribbon.nativeElement;
    const paths = Array.from(svg.querySelectorAll('path'));
    const start = performance.now();

    const draw = (now: number): void => {
      // Skip the work once the header has scrolled out of view.
      if (window.scrollY < svg.clientHeight) {
        ribbonPaths((now - start) / 2600).forEach((d, i) =>
          paths[i].setAttribute('d', d)
        );
      }
      this.frame = requestAnimationFrame(draw);
    };

    // Outside Angular, so each frame does not trigger change detection.
    this.zone.runOutsideAngular(() => {
      this.frame = requestAnimationFrame(draw);
    });
  };
}
