# Örnek oyun paketi: Kesir Karşılaştırma

Bu ZIP, Dijital Atölye'ye yüklenebilecek bir oyun paketinin nasıl düzenleneceğini gösterir.
Dosyaları kendi oyununuzla değiştirip aynı yapıda yeniden sıkıştırabilirsiniz.

```
manifest.json   Zorunlu. Oyunun adı, sürümü ve açılış dosyası.
index.html      Açılış dosyası (manifest.json'daki "entry").
kapak.png       Kapak görseli; ayrıca yüklenmez, buradan alınır (en fazla 5 MB).
css/stil.css    Stil dosyaları.
js/oyun.js      Oyun kodu.
ses/*.wav       Ses dosyaları.
```

## manifest.json

```json
{
  "entry": "index.html",
  "title": "Kesir Karşılaştırma",
  "version": "1.0.0",
  "author": "Adınız Soyadınız",
  "description": "Kısa açıklama"
}
```

- `entry`, `title` ve `version` zorunludur; `author` ve `description` isteğe bağlıdır.
- `entry`, manifest.json'ın bulunduğu klasöre göre yazılır.

## Kurallar

- Tüm dosyalar ZIP içinde olmalı ve göreli yollarla bağlanmalı (`css/stil.css`, `ses/dogru.wav`).
  Dış sitelerden yazı tipi, görsel veya kod yüklemeyin.
- İzin verilen dosya türleri: .html .htm .css .js .mjs .map .json .xml .png .jpg .jpeg .gif
  .svg .webp .ico .mp3 .mp4 .webm .ogg .wav .woff .woff2 .ttf .eot .txt .md
- En fazla 500 dosya ve 500 MB.
- Güvenlik taramasında reddedilmemek için `eval`, `document.write`, `document.cookie` gibi
  API'leri kullanmayın.

## Puan bildirimi (isteğe bağlı)

`index.html` içindeki `<script src="/da-sdk.js"></script>` satırı, oyun platformda oynanırken
öğrencinin ilerlemesini ve puanını öğretmen paneline bildirir:

```js
DijitalAtolye.progress({ score: 40 });
DijitalAtolye.complete({ score: 90, durationSeconds: 120 });
```

Oyunu bilgisayarınızda doğrudan açtığınızda bu dosya yüklenmez; oyun yine çalışır.
