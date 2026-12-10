// Editör değerlendirme kriterleri — frontend prototipindeki CRITERIA ile aynı (soru: editör, olumsuz cümle: öğretmene giden not).
import { ContentType } from '@core/api/contracts';

export interface Criterion { key: string; q: string; neg: string; }

export const CRITERIA: Record<ContentType, Criterion[]> = {
  "Game": [
    {
      "key": "g1",
      "q": "Oyun mekanikleri doğru çalışıyor mu?",
      "neg": "Oyun mekanikleri doğru çalışmıyor."
    },
    {
      "key": "g2",
      "q": "Belirtilen cihazlarda düzgün görüntüleniyor mu?",
      "neg": "Belirtilen cihazlarda düzgün görüntülenmiyor."
    },
    {
      "key": "g3",
      "q": "Giriş sayfası var mı?",
      "neg": "Giriş sayfası bulunmuyor."
    },
    {
      "key": "g4",
      "q": "Nasıl oynanır kuralları belirtilmiş mi?",
      "neg": "Nasıl oynanır kuralları belirtilmemiş."
    },
    {
      "key": "g5",
      "q": "Arayüz kolay anlaşılır mı?",
      "neg": "Arayüz kolay anlaşılır değil."
    },
    {
      "key": "g10",
      "q": "Tam ekrana optimize mi?",
      "neg": "Tam ekrana optimize değil."
    },
    {
      "key": "g11",
      "q": "Telif uygun mu?",
      "neg": "Telif açısından uygun değil."
    },
    {
      "key": "g12",
      "q": "TDK yazım kurallarına uygun mu?",
      "neg": "TDK yazım kurallarına uygun değil."
    },
    {
      "key": "g13",
      "q": "Görsel öğelerin ayırt edilebilirliği ve görsel bütünlük sağlanmış mı?",
      "neg": "Görsel öğelerin ayırt edilebilirliği ve görsel bütünlük sağlanmamış."
    },
    {
      "key": "g14",
      "q": "Görseller, Talim ve Terbiye Kurulu ölçütlerine uygun mu?",
      "neg": "Görseller, Talim ve Terbiye Kurulu ölçütlerine uygun değil."
    },
    {
      "key": "g15",
      "q": "Toplumsal hassasiyetlere uygun mu?",
      "neg": "Toplumsal hassasiyetlere uygun değil."
    },
    {
      "key": "g16",
      "q": "Ayrımcı, dışlayıcı veya kalıp yargı içeren ifadelerden kaçınılmış mı?",
      "neg": "Ayrımcı, dışlayıcı veya kalıp yargı içeren ifadelerden kaçınılmamış."
    },
    {
      "key": "g17",
      "q": "Harici kütüphanelere bağımlı olmadan çalışıyor mu?",
      "neg": "Harici kütüphanelere bağımlı olmadan çalışmıyor."
    }
  ],
  "EBook": [
    {
      "key": "e1",
      "q": "Sayfa geçişleri ve etkileşimli öğeler doğru çalışıyor mu?",
      "neg": "Sayfa geçişleri ve etkileşimli öğeler doğru çalışmıyor."
    },
    {
      "key": "e2",
      "q": "Belirtilen cihazlarda düzgün görüntüleniyor mu?",
      "neg": "Belirtilen cihazlarda düzgün görüntülenmiyor."
    },
    {
      "key": "e13",
      "q": "Tam ekrana optimize mi?",
      "neg": "Tam ekrana optimize değil."
    },
    {
      "key": "e14",
      "q": "Telif uygun mu?",
      "neg": "Telif açısından uygun değil."
    },
    {
      "key": "e15",
      "q": "Görsel öğelerin ayırt edilebilirliği ve görsel bütünlük sağlanmış mı?",
      "neg": "Görsel öğelerin ayırt edilebilirliği ve görsel bütünlük sağlanmamış."
    },
    {
      "key": "e7",
      "q": "Görseller, Talim ve Terbiye Kurulu ölçütlerine uygun mu?",
      "neg": "Görseller, Talim ve Terbiye Kurulu ölçütlerine uygun değil."
    },
    {
      "key": "e8",
      "q": "TDK yazım kurallarına uygun mu?",
      "neg": "TDK yazım kurallarına uygun değil."
    },
    {
      "key": "e10",
      "q": "Toplumsal hassasiyetlere uygun mu?",
      "neg": "Toplumsal hassasiyetlere uygun değil."
    },
    {
      "key": "e11",
      "q": "Ayrımcı, dışlayıcı veya kalıp yargı içeren ifadelerden kaçınılmış mı?",
      "neg": "Ayrımcı, dışlayıcı veya kalıp yargı içeren ifadelerden kaçınılmamış."
    },
    {
      "key": "e12",
      "q": "Harici kütüphanelere bağımlı olmadan çalışıyor mu?",
      "neg": "Harici kütüphanelere bağımlı olmadan çalışmıyor."
    }
  ],
  "DigitalContent": [
    {
      "key": "l1",
      "q": "Etkinlikler ve etkileşimli öğeler doğru çalışıyor mu?",
      "neg": "Etkinlikler ve etkileşimli öğeler doğru çalışmıyor."
    },
    {
      "key": "l2",
      "q": "Belirtilen cihazlarda düzgün görüntüleniyor mu?",
      "neg": "Belirtilen cihazlarda düzgün görüntülenmiyor."
    },
    {
      "key": "l3",
      "q": "Giriş sayfası var mı?",
      "neg": "Giriş sayfası bulunmuyor."
    },
    {
      "key": "l4",
      "q": "Nasıl oynanır kuralları belirtilmiş mi?",
      "neg": "Nasıl oynanır kuralları belirtilmemiş."
    },
    {
      "key": "l5",
      "q": "Arayüz kolay anlaşılır mı?",
      "neg": "Arayüz kolay anlaşılır değil."
    },
    {
      "key": "l6",
      "q": "Yaş/bilgi düzeyine uygun mu?",
      "neg": "Yaş/bilgi düzeyine uygun değil."
    },
    {
      "key": "l7",
      "q": "Öğrenme hedefleri net mi?",
      "neg": "Öğrenme hedefleri net değil."
    },
    {
      "key": "l8",
      "q": "Doğru/yanlışa anlamlı geri bildirim var mı?",
      "neg": "Doğru/yanlış cevaplara anlamlı geri bildirim verilmiyor."
    },
    {
      "key": "l10",
      "q": "Tam ekrana optimize mi?",
      "neg": "Tam ekrana optimize değil."
    },
    {
      "key": "l11",
      "q": "Telif uygun mu?",
      "neg": "Telif açısından uygun değil."
    },
    {
      "key": "l12",
      "q": "TDK yazım kurallarına uygun mu?",
      "neg": "TDK yazım kurallarına uygun değil."
    },
    {
      "key": "l13",
      "q": "Görsel öğelerin ayırt edilebilirliği ve görsel bütünlük sağlanmış mı?",
      "neg": "Görsel öğelerin ayırt edilebilirliği ve görsel bütünlük sağlanmamış."
    },
    {
      "key": "l14",
      "q": "Görseller, Talim ve Terbiye Kurulu ölçütlerine uygun mu?",
      "neg": "Görseller, Talim ve Terbiye Kurulu ölçütlerine uygun değil."
    },
    {
      "key": "l15",
      "q": "Toplumsal hassasiyetlere uygun mu?",
      "neg": "Toplumsal hassasiyetlere uygun değil."
    },
    {
      "key": "l16",
      "q": "Ayrımcı, dışlayıcı veya kalıp yargı içeren ifadelerden kaçınılmış mı?",
      "neg": "Ayrımcı, dışlayıcı veya kalıp yargı içeren ifadelerden kaçınılmamış."
    },
    {
      "key": "l17",
      "q": "Harici kütüphanelere bağımlı olmadan çalışıyor mu?",
      "neg": "Harici kütüphanelere bağımlı olmadan çalışmıyor."
    }
  ]
};
