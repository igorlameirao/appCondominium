import { AfterViewInit, Component, ElementRef, forwardRef, Input, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { sanitizarHtmlBanner } from './app-banner-html-sanitize.util';

@Component({
  selector: 'app-banner-rich-text',
  standalone: true,
  imports: [CommonModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AppBannerRichTextComponent),
      multi: true,
    },
  ],
  template: `
    <div class="banner-rich" [class.banner-rich--disabled]="disabled">
      <div class="banner-rich__toolbar" role="toolbar" aria-label="Formatação da descrição">
        <button type="button" class="banner-rich__btn" title="Negrito" [disabled]="disabled" (mousedown)="$event.preventDefault(); exec('bold')"><strong>B</strong></button>
        <button type="button" class="banner-rich__btn" title="Itálico" [disabled]="disabled" (mousedown)="$event.preventDefault(); exec('italic')"><em>I</em></button>
        <button type="button" class="banner-rich__btn" title="Lista com marcadores" [disabled]="disabled" (mousedown)="$event.preventDefault(); exec('insertUnorderedList')">• Lista</button>
        <button type="button" class="banner-rich__btn" title="Lista numerada" [disabled]="disabled" (mousedown)="$event.preventDefault(); exec('insertOrderedList')">1. Lista</button>
      </div>
      <div
        #editor
        class="banner-rich__editor"
        contenteditable="true"
        [attr.contenteditable]="!disabled"
        role="textbox"
        [attr.aria-label]="ariaLabel"
        [attr.aria-disabled]="disabled"
        (input)="onInput()"
        (blur)="onBlur()"></div>
    </div>
  `,
  styles: [`
    .banner-rich {
      border: 1px solid var(--cad-campo-borda, #cbd5e1);
      border-radius: var(--cad-campo-raio, 6px);
      background: #fff;
      overflow: hidden;
      width: 100%;
      box-sizing: border-box;
    }
    .banner-rich--disabled { opacity: .7; }
    .banner-rich__toolbar {
      display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 8px;
      border-bottom: 1px solid #e2e8f0; background: #f8fafc;
    }
    .banner-rich__btn {
      min-height: 2rem; border: 1px solid var(--cad-campo-borda, #cbd5e1);
      background: #fff; border-radius: var(--cad-campo-raio, 6px);
      padding: 4px 10px; font-size: 12px; cursor: pointer; line-height: 1.2;
    }
    .banner-rich__btn:disabled { cursor: not-allowed; opacity: .6; }
    .banner-rich__editor {
      min-height: 120px; max-height: 240px; overflow-y: auto;
      padding: 10px 12px; font-size: 12px; line-height: 1.45; outline: none;
    }
    .banner-rich__editor:focus {
      box-shadow: var(--cad-focus-ring, inset 0 0 0 1px #0e7490);
    }
  `],
})
export class AppBannerRichTextComponent implements ControlValueAccessor, AfterViewInit {
  @Input() disabled = false;
  @Input() ariaLabel = 'Descrição completa';

  @ViewChild('editor') editorRef?: ElementRef<HTMLDivElement>;

  private onChange: (v: string | null) => void = () => {};
  private onTouched: () => void = () => {};
  private pendingValue: string | null | undefined;

  ngAfterViewInit(): void {
    if (this.pendingValue !== undefined) {
      this.writeValue(this.pendingValue);
      this.pendingValue = undefined;
    }
  }

  writeValue(value: string | null | undefined): void {
    const el = this.editorRef?.nativeElement;
    if (!el) {
      this.pendingValue = value;
      return;
    }
    el.innerHTML = value ?? '';
  }

  registerOnChange(fn: (v: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  exec(command: string): void {
    if (this.disabled) return;
    document.execCommand(command, false);
    this.onInput();
  }

  onInput(): void {
    const raw = this.editorRef?.nativeElement.innerHTML ?? '';
    this.onChange(sanitizarHtmlBanner(raw));
  }

  onBlur(): void {
    this.onTouched();
    const raw = this.editorRef?.nativeElement.innerHTML ?? '';
    const limpo = sanitizarHtmlBanner(raw);
    if (this.editorRef?.nativeElement) this.editorRef.nativeElement.innerHTML = limpo ?? '';
    this.onChange(limpo);
  }
}