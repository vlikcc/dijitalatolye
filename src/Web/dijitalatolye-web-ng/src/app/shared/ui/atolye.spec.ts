import { gradeTags, stagesOf, toggleStage } from './atolye';

describe('kademe ve sınıf etiketleri', () => {
  it('seçilen sınıfların tüm kademeleri döner', () => {
    expect(stagesOf([4, 5, 9])).toEqual(['İlkokul', 'Ortaokul', 'Lise']);
    expect(stagesOf([0])).toEqual(['Okul Öncesi']);
    expect(stagesOf([])).toEqual([]);
  });

  it('ders içeriğinde seçilen sınıfların hepsi gösterilir', () => {
    expect(gradeTags('DigitalContent', [5, 6])).toEqual(['5. Sınıf', '6. Sınıf']);
    expect(gradeTags('DigitalContent', [5, 6, 7, 8]).length).toBe(4);
  });

  it('oyunda kademenin tamamı seçiliyse yalnızca kademe etiketi kalır', () => {
    expect(gradeTags('Game', [0, 1, 2, 3, 4])).toEqual([]);
    expect(gradeTags('Game', [2])).toEqual(['2. Sınıf']);
  });

  it('kademe aç/kapat', () => {
    expect(toggleStage([5], 'İlkokul')).toEqual([1, 2, 3, 4, 5]);
    expect(toggleStage([2, 5], 'İlkokul')).toEqual([5]);
  });
});
