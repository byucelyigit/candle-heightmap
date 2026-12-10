# Candle Height Map Karşılaştırıcı

![Candle Height Map Karşılaştırıcı — fark haritası ve ölçüm sonuçları](./ekran-goruntusu.png)

[![Candle Height Map Karşılaştırıcı demo videosu](https://i.ytimg.com/vi/QkKQiAViD34/hqdefault.jpg)]([https://www.youtube.com/watch?v=QkKQiAViD34])

Candle ile alınmış iki `.map` dosyasını aynı XY koordinatlarında karşılaştıran tarayıcı uygulaması. Klasik Candle ve v3 biçimlerini destekler. Ham ve ofsetsiz Z farkı, tolerans dışı ölçümler ve CSV çıktısı sunar. Ölçüm dosyaları tarayıcıda işlenir.

Arayüzdeki **TR / EN** düğmeleri ölçüm sonuçları, hata mesajları ve CSV çıktısı dahil uygulama dilini değiştirir. Seçiminiz tarayıcıda hatırlanır.

## GitHub Pages

Bu klasörün içindeki dosyaları deponun kök dizinine yükleyin. GitHub'da **Settings → Pages → Deploy from a branch → main → / (root) → Save** yolunu izleyin.

## Yerel kullanım

Python 3 kuruluysa bu klasörde `python -m http.server 8000` çalıştırın ve [localhost:8000](http://localhost:8000) adresini açın.

Uygulama açıldığında örnek ölçümler görünür. Kendi karşılaştırmanızı yapmak için A ve B alanlarına iki Candle dosyası bırakın. Sonuçlar tekrarlanabilirliği değerlendirir. Mutlak Z doğruluğu bağımsız bir referans ölçüm gerektirir.

## English

Compare two Candle `.map` files at matching XY coordinates. The app supports classic and v3 Candle files, raw and offset-adjusted Z differences, tolerance checks and CSV export. Scan files are processed in your browser.

Use **TR / EN** to switch languages. The app remembers your preference in the browser.

To publish the app, upload the contents of this folder to the root of your GitHub repository. Under **Settings → Pages**, select **Deploy from a branch**, then **main** and **/ (root)**. For local use, run `python -m http.server 8000` in this folder and open [localhost:8000](http://localhost:8000).
