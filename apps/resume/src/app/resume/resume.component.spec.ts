import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ResumeComponent } from './resume.component';

describe('ResumeComponent', () => {
  let component: ResumeComponent;
  let fixture: ComponentFixture<ResumeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ResumeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ResumeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have one h1 and never skip a heading level', () => {
    const levels = Array.from<Element>(
      fixture.nativeElement.querySelectorAll('h1, h2, h3, h4, h5, h6')
    ).map((heading) => Number(heading.tagName[1]));

    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    levels.forEach((level, i) => {
      expect(level).toBeLessThanOrEqual((levels[i - 1] ?? 0) + 1);
    });
  });

  it('should point in-page links and labels at existing elements', () => {
    const root: HTMLElement = fixture.nativeElement;
    const ids = [
      ...Array.from(root.querySelectorAll('a[href^="#"]')).map((a) =>
        a.getAttribute('href')?.slice(1)
      ),
      ...Array.from(root.querySelectorAll('[aria-labelledby]')).map((el) =>
        el.getAttribute('aria-labelledby')
      ),
    ];

    expect(ids.length).toBeGreaterThan(0);
    ids.forEach((id) => expect(root.querySelector(`#${id}`)).not.toBeNull());
  });

  it('should draw the header ribbon and hide it from assistive technology', () => {
    const ribbon: SVGElement = fixture.nativeElement.querySelector('.ribbon');
    const paths = Array.from(ribbon.querySelectorAll('path'));

    expect(ribbon.getAttribute('aria-hidden')).toBe('true');
    expect(paths.length).toBeGreaterThan(0);
    paths.forEach((path) => {
      expect(path.getAttribute('d')).toMatch(/^M[-\d. L]+$/);
    });
  });
});
