import { cardTags, gradeTags, stagesOf, toggleStage } from './atolye';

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

  it('kart etiketleri türe göre: oyun, e-kitap, ders içeriği', () => {
    const text = (c: Parameters<typeof cardTags>[0]) => cardTags(c).map((t) => t.text);
    const all = { gradeLevels: [2, 5, 6], subjects: ['Matematik', 'Fen Bilimleri'], gameKind: 'Strateji' };
    expect(text({ ...all, type: 'Game' })).toEqual(['İlkokul', 'Ortaokul', 'Strateji']);
    expect(text({ ...all, type: 'EBook' })).toEqual(['İlkokul', 'Ortaokul']);
    expect(text({ ...all, type: 'DigitalContent' })).toEqual(
      ['İlkokul', 'Ortaokul', '2. Sınıf', '5. Sınıf', '6. Sınıf', 'Matematik', 'Fen Bilimleri']);
  });

  it('kademe aç/kapat', () => {
    expect(toggleStage([5], 'İlkokul')).toEqual([1, 2, 3, 4, 5]);
    expect(toggleStage([2, 5], 'İlkokul')).toEqual([5]);
  });
});
