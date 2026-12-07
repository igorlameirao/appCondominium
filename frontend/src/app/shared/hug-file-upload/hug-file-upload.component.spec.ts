import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HugFileUploadComponent } from './hug-file-upload.component';

describe('HugFileUploadComponent', () => {
  let fixture: ComponentFixture<HugFileUploadComponent>;
  let component: HugFileUploadComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HugFileUploadComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(HugFileUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function processar(file: File): void {
    (component as unknown as { processarArquivo: (f: File) => void }).processarArquivo(file);
  }

  it('emite arquivoSelecionado para JPEG aceito sem alterar preview controlado pelo pai', () => {
    component.accept = 'image/png,image/jpeg,image/webp';
    component.modoImagem = true;
    const emitidos: File[] = [];
    component.arquivoSelecionado.subscribe(f => emitidos.push(f));

    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'foto.jpeg', { type: 'image/jpeg' });
    processar(jpeg);

    expect(component.erro).toBe('');
    expect(emitidos.length).toBe(1);
    expect(emitidos[0].name).toBe('foto.jpeg');
    expect(component.previewUrl).toBeNull();
  });

  it('aceita wildcard image/* e rejeita PDF com mensagem', () => {
    component.accept = 'image/*';
    const emitidos: File[] = [];
    component.arquivoSelecionado.subscribe(f => emitidos.push(f));

    processar(new File([new Uint8Array([1])], 'ok.jpg', { type: 'image/jpeg' }));
    expect(emitidos.length).toBe(1);
    expect(component.erro).toBe('');

    processar(new File([new Uint8Array([1])], 'doc.pdf', { type: 'application/pdf' }));
    expect(emitidos.length).toBe(1);
    expect(component.erro).toBe('Formato de arquivo não permitido.');
  });
});
